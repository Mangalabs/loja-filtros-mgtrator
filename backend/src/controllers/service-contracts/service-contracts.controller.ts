import {
  createServiceContract,
  createServiceContractAttachment,
  listServiceContractAttachments,
  getServiceContractById,
  getServiceContractAttachment,
  lockServiceContract,
  listServiceContracts,
  serviceContractClientExists,
  serviceContractFiscalServiceExists,
  updateServiceContract,
  upsertServiceContractAttachment,
  type ServiceContract,
  type ServiceContractInput,
  type ServiceContractStatus,
  type ServiceContractValueCalculationMode,
} from "../../models/service-contracts/service-contracts.model.js";
import { AppError } from "../../shared/errors/app-error.js";
import {
  getServiceContractExpenseAnalytics,
  listServiceContractExpensesForReport,
  type ServiceContractExpenseCategory,
} from "../../models/service-contract-expenses/service-contract-expenses.model.js";
import {
  getServiceContractReceiptAnalytics,
  listServiceContractReceiptsForReport,
} from "../../models/service-contract-receipts/service-contract-receipts.model.js";
import { listServiceFiscalDocuments } from "../../models/service-fiscal-documents/service-fiscal-documents.model.js";
import { generateReportPdf } from "../../integrations/pdf/report-pdf.js";
import { db } from "../../database/knex.js";
import { listContractPeriods, type ContractPeriod } from "../../models/service-contracts/service-contract-periods.model.js";
import { defaultContractPeriods } from "../../shared/service-contract-periods.js";

export async function indexServiceContracts(filters: {
  branchId: string;
  page: number;
  limit: number;
  search?: string;
  status?: ServiceContractStatus;
}) {
  const page = await listServiceContracts({
    ...filters,
    search: filters.search?.trim() || undefined,
  });

  return {
    code: 200,
    status: "success",
    data: {
      ...page,
      items: page.items.map(presentServiceContract),
    },
  };
}

export async function showServiceContract(id: string, branchId: string) {
  const contract = await getServiceContractById(id, branchId);

  if (!contract) {
    throw new AppError("Contrato de servico nao encontrado nesta filial.", 404);
  }

  return {
    code: 200,
    status: "success",
    data: presentServiceContract(contract),
  };
}

export async function showServiceContractAnalytics(
  id: string,
  branchId: string,
) {
  const contract = await requireServiceContract(id, branchId);
  const [expenseAnalytics, receiptAnalytics, periods] = await Promise.all([
    getServiceContractExpenseAnalytics(id, branchId),
    getServiceContractReceiptAnalytics(id, branchId),
    listContractPeriods(id, branchId),
  ]);

  return {
    code: 200,
    status: "success",
    data: serviceContractAnalytics(contract, expenseAnalytics, receiptAnalytics, periods),
  };
}

export async function generateServiceContractReport(
  id: string,
  branchId: string,
) {
  const contract = await requireServiceContract(id, branchId);
  const [expenseAnalytics, receiptAnalytics, expenses, receipts, periods] = await Promise.all([
    getServiceContractExpenseAnalytics(id, branchId),
    getServiceContractReceiptAnalytics(id, branchId),
    listServiceContractExpensesForReport(id, branchId),
    listServiceContractReceiptsForReport(id, branchId),
    listContractPeriods(id, branchId),
  ]);
  const analytics = serviceContractAnalytics(
    contract,
    expenseAnalytics,
    receiptAnalytics,
    periods,
  );

  return generateReportPdf({
    title: `Contrato de serviço — ${contract.name}`,
    subtitle: [
      contract.clientName,
      contract.contractNumber ? `Contrato nº ${contract.contractNumber}` : null,
    ]
      .filter(Boolean)
      .join(" · "),
    generatedAt: new Date(),
    periodLabel: `${formatDate(contract.startDate)} a ${formatDate(contract.endDate)}`,
    metrics: [
      { label: "Valor base original", value: formatCurrency(contract.totalValue) },
      { label: "Total previsto ajustado", value: formatCurrency(analytics.totalPlannedRevenue) },
      { label: "Receita prevista média mensal", value: formatCurrency(analytics.monthlyRevenue) },
      { label: "Total recebido", value: formatCurrency(analytics.totalReceived) },
      { label: "Valor a receber", value: formatCurrency(analytics.receivableAmount) },
      { label: "Gastos pagos", value: formatCurrency(analytics.totalExpenses) },
      { label: "Saldo do contrato", value: formatCurrency(analytics.remainingValue) },
      { label: "Caixa realizado", value: formatCurrency(analytics.actualCashResult) },
      { label: "Custo sobre o contrato", value: formatPercentage(analytics.costPercentage) },
      { label: "Margem atual", value: formatPercentage(analytics.remainingPercentage) },
      { label: "Gasto médio mensal", value: formatCurrency(analytics.averageMonthlyExpense) },
      { label: "Resultado médio mensal", value: formatCurrency(analytics.averageMonthlyResult) },
    ],
    sections: [
      {
        title: "Evolução mensal",
        emptyMessage: "Nenhum período disponível.",
        columns: [
          { label: "Mês" },
          { label: "Receita prevista", align: "right" },
          { label: "Recebido", align: "right" },
          { label: "Gastos pagos", align: "right" },
          { label: "Resultado de caixa", align: "right" },
          { label: "Saldo do contrato", align: "right" },
        ],
        rows: analytics.monthly.map((month) => [
          month.label,
          formatCurrency(month.plannedRevenue),
          formatCurrency(month.receivedRevenue),
          formatCurrency(month.expenses),
          formatCurrency(month.cashResult),
          formatCurrency(month.remainingContractValue),
        ]),
      },
      {
        title: "Recebimentos registrados",
        emptyMessage: "Nenhum recebimento registrado.",
        columns: [
          { label: "Data" },
          { label: "Descrição" },
          { label: "Valor", align: "right" },
          { label: "Responsável" },
        ],
        rows: receipts.map((receipt) => [
          formatDate(receipt.receivedDate),
          receipt.description,
          formatCurrency(receipt.amount),
          receipt.createdByUserName,
        ]),
      },
      {
        title: "Gastos por categoria",
        emptyMessage: "Nenhum gasto registrado.",
        columns: [
          { label: "Categoria" },
          { label: "Valor", align: "right" },
          { label: "Participação", align: "right" },
        ],
        rows: analytics.categories.map((category) => [
          expenseCategoryLabel(category.category),
          formatCurrency(category.amount),
          formatPercentage(category.percentage),
        ]),
      },
      {
        title: "Gastos registrados",
        emptyMessage: "Nenhum gasto registrado.",
        columns: [
          { label: "Data" },
          { label: "Categoria" },
          { label: "Descrição" },
          { label: "Valor", align: "right" },
          { label: "Responsável" },
        ],
        rows: expenses.map((expense) => [
          formatDate(expense.expenseDate),
          expenseCategoryLabel(expense.category),
          expense.description,
          formatCurrency(expense.amount),
          expense.createdByUserName,
        ]),
      },
    ],
  });
}

export async function generateServiceContractAiAnalysis(
  id: string,
  branchId: string,
  includeFiscalDocuments: boolean,
) {
  const contract = await requireServiceContract(id, branchId);
  const [
    expenseAnalytics,
    receiptAnalytics,
    expenses,
    receipts,
    fiscalDocumentsPage,
    periods,
  ] = await Promise.all([
    getServiceContractExpenseAnalytics(id, branchId),
    getServiceContractReceiptAnalytics(id, branchId),
    listServiceContractExpensesForReport(id, branchId),
    listServiceContractReceiptsForReport(id, branchId),
    includeFiscalDocuments
      ? listServiceFiscalDocuments({
          branchId,
          serviceContractId: id,
          limit: 500,
          offset: 0,
        })
      : Promise.resolve(null),
    listContractPeriods(id, branchId),
  ]);
  const analytics = serviceContractAnalytics(
    contract,
    expenseAnalytics,
    receiptAnalytics,
    periods,
  );
  const presentedContract = presentServiceContract(contract);

  return {
    schemaVersion: "1.2",
    documentType: "service_contract_financial_analysis",
    generatedAt: new Date().toISOString(),
    language: "pt-BR",
    currency: "BRL",
    dataHandlingNotice:
      "Este arquivo contem dados comerciais e deve ser compartilhado apenas com ferramentas de IA aprovadas pela empresa.",
    interpretationNotes: [
      "Todos os valores monetarios sao numeros em reais (BRL).",
      "A previsao inicial distribui o total pelos meses da vigencia, com ajuste de centavos no ultimo mes. Ajustes por periodo substituem apenas os meses selecionados.",
      "O valor base original e preservado. Total previsto ajustado soma os valores de cada periodo; a receita mensal do resumo e a media desses valores.",
      "Receita recebida representa apenas valores efetivamente registrados pelos usuarios.",
      "Os gastos afetam o saldo total no mes da data registrada para o pagamento.",
      "Resultado de caixa mensal e o valor recebido no mes menos os gastos pagos no mesmo periodo.",
      "Saldo restante e o valor total do contrato menos os gastos acumulados; nao representa saldo bancario.",
    ],
    contract: {
      sourceId: contract.id,
      name: contract.name,
      contractNumber: contract.contractNumber,
      status: contract.status,
      valueCalculationMode: contract.valueCalculationMode,
      enteredMonthlyValue: contract.monthlyValue
        ? Number(contract.monthlyValue)
        : null,
      clientName: contract.clientName,
      fiscalServiceName: contract.fiscalServiceName,
      notes: contract.notes,
      period: {
        startDate: dateOnly(contract.startDate),
        endDate: dateOnly(contract.endDate),
        approximateDurationMonths: presentedContract.durationMonths,
      },
      hasAttachment: Boolean(contract.attachmentFileName),
      createdAt: contract.createdAt.toISOString(),
      updatedAt: contract.updatedAt.toISOString(),
    },
    financialSummary: {
      contractedValue: Number(contract.totalValue),
      adjustedContractValue: Number(analytics.totalPlannedRevenue),
      plannedMonthlyRevenue: Number(analytics.monthlyRevenue),
      receivedRevenue: Number(analytics.totalReceived),
      receivableAmount: Number(analytics.receivableAmount),
      paidExpenses: Number(analytics.totalExpenses),
      remainingContractValue: Number(analytics.remainingValue),
      actualCashResult: Number(analytics.actualCashResult),
      receiptProgressPercentage: Number(analytics.receiptProgressPercentage),
      contractCostPercentage: Number(analytics.costPercentage),
      remainingMarginPercentage: Number(analytics.remainingPercentage),
      elapsedContractMonths: analytics.elapsedContractMonths,
      averageMonthlyExpense: Number(analytics.averageMonthlyExpense),
      averageMonthlyResult: Number(analytics.averageMonthlyResult),
    },
    monthlyEvolution: analytics.monthly.map((month) => ({
      period: month.period,
      label: month.label,
      plannedRevenue: Number(month.plannedRevenue),
      receivedRevenue: Number(month.receivedRevenue),
      paidExpenses: Number(month.expenses),
      monthlyResult: Number(month.result),
      cashResult: Number(month.cashResult),
      plannedVariance: Number(month.plannedVariance),
      cumulativeReceived: Number(month.cumulativeReceived),
      cumulativeExpenses: Number(month.cumulativeExpenses),
      actualCashBalance: Number(month.actualCashBalance),
      remainingContractValue: Number(month.remainingContractValue),
    })),
    expenseCategories: analytics.categories.map((category) => ({
      category: category.category,
      label: expenseCategoryLabel(category.category),
      amount: Number(category.amount),
      percentageOfExpenses: Number(category.percentage),
    })),
    expenses: {
      total: Number(contract.expenseCount),
      included: expenses.length,
      truncated: expenses.length < Number(contract.expenseCount),
      items: expenses.map((expense) => ({
        date: dateOnly(expense.expenseDate),
        category: expense.category,
        categoryLabel: expenseCategoryLabel(expense.category),
        description: expense.description,
        amount: Number(expense.amount),
        notes: expense.notes,
      })),
    },
    receipts: {
      total: receiptAnalytics.count,
      included: receipts.length,
      truncated: receipts.length < receiptAnalytics.count,
      items: receipts.map((receipt) => ({
        date: dateOnly(receipt.receivedDate),
        description: receipt.description,
        amount: Number(receipt.amount),
        notes: receipt.notes,
      })),
    },
    fiscalDocuments: fiscalDocumentsPage
      ? {
          included: true,
          total: fiscalDocumentsPage.total,
          returned: fiscalDocumentsPage.data.length,
          truncated:
            fiscalDocumentsPage.data.length < fiscalDocumentsPage.total,
          items: fiscalDocumentsPage.data.map((document) => ({
            fiscalServiceName: document.fiscalServiceName,
            environment: document.environment,
            status: document.status,
            dpsNumber: document.dpsNumber,
            nfseNumber: document.nfseNumber,
            issuedAt: document.issuedAt.toISOString(),
            authorizedAt: document.authorizedAt?.toISOString() ?? null,
            cancelledAt: document.cancelledAt?.toISOString() ?? null,
            cancellationReason: document.cancellationReason,
            rejectionReason: document.rejectionReason,
          })),
        }
      : {
          included: false,
          reason:
            "O usuario que gerou o arquivo nao possui permissao para consultar documentos fiscais.",
        },
  };
}

export async function storeServiceContract(
  branchId: string,
  createdByUserId: string,
  input: ServiceContractPayload,
) {
  await ensureServiceContractRelations(branchId, input);

  const contract = await createServiceContract(
    branchId,
    createdByUserId,
    normalizeServiceContractInput(input),
  );

  return {
    code: 201,
    status: "success",
    data: presentServiceContract(contract),
  };
}

export async function replaceServiceContract(
  id: string,
  branchId: string,
  input: ServiceContractPayload,
) {
  await ensureServiceContractRelations(branchId, input);
  const normalized = normalizeServiceContractInput(input);
  const contract = await db.transaction(async (trx) => {
    if (!(await lockServiceContract(id, branchId, trx))) return undefined;
    const existing = await getServiceContractById(id, branchId, trx);
    if (existing?.hasPeriodAdjustments && (
      dateOnly(existing.startDate) !== normalized.startDate ||
      dateOnly(existing.endDate) !== normalized.endDate ||
      Number(existing.totalValue) !== normalized.totalValue ||
      existing.valueCalculationMode !== normalized.valueCalculationMode ||
      Number(existing.monthlyValue) !== Number(normalized.monthlyValue)
    )) {
      throw new AppError("Este contrato possui ajustes por periodo. Altere os valores em Valores por periodo no painel financeiro para preservar os demais meses.", 409);
    }
    return updateServiceContract(id, branchId, normalized, trx);
  });

  if (!contract) {
    throw new AppError("Contrato de servico nao encontrado nesta filial.", 404);
  }

  return {
    code: 200,
    status: "success",
    data: presentServiceContract(contract),
  };
}

export async function replaceServiceContractAttachment(
  id: string,
  branchId: string,
  uploadedByUserId: string,
  input: {
    fileName: string;
    mimeType: string | undefined;
    content: unknown;
  },
) {
  if (!(await getServiceContractById(id, branchId))) {
    throw new AppError("Contrato de servico nao encontrado nesta filial.", 404);
  }

  const contract = await upsertServiceContractAttachment({
    branchId,
    serviceContractId: id,
    uploadedByUserId,
    ...validateContractAttachment(input),
  });

  return { code: 200, status: "success", data: presentServiceContract(contract) };
}

export async function storeServiceContractAttachment(
  id: string, branchId: string, uploadedByUserId: string,
  input: { fileName: string; mimeType: string | undefined; content: unknown },
) {
  await requireServiceContract(id, branchId);
  const data = await createServiceContractAttachment({
    branchId, serviceContractId: id, uploadedByUserId,
    ...validateContractAttachment(input),
  });
  return { code: 201, status: "success", data };
}

export async function indexServiceContractAttachments(id: string, branchId: string, page: number, limit: number) {
  await requireServiceContract(id, branchId);
  return { code: 200, status: "success", data: await listServiceContractAttachments(id, branchId, page, limit) };
}

function validateContractAttachment(input: {
  fileName: string; mimeType: string | undefined; content: unknown;
}) {
  const mimeType = input.mimeType?.split(";", 1)[0]?.trim().toLowerCase();

  if (mimeType !== "application/pdf") {
    throw new AppError("Envie o contrato em formato PDF.", 415);
  }

  if (!Buffer.isBuffer(input.content) || input.content.length === 0) {
    throw new AppError("O arquivo PDF do contrato esta vazio ou invalido.", 422);
  }

  if (input.content.length > 50 * 1024 * 1024) {
    throw new AppError("O arquivo PDF deve ter no maximo 50 MB.", 413);
  }

  if (input.content.subarray(0, 5).toString("ascii") !== "%PDF-") {
    throw new AppError("O arquivo enviado nao possui um PDF valido.", 422);
  }

  return {
    fileName: sanitizeAttachmentFileName(input.fileName),
    mimeType,
    content: input.content,
  };
}

export async function downloadServiceContractAttachment(
  id: string,
  branchId: string,
  attachmentId?: string,
) {
  const attachment = await getServiceContractAttachment(id, branchId, attachmentId);

  if (!attachment) {
    throw new AppError("Contrato sem arquivo PDF anexado nesta filial.", 404);
  }

  return attachment;
}

async function ensureServiceContractRelations(
  branchId: string,
  input: ServiceContractPayload,
) {
  if (!(await serviceContractClientExists(input.clientId, branchId))) {
    throw new AppError("Cliente informado nao esta disponivel nesta filial.", 422);
  }

  if (
    input.fiscalServiceId &&
    !(await serviceContractFiscalServiceExists(input.fiscalServiceId, branchId))
  ) {
    throw new AppError(
      "Servico fiscal informado nao esta disponivel nesta filial.",
      422,
    );
  }
}

function normalizeServiceContractInput(
  input: ServiceContractPayload,
): ServiceContractInput {
  const valueCalculationMode = input.valueCalculationMode ?? "TOTAL";
  const monthlyValue =
    valueCalculationMode === "MONTHLY" ? input.monthlyValue ?? null : null;
  const durationMonths = calculateApproximateDurationMonths(
    input.startDate,
    input.endDate,
  );
  const totalValue =
    valueCalculationMode === "MONTHLY" && monthlyValue !== null
      ? roundCurrency(monthlyValue * durationMonths)
      : input.totalValue ?? 0;

  return {
    ...input,
    name: input.name.trim(),
    contractNumber: input.contractNumber?.trim() || null,
    totalValue,
    valueCalculationMode,
    monthlyValue,
    notes: input.notes?.trim() || null,
  };
}

function sanitizeAttachmentFileName(fileName: string) {
  const sanitized = fileName
    .trim()
    .replace(/[\\/]/g, "-")
    .replace(/[\r\n"]/g, "");

  return sanitized.toLowerCase().endsWith(".pdf")
    ? sanitized.slice(0, 255)
    : `${(sanitized || "contrato").slice(0, 251)}.pdf`;
}

function presentServiceContract(contract: ServiceContract) {
  const durationMonths = calculateApproximateDurationMonths(
    contract.startDate,
    contract.endDate,
  );

  return {
    ...contract,
    durationMonths,
    averageMonthlyValue:
      contract.valueCalculationMode === "MONTHLY" && contract.monthlyValue
        ? Number(contract.monthlyValue).toFixed(2)
        : (Number(contract.totalValue) / durationMonths).toFixed(2),
  };
}

async function requireServiceContract(id: string, branchId: string) {
  const contract = await getServiceContractById(id, branchId);

  if (!contract) {
    throw new AppError("Contrato de servico nao encontrado nesta filial.", 404);
  }

  return contract;
}

function serviceContractAnalytics(
  contract: ServiceContract,
  expenseAnalytics: Awaited<
    ReturnType<typeof getServiceContractExpenseAnalytics>
  >,
  receiptAnalytics: Awaited<
    ReturnType<typeof getServiceContractReceiptAnalytics>
  >,
  storedPeriods: ContractPeriod[],
) {
  const periods = storedPeriods.length ? storedPeriods : defaultContractPeriods(contract);
  const totalValue = periods.reduce((sum, row) => sum + Math.round(Number(row.amount) * 100), 0) / 100;
  const totalExpenses = Number(contract.recordedExpenseTotal);
  const totalReceived = Number(receiptAnalytics.total);
  const monthlyRevenue = totalValue / periods.length;
  const plannedByPeriod = new Map(periods.map((row) => [row.period, Number(row.amount)]));
  const monthlyExpenses = new Map(
    expenseAnalytics.monthly.map((month) => [month.period, Number(month.amount)]),
  );
  const monthlyReceipts = new Map(
    receiptAnalytics.monthly.map((month) => [month.period, Number(month.amount)]),
  );
  const contractPeriods = periods.map((row) => row.period);
  const allPeriods = Array.from(
    new Set([
      ...contractPeriods,
      ...monthlyExpenses.keys(),
      ...monthlyReceipts.keys(),
    ]),
  ).sort();
  const currentPeriod = new Date().toISOString().slice(0, 7);
  const elapsedContractMonths = contractPeriods.filter(
    (period) => period <= currentPeriod,
  ).length;
  const averageMonthlyExpense =
    elapsedContractMonths > 0 ? totalExpenses / elapsedContractMonths : 0;
  const averageMonthlyReceived =
    elapsedContractMonths > 0 ? totalReceived / elapsedContractMonths : 0;
  let cumulativeExpenses = 0;
  let cumulativeReceived = 0;

  return {
    contractId: contract.id,
    totalPlannedRevenue: totalValue.toFixed(2),
    monthlyRevenue: monthlyRevenue.toFixed(2),
    totalReceived: totalReceived.toFixed(2),
    receivableAmount: (totalValue - totalReceived).toFixed(2),
    totalExpenses: totalExpenses.toFixed(2),
    remainingValue: (totalValue - totalExpenses).toFixed(2),
    actualCashResult: (totalReceived - totalExpenses).toFixed(2),
    receiptProgressPercentage:
      totalValue > 0 ? ((totalReceived / totalValue) * 100).toFixed(2) : "0.00",
    costPercentage:
      totalValue > 0 ? ((totalExpenses / totalValue) * 100).toFixed(2) : "0.00",
    remainingPercentage:
      totalValue > 0
        ? (((totalValue - totalExpenses) / totalValue) * 100).toFixed(2)
        : "0.00",
    elapsedContractMonths,
    averageMonthlyReceived: averageMonthlyReceived.toFixed(2),
    averageMonthlyExpense: averageMonthlyExpense.toFixed(2),
    averageMonthlyResult: (monthlyRevenue - averageMonthlyExpense).toFixed(2),
    averageMonthlyCashResult: (
      averageMonthlyReceived - averageMonthlyExpense
    ).toFixed(2),
    monthly: allPeriods.map((period) => {
      const expenses = monthlyExpenses.get(period) ?? 0;
      const receivedRevenue = monthlyReceipts.get(period) ?? 0;
      const plannedRevenue = plannedByPeriod.get(period) ?? 0;
      cumulativeExpenses += expenses;
      cumulativeReceived += receivedRevenue;

      return {
        period,
        label: formatMonth(period),
        plannedRevenue: plannedRevenue.toFixed(2),
        receivedRevenue: receivedRevenue.toFixed(2),
        expenses: expenses.toFixed(2),
        result: (plannedRevenue - expenses).toFixed(2),
        cashResult: (receivedRevenue - expenses).toFixed(2),
        plannedVariance: (receivedRevenue - plannedRevenue).toFixed(2),
        cumulativeReceived: cumulativeReceived.toFixed(2),
        cumulativeExpenses: cumulativeExpenses.toFixed(2),
        actualCashBalance: (cumulativeReceived - cumulativeExpenses).toFixed(2),
        remainingContractValue: (totalValue - cumulativeExpenses).toFixed(2),
      };
    }),
    categories: expenseAnalytics.categories.map((category) => {
      const amount = Number(category.amount);

      return {
        category: category.category,
        amount: amount.toFixed(2),
        percentage:
          totalExpenses > 0
            ? ((amount / totalExpenses) * 100).toFixed(2)
            : "0.00",
      };
    }),
  };
}

function expenseCategoryLabel(category: ServiceContractExpenseCategory) {
  return {
    MATERIALS: "Materiais e peças",
    LABOR: "Mão de obra",
    TRAVEL: "Deslocamento",
    FUEL: "Combustível",
    ACCOMMODATION: "Hospedagem",
    MEALS: "Alimentação",
    THIRD_PARTY: "Terceirizados",
    TAXES: "Impostos e taxas",
    OTHER: "Outros",
  }[category];
}

function formatMonth(period: string) {
  const [year, month] = period.split("-").map(Number);
  return new Intl.DateTimeFormat("pt-BR", {
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(Date.UTC(year, month - 1, 1)));
}

function formatDate(value: string | Date) {
  const date = new Date(`${dateOnly(value)}T00:00:00Z`);
  return new Intl.DateTimeFormat("pt-BR", { timeZone: "UTC" }).format(date);
}

function dateOnly(value: string | Date) {
  return value instanceof Date
    ? value.toISOString().slice(0, 10)
    : value.slice(0, 10);
}

function formatCurrency(value: string | number) {
  return Number(value).toLocaleString("pt-BR", {
    style: "currency",
    currency: "BRL",
  });
}

function formatPercentage(value: string | number) {
  return `${Number(value).toLocaleString("pt-BR", { maximumFractionDigits: 2 })}%`;
}

function calculateApproximateDurationMonths(startDate: string, endDate: string) {
  const startTime = parseDateOnly(startDate);
  const endTime = parseDateOnly(endDate);
  const inclusiveDays = Math.floor((endTime - startTime) / 86_400_000) + 1;
  const averageDaysPerMonth = 365.25 / 12;

  return Math.max(
    1,
    Math.round((inclusiveDays / averageDaysPerMonth) * 10) / 10,
  );
}

function roundCurrency(value: number) {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

function parseDateOnly(value: string | Date) {
  const dateOnly =
    value instanceof Date ? value.toISOString().slice(0, 10) : value.slice(0, 10);
  const [year, month, day] = dateOnly.split("-").map(Number);
  return Date.UTC(year, month - 1, day);
}

type ServiceContractPayload = Omit<
  ServiceContractInput,
  "totalValue" | "valueCalculationMode" | "monthlyValue"
> & {
  totalValue?: number;
  valueCalculationMode?: ServiceContractValueCalculationMode;
  monthlyValue?: number | null;
};
