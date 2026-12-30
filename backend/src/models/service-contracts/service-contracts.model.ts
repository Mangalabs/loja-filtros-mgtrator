import { db } from "../../database/knex.js";
import type { Knex } from "knex";

export type ServiceContractStatus =
  | "DRAFT"
  | "ACTIVE"
  | "COMPLETED"
  | "CANCELLED";

export type ServiceContractValueCalculationMode = "TOTAL" | "MONTHLY";

export type ServiceContract = {
  id: string;
  branchId: string;
  clientId: string;
  clientName: string;
  clientDocument: string | null;
  fiscalServiceId: string | null;
  fiscalServiceName: string | null;
  createdByUserId: string;
  createdByUserName: string;
  name: string;
  contractNumber: string | null;
  totalValue: string;
  adjustedTotalValue: string;
  hasPeriodAdjustments: boolean;
  valueCalculationMode: ServiceContractValueCalculationMode;
  monthlyValue: string | null;
  startDate: string;
  endDate: string;
  status: ServiceContractStatus;
  notes: string | null;
  attachmentFileName: string | null;
  attachmentCount: number;
  attachmentSize: number | null;
  attachmentUploadedAt: Date | null;
  attachmentUploadedByUserId: string | null;
  attachmentUploadedByUserName: string | null;
  recordedExpenseTotal: string;
  remainingValue: string;
  expenseCount: number;
  createdAt: Date;
  updatedAt: Date;
};

export type ServiceContractInput = {
  clientId: string;
  fiscalServiceId: string | null;
  name: string;
  contractNumber: string | null;
  totalValue: number;
  valueCalculationMode: ServiceContractValueCalculationMode;
  monthlyValue: number | null;
  startDate: string;
  endDate: string;
  status: ServiceContractStatus;
  notes: string | null;
};

export type ServiceContractPage = {
  items: ServiceContract[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
};

const serviceContractColumns = [
  "service_contracts.id",
  "service_contracts.branch_id as branchId",
  "service_contracts.client_id as clientId",
  "clients.name as clientName",
  "clients.document as clientDocument",
  "service_contracts.fiscal_service_id as fiscalServiceId",
  "fiscal_services.name as fiscalServiceName",
  "service_contracts.created_by_user_id as createdByUserId",
  "users.name as createdByUserName",
  "service_contracts.name",
  "service_contracts.contract_number as contractNumber",
  "service_contracts.total_value as totalValue",
  "service_contracts.value_calculation_mode as valueCalculationMode",
  "service_contracts.monthly_value as monthlyValue",
  "service_contracts.start_date as startDate",
  "service_contracts.end_date as endDate",
  "service_contracts.status",
  "service_contracts.notes",
  "service_contract_attachments.file_name as attachmentFileName",
  "service_contract_attachments.file_size as attachmentSize",
  "service_contract_attachments.updated_at as attachmentUploadedAt",
  "service_contract_attachments.uploaded_by_user_id as attachmentUploadedByUserId",
  "attachment_users.name as attachmentUploadedByUserName",
  "service_contracts.created_at as createdAt",
  "service_contracts.updated_at as updatedAt",
];

export async function listServiceContracts(filters: {
  branchId: string;
  page: number;
  limit: number;
  search?: string;
  status?: ServiceContractStatus;
}): Promise<ServiceContractPage> {
  const query = serviceContractsQuery(filters.branchId).where(
    "service_contracts.branch_id",
    filters.branchId,
  );

  applyServiceContractFilters(query, filters);

  const countQuery = db("service_contracts")
    .leftJoin("clients", "clients.id", "service_contracts.client_id")
    .where("service_contracts.branch_id", filters.branchId);

  applyServiceContractFilters(countQuery, filters);

  const [{ count }] = await countQuery.count<{ count: string }[]>("*");
  const total = Number(count ?? 0);
  const items = await query
    .orderBy("service_contracts.created_at", "desc")
    .orderBy("service_contracts.id", "desc")
    .limit(filters.limit)
    .offset((filters.page - 1) * filters.limit);

  return {
    items,
    total,
    page: filters.page,
    limit: filters.limit,
    totalPages: Math.max(1, Math.ceil(total / filters.limit)),
  };
}

export async function getServiceContractById(
  id: string,
  branchId: string,
  connection: Knex = db,
) {
  return serviceContractsQuery(branchId, connection)
    .where({
      "service_contracts.id": id,
      "service_contracts.branch_id": branchId,
    })
    .first();
}

export async function createServiceContract(
  branchId: string,
  createdByUserId: string,
  input: ServiceContractInput,
) {
  const [created] = await db("service_contracts")
    .insert({
      branch_id: branchId,
      client_id: input.clientId,
      fiscal_service_id: input.fiscalServiceId,
      created_by_user_id: createdByUserId,
      name: input.name,
      contract_number: input.contractNumber,
      total_value: input.totalValue,
      value_calculation_mode: input.valueCalculationMode,
      monthly_value: input.monthlyValue,
      start_date: input.startDate,
      end_date: input.endDate,
      status: input.status,
      notes: input.notes,
    })
    .returning("id");

  return requireServiceContractById(created.id, branchId);
}

export async function updateServiceContract(
  id: string,
  branchId: string,
  input: ServiceContractInput,
  connection: Knex = db,
) {
  const [updated] = await connection("service_contracts")
    .where({ id, branch_id: branchId })
    .update({
      client_id: input.clientId,
      fiscal_service_id: input.fiscalServiceId,
      name: input.name,
      contract_number: input.contractNumber,
      total_value: input.totalValue,
      value_calculation_mode: input.valueCalculationMode,
      monthly_value: input.monthlyValue,
      start_date: input.startDate,
      end_date: input.endDate,
      status: input.status,
      notes: input.notes,
      updated_at: db.fn.now(),
    })
    .returning("id");

  return updated
    ? getServiceContractById(updated.id, branchId, connection)
    : undefined;
}

export async function serviceContractClientExists(
  clientId: string,
  branchId: string,
) {
  const client = await db("clients")
    .where({ id: clientId, branch_id: branchId, active: true })
    .first("id");

  return Boolean(client);
}

export async function serviceContractFiscalServiceExists(
  fiscalServiceId: string,
  branchId: string,
) {
  const service = await db("fiscal_services")
    .where({ id: fiscalServiceId, branch_id: branchId, active: true })
    .first("id");

  return Boolean(service);
}

export async function serviceContractExists(id: string, branchId: string) {
  const contract = await db("service_contracts")
    .where({ id, branch_id: branchId })
    .first("id");

  return Boolean(contract);
}

export async function listServiceContractOptions(branchId: string) {
  return db("service_contracts")
    .join("clients", "clients.id", "service_contracts.client_id")
    .where("service_contracts.branch_id", branchId)
    .orderBy("service_contracts.name", "asc")
    .select<
      Array<{
        id: string;
        name: string;
        contractNumber: string | null;
        clientName: string;
        status: ServiceContractStatus;
      }>
    >([
      "service_contracts.id",
      "service_contracts.name",
      "service_contracts.contract_number as contractNumber",
      "clients.name as clientName",
      "service_contracts.status",
    ]);
}

type ContractAttachmentInput = {
  branchId: string;
  serviceContractId: string;
  uploadedByUserId: string;
  fileName: string;
  mimeType: string;
  content: Buffer;
};

export async function upsertServiceContractAttachment(input: ContractAttachmentInput) {
  // Preserve the legacy single-file PUT: replace only the first attachment.
  await db.transaction(async (trx) => {
    await lockServiceContract(input.serviceContractId, input.branchId, trx);
    const first = await trx("service_contract_attachments")
      .where({ service_contract_id: input.serviceContractId, branch_id: input.branchId })
      .orderBy("created_at").orderBy("id").first("id");
    const row = {
      branch_id: input.branchId,
      service_contract_id: input.serviceContractId,
      uploaded_by_user_id: input.uploadedByUserId,
      file_name: input.fileName,
      mime_type: input.mimeType,
      file_size: input.content.length,
      content: input.content,
    };
    if (first) {
      await trx("service_contract_attachments").where("id", first.id)
        .update({ ...row, updated_at: trx.fn.now() });
    } else {
      await trx("service_contract_attachments").insert(row);
    }
  });

  return requireServiceContractById(input.serviceContractId, input.branchId);
}

export async function createServiceContractAttachment(input: ContractAttachmentInput) {
  const [created] = await db("service_contract_attachments").insert({
    branch_id: input.branchId,
    service_contract_id: input.serviceContractId,
    uploaded_by_user_id: input.uploadedByUserId,
    file_name: input.fileName,
    mime_type: input.mimeType,
    file_size: input.content.length,
    content: input.content,
  }).returning("id");
  return { id: created.id as string };
}

export async function listServiceContractAttachments(id: string, branchId: string, page: number, limit: number) {
  const filters = { "files.service_contract_id": id, "files.branch_id": branchId };
  const [count, items] = await Promise.all([
    db("service_contract_attachments as files").where(filters).count<{ count: string }>("*").first(),
    db("service_contract_attachments as files").where(filters)
      .join("users", "users.id", "files.uploaded_by_user_id")
      .select("files.id", "files.file_name as fileName", "files.file_size as fileSize",
        "files.updated_at as uploadedAt", "users.name as uploadedByUserName")
      .orderBy("files.created_at", "desc").orderBy("files.id", "desc")
      .limit(limit).offset((page - 1) * limit),
  ]);
  return { items, total: Number(count?.count ?? 0), page, limit };
}

export async function getServiceContractAttachment(
  serviceContractId: string,
  branchId: string,
  attachmentId?: string,
) {
  return db("service_contract_attachments")
    .where({
      service_contract_id: serviceContractId,
      branch_id: branchId,
    })
    .modify((query) => { if (attachmentId) query.where("id", attachmentId); })
    .orderBy("created_at").orderBy("id")
    .first<{
      fileName: string;
      mimeType: string;
      content: Buffer;
    }>([
      "file_name as fileName",
      "mime_type as mimeType",
      "content",
    ]);
}

export async function lockServiceContract(id: string, branchId: string, trx: Knex.Transaction) {
  return trx("service_contracts").where({ id, branch_id: branchId }).forUpdate().first("id");
}

function serviceContractsQuery(branchId: string, connection: Knex = db) {
  const firstAttachment = connection("service_contract_attachments")
    .where("branch_id", branchId)
    .distinctOn("service_contract_id")
    .select("service_contract_id", "file_name", "file_size", "updated_at", "uploaded_by_user_id")
    .select(connection.raw("count(*) over (partition by service_contract_id)::integer as attachment_count"))
    .orderBy("service_contract_id").orderBy("created_at").orderBy("id")
    .as("service_contract_attachments");
  const periodSummary = connection("service_contract_periods")
    .where("branch_id", branchId).select("service_contract_id")
    .sum({ total: "amount" }).groupBy("service_contract_id").as("period_summary");
  const expenseSummary = connection("service_contract_expenses")
    .select("service_contract_id")
    .where("branch_id", branchId)
    .sum({ recorded_expense_total: "amount" })
    .count({ expense_count: "id" })
    .groupBy("service_contract_id")
    .as("service_contract_expense_summary");

  return connection("service_contracts")
    .leftJoin(periodSummary, "period_summary.service_contract_id", "service_contracts.id")
    .join("clients", "clients.id", "service_contracts.client_id")
    .leftJoin(
      "fiscal_services",
      "fiscal_services.id",
      "service_contracts.fiscal_service_id",
    )
    .join("users", "users.id", "service_contracts.created_by_user_id")
    .leftJoin(
      firstAttachment,
      "service_contract_attachments.service_contract_id",
      "service_contracts.id",
    )
    .leftJoin(
      { attachment_users: "users" },
      "attachment_users.id",
      "service_contract_attachments.uploaded_by_user_id",
    )
    .leftJoin(
      expenseSummary,
      "service_contract_expense_summary.service_contract_id",
      "service_contracts.id",
    )
    .select<ServiceContract[]>(serviceContractColumns)
    .select({
      attachmentCount: connection.raw("coalesce(service_contract_attachments.attachment_count, 0)::integer"),
      adjustedTotalValue: connection.raw("coalesce(period_summary.total, service_contracts.total_value)"),
      hasPeriodAdjustments: connection.raw("period_summary.service_contract_id is not null"),
      recordedExpenseTotal: db.raw(
        "coalesce(service_contract_expense_summary.recorded_expense_total, 0)",
      ),
      remainingValue: db.raw(
        "coalesce(period_summary.total, service_contracts.total_value) - coalesce(service_contract_expense_summary.recorded_expense_total, 0)",
      ),
      expenseCount: db.raw(
        "coalesce(service_contract_expense_summary.expense_count, 0)::integer",
      ),
    });
}

function applyServiceContractFilters(
  query: ReturnType<typeof db>,
  filters: { search?: string; status?: ServiceContractStatus },
) {
  if (filters.status) {
    query.where("service_contracts.status", filters.status);
  }

  if (filters.search) {
    query.where((builder) => {
      builder
        .whereILike("service_contracts.name", `%${filters.search}%`)
        .orWhereILike("service_contracts.contract_number", `%${filters.search}%`)
        .orWhereILike("clients.name", `%${filters.search}%`)
        .orWhereILike("clients.document", `%${filters.search}%`);
    });
  }

  return query;
}

async function requireServiceContractById(id: string, branchId: string) {
  const contract = await getServiceContractById(id, branchId);

  if (!contract) {
    throw new Error("Service contract was not found after persistence");
  }

  return contract;
}
