import { db } from "../../database/knex.js";

export type ServiceContractExpense = {
  id: string;
  branchId: string;
  serviceContractId: string;
  createdByUserId: string;
  createdByUserName: string;
  updatedByUserId: string;
  updatedByUserName: string;
  category: ServiceContractExpenseCategory;
  description: string;
  amount: string;
  expenseDate: string;
  notes: string | null;
  createdAt: Date;
  updatedAt: Date;
};

export type ServiceContractExpenseCategory =
  | "MATERIALS"
  | "LABOR"
  | "TRAVEL"
  | "FUEL"
  | "ACCOMMODATION"
  | "MEALS"
  | "THIRD_PARTY"
  | "TAXES"
  | "OTHER";

export type ServiceContractExpenseInput = {
  category: ServiceContractExpenseCategory;
  description: string;
  amount: number;
  expenseDate: string;
  notes: string | null;
};

export type ServiceContractExpensePage = {
  items: ServiceContractExpense[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
};

const expenseColumns = [
  "service_contract_expenses.id",
  "service_contract_expenses.branch_id as branchId",
  "service_contract_expenses.service_contract_id as serviceContractId",
  "service_contract_expenses.created_by_user_id as createdByUserId",
  "expense_created_by_users.name as createdByUserName",
  "service_contract_expenses.updated_by_user_id as updatedByUserId",
  "expense_updated_by_users.name as updatedByUserName",
  "service_contract_expenses.category",
  "service_contract_expenses.description",
  "service_contract_expenses.amount",
  "service_contract_expenses.expense_date as expenseDate",
  "service_contract_expenses.notes",
  "service_contract_expenses.created_at as createdAt",
  "service_contract_expenses.updated_at as updatedAt",
];

export async function listServiceContractExpenses(filters: {
  branchId: string;
  serviceContractId: string;
  page: number;
  limit: number;
}): Promise<ServiceContractExpensePage> {
  const baseFilters = {
    "service_contract_expenses.branch_id": filters.branchId,
    "service_contract_expenses.service_contract_id": filters.serviceContractId,
  };
  const [{ count }] = await db("service_contract_expenses")
    .where(baseFilters)
    .count<{ count: string }[]>("*");
  const total = Number(count ?? 0);
  const items = await expensesQuery()
    .where(baseFilters)
    .orderBy("service_contract_expenses.expense_date", "desc")
    .orderBy("service_contract_expenses.created_at", "desc")
    .orderBy("service_contract_expenses.id", "desc")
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

export async function createServiceContractExpense(
  branchId: string,
  serviceContractId: string,
  createdByUserId: string,
  input: ServiceContractExpenseInput,
) {
  const [created] = await db("service_contract_expenses")
    .insert({
      branch_id: branchId,
      service_contract_id: serviceContractId,
      created_by_user_id: createdByUserId,
      updated_by_user_id: createdByUserId,
      category: input.category,
      description: input.description,
      amount: input.amount,
      expense_date: input.expenseDate,
      notes: input.notes,
    })
    .returning("id");

  return requireExpenseById(created.id, serviceContractId, branchId);
}

export async function updateServiceContractExpense(
  id: string,
  serviceContractId: string,
  branchId: string,
  updatedByUserId: string,
  input: ServiceContractExpenseInput,
) {
  const [updated] = await db("service_contract_expenses")
    .where({
      id,
      service_contract_id: serviceContractId,
      branch_id: branchId,
    })
    .update({
      category: input.category,
      description: input.description,
      amount: input.amount,
      expense_date: input.expenseDate,
      notes: input.notes,
      updated_by_user_id: updatedByUserId,
      updated_at: db.fn.now(),
    })
    .returning("id");

  return updated
    ? requireExpenseById(updated.id, serviceContractId, branchId)
    : undefined;
}

export async function getServiceContractExpenseAnalytics(
  serviceContractId: string,
  branchId: string,
) {
  const filters = {
    service_contract_id: serviceContractId,
    branch_id: branchId,
  };
  const [monthly, categories] = await Promise.all([
    db("service_contract_expenses")
      .where(filters)
      .select<{ period: string; amount: string }[]>(
        db.raw("to_char(expense_date, 'YYYY-MM') as period"),
      )
      .sum({ amount: "amount" })
      .groupByRaw("to_char(expense_date, 'YYYY-MM')")
      .orderBy("period", "asc"),
    db("service_contract_expenses")
      .where(filters)
      .select<{ category: ServiceContractExpenseCategory; amount: string }[]>(
        "category",
      )
      .sum({ amount: "amount" })
      .groupBy("category")
      .orderBy("amount", "desc"),
  ]);

  return {
    monthly: monthly as unknown as Array<{ period: string; amount: string }>,
    categories: categories as unknown as Array<{
      category: ServiceContractExpenseCategory;
      amount: string;
    }>,
  };
}

export async function listServiceContractExpensesForReport(
  serviceContractId: string,
  branchId: string,
  limit = 1000,
) {
  return expensesQuery()
    .where({
      "service_contract_expenses.service_contract_id": serviceContractId,
      "service_contract_expenses.branch_id": branchId,
    })
    .orderBy("service_contract_expenses.expense_date", "asc")
    .orderBy("service_contract_expenses.created_at", "asc")
    .limit(limit);
}

function expensesQuery() {
  return db("service_contract_expenses")
    .join(
      { expense_created_by_users: "users" },
      "expense_created_by_users.id",
      "service_contract_expenses.created_by_user_id",
    )
    .join(
      { expense_updated_by_users: "users" },
      "expense_updated_by_users.id",
      "service_contract_expenses.updated_by_user_id",
    )
    .select<ServiceContractExpense[]>(expenseColumns);
}

async function requireExpenseById(
  id: string,
  serviceContractId: string,
  branchId: string,
) {
  const expense = await expensesQuery()
    .where({
      "service_contract_expenses.id": id,
      "service_contract_expenses.service_contract_id": serviceContractId,
      "service_contract_expenses.branch_id": branchId,
    })
    .first();

  if (!expense) {
    throw new Error("Service contract expense was not found after persistence");
  }

  return expense;
}
