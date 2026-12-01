import { db } from "../../database/knex.js";
import type { Knex } from "knex";
import type {
  MetaWhatsappChannelEvent,
  MetaWhatsappContactEvent,
  MetaWhatsappHistorySyncEvent,
  MetaWhatsappMessageEvent,
  MetaWhatsappStatusEvent,
} from "../../integrations/whatsapp/meta-whatsapp-webhook.js";

export type WhatsappChannel = {
  id: string;
  phoneNumber: string;
  displayName: string;
  assignedUserId: string | null;
  assignedUserName: string | null;
  providerPhoneNumberId: string | null;
  providerBusinessAccountId: string | null;
  status: "PENDING" | "CONNECTING" | "ACTIVE" | "DISCONNECTED";
  contactsSyncRequestId: string | null;
  historySyncRequestId: string | null;
  historySyncStatus:
    | "NOT_STARTED"
    | "IN_PROGRESS"
    | "COMPLETED"
    | "DECLINED"
    | "FAILED";
  historySyncProgress: number;
  historySyncStartedAt: Date | null;
  historySyncCompletedAt: Date | null;
  connectedAt: Date | null;
  lastWebhookAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
};

export type WhatsappConversation = {
  id: string;
  channelId: string;
  channelDisplayName: string;
  channelPhoneNumber: string;
  channelAssignedUserId: string | null;
  channelAssignedUserName: string | null;
  clientId: string | null;
  clientName: string | null;
  assignedToUserId: string | null;
  assignedToUserName: string | null;
  contactName: string | null;
  contactPhone: string | null;
  status: "OPEN" | "CLOSED";
  lastMessagePreview: string | null;
  lastMessageAt: Date;
  lastCustomerMessageAt: Date | null;
  unreadCount: number;
};

export type WhatsappMessage = {
  id: string;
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
  status: "RECEIVED" | "SENT" | "DELIVERED" | "READ" | "FAILED";
  textBody: string | null;
  mediaFilename: string | null;
  mediaMimeType: string | null;
  sentByUserId: string | null;
  sentByUserName: string | null;
  occurredAt: Date;
};

export type TimelineCursor = {
  beforeAt: Date;
  beforeId: string;
};

export async function listWhatsappChannels(filters: {
  branchId: string;
}): Promise<WhatsappChannel[]> {
  return db("whatsapp_channels")
    .leftJoin("users", "users.id", "whatsapp_channels.assigned_user_id")
    .select<WhatsappChannel[]>([
      "whatsapp_channels.id",
      "whatsapp_channels.phone_number as phoneNumber",
      "whatsapp_channels.display_name as displayName",
      "whatsapp_channels.assigned_user_id as assignedUserId",
      "users.name as assignedUserName",
      "whatsapp_channels.provider_phone_number_id as providerPhoneNumberId",
      "whatsapp_channels.provider_business_account_id as providerBusinessAccountId",
      "whatsapp_channels.status",
      "whatsapp_channels.contacts_sync_request_id as contactsSyncRequestId",
      "whatsapp_channels.history_sync_request_id as historySyncRequestId",
      "whatsapp_channels.history_sync_status as historySyncStatus",
      "whatsapp_channels.history_sync_progress as historySyncProgress",
      "whatsapp_channels.history_sync_started_at as historySyncStartedAt",
      "whatsapp_channels.history_sync_completed_at as historySyncCompletedAt",
      "whatsapp_channels.connected_at as connectedAt",
      "whatsapp_channels.last_webhook_at as lastWebhookAt",
      "whatsapp_channels.created_at as createdAt",
      "whatsapp_channels.updated_at as updatedAt",
    ])
    .where("whatsapp_channels.branch_id", filters.branchId)
    .orderBy("whatsapp_channels.display_name", "asc");
}

export async function listWhatsappConversations(filters: {
  branchId: string;
  channelId?: string;
  status?: WhatsappConversation["status"];
  search?: string;
  cursor?: TimelineCursor;
  limit: number;
}) {
  const rows = await db("whatsapp_conversations")
    .join(
      "whatsapp_channels",
      "whatsapp_channels.id",
      "whatsapp_conversations.channel_id",
    )
    .leftJoin("clients", "clients.id", "whatsapp_conversations.client_id")
    .leftJoin(
      { assigned_users: "users" },
      "assigned_users.id",
      "whatsapp_conversations.assigned_to_user_id",
    )
    .leftJoin(
      { channel_users: "users" },
      "channel_users.id",
      "whatsapp_channels.assigned_user_id",
    )
    .select<WhatsappConversation[]>([
      "whatsapp_conversations.id",
      "whatsapp_conversations.channel_id as channelId",
      "whatsapp_channels.display_name as channelDisplayName",
      "whatsapp_channels.phone_number as channelPhoneNumber",
      "whatsapp_channels.assigned_user_id as channelAssignedUserId",
      "channel_users.name as channelAssignedUserName",
      "whatsapp_conversations.client_id as clientId",
      "clients.name as clientName",
      "whatsapp_conversations.assigned_to_user_id as assignedToUserId",
      "assigned_users.name as assignedToUserName",
      "whatsapp_conversations.contact_name as contactName",
      "whatsapp_conversations.contact_phone as contactPhone",
      "whatsapp_conversations.status",
      "whatsapp_conversations.last_message_preview as lastMessagePreview",
      "whatsapp_conversations.last_message_at as lastMessageAt",
      "whatsapp_conversations.last_customer_message_at as lastCustomerMessageAt",
      "whatsapp_conversations.unread_count as unreadCount",
    ])
    .where("whatsapp_channels.branch_id", filters.branchId)
    .modify((query) => {
      if (filters.channelId) {
        query.where("whatsapp_conversations.channel_id", filters.channelId);
      }

      if (filters.status) {
        query.where("whatsapp_conversations.status", filters.status);
      }

      if (filters.search) {
        query.where((searchQuery) => {
          searchQuery
            .whereILike(
              "whatsapp_conversations.contact_name",
              `%${filters.search}%`,
            )
            .orWhereILike(
              "whatsapp_conversations.contact_phone",
              `%${filters.search}%`,
            )
            .orWhereILike("clients.name", `%${filters.search}%`);
        });
      }

      if (filters.cursor) {
        query.where((cursorQuery) => {
          cursorQuery
            .where(
              "whatsapp_conversations.last_message_at",
              "<",
              filters.cursor!.beforeAt,
            )
            .orWhere((sameTimeQuery) => {
              sameTimeQuery
                .where(
                  "whatsapp_conversations.last_message_at",
                  filters.cursor!.beforeAt,
                )
                .andWhere(
                  "whatsapp_conversations.id",
                  "<",
                  filters.cursor!.beforeId,
                );
            });
        });
      }
    })
    .orderBy("whatsapp_conversations.last_message_at", "desc")
    .orderBy("whatsapp_conversations.id", "desc")
    .limit(filters.limit + 1);

  const hasMore = rows.length > filters.limit;
  const items = rows.slice(0, filters.limit);
  const lastItem = items.at(-1);

  return {
    items,
    nextCursor:
      hasMore && lastItem
        ? {
            beforeAt: lastItem.lastMessageAt,
            beforeId: lastItem.id,
          }
        : null,
  };
}

export async function createWhatsappChannel(input: {
  branchId: string;
  phoneNumber: string;
  displayName: string;
}) {
  const [channel] = await db("whatsapp_channels")
    .insert({
      branch_id: input.branchId,
      phone_number: input.phoneNumber,
      display_name: input.displayName,
      status: "PENDING",
    })
    .returning("id");

  return channel?.id
    ? findWhatsappChannelById(input.branchId, channel.id)
    : undefined;
}

export async function beginWhatsappChannelConnection(input: {
  branchId: string;
  channelId: string;
  providerPhoneNumberId: string;
  providerBusinessAccountId: string;
}) {
  const [channel] = await db("whatsapp_channels")
    .where("id", input.channelId)
    .where("branch_id", input.branchId)
    .update({
      provider_phone_number_id: input.providerPhoneNumberId,
      provider_business_account_id: input.providerBusinessAccountId,
      status: "CONNECTING",
      updated_at: db.fn.now(),
    })
    .returning("id");

  return channel?.id
    ? findWhatsappChannelById(input.branchId, channel.id)
    : undefined;
}

export async function completeWhatsappChannelConnection(input: {
  branchId: string;
  channelId: string;
  contactsSyncRequestId?: string;
  historySyncRequestId?: string;
  historySyncStarted: boolean;
}) {
  const changes: Record<string, unknown> = {
    status: "ACTIVE",
    connected_at: db.fn.now(),
    updated_at: db.fn.now(),
  };

  if (input.contactsSyncRequestId) {
    changes.contacts_sync_request_id = input.contactsSyncRequestId;
  }
  if (input.historySyncRequestId) {
    changes.history_sync_request_id = input.historySyncRequestId;
  }
  if (input.historySyncStarted) {
    changes.history_sync_status = "IN_PROGRESS";
    changes.history_sync_progress = 0;
    changes.history_sync_started_at = db.fn.now();
    changes.history_sync_completed_at = null;
  }

  const [channel] = await db("whatsapp_channels")
    .where("id", input.channelId)
    .where("branch_id", input.branchId)
    .update(changes)
    .returning("id");

  return channel?.id
    ? findWhatsappChannelById(input.branchId, channel.id)
    : undefined;
}

export async function failWhatsappChannelConnection(input: {
  branchId: string;
  channelId: string;
  contactsSyncRequestId?: string;
  historySyncRequestId?: string;
  historySyncStarted: boolean;
  historySyncFailed: boolean;
}) {
  const changes: Record<string, unknown> = {
    status: "PENDING",
    updated_at: db.fn.now(),
  };

  if (input.contactsSyncRequestId) {
    changes.contacts_sync_request_id = input.contactsSyncRequestId;
  }
  if (input.historySyncRequestId) {
    changes.history_sync_request_id = input.historySyncRequestId;
  }
  if (input.historySyncStarted) {
    changes.history_sync_status = "IN_PROGRESS";
    changes.history_sync_progress = 0;
    changes.history_sync_started_at = db.fn.now();
    changes.history_sync_completed_at = null;
  } else if (input.historySyncFailed) {
    changes.history_sync_status = "FAILED";
  }

  await db("whatsapp_channels")
    .where("id", input.channelId)
    .where("branch_id", input.branchId)
    .update(changes);
}

export async function ingestMetaWhatsappWebhook(input: {
  messages: MetaWhatsappMessageEvent[];
  statuses: MetaWhatsappStatusEvent[];
  contacts: MetaWhatsappContactEvent[];
  historySyncs: MetaWhatsappHistorySyncEvent[];
  channelEvents: MetaWhatsappChannelEvent[];
}) {
  const phoneNumberIds = [
    ...new Set([
      ...input.messages.map((message) => message.providerPhoneNumberId),
      ...input.contacts.map((contact) => contact.providerPhoneNumberId),
      ...input.historySyncs.map((sync) => sync.providerPhoneNumberId),
    ]),
  ];
  const channels = phoneNumberIds.length
    ? await db("whatsapp_channels")
        .select<
          Array<{
            id: string;
            providerPhoneNumberId: string;
            providerBusinessAccountId: string;
          }>
        >([
          "id",
          "provider_phone_number_id as providerPhoneNumberId",
          "provider_business_account_id as providerBusinessAccountId",
        ])
        .whereIn("provider_phone_number_id", phoneNumberIds)
        .whereIn("status", ["PENDING", "CONNECTING", "ACTIVE"])
    : [];
  const channelByPhoneNumberId = new Map(
    channels.map((channel) => [channel.providerPhoneNumberId, channel.id]),
  );
  const acceptedMessages = input.messages.filter((message) =>
    channelByPhoneNumberId.has(message.providerPhoneNumberId),
  );

  await db.transaction(async (transaction) => {
    await upsertWhatsappContacts(transaction, input.contacts, channelByPhoneNumberId);
    await insertWhatsappMessages(transaction, acceptedMessages, channelByPhoneNumberId);
    await updateMessageStatuses(transaction, input.statuses);
    await updateHistorySyncs(transaction, input.historySyncs);
    await updateChannelEvents(transaction, input.channelEvents);

    if (channels.length) {
      await transaction("whatsapp_channels")
        .whereIn(
          "id",
          channels.map((channel) => channel.id),
        )
        .update({
          last_webhook_at: transaction.fn.now(),
          updated_at: transaction.fn.now(),
        });
    }
  });

  return {
    acceptedMessages: acceptedMessages.length,
    ignoredMessages: input.messages.length - acceptedMessages.length,
  };
}

export async function findWhatsappChannelById(
  branchId: string,
  channelId: string,
) {
  const channels = await listWhatsappChannels({ branchId });

  return channels.find((channel) => channel.id === channelId);
}

async function upsertWhatsappContacts(
  transaction: Knex.Transaction,
  contacts: MetaWhatsappContactEvent[],
  channelByPhoneNumberId: Map<string, string>,
) {
  const accepted = contacts.flatMap((contact) => {
    const channelId = channelByPhoneNumberId.get(contact.providerPhoneNumberId);
    return channelId ? [{ ...contact, channelId }] : [];
  });

  for (const group of chunks(accepted, 500)) {
    await transaction("whatsapp_contacts")
      .insert(
        group.map((contact) => ({
          channel_id: contact.channelId,
          provider_contact_id: contact.providerContactId,
          full_name: contact.action === "ADD" ? contact.fullName : null,
          username: contact.action === "ADD" ? contact.username : null,
          phone_number: contact.phoneNumber,
          removed_at: contact.action === "REMOVE" ? contact.occurredAt : null,
          updated_at: transaction.fn.now(),
        })),
      )
      .onConflict(["channel_id", "provider_contact_id"])
      .merge([
        "full_name",
        "username",
        "phone_number",
        "removed_at",
        "updated_at",
      ]);
  }

  for (const group of chunks(
    accepted.filter((contact) => contact.action === "ADD"),
    250,
  )) {
    const bindings = group.flatMap((contact) => [
      contact.channelId,
      contact.providerContactId,
      contact.fullName ?? contact.username,
      contact.phoneNumber,
    ]);
    const values = group.map(() => "(?, ?, ?, ?)").join(", ");

    await transaction.raw(
      `
        update whatsapp_conversations as conversation
        set contact_name = coalesce(contact_data.contact_name, conversation.contact_name),
            contact_phone = coalesce(contact_data.contact_phone, conversation.contact_phone),
            updated_at = now()
        from (values ${values}) as contact_data(
          channel_id,
          provider_contact_id,
          contact_name,
          contact_phone
        )
        where conversation.channel_id = contact_data.channel_id::uuid
          and conversation.provider_contact_id = contact_data.provider_contact_id
      `,
      bindings,
    );
  }
}

async function insertWhatsappMessages(
  transaction: Knex.Transaction,
  messages: MetaWhatsappMessageEvent[],
  channelByPhoneNumberId: Map<string, string>,
) {
  if (!messages.length) return;

  const normalized = messages.flatMap((message) => {
    const channelId = channelByPhoneNumberId.get(message.providerPhoneNumberId);
    return channelId ? [{ ...message, channelId }] : [];
  });
  const channelIds = [...new Set(normalized.map((message) => message.channelId))];
  const contactIds = [
    ...new Set(normalized.map((message) => message.providerContactId)),
  ];
  const savedContacts = await transaction("whatsapp_contacts")
    .select<
      Array<{
        channelId: string;
        providerContactId: string;
        fullName: string | null;
        username: string | null;
        phoneNumber: string | null;
      }>
    >([
      "channel_id as channelId",
      "provider_contact_id as providerContactId",
      "full_name as fullName",
      "username",
      "phone_number as phoneNumber",
    ])
    .whereIn("channel_id", channelIds)
    .whereIn("provider_contact_id", contactIds)
    .whereNull("removed_at");
  const contactByKey = new Map(
    savedContacts.map((contact) => [
      contactKey(contact.channelId, contact.providerContactId),
      contact,
    ]),
  );
  const latestByContact = new Map<string, (typeof normalized)[number]>();

  for (const message of normalized) {
    const key = contactKey(message.channelId, message.providerContactId);
    const current = latestByContact.get(key);
    if (!current || current.occurredAt <= message.occurredAt) {
      latestByContact.set(key, message);
    }
  }

  for (const group of chunks([...latestByContact.values()], 500)) {
    await transaction("whatsapp_conversations")
      .insert(
        group.map((message) => {
          const contact = contactByKey.get(
            contactKey(message.channelId, message.providerContactId),
          );
          return {
            channel_id: message.channelId,
            provider_contact_id: message.providerContactId,
            contact_name:
              contact?.fullName ?? contact?.username ?? message.contactName,
            contact_phone: contact?.phoneNumber ?? message.contactPhone,
            status: "OPEN",
            last_message_preview: messagePreview(message),
            last_message_at: message.occurredAt,
            last_customer_message_at:
              message.direction === "INBOUND" ? message.occurredAt : null,
            unread_count: 0,
          };
        }),
      )
      .onConflict(["channel_id", "provider_contact_id"])
      .ignore();
  }

  const conversations = await transaction("whatsapp_conversations")
    .select<
      Array<{ id: string; channelId: string; providerContactId: string }>
    >([
      "id",
      "channel_id as channelId",
      "provider_contact_id as providerContactId",
    ])
    .whereIn("channel_id", channelIds)
    .whereIn("provider_contact_id", contactIds);
  const conversationByKey = new Map(
    conversations.map((conversation) => [
      contactKey(conversation.channelId, conversation.providerContactId),
      conversation.id,
    ]),
  );
  const messageByProviderId = new Map(
    normalized.map((message) => [message.providerMessageId, message]),
  );
  const insertedProviderIds = new Set<string>();

  for (const group of chunks([...messageByProviderId.values()], 500)) {
    const inserted = await transaction("whatsapp_messages")
      .insert(
        group.map((message) => ({
          conversation_id: conversationByKey.get(
            contactKey(message.channelId, message.providerContactId),
          ),
          provider_message_id: message.providerMessageId,
          direction: message.direction,
          message_type: message.messageType,
          status: message.status,
          text_body: message.textBody,
          provider_media_id: message.providerMediaId,
          media_filename: message.mediaFilename,
          media_mime_type: message.mediaMimeType,
          occurred_at: message.occurredAt,
        })),
      )
      .onConflict("provider_message_id")
      .ignore()
      .returning<Array<{ providerMessageId: string }>>(
        "provider_message_id as providerMessageId",
      );

    for (const row of inserted) insertedProviderIds.add(row.providerMessageId);
  }

  const updates = aggregateConversationUpdates(
    [...insertedProviderIds].flatMap((id) => {
      const message = messageByProviderId.get(id);
      const conversationId = message
        ? conversationByKey.get(
            contactKey(message.channelId, message.providerContactId),
          )
        : undefined;
      return message && conversationId ? [{ ...message, conversationId }] : [];
    }),
  );

  for (const group of chunks(updates, 250)) {
    const bindings = group.flatMap((update) => [
      update.conversationId,
      update.contactName,
      update.contactPhone,
      update.lastMessagePreview,
      update.lastMessageAt,
      update.lastCustomerMessageAt,
      update.unreadIncrement,
    ]);
    const values = group.map(() => "(?, ?, ?, ?, ?, ?, ?)").join(", ");

    await transaction.raw(
      `
        update whatsapp_conversations as conversation
        set contact_name = coalesce(conversation.contact_name, update_data.contact_name),
            contact_phone = coalesce(conversation.contact_phone, update_data.contact_phone),
            last_message_preview = case
              when conversation.last_message_at <= update_data.last_message_at::timestamptz
                then update_data.last_message_preview
              else conversation.last_message_preview
            end,
            last_message_at = greatest(
              conversation.last_message_at,
              update_data.last_message_at::timestamptz
            ),
            last_customer_message_at = case
              when update_data.last_customer_message_at::timestamptz is null
                then conversation.last_customer_message_at
              else greatest(
                coalesce(
                  conversation.last_customer_message_at,
                  update_data.last_customer_message_at::timestamptz
                ),
                update_data.last_customer_message_at::timestamptz
              )
            end,
            unread_count = conversation.unread_count + update_data.unread_increment::integer,
            updated_at = now()
        from (values ${values}) as update_data(
          conversation_id,
          contact_name,
          contact_phone,
          last_message_preview,
          last_message_at,
          last_customer_message_at,
          unread_increment
        )
        where conversation.id = update_data.conversation_id::uuid
      `,
      bindings,
    );
  }
}

function aggregateConversationUpdates(
  messages: Array<
    MetaWhatsappMessageEvent & { channelId: string; conversationId: string }
  >,
) {
  const updates = new Map<
    string,
    {
      conversationId: string;
      contactName: string | null;
      contactPhone: string | null;
      lastMessagePreview: string;
      lastMessageAt: Date;
      lastCustomerMessageAt: Date | null;
      unreadIncrement: number;
    }
  >();

  for (const message of messages) {
    const current = updates.get(message.conversationId);
    const isLatest = !current || current.lastMessageAt <= message.occurredAt;
    updates.set(message.conversationId, {
      conversationId: message.conversationId,
      contactName: message.contactName ?? current?.contactName ?? null,
      contactPhone: message.contactPhone ?? current?.contactPhone ?? null,
      lastMessagePreview: isLatest
        ? messagePreview(message)
        : current.lastMessagePreview,
      lastMessageAt: isLatest ? message.occurredAt : current.lastMessageAt,
      lastCustomerMessageAt:
        message.direction === "INBOUND" &&
        (!current?.lastCustomerMessageAt ||
          current.lastCustomerMessageAt <= message.occurredAt)
          ? message.occurredAt
          : (current?.lastCustomerMessageAt ?? null),
      unreadIncrement:
        (current?.unreadIncrement ?? 0) +
        (message.direction === "INBOUND" && !message.historical ? 1 : 0),
    });
  }

  return [...updates.values()];
}

async function updateMessageStatuses(
  transaction: Knex.Transaction,
  statuses: MetaWhatsappStatusEvent[],
) {
  const previousStatuses: Record<MetaWhatsappStatusEvent["status"], string[]> = {
    SENT: ["SENT"],
    DELIVERED: ["SENT"],
    READ: ["SENT", "DELIVERED"],
    FAILED: ["SENT"],
  };

  for (const status of ["SENT", "DELIVERED", "READ", "FAILED"] as const) {
    const providerMessageIds = statuses
      .filter((event) => event.status === status)
      .map((event) => event.providerMessageId);
    if (!providerMessageIds.length) continue;

    await transaction("whatsapp_messages")
      .whereIn("provider_message_id", providerMessageIds)
      .whereIn("status", previousStatuses[status])
      .update({ status });
  }
}

async function updateHistorySyncs(
  transaction: Knex.Transaction,
  syncs: MetaWhatsappHistorySyncEvent[],
) {
  for (const sync of syncs) {
    const changes: Record<string, unknown> = {
      history_sync_status: transaction.raw(
        "case when history_sync_status = 'COMPLETED' then history_sync_status else ? end",
        [sync.status],
      ),
      history_sync_progress: transaction.raw(
        "greatest(history_sync_progress, ?)",
        [sync.progress],
      ),
      updated_at: transaction.fn.now(),
    };

    if (sync.status === "COMPLETED") {
      changes.history_sync_completed_at = transaction.fn.now();
    }

    await transaction("whatsapp_channels")
      .where("provider_phone_number_id", sync.providerPhoneNumberId)
      .update(changes);
  }
}

async function updateChannelEvents(
  transaction: Knex.Transaction,
  events: MetaWhatsappChannelEvent[],
) {
  for (const event of events) {
    await transaction("whatsapp_channels")
      .where("provider_business_account_id", event.providerBusinessAccountId)
      .update({
        status: event.status,
        last_webhook_at: transaction.fn.now(),
        updated_at: transaction.fn.now(),
      });
  }
}

function contactKey(channelId: string, providerContactId: string) {
  return `${channelId}:${providerContactId}`;
}

function chunks<T>(items: T[], size: number) {
  const result: T[][] = [];
  for (let index = 0; index < items.length; index += size) {
    result.push(items.slice(index, index + size));
  }
  return result;
}

function messagePreview(message: MetaWhatsappMessageEvent) {
  const labels: Record<MetaWhatsappMessageEvent["messageType"], string> = {
    TEXT: "Mensagem",
    IMAGE: "Imagem",
    AUDIO: "Áudio",
    VIDEO: "Vídeo",
    DOCUMENT: "Documento",
    CONTACT: "Contato",
    LOCATION: "Localização",
    STICKER: "Figurinha",
    REACTION: "Reação",
    UNKNOWN: "Mensagem não suportada",
  };

  return message.textBody?.trim().slice(0, 500) || labels[message.messageType];
}

export async function listWhatsappMessages(filters: {
  branchId: string;
  conversationId: string;
  cursor?: TimelineCursor;
  limit: number;
}) {
  const conversation = await db("whatsapp_conversations")
    .join(
      "whatsapp_channels",
      "whatsapp_channels.id",
      "whatsapp_conversations.channel_id",
    )
    .where("whatsapp_conversations.id", filters.conversationId)
    .where("whatsapp_channels.branch_id", filters.branchId)
    .first("whatsapp_conversations.id");

  if (!conversation) {
    return undefined;
  }

  const rows = await db("whatsapp_messages")
    .leftJoin("users", "users.id", "whatsapp_messages.sent_by_user_id")
    .select<WhatsappMessage[]>([
      "whatsapp_messages.id",
      "whatsapp_messages.direction",
      "whatsapp_messages.message_type as messageType",
      "whatsapp_messages.status",
      "whatsapp_messages.text_body as textBody",
      "whatsapp_messages.media_filename as mediaFilename",
      "whatsapp_messages.media_mime_type as mediaMimeType",
      "whatsapp_messages.sent_by_user_id as sentByUserId",
      "users.name as sentByUserName",
      "whatsapp_messages.occurred_at as occurredAt",
    ])
    .where("whatsapp_messages.conversation_id", filters.conversationId)
    .modify((query) => {
      if (!filters.cursor) {
        return;
      }

      query.where((cursorQuery) => {
        cursorQuery
          .where(
            "whatsapp_messages.occurred_at",
            "<",
            filters.cursor!.beforeAt,
          )
          .orWhere((sameTimeQuery) => {
            sameTimeQuery
              .where("whatsapp_messages.occurred_at", filters.cursor!.beforeAt)
              .andWhere("whatsapp_messages.id", "<", filters.cursor!.beforeId);
          });
      });
    })
    .orderBy("whatsapp_messages.occurred_at", "desc")
    .orderBy("whatsapp_messages.id", "desc")
    .limit(filters.limit + 1);

  const hasMore = rows.length > filters.limit;
  const newestFirst = rows.slice(0, filters.limit);
  const oldestItem = newestFirst.at(-1);

  return {
    items: newestFirst.reverse(),
    nextCursor:
      hasMore && oldestItem
        ? {
            beforeAt: oldestItem.occurredAt,
            beforeId: oldestItem.id,
          }
        : null,
  };
}
