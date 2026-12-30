/** @param {import('knex').Knex} knex */
exports.up = async function up(knex) {
  await knex.schema.alterTable("service_fiscal_documents", (table) => {
    table
      .uuid("service_contract_id")
      .nullable()
      .references("id")
      .inTable("service_contracts")
      .onDelete("SET NULL");
    table
      .uuid("service_contract_updated_by_user_id")
      .nullable()
      .references("id")
      .inTable("users")
      .onDelete("RESTRICT");
    table.timestamp("service_contract_updated_at", { useTz: true }).nullable();

    table.index(
      ["service_contract_id", "created_at"],
      "service_fiscal_documents_contract_created_index",
    );
    table.index(
      ["service_contract_updated_by_user_id"],
      "service_fiscal_documents_contract_updated_by_index",
    );
  });
};

/** @param {import('knex').Knex} knex */
exports.down = async function down(knex) {
  await knex.schema.alterTable("service_fiscal_documents", (table) => {
    table.dropIndex(
      ["service_contract_updated_by_user_id"],
      "service_fiscal_documents_contract_updated_by_index",
    );
    table.dropIndex(
      ["service_contract_id", "created_at"],
      "service_fiscal_documents_contract_created_index",
    );
    table.dropColumn("service_contract_updated_at");
    table.dropColumn("service_contract_updated_by_user_id");
    table.dropColumn("service_contract_id");
  });
};
