import { db } from "../../database/knex.js";
import { getServiceContractById, lockServiceContract } from "../../models/service-contracts/service-contracts.model.js";
import { listContractPeriods, listContractPeriodChanges, saveContractPeriods } from "../../models/service-contracts/service-contract-periods.model.js";
import { defaultContractPeriods } from "../../shared/service-contract-periods.js";
import { AppError } from "../../shared/errors/app-error.js";

export async function indexContractPeriods(id: string, branchId: string) {
  const contract = await getServiceContractById(id, branchId);
  if (!contract) throw new AppError("Contrato nao encontrado nesta filial.", 404);
  const [stored, history] = await Promise.all([
    listContractPeriods(id, branchId), listContractPeriodChanges(id, branchId),
  ]);
  return { code: 200, status: "success", data: {
    periods: stored.length ? stored : defaultContractPeriods(contract), history,
  } };
}

export async function replaceContractPeriod(
  id: string, branchId: string, userId: string,
  input: { period: string; amount: number; scope: "SINGLE" | "FROM_PERIOD"; reason: string },
) {
  await db.transaction(async (trx) => {
    if (!(await lockServiceContract(id, branchId, trx))) {
      throw new AppError("Contrato nao encontrado nesta filial.", 404);
    }
    const contract = await getServiceContractById(id, branchId, trx);
    if (!contract) throw new AppError("Contrato nao encontrado nesta filial.", 404);
    const stored = await listContractPeriods(id, branchId, trx);
    const before = stored.length ? stored : defaultContractPeriods(contract);
    if (!before.some((row) => row.period === input.period)) {
      throw new AppError("Selecione um mes dentro da vigencia do contrato.", 422);
    }
    const after = before.map((row) => (
      row.period === input.period || (input.scope === "FROM_PERIOD" && row.period > input.period)
        ? { ...row, amount: input.amount.toFixed(2) } : row
    ));
    const totalCents = after.reduce((sum, row) => sum + Math.round(Number(row.amount) * 100), 0);
    if (!Number.isSafeInteger(totalCents) || totalCents > 99999999999999) {
      throw new AppError("O total ajustado ultrapassa o limite permitido para o contrato.", 422);
    }
    if (after.every((row, index) => row.amount === before[index].amount)) return;
    await saveContractPeriods(id, branchId, userId, input.reason, before, after, trx);
  });
  return indexContractPeriods(id, branchId);
}
