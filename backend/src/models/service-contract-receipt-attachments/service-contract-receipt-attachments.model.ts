import { db } from "../../database/knex.js";

export type ServiceContractReceiptAttachment = {
  id: string;
  branchId: string;
  serviceContractId: string;
  serviceContractReceiptId: string;
  uploadedByUserId: string;
  uploadedByUserName: string;
  fileName: string;
  mimeType: "application/pdf" | "application/xml";
  fileSize: number;
  createdAt: Date;
};

const attachmentColumns = [
  "service_contract_receipt_attachments.id",
  "service_contract_receipt_attachments.branch_id as branchId",
  "service_contract_receipt_attachments.service_contract_id as serviceContractId",
  "service_contract_receipt_attachments.service_contract_receipt_id as serviceContractReceiptId",
  "service_contract_receipt_attachments.uploaded_by_user_id as uploadedByUserId",
  "receipt_attachment_users.name as uploadedByUserName",
  "service_contract_receipt_attachments.file_name as fileName",
  "service_contract_receipt_attachments.mime_type as mimeType",
  "service_contract_receipt_attachments.file_size as fileSize",
  "service_contract_receipt_attachments.created_at as createdAt",
];

export async function listServiceContractReceiptAttachments(
  serviceContractReceiptId: string,
  serviceContractId: string,
  branchId: string,
) {
  return attachmentsQuery()
    .where({
      "service_contract_receipt_attachments.service_contract_receipt_id":
        serviceContractReceiptId,
      "service_contract_receipt_attachments.service_contract_id":
        serviceContractId,
      "service_contract_receipt_attachments.branch_id": branchId,
    })
    .orderBy("service_contract_receipt_attachments.created_at", "desc")
    .orderBy("service_contract_receipt_attachments.id", "desc");
}

export async function createServiceContractReceiptAttachment(input: {
  branchId: string;
  serviceContractId: string;
  serviceContractReceiptId: string;
  uploadedByUserId: string;
  fileName: string;
  mimeType: "application/pdf" | "application/xml";
  content: Buffer;
}) {
  const [created] = await db("service_contract_receipt_attachments")
    .insert({
      branch_id: input.branchId,
      service_contract_id: input.serviceContractId,
      service_contract_receipt_id: input.serviceContractReceiptId,
      uploaded_by_user_id: input.uploadedByUserId,
      file_name: input.fileName,
      mime_type: input.mimeType,
      file_size: input.content.length,
      content: input.content,
    })
    .returning("id");

  return attachmentsQuery()
    .where("service_contract_receipt_attachments.id", created.id)
    .first<ServiceContractReceiptAttachment>();
}

export async function getServiceContractReceiptAttachment(
  id: string,
  serviceContractReceiptId: string,
  serviceContractId: string,
  branchId: string,
) {
  return db("service_contract_receipt_attachments")
    .where({
      id,
      service_contract_receipt_id: serviceContractReceiptId,
      service_contract_id: serviceContractId,
      branch_id: branchId,
    })
    .first<{
      fileName: string;
      mimeType: "application/pdf" | "application/xml";
      content: Buffer;
    }>(["file_name as fileName", "mime_type as mimeType", "content"]);
}

function attachmentsQuery() {
  return db("service_contract_receipt_attachments")
    .join(
      { receipt_attachment_users: "users" },
      "receipt_attachment_users.id",
      "service_contract_receipt_attachments.uploaded_by_user_id",
    )
    .select<ServiceContractReceiptAttachment[]>(attachmentColumns);
}
