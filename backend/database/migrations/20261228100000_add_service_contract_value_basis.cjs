/** @param {import('knex').Knex} knex */
exports.up = async function up(knex) {
  await knex.schema.alterTable("service_contracts", (table) => {
    table
      .string("value_calculation_mode", 20)
      .notNullable()
      .defaultTo("TOTAL");
    table.decimal("monthly_value", 14, 2).nullable();
  });

  await knex.schema.raw(`
    alter table service_contracts
    add constraint service_contracts_value_calculation_check
    check (
      (value_calculation_mode = 'TOTAL' and monthly_value is null)
      or
      (value_calculation_mode = 'MONTHLY' and monthly_value > 0)
    )
  `);
};

/** @param {import('knex').Knex} knex */
exports.down = async function down(knex) {
  await knex.schema.raw(`
    alter table service_contracts
    drop constraint if exists service_contracts_value_calculation_check
  `);

  await knex.schema.alterTable("service_contracts", (table) => {
    table.dropColumn("monthly_value");
    table.dropColumn("value_calculation_mode");
  });
};
