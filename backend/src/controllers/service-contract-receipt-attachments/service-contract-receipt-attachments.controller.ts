import {
  createServiceContractReceiptAttachment,
  getServiceContractReceiptAttachment,
  listServiceContractReceiptAttachments,
} from "../../models/service-contract-receipt-attachments/service-contract-receipt-attachments.model.js";
import { serviceContractReceiptExists } from "../../models/service-contract-receipts/service-contract-receipts.model.js";
import { serviceContractExists } from "../../models/service-contracts/service-contracts.model.js";
import { AppError } from "../../shared/errors/app-error.js";

const maximumAttachmentSize = 10 * 1024 * 1024;

export async function indexServiceContractReceiptAttachments(
  serviceContractId: string,
  serviceContractReceiptId: string,
  branchId: string,
) {
  await ensureReceipt(serviceContractId, serviceContractReceiptId, branchId);

  return {
    code: 200,
    status: "success",
    data: await listServiceContractReceiptAttachments(
      serviceContractReceiptId,
      serviceContractId,
      branchId,
    ),
  };
}

export async function storeServiceContractReceiptAttachment(
  serviceContractId: string,
  serviceContractReceiptId: string,
  branchId: string,
  uploadedByUserId: string,
  input: {
    fileName: string;
    mimeType: string | undefined;
    content: unknown;
  },
) {
  await ensureReceipt(serviceContractId, serviceContractReceiptId, branchId);
  const mimeType = normalizeMimeType(input.mimeType);

  if (!mimeType) {
    throw new AppError("Envie um arquivo em formato PDF ou XML.", 415);
  }

  if (!Buffer.isBuffer(input.content) || input.content.length === 0) {
    throw new AppError("O arquivo do recebimento esta vazio ou invalido.", 422);
  }

  if (input.content.length > maximumAttachmentSize) {
    throw new AppError("Cada arquivo deve ter no maximo 10 MB.", 413);
  }

  validateFileContent(input.content, mimeType);
  const attachment = await createServiceContractReceiptAttachment({
    branchId,
    serviceContractId,
    serviceContractReceiptId,
    uploadedByUserId,
    fileName: sanitizeFileName(input.fileName, mimeType),
    mimeType,
    content: input.content,
  });

  if (!attachment) {
    throw new Error(
      "Service contract receipt attachment was not found after persistence",
    );
  }

  return { code: 201, status: "success", data: attachment };
}

export async function downloadServiceContractReceiptAttachment(
  id: string,
  serviceContractId: string,
  serviceContractReceiptId: string,
  branchId: string,
) {
  await ensureReceipt(serviceContractId, serviceContractReceiptId, branchId);
  const attachment = await getServiceContractReceiptAttachment(
    id,
    serviceContractReceiptId,
    serviceContractId,
    branchId,
  );

  if (!attachment) {
    throw new AppError("Arquivo do recebimento nao encontrado nesta filial.", 404);
  }

  return attachment;
}

async function ensureReceipt(
  serviceContractId: string,
  serviceContractReceiptId: string,
  branchId: string,
) {
  if (!(await serviceContractExists(serviceContractId, branchId))) {
    throw new AppError("Contrato de servico nao encontrado nesta filial.", 404);
  }

  if (
    !(await serviceContractReceiptExists(
      serviceContractReceiptId,
      serviceContractId,
      branchId,
    ))
  ) {
    throw new AppError("Recebimento do contrato nao encontrado nesta filial.", 404);
  }
}

function normalizeMimeType(mimeType: string | undefined) {
  const normalized = mimeType?.split(";", 1)[0]?.trim().toLowerCase();

  if (normalized === "application/pdf") {
    return "application/pdf" as const;
  }

  if (normalized === "application/xml" || normalized === "text/xml") {
    return "application/xml" as const;
  }

  return undefined;
}

function validateFileContent(
  content: Buffer,
  mimeType: "application/pdf" | "application/xml",
) {
  if (mimeType === "application/pdf") {
    if (content.subarray(0, 5).toString("ascii") !== "%PDF-") {
      throw new AppError("O arquivo enviado nao possui um PDF valido.", 422);
    }

    return;
  }

  const xmlStart = content.subarray(0, Math.min(content.length, 4096))
    .toString("utf8")
    .replace(/^\uFEFF/, "")
    .trimStart();

  if (!xmlStart.startsWith("<") || /<!DOCTYPE/i.test(xmlStart)) {
    throw new AppError("O arquivo enviado nao possui um XML valido.", 422);
  }
}

function sanitizeFileName(
  fileName: string,
  mimeType: "application/pdf" | "application/xml",
) {
  const extension = mimeType === "application/pdf" ? ".pdf" : ".xml";
  const sanitized = fileName
    .trim()
    .replace(/[\\/]/g, "-")
    .replace(/[\r\n"]/g, "");
  const withoutKnownExtension = sanitized.replace(/\.(pdf|xml)$/i, "");
  const baseName = withoutKnownExtension || "arquivo-recebimento";

  return `${baseName.slice(0, 255 - extension.length)}${extension}`;
}
