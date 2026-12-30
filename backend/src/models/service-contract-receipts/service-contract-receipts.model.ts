import { db } from "../../database/knex.js";

export type ServiceContractReceipt = {
  id: string;
  branchId: string;
  serviceContractId: string;
  createdByUserId: string;
  createdByUserName: string;
  updatedByUserId: string;
  updatedByUserName: string;
  description: string;
  amount: string;
  receivedDate: string;
  notes: string | null;
  createdAt: Date;
  updatedAt: Date;
};

export type ServiceContractReceiptInput = {
  description: string;
  amount: number;
  receivedDate: string;
  notes: string | null;
};

export type ServiceContractReceiptPage = {
  items: ServiceContractReceipt[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
};

const receiptColumns = [
  "service_contract_receipts.id",
  "service_contract_receipts.branch_id as branchId",
  "service_contract_receipts.service_contract_id as serviceContractId",
  "service_contract_receipts.created_by_user_id as createdByUserId",
  "receipt_created_by_users.name as createdByUserName",
  "service_contract_receipts.updated_by_user_id as updatedByUserId",
  "receipt_updated_by_users.name as updatedByUserName",
  "service_contract_receipts.description",
  "service_contract_receipts.amount",
  "service_contract_receipts.received_date as receivedDate",
  "service_contract_receipts.notes",
  "service_contract_receipts.created_at as createdAt",
  "service_contract_receipts.updated_at as updatedAt",
];

export async function listServiceContractReceipts(filters: {
  branchId: string;
  serviceContractId: string;
  page: number;
  limit: number;
}): Promise<ServiceContractReceiptPage> {
  const baseFilters = {
    "service_contract_receipts.branch_id": filters.branchId,
    "service_contract_receipts.service_contract_id": filters.serviceContractId,
  };
  const [{ count }] = await db("service_contract_receipts")
    .where(baseFilters)
    .count<{ count: string }[]>("*");
  const total = Number(count ?? 0);
  const items = await receiptsQuery()
    .where(baseFilters)
    .orderBy("service_contract_receipts.received_date", "desc")
    .orderBy("service_contract_receipts.created_at", "desc")
    .orderBy("service_contract_receipts.id", "desc")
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

export async function createServiceContractReceipt(
  branchId: string,
  serviceContractId: string,
  createdByUserId: string,
  input: ServiceContractReceiptInput,
) {
  const [created] = await db("service_contract_receipts")
    .insert({
      branch_id: branchId,
      service_contract_id: serviceContractId,
      created_by_user_id: createdByUserId,
      updated_by_user_id: createdByUserId,
      description: input.description,
      amount: input.amount,
      received_date: input.receivedDate,
      notes: input.notes,
    })
    .returning("id");

  return requireReceiptById(created.id, serviceContractId, branchId);
}

export async function updateServiceContractReceipt(
  id: string,
  serviceContractId: string,
  branchId: string,
  updatedByUserId: string,
  input: ServiceContractReceiptInput,
) {
  const [updated] = await db("service_contract_receipts")
    .where({
      id,
      service_contract_id: serviceContractId,
      branch_id: branchId,
    })
    .update({
      description: input.description,
      amount: input.amount,
      received_date: input.receivedDate,
      notes: input.notes,
      updated_by_user_id: updatedByUserId,
      updated_at: db.fn.now(),
    })
    .returning("id");

  return updated
    ? requireReceiptById(updated.id, serviceContractId, branchId)
    : undefined;
}

export async function getServiceContractReceiptAnalytics(
  serviceContractId: string,
  branchId: string,
) {
  const filters = {
    service_contract_id: serviceContractId,
    branch_id: branchId,
  };
  const [total, monthly] = await Promise.all([
    db("service_contract_receipts")
      .where(filters)
      .select<{ amount: string; count: number }[]>(
        db.raw("coalesce(sum(amount), 0) as amount"),
        db.raw("count(id)::integer as count"),
      )
      .first(),
    db("service_contract_receipts")
      .where(filters)
      .select<{ period: string; amount: string }[]>(
        db.raw("to_char(received_date, 'YYYY-MM') as period"),
      )
      .sum({ amount: "amount" })
      .groupByRaw("to_char(received_date, 'YYYY-MM')")
      .orderBy("period", "asc"),
  ]);

  return {
    total: total?.amount ?? "0",
    count: Number(total?.count ?? 0),
    monthly: monthly as unknown as Array<{ period: string; amount: string }>,
  };
}

export async function listServiceContractReceiptsForReport(
  serviceContractId: string,
  branchId: string,
  limit = 1000,
) {
  return receiptsQuery()
    .where({
      "service_contract_receipts.service_contract_id": serviceContractId,
      "service_contract_receipts.branch_id": branchId,
    })
    .orderBy("service_contract_receipts.received_date", "asc")
    .orderBy("service_contract_receipts.created_at", "asc")
    .limit(limit);
}

export async function serviceContractReceiptExists(
  id: string,
  serviceContractId: string,
  branchId: string,
) {
  const receipt = await db("service_contract_receipts")
    .where({
      id,
      service_contract_id: serviceContractId,
      branch_id: branchId,
    })
    .first("id");

  return Boolean(receipt);
}

function receiptsQuery() {
  return db("service_contract_receipts")
    .join(
      { receipt_created_by_users: "users" },
      "receipt_created_by_users.id",
      "service_contract_receipts.created_by_user_id",
    )
    .join(
      { receipt_updated_by_users: "users" },
      "receipt_updated_by_users.id",
      "service_contract_receipts.updated_by_user_id",
    )
    .select<ServiceContractReceipt[]>(receiptColumns);
}

async function requireReceiptById(
  id: string,
  serviceContractId: string,
  branchId: string,
) {
  const receipt = await receiptsQuery()
    .where({
      "service_contract_receipts.id": id,
      "service_contract_receipts.service_contract_id": serviceContractId,
      "service_contract_receipts.branch_id": branchId,
    })
    .first();

  if (!receipt) {
    throw new Error("Service contract receipt was not found after persistence");
  }

  return receipt;
}
