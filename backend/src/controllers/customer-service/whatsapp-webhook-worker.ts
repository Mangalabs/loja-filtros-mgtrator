import { ZodError } from "zod";
import { parseMetaWhatsappWebhook } from "../../integrations/whatsapp/meta-whatsapp-webhook.js";
import { ingestMetaWhatsappWebhook } from "../../models/customer-service/customer-service.model.js";
import {
  claimNextWhatsappWebhookEvent,
  completeWhatsappWebhookEvent,
  retryWhatsappWebhookEvent,
} from "../../models/customer-service/whatsapp-webhook-event.model.js";

let processing = false;

export function startWhatsappWebhookWorker() {
  const timer = setInterval(() => void drainWhatsappWebhookQueue(), 1_000);
  timer.unref();
  void drainWhatsappWebhookQueue();
}

export async function drainWhatsappWebhookQueue() {
  if (processing) return;
  processing = true;

  try {
    for (let processed = 0; processed < 20; processed += 1) {
      const event = await claimNextWhatsappWebhookEvent();
      if (!event) break;

      try {
        const payload = parseMetaWhatsappWebhook(event.payload);
        await ingestMetaWhatsappWebhook(payload);
        await completeWhatsappWebhookEvent(event.id);
      } catch (error) {
        await retryWhatsappWebhookEvent({
          id: event.id,
          attempts: error instanceof ZodError ? 5 : event.attempts,
          error:
            error instanceof ZodError
              ? "Payload da Meta incompatível com o formato esperado."
              : "Falha temporária ao processar o evento da Meta.",
        });
      }
    }
  } catch {
    console.error("Falha temporária ao consultar a fila de webhooks da Meta.");
  } finally {
    processing = false;
  }
}
