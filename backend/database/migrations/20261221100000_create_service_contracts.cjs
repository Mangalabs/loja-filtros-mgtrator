const previousPermissions = [
  "MANAGE_COMMERCIAL_SETTINGS",
  "IMPORT_PURCHASE_INVOICES",
  "MANAGE_STOCK_ADJUSTMENTS",
  "MANAGE_PAYMENT_METHODS",
  "MANAGE_FISCAL_SETTINGS",
  "MANAGE_FISCAL_DOCUMENTS",
  "MANAGE_CASH_REGISTER",
  "VIEW_REPORTS",
  "VIEW_WHATSAPP_CHATS",
];

const currentPermissions = [
  ...previousPermissions,
  "MANAGE_SERVICE_CONTRACTS",
];

/** @param {import('knex').Knex} knex */
exports.up = async function up(knex) {
  await replacePermissionConstraint(knex, currentPermissions);

  await knex.schema.createTable("service_contracts", (table) => {
    table.uuid("id").primary().defaultTo(knex.raw("gen_random_uuid()"));
    table
      .uuid("branch_id")
      .notNullable()
      .references("id")
      .inTable("branches")
      .onDelete("RESTRICT");
    table
      .uuid("client_id")
      .notNullable()
      .references("id")
      .inTable("clients")
      .onDelete("RESTRICT");
    table
      .uuid("fiscal_service_id")
      .nullable()
      .references("id")
      .inTable("fiscal_services")
      .onDelete("SET NULL");
    table
      .uuid("created_by_user_id")
      .notNullable()
      .references("id")
      .inTable("users")
      .onDelete("RESTRICT");
    table.string("name", 160).notNullable();
    table.string("contract_number", 80).nullable();
    table.decimal("total_value", 14, 2).notNullable();
    table.date("start_date").notNullable();
    table.date("end_date").notNullable();
    table.string("status", 20).notNullable().defaultTo("DRAFT");
    table.text("notes").nullable();
    table.timestamps(true, true);

    table.check(
      "btrim(name) <> ''",
      [],
      "service_contracts_name_check",
    );
    table.check(
      "contract_number is null or btrim(contract_number) <> ''",
      [],
      "service_contracts_number_check",
    );
    table.check(
      "total_value > 0",
      [],
      "service_contracts_total_value_check",
    );
    table.check(
      "end_date >= start_date",
      [],
      "service_contracts_period_check",
    );
    table.check(
      "status in ('DRAFT', 'ACTIVE', 'COMPLETED', 'CANCELLED')",
      [],
      "service_contracts_status_check",
    );
    table.index(
      ["branch_id", "status", "created_at", "id"],
      "service_contracts_branch_status_created_index",
    );
    table.index(["client_id"], "service_contracts_client_index");
    table.index(
      ["fiscal_service_id"],
      "service_contracts_fiscal_service_index",
    );
    table.index(
      ["created_by_user_id"],
      "service_contracts_created_by_index",
    );
  });

  await knex.schema.raw(`
    create unique index service_contracts_branch_number_unique
    on service_contracts (branch_id, lower(contract_number))
    where contract_number is not null
  `);
};

/** @param {import('knex').Knex} knex */
exports.down = async function down(knex) {
  await knex.schema.dropTableIfExists("service_contracts");
  await knex("user_permissions")
    .where("permission", "MANAGE_SERVICE_CONTRACTS")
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
