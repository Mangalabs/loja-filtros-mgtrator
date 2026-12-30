import type { Knex } from "knex";
import { db } from "../../database/knex.js";

export type ContractPeriod = { period: string; amount: string };

export function listContractPeriods(id: string, branchId: string, connection: Knex = db) {
  return connection("service_contract_periods")
    .where({ service_contract_id: id, branch_id: branchId })
    .select<ContractPeriod[]>("period", "amount")
    .orderBy("period");
}

export async function saveContractPeriods(
  id: string, branchId: string, userId: string, reason: string,
  before: ContractPeriod[], after: ContractPeriod[], trx: Knex.Transaction,
) {
  await trx("service_contract_periods").insert(after.map((row) => ({
    service_contract_id: id, branch_id: branchId, ...row,
  }))).onConflict(["service_contract_id", "period"]).merge(["amount"]);
  await trx("service_contract_period_changes").insert({
    service_contract_id: id, branch_id: branchId, user_id: userId, reason,
    changes: JSON.stringify(after.flatMap((row, index) =>
      row.amount === before[index].amount ? [] : [{
        period: row.period, before: before[index].amount, after: row.amount,
      }],
    )),
  });
}

export function listContractPeriodChanges(id: string, branchId: string) {
  return db("service_contract_period_changes as changes")
    .join("users", "users.id", "changes.user_id")
    .where({ "changes.service_contract_id": id, "changes.branch_id": branchId })
    .select("changes.id", "changes.reason", "changes.changes", "changes.created_at as createdAt", "users.name as userName")
    .orderBy("changes.created_at", "desc").orderBy("changes.id", "desc").limit(50);
}
