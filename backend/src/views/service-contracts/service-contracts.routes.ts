import express, { Router } from "express";
import { z } from "zod";
import {
  downloadServiceContractAttachment,
  indexServiceContractAttachments,
  storeServiceContractAttachment,
  generateServiceContractAiAnalysis,
  generateServiceContractReport,
  indexServiceContracts,
  replaceServiceContractAttachment,
  replaceServiceContract,
  showServiceContract,
  showServiceContractAnalytics,
  storeServiceContract,
} from "../../controllers/service-contracts/service-contracts.controller.js";
import {
  indexServiceContractExpenses,
  replaceServiceContractExpense,
  storeServiceContractExpense,
} from "../../controllers/service-contract-expenses/service-contract-expenses.controller.js";
import {
  indexServiceContractReceipts,
  replaceServiceContractReceipt,
  storeServiceContractReceipt,
} from "../../controllers/service-contract-receipts/service-contract-receipts.controller.js";
import {
  downloadServiceContractReceiptAttachment,
  indexServiceContractReceiptAttachments,
  storeServiceContractReceiptAttachment,
} from "../../controllers/service-contract-receipt-attachments/service-contract-receipt-attachments.controller.js";
import { requirePermission } from "../../shared/auth/authorization-middleware.js";
import { requireActiveBranchId } from "../../shared/auth/branch-context.js";
import { validateBody } from "../../shared/validation/validate-request.js";
import { indexContractPeriods, replaceContractPeriod } from "../../controllers/service-contracts/service-contract-periods.controller.js";

export const serviceContractsRoutes = Router();

const periodAdjustmentSchema = z.object({
  period: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/),
  amount: z.number().min(0).max(999999999999.99).refine(
    (value) => Number(value.toFixed(2)) === value,
    "Informe no maximo duas casas decimais.",
  ),
  scope: z.enum(["SINGLE", "FROM_PERIOD"]),
  reason: z.string().trim().min(1).max(500),
}).strict();

const statusSchema = z.enum(["DRAFT", "ACTIVE", "COMPLETED", "CANCELLED"]);
const valueCalculationModeSchema = z.enum(["TOTAL", "MONTHLY"]);
const paramsSchema = z.object({ id: z.uuid() });
const contractAttachmentParamsSchema = paramsSchema.extend({ attachmentId: z.uuid() });
const expenseParamsSchema = z.object({
  id: z.uuid(),
  expenseId: z.uuid(),
});
const receiptParamsSchema = z.object({
  id: z.uuid(),
  receiptId: z.uuid(),
});
const receiptAttachmentParamsSchema = receiptParamsSchema.extend({
  attachmentId: z.uuid(),
});
const listQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(5).max(100).default(15),
  search: z.string().trim().max(160).optional(),
  status: statusSchema.optional(),
});
const optionalText = (max: number) =>
  z
    .union([z.string().trim().max(max), z.literal(""), z.null()])
    .transform((value) => value || null);
const serviceContractSchema = z
  .object({
    clientId: z.uuid(),
    fiscalServiceId: z.union([z.uuid(), z.literal(""), z.null()]).transform(
      (value) => value || null,
    ),
    name: z.string().trim().min(1).max(160),
    contractNumber: optionalText(80),
    valueCalculationMode: valueCalculationModeSchema.default("TOTAL"),
    totalValue: z.coerce.number().positive().max(999999999999.99).optional(),
    monthlyValue: z.coerce
      .number()
      .positive()
      .max(999999999999.99)
      .nullable()
      .optional(),
    startDate: z.iso.date(),
    endDate: z.iso.date(),
    status: statusSchema,
    notes: optionalText(4000),
  })
  .strict()
  .superRefine((input, context) => {
    if (input.valueCalculationMode === "TOTAL" && !input.totalValue) {
      context.addIssue({
        code: "custom",
        message: "Informe o valor total do contrato.",
        path: ["totalValue"],
      });
    }

    if (input.valueCalculationMode === "MONTHLY" && !input.monthlyValue) {
      context.addIssue({
        code: "custom",
        message: "Informe o valor mensal do contrato.",
        path: ["monthlyValue"],
      });
    }
  })
  .refine((input) => input.endDate >= input.startDate, {
    message: "A data final deve ser igual ou posterior a data inicial.",
    path: ["endDate"],
  })
  .refine((input) => {
    const [startYear, startMonth] = input.startDate.split("-").map(Number);
    const [endYear, endMonth] = input.endDate.split("-").map(Number);
    return (endYear - startYear) * 12 + endMonth - startMonth < 1200;
  }, {
    message: "A vigencia deve abranger no maximo 1200 meses.",
    path: ["endDate"],
  });
const expenseCategorySchema = z.enum([
  "MATERIALS",
  "LABOR",
  "TRAVEL",
  "FUEL",
  "ACCOMMODATION",
  "MEALS",
  "THIRD_PARTY",
  "TAXES",
  "OTHER",
]);
const expenseSchema = z
  .object({
    category: expenseCategorySchema,
    description: z.string().trim().min(1).max(160),
    amount: z.coerce.number().positive().max(999999999999.99),
    expenseDate: z.iso.date(),
    notes: optionalText(2000),
  })
  .strict();
const expenseListQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(5).max(100).default(10),
});
const receiptSchema = z
  .object({
    description: z.string().trim().min(1).max(160),
    amount: z.coerce.number().positive().max(999999999999.99),
    receivedDate: z.iso.date(),
    notes: optionalText(2000),
  })
  .strict();
const receiptListQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(5).max(100).default(10),
});
const attachmentQuerySchema = z.object({
  filename: z.string().trim().min(1).max(255),
});

serviceContractsRoutes.get("/service-contracts/:id/periods", requirePermission("MANAGE_SERVICE_CONTRACTS"), async (request, response) => {
  const { id } = paramsSchema.parse(request.params);
  response.json(await indexContractPeriods(id, requireActiveBranchId(response.locals)));
});

serviceContractsRoutes.put("/service-contracts/:id/periods", requirePermission("MANAGE_SERVICE_CONTRACTS"), async (request, response) => {
  const { id } = paramsSchema.parse(request.params);
  response.json(await replaceContractPeriod(id, requireActiveBranchId(response.locals),
    response.locals.authenticatedUser.id, validateBody(request, periodAdjustmentSchema)));
});

serviceContractsRoutes.get(
  "/service-contracts",
  requirePermission("MANAGE_SERVICE_CONTRACTS"),
  async (request, response) => {
    const query = listQuerySchema.parse(request.query);

    response.status(200).json(
      await indexServiceContracts({
        branchId: requireActiveBranchId(response.locals),
        ...query,
      }),
    );
  },
);

serviceContractsRoutes.get(
  "/service-contracts/:id/analytics",
  requirePermission("MANAGE_SERVICE_CONTRACTS"),
  async (request, response) => {
    const { id } = paramsSchema.parse(request.params);

    response.status(200).json(
      await showServiceContractAnalytics(
        id,
        requireActiveBranchId(response.locals),
      ),
    );
  },
);

serviceContractsRoutes.get(
  "/service-contracts/:id/report.pdf",
  requirePermission("MANAGE_SERVICE_CONTRACTS"),
  async (request, response) => {
    const { id } = paramsSchema.parse(request.params);
    const pdf = await generateServiceContractReport(
      id,
      requireActiveBranchId(response.locals),
    );

    response
      .status(200)
      .setHeader("Content-Type", "application/pdf")
      .setHeader(
        "Content-Disposition",
        `attachment; filename="relatorio-contrato-${id}.pdf"`,
      )
      .setHeader("Cache-Control", "private, no-store")
      .send(pdf);
  },
);

serviceContractsRoutes.get(
  "/service-contracts/:id/analysis.json",
  requirePermission("MANAGE_SERVICE_CONTRACTS"),
  async (request, response) => {
    const { id } = paramsSchema.parse(request.params);
    const authenticatedUser = response.locals.authenticatedUser;
    const includeFiscalDocuments =
      authenticatedUser.role === "ADMIN" ||
      authenticatedUser.permissions?.includes("MANAGE_FISCAL_DOCUMENTS");
    const analysis = await generateServiceContractAiAnalysis(
      id,
      requireActiveBranchId(response.locals),
      includeFiscalDocuments,
    );

    response
      .status(200)
      .setHeader("Content-Type", "application/json; charset=utf-8")
      .setHeader(
        "Content-Disposition",
        `attachment; filename="analise-contrato-${id}.json"`,
      )
      .setHeader("Cache-Control", "private, no-store")
      .setHeader("X-Content-Type-Options", "nosniff")
      .send(JSON.stringify(analysis, null, 2));
  },
);

serviceContractsRoutes.get(
  "/service-contracts/:id",
  requirePermission("MANAGE_SERVICE_CONTRACTS"),
  async (request, response) => {
    const { id } = paramsSchema.parse(request.params);

    response
      .status(200)
      .json(
        await showServiceContract(
          id,
          requireActiveBranchId(response.locals),
        ),
      );
  },
);

serviceContractsRoutes.get(
  "/service-contracts/:id/attachment",
  requirePermission("MANAGE_SERVICE_CONTRACTS"),
  async (request, response) => {
    const { id } = paramsSchema.parse(request.params);
    const file = await downloadServiceContractAttachment(
      id,
      requireActiveBranchId(response.locals),
    );
    const encodedFileName = encodeFileName(file.fileName);

    response
      .status(200)
      .setHeader("Content-Type", file.mimeType)
      .setHeader(
        "Content-Disposition",
        `attachment; filename*=UTF-8''${encodedFileName}`,
      )
      .setHeader("Cache-Control", "private, no-store")
      .setHeader("X-Content-Type-Options", "nosniff")
      .send(file.content);
  },
);

serviceContractsRoutes.get(
  "/service-contracts/:id/attachments",
  requirePermission("MANAGE_SERVICE_CONTRACTS"),
  async (request, response) => {
    const { id } = paramsSchema.parse(request.params);
    const { page, limit } = listQuerySchema.parse(request.query);
    response.json(await indexServiceContractAttachments(id, requireActiveBranchId(response.locals), page, limit));
  },
);

serviceContractsRoutes.post(
  "/service-contracts/:id/attachments",
  requirePermission("MANAGE_SERVICE_CONTRACTS"),
  express.raw({ type: "application/pdf", limit: "50mb" }),
  async (request, response) => {
    const { id } = paramsSchema.parse(request.params);
    const { filename } = attachmentQuerySchema.parse(request.query);
    response.status(201).json(await storeServiceContractAttachment(
      id, requireActiveBranchId(response.locals), response.locals.authenticatedUser.id,
      { fileName: filename, mimeType: request.headers["content-type"], content: request.body },
    ));
  },
);

serviceContractsRoutes.get(
  "/service-contracts/:id/attachments/:attachmentId",
  requirePermission("MANAGE_SERVICE_CONTRACTS"),
  async (request, response) => {
    const { id, attachmentId } = contractAttachmentParamsSchema.parse(request.params);
    const file = await downloadServiceContractAttachment(id, requireActiveBranchId(response.locals), attachmentId);
    response.setHeader("Content-Type", file.mimeType)
      .setHeader("Content-Disposition", `attachment; filename*=UTF-8''${encodeFileName(file.fileName)}`)
      .setHeader("Cache-Control", "private, no-store")
      .setHeader("X-Content-Type-Options", "nosniff")
      .send(file.content);
  },
);

function encodeFileName(fileName: string) {
  return encodeURIComponent(fileName).replace(/[!'()*]/g, (character) =>
    `%${character.charCodeAt(0).toString(16).toUpperCase()}`,
  );
}

serviceContractsRoutes.get(
  "/service-contracts/:id/expenses",
  requirePermission("MANAGE_SERVICE_CONTRACTS"),
  async (request, response) => {
    const { id } = paramsSchema.parse(request.params);
    const query = expenseListQuerySchema.parse(request.query);

    response.status(200).json(
      await indexServiceContractExpenses({
        branchId: requireActiveBranchId(response.locals),
        serviceContractId: id,
        ...query,
      }),
    );
  },
);

serviceContractsRoutes.get(
  "/service-contracts/:id/receipts",
  requirePermission("MANAGE_SERVICE_CONTRACTS"),
  async (request, response) => {
    const { id } = paramsSchema.parse(request.params);
    const query = receiptListQuerySchema.parse(request.query);

    response.status(200).json(
      await indexServiceContractReceipts({
        branchId: requireActiveBranchId(response.locals),
        serviceContractId: id,
        ...query,
      }),
    );
  },
);

serviceContractsRoutes.get(
  "/service-contracts/:id/receipts/:receiptId/attachments",
  requirePermission("MANAGE_SERVICE_CONTRACTS"),
  async (request, response) => {
    const { id, receiptId } = receiptParamsSchema.parse(request.params);

    response.status(200).json(
      await indexServiceContractReceiptAttachments(
        id,
        receiptId,
        requireActiveBranchId(response.locals),
      ),
    );
  },
);

serviceContractsRoutes.get(
  "/service-contracts/:id/receipts/:receiptId/attachments/:attachmentId",
  requirePermission("MANAGE_SERVICE_CONTRACTS"),
  async (request, response) => {
    const { id, receiptId, attachmentId } =
      receiptAttachmentParamsSchema.parse(request.params);
    const file = await downloadServiceContractReceiptAttachment(
      attachmentId,
      id,
      receiptId,
      requireActiveBranchId(response.locals),
    );
    const encodedFileName = encodeFileName(file.fileName);
    const disposition =
      file.mimeType === "application/pdf" ? "inline" : "attachment";

    response
      .status(200)
      .setHeader("Content-Type", file.mimeType)
      .setHeader(
        "Content-Disposition",
        `${disposition}; filename*=UTF-8''${encodedFileName}`,
      )
      .setHeader("Cache-Control", "private, no-store")
      .setHeader("X-Content-Type-Options", "nosniff")
      .send(file.content);
  },
);

serviceContractsRoutes.post(
  "/service-contracts",
  requirePermission("MANAGE_SERVICE_CONTRACTS"),
  async (request, response) => {
    const input = validateBody(request, serviceContractSchema);

    response.status(201).json(
      await storeServiceContract(
        requireActiveBranchId(response.locals),
        response.locals.authenticatedUser.id as string,
        input,
      ),
    );
  },
);

serviceContractsRoutes.post(
  "/service-contracts/:id/expenses",
  requirePermission("MANAGE_SERVICE_CONTRACTS"),
  async (request, response) => {
    const { id } = paramsSchema.parse(request.params);
    const input = validateBody(request, expenseSchema);

    response.status(201).json(
      await storeServiceContractExpense(
        requireActiveBranchId(response.locals),
        id,
        response.locals.authenticatedUser.id as string,
        input,
      ),
    );
  },
);

serviceContractsRoutes.post(
  "/service-contracts/:id/receipts",
  requirePermission("MANAGE_SERVICE_CONTRACTS"),
  async (request, response) => {
    const { id } = paramsSchema.parse(request.params);
    const input = validateBody(request, receiptSchema);

    response.status(201).json(
      await storeServiceContractReceipt(
        requireActiveBranchId(response.locals),
        id,
        response.locals.authenticatedUser.id as string,
        input,
      ),
    );
  },
);

serviceContractsRoutes.post(
  "/service-contracts/:id/receipts/:receiptId/attachments",
  requirePermission("MANAGE_SERVICE_CONTRACTS"),
  express.raw({
    type: ["application/pdf", "application/xml", "text/xml"],
    limit: "10mb",
  }),
  async (request, response) => {
    const { id, receiptId } = receiptParamsSchema.parse(request.params);
    const { filename } = attachmentQuerySchema.parse(request.query);

    response.status(201).json(
      await storeServiceContractReceiptAttachment(
        id,
        receiptId,
        requireActiveBranchId(response.locals),
        response.locals.authenticatedUser.id as string,
        {
          fileName: filename,
          mimeType: request.headers["content-type"],
          content: request.body,
        },
      ),
    );
  },
);

serviceContractsRoutes.put(
  "/service-contracts/:id",
  requirePermission("MANAGE_SERVICE_CONTRACTS"),
  async (request, response) => {
    const { id } = paramsSchema.parse(request.params);
    const input = validateBody(request, serviceContractSchema);

    response.status(200).json(
      await replaceServiceContract(
        id,
        requireActiveBranchId(response.locals),
        input,
      ),
    );
  },
);

serviceContractsRoutes.put(
  "/service-contracts/:id/attachment",
  requirePermission("MANAGE_SERVICE_CONTRACTS"),
  express.raw({ type: "application/pdf", limit: "50mb" }),
  async (request, response) => {
    const { id } = paramsSchema.parse(request.params);
    const { filename } = attachmentQuerySchema.parse(request.query);

    response.status(200).json(
      await replaceServiceContractAttachment(
        id,
        requireActiveBranchId(response.locals),
        response.locals.authenticatedUser.id as string,
        {
          fileName: filename,
          mimeType: request.headers["content-type"],
          content: request.body,
        },
      ),
    );
  },
);

serviceContractsRoutes.put(
  "/service-contracts/:id/expenses/:expenseId",
  requirePermission("MANAGE_SERVICE_CONTRACTS"),
  async (request, response) => {
    const { id, expenseId } = expenseParamsSchema.parse(request.params);
    const input = validateBody(request, expenseSchema);

    response.status(200).json(
      await replaceServiceContractExpense(
        expenseId,
        requireActiveBranchId(response.locals),
        id,
        response.locals.authenticatedUser.id as string,
        input,
      ),
    );
  },
);

serviceContractsRoutes.put(
  "/service-contracts/:id/receipts/:receiptId",
  requirePermission("MANAGE_SERVICE_CONTRACTS"),
  async (request, response) => {
    const { id, receiptId } = receiptParamsSchema.parse(request.params);
    const input = validateBody(request, receiptSchema);

    response.status(200).json(
      await replaceServiceContractReceipt(
        receiptId,
        requireActiveBranchId(response.locals),
        id,
        response.locals.authenticatedUser.id as string,
        input,
      ),
    );
  },
);
