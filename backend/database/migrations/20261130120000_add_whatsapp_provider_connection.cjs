/** @param {import('knex').Knex} knex */
exports.up = async function up(knex) {
  await knex.schema.alterTable("whatsapp_channels", (table) => {
    table.string("provider_business_account_id", 120).nullable();
    table.timestamp("connected_at", { useTz: true }).nullable();
    table.timestamp("last_webhook_at", { useTz: true }).nullable();

    table.index(
      ["provider_business_account_id"],
      "whatsapp_channels_provider_business_account_index",
    );
  });

  await knex.schema.alterTable("whatsapp_conversations", (table) => {
    table.timestamp("last_customer_message_at", { useTz: true }).nullable();
  });
};

/** @param {import('knex').Knex} knex */
exports.down = async function down(knex) {
  await knex.schema.alterTable("whatsapp_conversations", (table) => {
    table.dropColumn("last_customer_message_at");
  });

  await knex.schema.alterTable("whatsapp_channels", (table) => {
    table.dropIndex(
      ["provider_business_account_id"],
      "whatsapp_channels_provider_business_account_index",
    );
    table.dropColumn("last_webhook_at");
    table.dropColumn("connected_at");
    table.dropColumn("provider_business_account_id");
  });
};
