import {
  beginWhatsappChannelConnection,
  completeWhatsappChannelConnection,
  createWhatsappChannel,
  failWhatsappChannelConnection,
  findWhatsappChannelById,
  listWhatsappChannels,
  listWhatsappConversations,
  listWhatsappMessages,
  type TimelineCursor,
  type WhatsappConversation,
} from "../../models/customer-service/customer-service.model.js";
import { env } from "../../config/env.js";
import {
  authorizeMetaWhatsappBusinessApp,
  requestMetaWhatsappBusinessAppSync,
} from "../../integrations/whatsapp/meta-whatsapp-onboarding.js";
import { AppError } from "../../shared/errors/app-error.js";

export async function indexWhatsappChannels(input: { branchId: string }) {
  return success(await listWhatsappChannels(input));
}

export async function storeWhatsappChannel(input: {
  branchId: string;
  phoneNumber: string;
  displayName: string;
}) {
  const channel = await createWhatsappChannel(input);

  if (!channel) {
    throw new AppError("Nao foi possivel cadastrar o numero do WhatsApp.", 500);
  }

  return success(channel, 201);
}

export function showWhatsappMetaConfiguration() {
  return success({
    enabled: Boolean(
      env.whatsapp.appId &&
        env.whatsapp.appSecret &&
        env.whatsapp.embeddedSignupConfigId &&
        env.whatsapp.verifyToken,
    ),
    appId: env.whatsapp.appId ?? null,
    embeddedSignupConfigId: env.whatsapp.embeddedSignupConfigId ?? null,
    graphApiVersion: env.whatsapp.graphApiVersion,
  });
}

export async function connectWhatsappChannelToMeta(input: {
  branchId: string;
  channelId: string;
  code: string;
  providerPhoneNumberId: string;
  providerBusinessAccountId: string;
}) {
  const { appId, appSecret, graphApiVersion } = env.whatsapp;

  if (!appId || !appSecret) {
    throw new AppError("Integracao com a Meta ainda nao configurada.", 503);
  }

  const currentChannel = await findWhatsappChannelById(
    input.branchId,
    input.channelId,
  );

  if (!currentChannel) {
    throw new AppError("Numero do WhatsApp nao encontrado nesta filial.", 404);
  }

  if (currentChannel.status === "ACTIVE") {
    throw new AppError("Este numero do WhatsApp ja esta conectado.", 409);
  }

  const provider = await authorizeMetaWhatsappBusinessApp({
    graphApiVersion,
    appId,
    appSecret,
    code: input.code,
    providerPhoneNumberId: input.providerPhoneNumberId,
    providerBusinessAccountId: input.providerBusinessAccountId,
    expectedPhoneNumber: currentChannel.phoneNumber,
  });
  await beginWhatsappChannelConnection({
    branchId: input.branchId,
    channelId: input.channelId,
    providerPhoneNumberId: provider.providerPhoneNumberId,
    providerBusinessAccountId: provider.providerBusinessAccountId,
  });
  const sync = await requestMetaWhatsappBusinessAppSync({
    graphApiVersion,
    accessToken: provider.accessToken,
    providerPhoneNumberId: provider.providerPhoneNumberId,
    syncContacts: !currentChannel.contactsSyncRequestId,
    syncHistory: !currentChannel.historySyncRequestId,
  });

  if (sync.contactsSyncFailed || sync.historySyncFailed) {
    await failWhatsappChannelConnection({
      branchId: input.branchId,
      channelId: input.channelId,
      contactsSyncRequestId:
        sync.contactsSyncRequestId ??
        currentChannel.contactsSyncRequestId ??
        undefined,
      historySyncRequestId:
        sync.historySyncRequestId ??
        currentChannel.historySyncRequestId ??
        undefined,
      historySyncStarted: Boolean(sync.historySyncRequestId),
      historySyncFailed: sync.historySyncFailed,
    });
    throw new AppError(
      "O numero foi autorizado, mas a Meta nao iniciou toda a sincronizacao. Tente conectar novamente para concluir a etapa pendente.",
      502,
    );
  }

  const channel = await completeWhatsappChannelConnection({
    branchId: input.branchId,
    channelId: input.channelId,
    contactsSyncRequestId:
      sync.contactsSyncRequestId ??
      currentChannel.contactsSyncRequestId ??
      undefined,
    historySyncRequestId:
      sync.historySyncRequestId ?? currentChannel.historySyncRequestId ?? undefined,
    historySyncStarted: Boolean(sync.historySyncRequestId),
  });

  if (!channel) {
    throw new AppError("Numero do WhatsApp nao encontrado nesta filial.", 404);
  }

  return success(channel);
}

export async function indexWhatsappConversations(input: {
  branchId: string;
  channelId?: string;
  status?: WhatsappConversation["status"];
  search?: string;
  cursor?: TimelineCursor;
  limit: number;
}) {
  return success(await listWhatsappConversations(input));
}

export async function indexWhatsappMessages(input: {
  branchId: string;
  conversationId: string;
  cursor?: TimelineCursor;
  limit: number;
}) {
  const messages = await listWhatsappMessages(input);

  if (!messages) {
    throw new AppError("Conversa nao encontrada nesta filial.", 404);
  }

  return success(messages);
}

function success<T>(data: T, code = 200) {
  return {
    code,
    status: "success" as const,
    data,
  };
}
