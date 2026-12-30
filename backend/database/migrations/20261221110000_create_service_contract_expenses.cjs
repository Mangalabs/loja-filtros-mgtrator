/** @param {import('knex').Knex} knex */
exports.up = async function up(knex) {
  await knex.schema.createTable("service_contract_expenses", (table) => {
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
    table.string("category", 80).notNullable();
    table.string("description", 160).notNullable();
    table.decimal("amount", 14, 2).notNullable();
    table.date("expense_date").notNullable();
    table.text("notes").nullable();
    table.timestamps(true, true);

    table.check(
      "btrim(category) <> ''",
      [],
      "service_contract_expenses_category_check",
    );
    table.check(
      "category in ('MATERIALS', 'LABOR', 'TRAVEL', 'FUEL', 'ACCOMMODATION', 'MEALS', 'THIRD_PARTY', 'TAXES', 'OTHER')",
      [],
      "service_contract_expenses_category_value_check",
    );
    table.check(
      "btrim(description) <> ''",
      [],
      "service_contract_expenses_description_check",
    );
    table.check(
      "amount > 0",
      [],
      "service_contract_expenses_amount_check",
    );
    table.index(
      ["service_contract_id", "expense_date", "created_at", "id"],
      "service_contract_expenses_contract_date_index",
    );
    table.index(
      ["branch_id", "expense_date"],
      "service_contract_expenses_branch_date_index",
    );
    table.index(
      ["created_by_user_id"],
      "service_contract_expenses_created_by_index",
    );
    table.index(
      ["updated_by_user_id"],
      "service_contract_expenses_updated_by_index",
    );
  });
};

/** @param {import('knex').Knex} knex */
exports.down = async function down(knex) {
  await knex.schema.dropTableIfExists("service_contract_expenses");
};
