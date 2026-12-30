import {
  createServiceContractReceipt,
  listServiceContractReceipts,
  updateServiceContractReceipt,
  type ServiceContractReceiptInput,
} from "../../models/service-contract-receipts/service-contract-receipts.model.js";
import { serviceContractExists } from "../../models/service-contracts/service-contracts.model.js";
import { AppError } from "../../shared/errors/app-error.js";

export async function indexServiceContractReceipts(filters: {
  branchId: string;
  serviceContractId: string;
  page: number;
  limit: number;
}) {
  await ensureServiceContract(filters.serviceContractId, filters.branchId);

  return {
    code: 200,
    status: "success",
    data: await listServiceContractReceipts(filters),
  };
}

export async function storeServiceContractReceipt(
  branchId: string,
  serviceContractId: string,
  createdByUserId: string,
  input: ServiceContractReceiptInput,
) {
  await ensureServiceContract(serviceContractId, branchId);

  return {
    code: 201,
    status: "success",
    data: await createServiceContractReceipt(
      branchId,
      serviceContractId,
      createdByUserId,
      normalizeReceiptInput(input),
    ),
  };
}

export async function replaceServiceContractReceipt(
  id: string,
  branchId: string,
  serviceContractId: string,
  updatedByUserId: string,
  input: ServiceContractReceiptInput,
) {
  await ensureServiceContract(serviceContractId, branchId);
  const receipt = await updateServiceContractReceipt(
    id,
    serviceContractId,
    branchId,
    updatedByUserId,
    normalizeReceiptInput(input),
  );

  if (!receipt) {
    throw new AppError("Recebimento do contrato nao encontrado nesta filial.", 404);
  }

  return { code: 200, status: "success", data: receipt };
}

async function ensureServiceContract(id: string, branchId: string) {
  if (!(await serviceContractExists(id, branchId))) {
    throw new AppError("Contrato de servico nao encontrado nesta filial.", 404);
  }
}

function normalizeReceiptInput(
  input: ServiceContractReceiptInput,
): ServiceContractReceiptInput {
  return {
    ...input,
    description: input.description.trim(),
    notes: input.notes?.trim() || null,
  };
}
