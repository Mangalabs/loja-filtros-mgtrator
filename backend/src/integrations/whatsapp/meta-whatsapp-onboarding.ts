import { z } from "zod";
import { AppError } from "../../shared/errors/app-error.js";

type MetaWhatsappOnboardingInput = {
  graphApiVersion: string;
  appId: string;
  appSecret: string;
  code: string;
  providerPhoneNumberId: string;
  providerBusinessAccountId: string;
  expectedPhoneNumber: string;
};

const tokenResponseSchema = z.object({
  access_token: z.string().min(1),
  token_type: z.string().optional(),
});

const phoneResponseSchema = z.object({
  id: z.string().min(1),
  display_phone_number: z.string().min(1),
  is_on_biz_app: z.boolean(),
  platform_type: z.string().min(1),
});

const successResponseSchema = z.object({ success: z.literal(true) });
const syncResponseSchema = z.object({
  messaging_product: z.literal("whatsapp"),
  request_id: z.string().min(1).max(120),
});

export async function authorizeMetaWhatsappBusinessApp(
  input: MetaWhatsappOnboardingInput,
) {
  const accessToken = await exchangeTokenCode(input);
  const phone = await getBusinessPhone(input, accessToken);

  if (
    digits(phone.display_phone_number) !== digits(input.expectedPhoneNumber)
  ) {
    throw new AppError(
      "O numero selecionado na Meta nao corresponde ao canal cadastrado.",
      409,
    );
  }

  if (!phone.is_on_biz_app || phone.platform_type !== "CLOUD_API") {
    throw new AppError(
      "A Meta ainda nao confirmou a coexistencia entre o WhatsApp Business e a Cloud API.",
      409,
    );
  }

  await subscribeAppToBusinessAccount(input, accessToken);

  return {
    accessToken,
    providerPhoneNumberId: phone.id,
    providerBusinessAccountId: input.providerBusinessAccountId,
  };
}

export async function requestMetaWhatsappBusinessAppSync(input: {
  graphApiVersion: string;
  accessToken: string;
  providerPhoneNumberId: string;
  syncContacts: boolean;
  syncHistory: boolean;
}) {
  const [contacts, history] = await Promise.allSettled([
    input.syncContacts
      ? requestSmbAppData(input, "smb_app_state_sync")
      : Promise.resolve(undefined),
    input.syncHistory
      ? requestSmbAppData(input, "history")
      : Promise.resolve(undefined),
  ]);

  return {
    contactsSyncRequestId:
      contacts.status === "fulfilled" ? contacts.value?.requestId : undefined,
    historySyncRequestId:
      history.status === "fulfilled" ? history.value?.requestId : undefined,
    contactsSyncFailed: contacts.status === "rejected",
    historySyncFailed: history.status === "rejected",
  };
}

async function exchangeTokenCode(input: MetaWhatsappOnboardingInput) {
  const url = graphUrl(input.graphApiVersion, "/oauth/access_token");
  url.searchParams.set("client_id", input.appId);
  url.searchParams.set("client_secret", input.appSecret);
  url.searchParams.set("code", input.code);

  const response = await metaFetch(url);
  const payload = await readJson(response);

  if (!response.ok) {
    throw metaProviderError("Nao foi possivel concluir a autorizacao na Meta.");
  }

  const parsed = tokenResponseSchema.safeParse(payload);

  if (!parsed.success) {
    throw metaProviderError("A Meta retornou uma autorizacao invalida.");
  }

  return parsed.data.access_token;
}

async function getBusinessPhone(
  input: MetaWhatsappOnboardingInput,
  accessToken: string,
) {
  const url = graphUrl(
    input.graphApiVersion,
    `/${encodeURIComponent(input.providerPhoneNumberId)}`,
  );
  url.searchParams.set(
    "fields",
    "id,display_phone_number,is_on_biz_app,platform_type",
  );

  const response = await metaFetch(url, {
    headers: authorizationHeaders(accessToken),
  });
  const payload = await readJson(response);

  if (!response.ok) {
    throw metaProviderError("Nao foi possivel validar o numero na Meta.");
  }

  const parsed = phoneResponseSchema.safeParse(payload);

  if (!parsed.success || parsed.data.id !== input.providerPhoneNumberId) {
    throw metaProviderError("A Meta retornou dados invalidos para o numero.");
  }

  return parsed.data;
}

async function subscribeAppToBusinessAccount(
  input: MetaWhatsappOnboardingInput,
  accessToken: string,
) {
  const url = graphUrl(
    input.graphApiVersion,
    `/${encodeURIComponent(input.providerBusinessAccountId)}/subscribed_apps`,
  );
  const response = await metaFetch(url, {
    method: "POST",
    headers: authorizationHeaders(accessToken),
  });
  const payload = await readJson(response);

  if (!response.ok || !successResponseSchema.safeParse(payload).success) {
    throw metaProviderError(
      "O numero foi autorizado, mas nao foi possivel assinar os webhooks da Meta.",
    );
  }
}

async function requestSmbAppData(
  input: {
    graphApiVersion: string;
    accessToken: string;
    providerPhoneNumberId: string;
  },
  syncType: "smb_app_state_sync" | "history",
) {
  const url = graphUrl(
    input.graphApiVersion,
    `/${encodeURIComponent(input.providerPhoneNumberId)}/smb_app_data`,
  );
  const response = await metaFetch(url, {
    method: "POST",
    headers: {
      ...authorizationHeaders(input.accessToken),
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      messaging_product: "whatsapp",
      sync_type: syncType,
    }),
  });
  const payload = await readJson(response);
  const parsed = syncResponseSchema.safeParse(payload);

  if (!response.ok || !parsed.success) {
    throw metaProviderError(
      syncType === "history"
        ? "O numero foi conectado, mas a Meta nao iniciou a sincronizacao do historico."
        : "O numero foi conectado, mas a Meta nao iniciou a sincronizacao dos contatos.",
    );
  }

  return { requestId: parsed.data.request_id };
}

function graphUrl(version: string, path: string) {
  return new URL(`https://graph.facebook.com/${version}${path}`);
}

function authorizationHeaders(accessToken: string) {
  return {
    Accept: "application/json",
    Authorization: `Bearer ${accessToken}`,
  };
}

async function metaFetch(input: URL, init?: RequestInit) {
  try {
    return await fetch(input, {
      ...init,
      signal: AbortSignal.timeout(15_000),
    });
  } catch {
    throw metaProviderError("Nao foi possivel conectar a Meta.");
  }
}

async function readJson(response: Response) {
  try {
    return (await response.json()) as unknown;
  } catch {
    return null;
  }
}

function metaProviderError(message: string) {
  return new AppError(message, 502);
}

function digits(value: string) {
  return value.replace(/\D/g, "");
}
