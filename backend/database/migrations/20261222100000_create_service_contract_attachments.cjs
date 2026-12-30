/** @param {import('knex').Knex} knex */
exports.up = async function up(knex) {
  await knex.schema.createTable("service_contract_attachments", (table) => {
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
      .unique()
      .references("id")
      .inTable("service_contracts")
      .onDelete("CASCADE");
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
      "service_contract_attachments_file_name_check",
    );
    table.check(
      "mime_type = 'application/pdf'",
      [],
      "service_contract_attachments_mime_type_check",
    );
    table.check(
      "file_size between 1 and 10485760",
      [],
      "service_contract_attachments_size_check",
    );
    table.check(
      "octet_length(content) = file_size",
      [],
      "service_contract_attachments_content_size_check",
    );
    table.index(
      ["uploaded_by_user_id"],
      "service_contract_attachments_uploaded_by_index",
    );
  });
};

/** @param {import('knex').Knex} knex */
exports.down = async function down(knex) {
  await knex.schema.dropTableIfExists("service_contract_attachments");
};
