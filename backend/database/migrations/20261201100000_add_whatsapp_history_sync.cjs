/** @param {import('knex').Knex} knex */
exports.up = async function up(knex) {
  await knex.schema.raw(`
    alter table whatsapp_channels
    drop constraint if exists whatsapp_channels_status_check
  `);
  await knex.schema.raw(`
    alter table whatsapp_channels
    add constraint whatsapp_channels_status_check
    check (status in ('PENDING', 'CONNECTING', 'ACTIVE', 'DISCONNECTED'))
  `);

  await knex.schema.alterTable("whatsapp_channels", (table) => {
    table.string("contacts_sync_request_id", 120).nullable();
    table.string("history_sync_request_id", 120).nullable();
    table
      .string("history_sync_status", 20)
      .notNullable()
      .defaultTo("NOT_STARTED");
    table.integer("history_sync_progress").notNullable().defaultTo(0);
    table.timestamp("history_sync_started_at", { useTz: true }).nullable();
    table.timestamp("history_sync_completed_at", { useTz: true }).nullable();
  });
  await knex.schema.raw(`
    alter table whatsapp_channels
    add constraint whatsapp_channels_history_sync_status_check
    check (history_sync_status in ('NOT_STARTED', 'IN_PROGRESS', 'COMPLETED', 'DECLINED', 'FAILED'))
  `);
  await knex.schema.raw(`
    alter table whatsapp_channels
    add constraint whatsapp_channels_history_sync_progress_check
    check (history_sync_progress between 0 and 100)
  `);

  await knex.schema.createTable("whatsapp_contacts", (table) => {
    table.uuid("id").primary().defaultTo(knex.raw("gen_random_uuid()"));
    table
      .uuid("channel_id")
      .notNullable()
      .references("id")
      .inTable("whatsapp_channels")
      .onDelete("CASCADE");
    table.string("provider_contact_id", 160).notNullable();
    table.string("full_name", 160).nullable();
    table.string("username", 160).nullable();
    table.string("phone_number", 32).nullable();
    table.timestamp("removed_at", { useTz: true }).nullable();
    table.timestamps(true, true);

    table.unique(["channel_id", "provider_contact_id"], {
      indexName: "whatsapp_contacts_channel_provider_unique",
    });
    table.index(
      ["channel_id", "phone_number"],
      "whatsapp_contacts_channel_phone_index",
    );
  });

  await knex.schema.createTable("whatsapp_webhook_events", (table) => {
    table.uuid("id").primary().defaultTo(knex.raw("gen_random_uuid()"));
    table.string("payload_hash", 64).notNullable();
    table.jsonb("payload").nullable();
    table.string("status", 20).notNullable().defaultTo("PENDING");
    table.integer("attempts").notNullable().defaultTo(0);
    table.timestamp("available_at", { useTz: true }).notNullable();
    table.timestamp("locked_at", { useTz: true }).nullable();
    table.timestamp("processed_at", { useTz: true }).nullable();
    table.string("last_error", 500).nullable();
    table
      .timestamp("created_at", { useTz: true })
      .notNullable()
      .defaultTo(knex.fn.now());

    table.unique(["payload_hash"], {
      indexName: "whatsapp_webhook_events_payload_hash_unique",
    });
    table.check(
      "status in ('PENDING', 'PROCESSING', 'PROCESSED', 'FAILED')",
      [],
      "whatsapp_webhook_events_status_check",
    );
    table.check(
      "attempts >= 0",
      [],
      "whatsapp_webhook_events_attempts_check",
    );
  });

  await knex.schema.raw(`
    create index whatsapp_webhook_events_pending_index
    on whatsapp_webhook_events (available_at, created_at)
    where status in ('PENDING', 'PROCESSING')
  `);
};

/** @param {import('knex').Knex} knex */
exports.down = async function down(knex) {
  await knex.schema.dropTableIfExists("whatsapp_webhook_events");
  await knex.schema.dropTableIfExists("whatsapp_contacts");

  await knex.schema.raw(`
    alter table whatsapp_channels
    drop constraint if exists whatsapp_channels_history_sync_progress_check
  `);
  await knex.schema.raw(`
    alter table whatsapp_channels
    drop constraint if exists whatsapp_channels_history_sync_status_check
  `);
  await knex.schema.alterTable("whatsapp_channels", (table) => {
    table.dropColumn("history_sync_completed_at");
    table.dropColumn("history_sync_started_at");
    table.dropColumn("history_sync_progress");
    table.dropColumn("history_sync_status");
    table.dropColumn("history_sync_request_id");
    table.dropColumn("contacts_sync_request_id");
  });

  await knex.schema.raw(`
    alter table whatsapp_channels
    drop constraint if exists whatsapp_channels_status_check
  `);
  await knex.schema.raw(`
    alter table whatsapp_channels
    add constraint whatsapp_channels_status_check
    check (status in ('PENDING', 'ACTIVE', 'DISCONNECTED'))
  `);
};
