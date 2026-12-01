import { db } from "../../database/knex.js";

type WhatsappWebhookEvent = {
  id: string;
  payload: unknown;
  attempts: number;
};

export async function enqueueWhatsappWebhookEvent(input: {
  payloadHash: string;
  payload: unknown;
}) {
  const [event] = await db("whatsapp_webhook_events")
    .insert({
      payload_hash: input.payloadHash,
      payload: input.payload,
      status: "PENDING",
      available_at: db.fn.now(),
    })
    .onConflict("payload_hash")
    .ignore()
    .returning("id");

  return Boolean(event?.id);
}

export async function claimNextWhatsappWebhookEvent() {
  return db.transaction(async (transaction) => {
    const event = await transaction("whatsapp_webhook_events")
      .select<WhatsappWebhookEvent[]>(["id", "payload", "attempts"])
      .where((query) => {
        query
          .where((pending) => {
            pending
              .where("status", "PENDING")
              .where("available_at", "<=", transaction.fn.now());
          })
          .orWhere((stale) => {
            stale
              .where("status", "PROCESSING")
              .where(
                "locked_at",
                "<",
                transaction.raw("now() - interval '5 minutes'"),
              );
          });
      })
      .orderBy("created_at", "asc")
      .forUpdate()
      .skipLocked()
      .first();

    if (!event) return undefined;

    await transaction("whatsapp_webhook_events")
      .where("id", event.id)
      .update({
        status: "PROCESSING",
        attempts: event.attempts + 1,
        locked_at: transaction.fn.now(),
      });

    return { ...event, attempts: event.attempts + 1 };
  });
}

export async function completeWhatsappWebhookEvent(id: string) {
  await db("whatsapp_webhook_events").where("id", id).update({
    status: "PROCESSED",
    payload: null,
    processed_at: db.fn.now(),
    locked_at: null,
    last_error: null,
  });
}

export async function retryWhatsappWebhookEvent(input: {
  id: string;
  attempts: number;
  error: string;
}) {
  const failed = input.attempts >= 5;
  const delayMinutes = Math.min(15, 2 ** Math.max(0, input.attempts - 1));

  await db("whatsapp_webhook_events").where("id", input.id).update({
    status: failed ? "FAILED" : "PENDING",
    available_at: db.raw("now() + (? * interval '1 minute')", [delayMinutes]),
    locked_at: null,
    last_error: input.error.slice(0, 500),
  });
}
