import { createHash } from "node:crypto";
import { env } from "../../config/env.js";
import {
  verifyMetaWebhookSignature,
  verifyMetaWebhookToken,
} from "../../integrations/whatsapp/meta-whatsapp-webhook.js";
import { enqueueWhatsappWebhookEvent } from "../../models/customer-service/whatsapp-webhook-event.model.js";
import { AppError } from "../../shared/errors/app-error.js";

export function verifyWhatsappWebhook(input: {
  mode: string;
  token: string;
  challenge: string;
}) {
  const verifyToken = env.whatsapp.verifyToken;

  if (!verifyToken) {
    throw new AppError("Webhook do WhatsApp ainda nao configurado.", 503);
  }

  if (
    input.mode !== "subscribe" ||
    !verifyMetaWebhookToken(input.token, verifyToken)
  ) {
    throw new AppError("Verificacao do webhook recusada.", 403);
  }

  return input.challenge;
}

export async function receiveWhatsappWebhook(input: {
  payload: unknown;
  rawBody: Buffer | undefined;
  signature: string | undefined;
}) {
  const appSecret = env.whatsapp.appSecret;

  if (!appSecret) {
    throw new AppError("Webhook do WhatsApp ainda nao configurado.", 503);
  }

  if (
    !input.rawBody ||
    !verifyMetaWebhookSignature({
      appSecret,
      rawBody: input.rawBody,
      signature: input.signature,
    })
  ) {
    throw new AppError("Assinatura do webhook do WhatsApp invalida.", 401);
  }

  const queued = await enqueueWhatsappWebhookEvent({
    payloadHash: createHash("sha256").update(input.rawBody).digest("hex"),
    payload: input.payload,
  });

  return { received: true, queued };
}
