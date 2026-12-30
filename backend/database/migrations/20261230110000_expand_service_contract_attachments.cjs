/** @param {import('knex').Knex} knex */
exports.up = async function (knex) {
  await knex.schema.alterTable("service_contract_attachments", (table) => {
    table.dropUnique(["service_contract_id"]);
    table.index(["service_contract_id", "created_at", "id"], "contract_attachments_contract_index");
    table.dropChecks("service_contract_attachments_size_check");
    table.check("file_size between 1 and 52428800", [], "service_contract_attachments_size_check");
  });
};

/** @param {import('knex').Knex} knex */
exports.down = async function (knex) {
  const large = await knex("service_contract_attachments").where("file_size", ">", 10485760).first("id");
  const multiple = await knex("service_contract_attachments").select("service_contract_id")
    .groupBy("service_contract_id").havingRaw("count(*) > 1").first();
  if (large || multiple) {
    throw new Error("Rollback bloqueado: existem contratos com multiplos arquivos ou arquivos acima de 10 MB. Preserve os anexos antes de reverter.");
  }
  await knex.schema.alterTable("service_contract_attachments", (table) => {
    table.unique(["service_contract_id"]);
    table.dropIndex([], "contract_attachments_contract_index");
    table.dropChecks("service_contract_attachments_size_check");
    table.check("file_size between 1 and 10485760", [], "service_contract_attachments_size_check");
  });
};
