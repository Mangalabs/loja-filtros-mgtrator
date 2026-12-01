import { createHmac, timingSafeEqual } from "node:crypto";
import { z } from "zod";

export type MetaWhatsappMessageStatus =
  | "RECEIVED"
  | "SENT"
  | "DELIVERED"
  | "READ"
  | "FAILED";

export type MetaWhatsappMessageEvent = {
  providerBusinessAccountId: string;
  providerPhoneNumberId: string;
  providerMessageId: string;
  providerContactId: string;
  contactName: string | null;
  contactPhone: string | null;
  direction: "INBOUND" | "OUTBOUND";
  messageType:
    | "TEXT"
    | "IMAGE"
    | "AUDIO"
    | "VIDEO"
    | "DOCUMENT"
    | "CONTACT"
    | "LOCATION"
    | "STICKER"
    | "REACTION"
    | "UNKNOWN";
  status: MetaWhatsappMessageStatus;
  historical: boolean;
  textBody: string | null;
  providerMediaId: string | null;
  mediaFilename: string | null;
  mediaMimeType: string | null;
  occurredAt: Date;
};

export type MetaWhatsappStatusEvent = {
  providerMessageId: string;
  status: Exclude<MetaWhatsappMessageStatus, "RECEIVED">;
};

export type MetaWhatsappContactEvent = {
  providerBusinessAccountId: string;
  providerPhoneNumberId: string;
  providerContactId: string;
  fullName: string | null;
  username: string | null;
  phoneNumber: string | null;
  action: "ADD" | "REMOVE";
  occurredAt: Date;
};

export type MetaWhatsappHistorySyncEvent = {
  providerPhoneNumberId: string;
  status: "IN_PROGRESS" | "COMPLETED" | "DECLINED" | "FAILED";
  progress: number;
};

export type MetaWhatsappChannelEvent = {
  providerBusinessAccountId: string;
  status: "ACTIVE" | "DISCONNECTED";
};

const mediaSchema = z
  .object({
    id: z.string().max(300).optional(),
    mime_type: z.string().max(160).optional(),
    caption: z.string().max(65_536).optional(),
  })
  .passthrough();

const providerMessageSchema = z
  .object({
    id: z.string().min(1).max(300),
    timestamp: z.string().regex(/^\d{1,10}$/),
    type: z.string().min(1).max(80),
    from: z.string().max(160).optional(),
    from_user_id: z.string().max(160).optional(),
    to: z.string().max(160).optional(),
    to_user_id: z.string().max(160).optional(),
    text: z
      .object({ body: z.string().max(65_536).optional() })
      .passthrough()
      .optional(),
    image: mediaSchema.optional(),
    audio: mediaSchema.optional(),
    video: mediaSchema.optional(),
    document: mediaSchema
      .extend({ filename: z.string().max(255).optional() })
      .optional(),
    sticker: mediaSchema.optional(),
    reaction: z
      .object({ emoji: z.string().max(32).optional() })
      .passthrough()
      .optional(),
    location: z
      .object({
        name: z.string().max(255).optional(),
        address: z.string().max(500).optional(),
      })
      .passthrough()
      .optional(),
    history_context: z
      .object({ status: z.string().min(1).max(40).optional() })
      .passthrough()
      .optional(),
  })
  .passthrough();

const providerContactSchema = z
  .object({
    wa_id: z.string().max(160).optional(),
    user_id: z.string().max(160).optional(),
    profile: z
      .object({
        name: z.string().max(160).optional(),
        username: z.string().max(160).optional(),
      })
      .passthrough()
      .optional(),
  })
  .passthrough();

const historyThreadSchema = z
  .object({
    id: z.string().max(160).optional(),
    context: z
      .object({
        wa_id: z.string().max(160).optional(),
        user_id: z.string().max(160).optional(),
        username: z.string().max(160).optional(),
      })
      .passthrough()
      .optional(),
    messages: z.array(providerMessageSchema).default([]),
  })
  .passthrough();

const webhookPayloadSchema = z
  .object({
    object: z.literal("whatsapp_business_account"),
    entry: z.array(
      z
        .object({
          id: z.string().min(1).max(120),
          changes: z.array(
            z
              .object({
                field: z.string().min(1).max(80),
                value: z
                  .object({
                    metadata: z
                      .object({
                        phone_number_id: z.string().min(1).max(120),
                        display_phone_number: z.string().max(32).optional(),
                      })
                      .passthrough()
                      .optional(),
                    contacts: z.array(providerContactSchema).optional(),
                    messages: z.array(providerMessageSchema).optional(),
                    message_echoes: z.array(providerMessageSchema).optional(),
                    statuses: z
                      .array(
                        z
                          .object({
                            id: z.string().min(1).max(300),
                            status: z.string().min(1).max(40),
                          })
                          .passthrough(),
                      )
                      .optional(),
                    history: z
                      .array(
                        z
                          .object({
                            metadata: z
                              .object({
                                phase: z.number().int().min(0).max(2),
                                chunk_order: z.number().int().min(0),
                                progress: z.number().int().min(0).max(100),
                              })
                              .passthrough()
                              .optional(),
                            threads: z.array(historyThreadSchema).optional(),
                            errors: z
                              .array(
                                z
                                  .object({ code: z.number().int() })
                                  .passthrough(),
                              )
                              .optional(),
                          })
                          .passthrough(),
                      )
                      .optional(),
                    state_sync: z
                      .array(
                        z
                          .object({
                            type: z.literal("contact"),
                            action: z.enum(["add", "remove"]),
                            contact: z
                              .object({
                                full_name: z.string().max(160).optional(),
                                first_name: z.string().max(160).optional(),
                                phone_number: z.string().max(32).optional(),
                                user_id: z.string().max(160).optional(),
                                username: z.string().max(160).optional(),
                              })
                              .passthrough(),
                            metadata: z
                              .object({
                                timestamp: z.string().regex(/^\d{1,10}$/),
                              })
                              .passthrough(),
                          })
                          .passthrough(),
                      )
                      .optional(),
                    event: z.string().max(80).optional(),
                    waba_info: z
                      .object({ waba_id: z.string().min(1).max(120) })
                      .passthrough()
                      .optional(),
                  })
                  .passthrough(),
              })
              .passthrough(),
          ),
        })
        .passthrough(),
    ),
  })
  .passthrough();

export function verifyMetaWebhookSignature(input: {
  appSecret: string;
  rawBody: Buffer;
  signature: string | undefined;
}) {
  const candidate = input.signature?.trim().toLowerCase();

  if (!candidate?.match(/^sha256=[a-f0-9]{64}$/)) return false;

  const expected = `sha256=${createHmac("sha256", input.appSecret)
    .update(input.rawBody)
    .digest("hex")}`;

  return safeStringEqual(candidate, expected);
}

export function verifyMetaWebhookToken(candidate: string, expected: string) {
  return safeStringEqual(candidate, expected);
}

export function parseMetaWhatsappWebhook(payload: unknown) {
  const parsed = webhookPayloadSchema.parse(payload);
  const messages: MetaWhatsappMessageEvent[] = [];
  const statuses: MetaWhatsappStatusEvent[] = [];
  const contacts: MetaWhatsappContactEvent[] = [];
  const historySyncs: MetaWhatsappHistorySyncEvent[] = [];
  const channelEvents: MetaWhatsappChannelEvent[] = [];

  for (const entry of parsed.entry) {
    for (const change of entry.changes) {
      const value = change.value;

      if (change.field === "account_update") {
        const status = channelStatus(value.event);
        const providerBusinessAccountId = value.waba_info?.waba_id ?? entry.id;
        if (status) channelEvents.push({ providerBusinessAccountId, status });
        continue;
      }

      const metadata = value.metadata;
      if (!metadata) continue;

      if (change.field === "smb_app_state_sync") {
        for (const state of value.state_sync ?? []) {
          const providerContactId =
            state.contact.user_id ?? state.contact.phone_number;
          if (!providerContactId) continue;

          contacts.push({
            providerBusinessAccountId: entry.id,
            providerPhoneNumberId: metadata.phone_number_id,
            providerContactId,
            fullName:
              state.contact.full_name?.trim() ||
              state.contact.first_name?.trim() ||
              null,
            username: state.contact.username?.trim() || null,
            phoneNumber: phoneOrNull(state.contact.phone_number),
            action: state.action === "remove" ? "REMOVE" : "ADD",
            occurredAt: timestampDate(state.metadata.timestamp),
          });
        }
        continue;
      }

      if (change.field === "history") {
        for (const history of value.history ?? []) {
          const declined = history.errors?.some(
            (error) => error.code === 2_593_109,
          );

          if (history.errors?.length) {
            historySyncs.push({
              providerPhoneNumberId: metadata.phone_number_id,
              status: declined ? "DECLINED" : "FAILED",
              progress: 0,
            });
          } else if (history.metadata) {
            historySyncs.push({
              providerPhoneNumberId: metadata.phone_number_id,
              status:
                history.metadata.progress === 100
                  ? "COMPLETED"
                  : "IN_PROGRESS",
              progress: history.metadata.progress,
            });
          }

          for (const thread of history.threads ?? []) {
            const providerContactId =
              thread.context?.user_id ?? thread.context?.wa_id ?? thread.id;
            if (!providerContactId) continue;

            for (const message of thread.messages) {
              messages.push(
                normalizeMessage({
                  providerBusinessAccountId: entry.id,
                  providerPhoneNumberId: metadata.phone_number_id,
                  businessPhoneNumber: metadata.display_phone_number,
                  message,
                  providerContactId,
                  contactName: thread.context?.username,
                  contactPhone: thread.context?.wa_id ?? thread.id,
                  history: true,
                }),
              );
            }
          }
        }

        for (const message of value.messages ?? []) {
          const outbound = samePhone(
            message.from,
            metadata.display_phone_number,
          );
          const providerContactId = outbound
            ? (message.to_user_id ?? message.to)
            : (message.from_user_id ?? message.from);
          if (!providerContactId) continue;

          messages.push(
            normalizeMessage({
              providerBusinessAccountId: entry.id,
              providerPhoneNumberId: metadata.phone_number_id,
              businessPhoneNumber: metadata.display_phone_number,
              message,
              providerContactId,
              contactPhone: outbound ? message.to : message.from,
              history: true,
            }),
          );
        }
        continue;
      }

      if (!["messages", "smb_message_echoes"].includes(change.field)) {
        continue;
      }

      const outbound = change.field === "smb_message_echoes";
      const providerContacts = new Map(
        (value.contacts ?? []).flatMap((contact) =>
          [contact.wa_id, contact.user_id].flatMap((id) =>
            id ? [[id, contact] as const] : [],
          ),
        ),
      );
      const providerMessages = outbound
        ? (value.message_echoes ?? [])
        : (value.messages ?? []);

      for (const message of providerMessages) {
        const providerContactId = outbound
          ? (message.to_user_id ?? message.to)
          : (message.from_user_id ?? message.from);
        if (!providerContactId) continue;

        const contact = providerContacts.get(providerContactId);
        messages.push(
          normalizeMessage({
            providerBusinessAccountId: entry.id,
            providerPhoneNumberId: metadata.phone_number_id,
            businessPhoneNumber: metadata.display_phone_number,
            message,
            providerContactId,
            contactName: contact?.profile?.name ?? contact?.profile?.username,
            contactPhone: contact?.wa_id,
            forceDirection: outbound ? "OUTBOUND" : "INBOUND",
          }),
        );
      }

      for (const statusEvent of value.statuses ?? []) {
        const status = normalizeMessageStatus(statusEvent.status);
        if (status && status !== "RECEIVED") {
          statuses.push({ providerMessageId: statusEvent.id, status });
        }
      }
    }
  }

  return { messages, statuses, contacts, historySyncs, channelEvents };
}

function normalizeMessage(input: {
  providerBusinessAccountId: string;
  providerPhoneNumberId: string;
  businessPhoneNumber?: string;
  message: z.infer<typeof providerMessageSchema>;
  providerContactId: string;
  contactName?: string;
  contactPhone?: string;
  forceDirection?: "INBOUND" | "OUTBOUND";
  history?: boolean;
}): MetaWhatsappMessageEvent {
  const media = messageMedia(input.message);
  const direction =
    input.forceDirection ??
    (samePhone(input.message.from, input.businessPhoneNumber)
      ? "OUTBOUND"
      : "INBOUND");

  return {
    providerBusinessAccountId: input.providerBusinessAccountId,
    providerPhoneNumberId: input.providerPhoneNumberId,
    providerMessageId: input.message.id,
    providerContactId: input.providerContactId,
    contactName: input.contactName?.trim() || null,
    contactPhone: phoneOrNull(input.contactPhone),
    direction,
    messageType: normalizeMessageType(input.message.type),
    status:
      direction === "INBOUND"
        ? "RECEIVED"
        : input.history
          ? normalizeHistoryStatus(input.message.history_context?.status)
          : "SENT",
    historical: Boolean(input.history),
    textBody: messageText(input.message),
    providerMediaId: media?.id?.trim() || null,
    mediaFilename: input.message.document?.filename?.trim() || null,
    mediaMimeType: media?.mime_type?.trim() || null,
    occurredAt: timestampDate(input.message.timestamp),
  };
}

function messageMedia(message: z.infer<typeof providerMessageSchema>) {
  return (
    message.image ?? message.audio ?? message.video ?? message.document ?? message.sticker
  );
}

function messageText(message: z.infer<typeof providerMessageSchema>) {
  return (
    message.text?.body ??
    message.image?.caption ??
    message.video?.caption ??
    message.document?.caption ??
    message.location?.name ??
    message.location?.address ??
    message.reaction?.emoji ??
    null
  );
}

function normalizeMessageType(
  value: string,
): MetaWhatsappMessageEvent["messageType"] {
  const types: Record<string, MetaWhatsappMessageEvent["messageType"]> = {
    text: "TEXT",
    image: "IMAGE",
    audio: "AUDIO",
    video: "VIDEO",
    document: "DOCUMENT",
    contacts: "CONTACT",
    location: "LOCATION",
    sticker: "STICKER",
    reaction: "REACTION",
  };
  return types[value.toLowerCase()] ?? "UNKNOWN";
}

function normalizeMessageStatus(value: string) {
  const statuses: Record<string, MetaWhatsappMessageStatus> = {
    sent: "SENT",
    pending: "SENT",
    delivered: "DELIVERED",
    read: "READ",
    played: "READ",
    failed: "FAILED",
    error: "FAILED",
  };
  return statuses[value.toLowerCase()];
}

function normalizeHistoryStatus(value: string | undefined) {
  return value ? (normalizeMessageStatus(value) ?? "SENT") : "SENT";
}

function channelStatus(value: string | undefined) {
  if (["PARTNER_REMOVED", "ACCOUNT_OFFBOARDED"].includes(value ?? "")) {
    return "DISCONNECTED" as const;
  }
  if (value === "ACCOUNT_RECONNECTED") return "ACTIVE" as const;
  return undefined;
}

function timestampDate(value: string) {
  return new Date(Number(value) * 1_000);
}

function phoneOrNull(value: string | null | undefined) {
  const phone = value?.replace(/\D/g, "") ?? "";
  return phone.length >= 8 && phone.length <= 15 ? phone : null;
}

function samePhone(left: string | undefined, right: string | undefined) {
  const leftDigits = left?.replace(/\D/g, "");
  const rightDigits = right?.replace(/\D/g, "");
  return Boolean(leftDigits && rightDigits && leftDigits === rightDigits);
}

function safeStringEqual(left: string, right: string) {
  const leftBuffer = Buffer.from(left);
  const rightBuffer = Buffer.from(right);
  return (
    leftBuffer.length === rightBuffer.length &&
    timingSafeEqual(leftBuffer, rightBuffer)
  );
}
