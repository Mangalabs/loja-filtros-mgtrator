exports.up = async function (knex) {
  await knex.schema.createTable("service_contract_periods", (table) => {
    table.uuid("service_contract_id").notNullable().references("id").inTable("service_contracts").onDelete("RESTRICT");
    table.uuid("branch_id").notNullable().references("id").inTable("branches").onDelete("RESTRICT");
    table.string("period", 7).notNullable();
    table.decimal("amount", 14, 2).notNullable();
    table.primary(["service_contract_id", "period"]);
    table.index(["branch_id", "service_contract_id"]);
    table.check("period ~ '^[0-9]{4}-(0[1-9]|1[0-2])$'");
    table.check("amount >= 0");
  });
  await knex.schema.createTable("service_contract_period_changes", (table) => {
    table.uuid("id").primary().defaultTo(knex.raw("gen_random_uuid()"));
    table.uuid("service_contract_id").notNullable().references("id").inTable("service_contracts").onDelete("RESTRICT");
    table.uuid("branch_id").notNullable().references("id").inTable("branches").onDelete("RESTRICT");
    table.uuid("user_id").notNullable().references("id").inTable("users").onDelete("RESTRICT");
    table.string("reason", 500).notNullable();
    table.jsonb("changes").notNullable();
    table.timestamp("created_at", { useTz: true }).notNullable().defaultTo(knex.fn.now());
    table.index(["service_contract_id", "created_at", "id"]);
    table.index(["branch_id"]);
    table.index(["user_id"]);
    table.check("btrim(reason) <> ''");
  });
};

exports.down = async function (knex) {
  await knex.schema.dropTable("service_contract_period_changes");
  await knex.schema.dropTable("service_contract_periods");
};
