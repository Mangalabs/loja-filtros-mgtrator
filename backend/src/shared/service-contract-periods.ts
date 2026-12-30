import type { ContractPeriod } from "../models/service-contracts/service-contract-periods.model.js";

/** Calendar-month forecast. Allocate cents exactly, including the final remainder. */
export function defaultContractPeriods(contract: {
  startDate: string | Date; endDate: string | Date; totalValue: string;
}): ContractPeriod[] {
  const datePart = (value: string | Date) => value instanceof Date
    ? value.toISOString().slice(0, 7) : value.slice(0, 7);
  const [startYear, startMonth] = datePart(contract.startDate).split("-").map(Number);
  const [endYear, endMonth] = datePart(contract.endDate).split("-").map(Number);
  const count = (endYear - startYear) * 12 + endMonth - startMonth + 1;
  if (count < 1 || count > 1200) throw new Error("Invalid contract period duration");
  const cents = Math.round(Number(contract.totalValue) * 100);
  const perPeriod = Math.floor(cents / count);
  return Array.from({ length: count }, (_, index) => {
    const month = startYear * 12 + startMonth - 1 + index;
    return {
      period: `${Math.floor(month / 12)}-${String(month % 12 + 1).padStart(2, "0")}`,
      amount: ((perPeriod + (index === count - 1 ? cents % count : 0)) / 100).toFixed(2),
    };
  });
}
