/** @param {import('knex').Knex} knex */
exports.up = async function up(knex) {
  await knex.schema.createTable("service_contract_receipts", (table) => {
    table.uuid("id").primary().defaultTo(knex.raw("gen_random_uuid()"));
    table
      .uuid("branch_id")
      .notNullable()
      .references("id")
      .inTable("branches")
      .onDelete("RESTRICT");
    table
      .uuid("service_contract_id")
      .notNullable()
      .references("id")
      .inTable("service_contracts")
      .onDelete("RESTRICT");
    table
      .uuid("created_by_user_id")
      .notNullable()
      .references("id")
      .inTable("users")
      .onDelete("RESTRICT");
    table
      .uuid("updated_by_user_id")
      .notNullable()
      .references("id")
      .inTable("users")
      .onDelete("RESTRICT");
    table.string("description", 160).notNullable();
    table.decimal("amount", 14, 2).notNullable();
    table.date("received_date").notNullable();
    table.text("notes").nullable();
    table.timestamps(true, true);

    table.check(
      "btrim(description) <> ''",
      [],
      "service_contract_receipts_description_check",
    );
    table.check(
      "amount > 0",
      [],
      "service_contract_receipts_amount_check",
    );
    table.index(
      ["service_contract_id", "received_date", "created_at", "id"],
      "service_contract_receipts_contract_date_index",
    );
    table.index(
      ["branch_id", "received_date"],
      "service_contract_receipts_branch_date_index",
    );
    table.index(
      ["created_by_user_id"],
      "service_contract_receipts_created_by_index",
    );
    table.index(
      ["updated_by_user_id"],
      "service_contract_receipts_updated_by_index",
    );
  });
};

/** @param {import('knex').Knex} knex */
exports.down = async function down(knex) {
  await knex.schema.dropTableIfExists("service_contract_receipts");
};
