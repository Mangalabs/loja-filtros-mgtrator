import type { ErrorRequestHandler } from "express";
import { ZodError } from "zod";
import { isDatabaseError } from "../database/database-error.js";
import { AppError } from "../errors/app-error.js";

export const errorHandler: ErrorRequestHandler = (
  error,
  _request,
  response,
  _next,
) => {
  if (isPayloadTooLargeError(error)) {
    const fileLimit = "limit" in error && (error.limit === 10 * 1024 * 1024 || error.limit === 50 * 1024 * 1024)
      ? Number(error.limit) / (1024 * 1024) : null;
    response.status(413).json({
      code: 413,
      status: "error",
      message: fileLimit
        ? `O arquivo enviado deve ter no maximo ${fileLimit} MB.`
        : "O conteudo enviado excede o limite permitido.",
    });
    return;
  }

  if (error instanceof AppError) {
    response.status(error.statusCode).json({
      code: error.statusCode,
      status: "error",
      message: error.message,
      ...(error.details ? { errors: error.details } : {}),
    });
    return;
  }

  if (error instanceof ZodError) {
    const details = error.issues.map((issue) => ({
      field: issue.path.join(".") || undefined,
      message: issue.message,
    }));

    response.status(422).json({
      code: 422,
      status: "error",
      message: "Dados invalidos.",
      errors: details,
    });
    return;
  }

  if (isDatabaseError(error)) {
    if (error.code === "23505") {
      const message = getUniqueConstraintMessage(error.constraint);

      response.status(409).json({
        code: 409,
        status: "error",
        message,
      });
      return;
    }

    if (error.code === "23503") {
      const message = getForeignKeyConstraintMessage(error.constraint);

      response.status(422).json({
        code: 422,
        status: "error",
        message,
      });
      return;
    }

    if (["42703", "42P01"].includes(error.code ?? "")) {
      response.status(500).json({
        code: 500,
        status: "error",
        message:
          "Estrutura do banco desatualizada. Rode as migrations e reinicie o backend.",
      });
      return;
    }
  }

  console.error(error);

  response.status(500).json({
    code: 500,
    status: "error",
    message: "Internal server error",
  });
};

function isPayloadTooLargeError(error: unknown) {
  return (
    typeof error === "object" &&
    error !== null &&
    "type" in error &&
    error.type === "entity.too.large"
  );
}

function getUniqueConstraintMessage(constraint?: string) {
  const messages: Record<string, string> = {
    brands_name_unique: "Ja existe um fabricante com esse nome.",
    product_groups_name_unique: "Ja existe um grupo de produto com esse nome.",
    products_barcode_unique_not_empty:
      "Ja existe um produto com esse codigo de barras.",
    users_email_unique: "Ja existe um usuario com esse email.",
    branches_name_unique: "Ja existe uma filial com esse nome.",
    branches_code_unique: "Ja existe uma filial com esse codigo.",
    cash_register_sessions_one_open_unique: "Ja existe um caixa aberto.",
    cash_register_sessions_one_open_per_branch_unique:
      "Ja existe um caixa aberto para esta filial.",
    fiscal_services_branch_name_unique:
      "Ja existe um servico fiscal com esse nome nesta filial.",
    whatsapp_channels_phone_number_unique:
      "Este numero do WhatsApp ja foi cadastrado.",
    whatsapp_channels_provider_phone_number_unique:
      "Este numero da Meta ja esta conectado a outro canal.",
    service_contracts_branch_number_unique:
      "Ja existe um contrato com esse numero nesta filial.",
  };

  return constraint
    ? (messages[constraint] ?? "Registro duplicado.")
    : "Registro duplicado.";
}

function getForeignKeyConstraintMessage(constraint?: string) {
  const messages: Record<string, string> = {
    products_brand_id_foreign: "Fabricante informado nao encontrado.",
    products_group_id_foreign: "Grupo de produto informado nao encontrado.",
    product_suppliers_product_id_foreign: "Produto informado nao encontrado.",
    product_suppliers_supplier_id_foreign:
      "Fornecedor informado nao encontrado.",
    stock_movements_product_id_foreign: "Produto informado nao encontrado.",
    stock_movements_supplier_id_foreign: "Fornecedor informado nao encontrado.",
    service_contracts_client_id_foreign:
      "Cliente informado nao encontrado.",
    service_contracts_fiscal_service_id_foreign:
      "Servico fiscal informado nao encontrado.",
  };

  return constraint
    ? (messages[constraint] ?? "Registro relacionado nao encontrado.")
    : "Registro relacionado nao encontrado.";
}
