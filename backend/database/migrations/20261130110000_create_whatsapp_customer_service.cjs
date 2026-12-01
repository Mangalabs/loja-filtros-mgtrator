const previousPermissions = [
  "MANAGE_COMMERCIAL_SETTINGS",
  "IMPORT_PURCHASE_INVOICES",
  "MANAGE_STOCK_ADJUSTMENTS",
  "MANAGE_PAYMENT_METHODS",
  "MANAGE_FISCAL_SETTINGS",
  "MANAGE_FISCAL_DOCUMENTS",
  "MANAGE_CASH_REGISTER",
  "VIEW_REPORTS",
];

const currentPermissions = [
  ...previousPermissions,
  "VIEW_WHATSAPP_CHATS",
];

/** @param {import('knex').Knex} knex */
exports.up = async function up(knex) {
  await replacePermissionConstraint(knex, currentPermissions);

  await knex.schema.createTable("whatsapp_channels", (table) => {
    table.uuid("id").primary().defaultTo(knex.raw("gen_random_uuid()"));
    table
      .uuid("branch_id")
      .notNullable()
      .references("id")
      .inTable("branches")
      .onDelete("RESTRICT");
    table
      .uuid("assigned_user_id")
      .nullable()
      .references("id")
      .inTable("users")
      .onDelete("SET NULL");
    table.string("phone_number", 32).notNullable();
    table.string("display_name", 120).notNullable();
    table.string("provider_phone_number_id", 120).nullable();
    table.string("status", 20).notNullable().defaultTo("PENDING");
    table.timestamps(true, true);

    table.unique(["phone_number"], {
      indexName: "whatsapp_channels_phone_number_unique",
    });
    table.index(
      ["branch_id", "status", "display_name"],
      "whatsapp_channels_branch_status_name_index",
    );
    table.index(
      ["assigned_user_id"],
      "whatsapp_channels_assigned_user_index",
    );
    table.check(
      "status in ('PENDING', 'ACTIVE', 'DISCONNECTED')",
      [],
      "whatsapp_channels_status_check",
    );
  });

  await knex.schema.raw(`
    create unique index whatsapp_channels_provider_phone_number_unique
    on whatsapp_channels (provider_phone_number_id)
    where provider_phone_number_id is not null
  `);

  await knex.schema.createTable("whatsapp_conversations", (table) => {
    table.uuid("id").primary().defaultTo(knex.raw("gen_random_uuid()"));
    table
      .uuid("channel_id")
      .notNullable()
      .references("id")
      .inTable("whatsapp_channels")
      .onDelete("CASCADE");
    table
      .uuid("client_id")
      .nullable()
      .references("id")
      .inTable("clients")
      .onDelete("SET NULL");
    table
      .uuid("assigned_to_user_id")
      .nullable()
      .references("id")
      .inTable("users")
      .onDelete("SET NULL");
    table.string("provider_contact_id", 120).notNullable();
    table.string("contact_name", 160).nullable();
    table.string("contact_phone", 32).nullable();
    table.string("status", 20).notNullable().defaultTo("OPEN");
    table.text("last_message_preview").nullable();
    table.timestamp("last_message_at", { useTz: true }).notNullable();
    table.integer("unread_count").notNullable().defaultTo(0);
    table.timestamps(true, true);

    table.unique(["channel_id", "provider_contact_id"], {
      indexName: "whatsapp_conversations_channel_contact_unique",
    });
    table.index(
      ["channel_id", "status", "last_message_at", "id"],
      "whatsapp_conversations_channel_status_last_index",
    );
    table.index(
      ["assigned_to_user_id", "last_message_at"],
      "whatsapp_conversations_assignee_last_index",
    );
    table.index(["client_id"], "whatsapp_conversations_client_index");
    table.check(
      "status in ('OPEN', 'CLOSED')",
      [],
      "whatsapp_conversations_status_check",
    );
    table.check(
      "unread_count >= 0",
      [],
      "whatsapp_conversations_unread_count_check",
    );
  });

  await knex.schema.createTable("whatsapp_messages", (table) => {
    table.uuid("id").primary().defaultTo(knex.raw("gen_random_uuid()"));
    table
      .uuid("conversation_id")
      .notNullable()
      .references("id")
      .inTable("whatsapp_conversations")
      .onDelete("CASCADE");
    table
      .uuid("sent_by_user_id")
      .nullable()
      .references("id")
      .inTable("users")
      .onDelete("SET NULL");
    table.string("provider_message_id", 180).notNullable();
    table.string("direction", 20).notNullable();
    table.string("message_type", 20).notNullable();
    table.string("status", 20).notNullable();
    table.text("text_body").nullable();
    table.string("provider_media_id", 180).nullable();
    table.string("media_filename", 255).nullable();
    table.string("media_mime_type", 120).nullable();
    table.timestamp("occurred_at", { useTz: true }).notNullable();
    table
      .timestamp("created_at", { useTz: true })
      .notNullable()
      .defaultTo(knex.fn.now());

    table.unique(["provider_message_id"], {
      indexName: "whatsapp_messages_provider_message_unique",
    });
    table.index(
      ["conversation_id", "occurred_at", "id"],
      "whatsapp_messages_conversation_occurred_index",
    );
    table.index(
      ["sent_by_user_id"],
      "whatsapp_messages_sent_by_user_index",
    );
    table.check(
      "direction in ('INBOUND', 'OUTBOUND')",
      [],
      "whatsapp_messages_direction_check",
    );
    table.check(
      "message_type in ('TEXT', 'IMAGE', 'AUDIO', 'VIDEO', 'DOCUMENT', 'CONTACT', 'LOCATION', 'STICKER', 'REACTION', 'UNKNOWN')",
      [],
      "whatsapp_messages_type_check",
    );
    table.check(
      "status in ('RECEIVED', 'SENT', 'DELIVERED', 'READ', 'FAILED')",
      [],
      "whatsapp_messages_status_check",
    );
  });
};

/** @param {import('knex').Knex} knex */
exports.down = async function down(knex) {
  await knex.schema.dropTableIfExists("whatsapp_messages");
  await knex.schema.dropTableIfExists("whatsapp_conversations");
  await knex.schema.dropTableIfExists("whatsapp_channels");
  await knex("user_permissions")
    .where("permission", "VIEW_WHATSAPP_CHATS")
    .delete();
  await replacePermissionConstraint(knex, previousPermissions);
};

async function replacePermissionConstraint(knex, permissions) {
  const allowedPermissions = permissions
    .map((permission) => knex.raw("?", [permission]).toQuery())
    .join(", ");

  await knex.schema.raw(`
    alter table user_permissions
    drop constraint if exists user_permissions_permission_check
  `);
  await knex.schema.raw(`
    alter table user_permissions
    add constraint user_permissions_permission_check
    check (permission in (${allowedPermissions}))
  `);
}
