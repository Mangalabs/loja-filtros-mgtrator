import {
  createServiceContractExpense,
  listServiceContractExpenses,
  updateServiceContractExpense,
  type ServiceContractExpenseInput,
} from "../../models/service-contract-expenses/service-contract-expenses.model.js";
import { serviceContractExists } from "../../models/service-contracts/service-contracts.model.js";
import { AppError } from "../../shared/errors/app-error.js";

export async function indexServiceContractExpenses(filters: {
  branchId: string;
  serviceContractId: string;
  page: number;
  limit: number;
}) {
  await ensureServiceContract(filters.serviceContractId, filters.branchId);

  return {
    code: 200,
    status: "success",
    data: await listServiceContractExpenses(filters),
  };
}

export async function storeServiceContractExpense(
  branchId: string,
  serviceContractId: string,
  createdByUserId: string,
  input: ServiceContractExpenseInput,
) {
  await ensureServiceContract(serviceContractId, branchId);

  return {
    code: 201,
    status: "success",
    data: await createServiceContractExpense(
      branchId,
      serviceContractId,
      createdByUserId,
      normalizeExpenseInput(input),
    ),
  };
}

export async function replaceServiceContractExpense(
  id: string,
  branchId: string,
  serviceContractId: string,
  updatedByUserId: string,
  input: ServiceContractExpenseInput,
) {
  await ensureServiceContract(serviceContractId, branchId);
  const expense = await updateServiceContractExpense(
    id,
    serviceContractId,
    branchId,
    updatedByUserId,
    normalizeExpenseInput(input),
  );

  if (!expense) {
    throw new AppError("Gasto do contrato nao encontrado nesta filial.", 404);
  }

  return { code: 200, status: "success", data: expense };
}

async function ensureServiceContract(id: string, branchId: string) {
  if (!(await serviceContractExists(id, branchId))) {
    throw new AppError("Contrato de servico nao encontrado nesta filial.", 404);
  }
}

function normalizeExpenseInput(
  input: ServiceContractExpenseInput,
): ServiceContractExpenseInput {
  return {
    ...input,
    description: input.description.trim(),
    notes: input.notes?.trim() || null,
  };
}
