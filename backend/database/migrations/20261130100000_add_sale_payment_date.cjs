/** @param {import('knex').Knex} knex */
exports.up = async function up(knex) {
  await knex.schema.alterTable("sale_payments", (table) => {
    table.date("payment_date").nullable();
  });
};

/** @param {import('knex').Knex} knex */
exports.down = async function down(knex) {
  await knex.schema.alterTable("sale_payments", (table) => {
    table.dropColumn("payment_date");
  });
};
