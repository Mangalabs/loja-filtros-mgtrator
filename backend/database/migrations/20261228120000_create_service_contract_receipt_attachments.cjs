/** @param {import('knex').Knex} knex */
exports.up = async function up(knex) {
  await knex.schema.createTable(
    "service_contract_receipt_attachments",
    (table) => {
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
        .uuid("service_contract_receipt_id")
        .notNullable()
        .references("id")
        .inTable("service_contract_receipts")
        .onDelete("RESTRICT");
      table
        .uuid("uploaded_by_user_id")
        .notNullable()
        .references("id")
        .inTable("users")
        .onDelete("RESTRICT");
      table.string("file_name", 255).notNullable();
      table.string("mime_type", 100).notNullable();
      table.integer("file_size").notNullable();
      table.binary("content").notNullable();
      table.timestamps(true, true);

      table.check(
        "btrim(file_name) <> ''",
        [],
        "service_contract_receipt_attachments_file_name_check",
      );
      table.check(
        "mime_type in ('application/pdf', 'application/xml')",
        [],
        "service_contract_receipt_attachments_mime_type_check",
      );
      table.check(
        "file_size between 1 and 10485760",
        [],
        "service_contract_receipt_attachments_size_check",
      );
      table.check(
        "octet_length(content) = file_size",
        [],
        "service_contract_receipt_attachments_content_size_check",
      );
      table.index(
        ["service_contract_receipt_id", "created_at", "id"],
        "service_contract_receipt_attachments_receipt_index",
      );
      table.index(
        ["branch_id", "service_contract_id"],
        "service_contract_receipt_attachments_contract_index",
      );
      table.index(
        ["uploaded_by_user_id"],
        "service_contract_receipt_attachments_uploaded_by_index",
      );
    },
  );
};

/** @param {import('knex').Knex} knex */
exports.down = async function down(knex) {
  await knex.schema.dropTableIfExists(
    "service_contract_receipt_attachments",
  );
};
