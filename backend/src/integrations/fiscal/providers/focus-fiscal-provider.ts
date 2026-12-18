import { env } from "../../../config/env.js";
import { AppError } from "../../../shared/errors/app-error.js";
import { icmsCodeSupportsRegularCalculation } from "../../../shared/fiscal/nfe-tax-codes.js";
import type {
  FiscalCancelRequest,
  FiscalCancelResult,
  FiscalCheckRequest,
  FiscalCheckResult,
  FiscalIssueRequest,
  FiscalIssueResult,
  FiscalProvider,
  FiscalProviderStatus,
} from "../fiscal-provider.js";

type FocusResponsePayload = Record<string, unknown>;

type FocusNfePayload = {
  natureza_operacao: string;
  data_emissao: string;
  data_entrada_saida: string;
  tipo_documento: 0 | 1;
  local_destino: 1 | 2 | 3;
  finalidade_emissao: 1 | 2 | 3 | 4;
  consumidor_final: 1;
  presenca_comprador: 1;
  cnpj_emitente?: string;
  nome_destinatario: string;
  cpf_destinatario?: string;
  cnpj_destinatario?: string;
  inscricao_estadual_destinatario?: string;
  indicador_inscricao_estadual_destinatario: 1 | 2 | 9;
  logradouro_destinatario?: string;
  numero_destinatario?: string;
  complemento_destinatario?: string;
  bairro_destinatario?: string;
  municipio_destinatario?: string;
  uf_destinatario?: string;
  cep_destinatario?: string;
  telefone_destinatario?: string;
  email_destinatario?: string;
  valor_total: number;
  valor_produtos: number;
  valor_desconto: number;
  icms_base_calculo?: number;
  icms_valor_total?: number;
  valor_pis?: number;
  valor_cofins?: number;
  valor_ipi?: number;
  informacoes_adicionais_contribuinte?: string;
  numero_fatura?: string;
  valor_original_fatura?: number;
  valor_desconto_fatura?: number;
  valor_liquido_fatura?: number;
  duplicatas?: FocusNfeInstallmentPayload[];
  notas_referenciadas?: Array<{ chave_nfe: string }>;
  formas_pagamento: FocusNfePaymentPayload[];
  modalidade_frete: 9;
  volumes?: FocusNfeVolumePayload[];
  items: FocusNfeItemPayload[];
};

type FocusNfePaymentPayload = {
  indicador_pagamento: 0 | 1;
  forma_pagamento: string;
  valor_pagamento: number;
};

type FocusNfeInstallmentPayload = {
  numero: string;
  data_vencimento: string;
  valor: number;
};

type FocusNfeVolumePayload = {
  quantidade?: number;
  peso_bruto?: number;
};

type FocusNfeItemPayload = {
  numero_item: number;
  codigo_produto: string;
  descricao: string;
  codigo_ncm?: string;
  cfop: string;
  icms_origem: string;
  icms_situacao_tributaria: string;
  icms_modalidade_base_calculo?: "3";
  icms_base_calculo?: number;
  icms_aliquota?: number;
  icms_valor?: number;
  pis_situacao_tributaria: string;
  pis_base_calculo?: number;
  pis_aliquota_porcentual?: number;
  pis_valor?: number;
  cofins_situacao_tributaria: string;
  cofins_base_calculo?: number;
  cofins_aliquota_porcentual?: number;
  cofins_valor?: number;
  ipi_situacao_tributaria?: string;
  ipi_codigo_enquadramento_legal?: "999";
  ipi_base_calculo?: number;
  ipi_aliquota?: number;
  ipi_valor?: number;
  unidade_comercial: string;
  quantidade_comercial: number;
  valor_unitario_comercial: number;
  valor_bruto: number;
  valor_desconto: number;
  unidade_tributavel: string;
  quantidade_tributavel: number;
  valor_unitario_tributavel: number;
};

export class FocusFiscalProvider implements FiscalProvider {
  async cancel(request: FiscalCancelRequest): Promise<FiscalCancelResult> {
    ensureFocusConfiguration(request.environment, request.companyCnpj, {
      requireCompanyCnpj: false,
    });

    const response = await focusFetch(
      focusNfeReferenceUrl(request.environment, request.providerReference),
      {
        method: "DELETE",
        headers: {
          Accept: "application/json",
          Authorization: focusAuthorizationHeader(
            focusToken(request.environment, request.companyCnpj),
          ),
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ justificativa: request.reason }),
      },
    );
    const responsePayload = await readFocusResponse(response);
    const status = focusCancelStatusFromPayload(response, responsePayload);

    return focusResultFromPayload({
      documentType: request.documentType,
      environment: request.environment,
      providerReference: request.providerReference,
      responsePayload,
      status,
    });
  }

  async check(request: FiscalCheckRequest): Promise<FiscalCheckResult> {
    ensureFocusConfiguration(request.environment, request.companyCnpj, {
      requireCompanyCnpj: false,
    });

    const response = await focusFetch(
      focusNfeReferenceUrl(request.environment, request.providerReference),
      {
        headers: {
          Accept: "application/json",
          Authorization: focusAuthorizationHeader(
            focusToken(request.environment, request.companyCnpj),
          ),
        },
      },
    );
    const responsePayload = await readFocusResponse(response);
    const status = focusStatusFromPayload(response, responsePayload);

    return focusResultFromPayload({
      documentType: request.documentType,
      environment: request.environment,
      providerReference: request.providerReference,
      responsePayload,
      status,
    });
  }

  async correctionLetter(request: {
    documentType: FiscalCheckRequest["documentType"];
    environment: FiscalCheckRequest["environment"];
    companyCnpj?: string | null;
    providerReference: string;
    correctionText: string;
  }) {
    ensureFocusConfiguration(request.environment, request.companyCnpj, {
      requireCompanyCnpj: false,
    });

    const response = await focusFetch(
      `${focusNfeReferenceUrl(
        request.environment,
        request.providerReference,
      )}/carta_correcao`,
      {
        method: "POST",
        headers: {
          Accept: "application/json",
          Authorization: focusAuthorizationHeader(
            focusToken(request.environment, request.companyCnpj),
          ),
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ correcao: request.correctionText }),
      },
    );
    const responsePayload = await readFocusResponse(response);

    if (!response.ok) {
      throw focusHttpError(response, responsePayload);
    }

    return {
      provider: "FOCUS" as const,
      providerReference:
        focusString(responsePayload.ref) ??
        focusString(responsePayload.referencia) ??
        request.providerReference,
      responsePayload,
    };
  }

  async issue(request: FiscalIssueRequest): Promise<FiscalIssueResult> {
    ensureFocusConfiguration(request.environment, request.companyCnpj);

    const response = await focusFetch(focusNfeUrl(request), {
      method: "POST",
      headers: {
        Accept: "application/json",
        Authorization: focusAuthorizationHeader(
          focusToken(request.environment, request.companyCnpj),
        ),
        "Content-Type": "application/json",
      },
      body: JSON.stringify(buildFocusNfePayload(request)),
    });
    const responsePayload = await readFocusResponse(response);
    const status = focusStatusFromResponse(response, responsePayload);

    return focusResultFromPayload({
      documentType: request.documentType,
      environment: request.environment,
      providerReference: request.reference,
      responsePayload,
      status,
    });
  }

  async preview(request: FiscalIssueRequest) {
    ensureFocusConfiguration(request.environment, request.companyCnpj);

    const response = await focusFetch(focusNfePreviewUrl(request.environment), {
      method: "POST",
      headers: {
        Accept: "application/pdf",
        Authorization: focusAuthorizationHeader(
          focusToken(request.environment, request.companyCnpj),
        ),
        "Content-Type": "application/json",
      },
      body: JSON.stringify(buildFocusNfePayload(request)),
    });

    if (!response.ok) {
      throw focusHttpError(response, await readFocusErrorResponse(response));
    }

    return {
      content: Buffer.from(await response.arrayBuffer()),
      contentType: response.headers.get("content-type") ?? "application/pdf",
      fileName: `previa-${request.reference}.pdf`,
    };
  }
}

function focusResultFromPayload({
  environment,
  providerReference,
  responsePayload,
  status,
}: {
  documentType: FiscalCheckRequest["documentType"];
  environment: FiscalCheckRequest["environment"];
  providerReference: string;
  responsePayload: FocusResponsePayload;
  status: FiscalProviderStatus;
}): FiscalIssueResult {
  return {
    provider: "FOCUS",
    status,
    accessKey: focusString(responsePayload.chave_nfe),
    providerReference:
      focusString(responsePayload.ref) ??
      focusString(responsePayload.referencia) ??
      providerReference,
    number: focusNumber(responsePayload.numero),
    series: focusNumber(responsePayload.serie),
    xmlUrl: focusFileUrl(environment, responsePayload.caminho_xml_nota_fiscal),
    pdfUrl: focusFileUrl(environment, responsePayload.caminho_danfe),
    rejectionReason:
      status === "REJECTED" ? focusRejectionReason(responsePayload) : null,
    responsePayload,
  };
}

function ensureFocusConfiguration(
  environment: FiscalIssueRequest["environment"],
  companyCnpj?: string | null,
  options: { requireCompanyCnpj?: boolean } = {},
) {
  const companyCnpjDigits =
    companyCnpj === undefined ? true : digits(companyCnpj);
  const requiresCompanyCnpj = options.requireCompanyCnpj ?? true;
  const missingFields = [
    [
      `FOCUS_NFE_${environment}_TOKEN`,
      focusToken(environment, companyCnpj),
    ],
    ["CNPJ fiscal da loja", requiresCompanyCnpj ? companyCnpjDigits : true],
  ]
    .filter((field) => !field[1])
    .map(([field]) => field);

  if (missingFields.length > 0) {
    throw new AppError(
      `Integracao Focus NFe sem configuracao: ${missingFields.join(", ")}.`,
      503,
    );
  }

  if (companyCnpjDigits === true || companyCnpjDigits?.length === 14) {
    return;
  }

  throw new AppError(
    "Integracao Focus NFe com configuracao invalida: CNPJ fiscal da loja deve ter 14 digitos.",
    503,
  );
}

function buildFocusNfePayload(request: FiscalIssueRequest): FocusNfePayload {
  const items = focusSaleItemsWithAllocatedDiscount(request.sale);
  const totalAmount = moneyNumber(request.sale.totalAmount);
  const productAmount = focusSaleProductsAmount(items);
  const discountAmount = focusSaleDiscountAmount(items);
  const issueDateTime = focusBrazilIssueDateTime();

  return {
    natureza_operacao:
      focusString(request.defaultNatureOperation) ?? "Venda de mercadoria",
    data_emissao: issueDateTime,
    data_entrada_saida: issueDateTime,
    tipo_documento: request.operationType === "ENTRY" ? 0 : 1,
    local_destino: focusDestinationOperation(request.destinationOperation),
    finalidade_emissao: focusIssuePurpose(request.purpose),
    consumidor_final: 1,
    presenca_comprador: 1,
    cnpj_emitente: digits(request.companyCnpj),
    nome_destinatario:
      focusString(request.sale.clientName) ?? "Consumidor final",
    ...focusCustomerDocument(request),
    inscricao_estadual_destinatario: focusCustomerStateRegistration(request),
    indicador_inscricao_estadual_destinatario:
      focusCustomerStateRegistrationIndicator(request),
    logradouro_destinatario:
      focusString(request.sale.clientAddressStreet) ?? undefined,
    numero_destinatario:
      focusString(request.sale.clientAddressNumber) ?? undefined,
    complemento_destinatario:
      focusString(request.sale.clientAddressComplement) ?? undefined,
    bairro_destinatario:
      focusString(request.sale.clientAddressDistrict) ?? undefined,
    municipio_destinatario:
      focusString(request.sale.clientAddressCity) ?? undefined,
    uf_destinatario: focusString(request.sale.clientAddressState)?.toUpperCase(),
    cep_destinatario: digits(request.sale.clientAddressZipCode),
    telefone_destinatario: digits(request.sale.clientPhone),
    email_destinatario: focusString(request.sale.clientEmail) ?? undefined,
    valor_total: totalAmount,
    valor_produtos: productAmount,
    valor_desconto: discountAmount,
    ...focusCalculatedTaxTotals(items),
    informacoes_adicionais_contribuinte:
      focusString(request.additionalInformation) ?? undefined,
    ...focusBillingPayload(request, {
      discountAmount,
      totalAmount,
    }),
    ...focusReferencedInvoicesPayload(request),
    formas_pagamento: focusPaymentPayloads(request, totalAmount),
    modalidade_frete: 9,
    ...focusTransportedVolumesPayload(request),
    items: items.map((item) => focusNfeItemPayload(item, request)),
  };
}

function focusBrazilIssueDateTime(date = new Date()) {
  const brazilOffsetHours = 3;
  const brazilOffset = "-03:00";
  const localDateTime = new Date(
    date.getTime() - brazilOffsetHours * 60 * 60 * 1000,
  )
    .toISOString()
    .slice(0, 19);

  return `${localDateTime}${brazilOffset}`;
}

function focusPaymentPayloads(
  request: FiscalIssueRequest,
  totalAmount: number,
): FocusNfePaymentPayload[] {
  const payments = request.sale.payments.length
    ? request.sale.payments
    : [
        {
          paymentMethodCode: request.sale.paymentMethodCode,
          paymentMethodName: request.sale.paymentMethodName,
          amount: String(totalAmount),
        },
      ];

  return payments.map((payment) =>
    focusPaymentPayload(payment.paymentMethodCode, moneyNumber(payment.amount)),
  );
}

function focusPaymentPayload(
  paymentMethodCode: string,
  amount: number,
): FocusNfePaymentPayload {
  const paymentCode = focusPaymentCode(paymentMethodCode);
  const paymentAmount = paymentCode === "90" ? 0 : amount;

  return {
    indicador_pagamento: paymentCode === "15" ? 1 : 0,
    forma_pagamento: paymentCode,
    valor_pagamento: paymentAmount,
  };
}

function focusPaymentCode(paymentMethodCode: string) {
  const paymentCodes: Record<string, string> = {
    BOLETO: "15",
    CASH: "01",
    CREDIT: "03",
    DEBIT: "04",
    NO_PAYMENT: "90",
    PIX: "20",
  };

  return paymentCodes[paymentMethodCode] ?? "99";
}

function focusBillingPayload(
  request: FiscalIssueRequest,
  amounts: {
    discountAmount: number;
    totalAmount: number;
  },
): Partial<FocusNfePayload> {
  if (!hasBillingPayment(request)) {
    return {};
  }

  const installments = focusBillingInstallments(request);

  if (installments.length === 0) {
    return {};
  }

  return {
    numero_fatura: installments[0]?.numero,
    valor_original_fatura: moneyNumber(
      String(amounts.totalAmount + amounts.discountAmount),
    ),
    valor_desconto_fatura: amounts.discountAmount,
    valor_liquido_fatura: amounts.totalAmount,
    duplicatas: installments,
  };
}

function hasBillingPayment(request: FiscalIssueRequest) {
  const payments = request.sale.payments.length
    ? request.sale.payments
    : [{ paymentMethodCode: request.sale.paymentMethodCode }];

  return payments.some((payment) => {
    if (payment.paymentMethodCode === "BOLETO") {
      return true;
    }

    return (
      payment.paymentMethodCode === "CREDIT" &&
      (request.sale.paymentInstallments.length > 0 ||
        Boolean(request.sale.billingDueDate))
    );
  });
}

function focusBillingInstallments(
  request: FiscalIssueRequest,
): FocusNfeInstallmentPayload[] {
  const saleInstallments = request.sale.paymentInstallments
    .map((installment) => ({
      numero: focusInstallmentNumber(installment.position),
      data_vencimento: focusDateOnly(installment.dueDate),
      valor: moneyNumber(installment.amount),
    }))
    .filter(
      (
        installment,
      ): installment is FocusNfeInstallmentPayload & {
        data_vencimento: string;
      } => Boolean(installment.data_vencimento) && installment.valor > 0,
    );

  if (saleInstallments.length > 0) {
    return saleInstallments;
  }

  const dueDate =
    focusDateOnly(request.sale.billingDueDate) ??
    focusDateOnly(request.sale.billingIssueDate) ??
    focusBrazilIssueDateTime().slice(0, 10);

  return [
    {
      numero: "001",
      data_vencimento: dueDate,
      valor: moneyNumber(request.sale.totalAmount),
    },
  ];
}

function focusInstallmentNumber(position: number) {
  return String(position).padStart(3, "0");
}

function focusSaleProductsAmount(items: FiscalIssueRequest["sale"]["items"]) {
  const productsAmount = items.reduce(
    (sum, item) => sum + Number(item.unitPrice) * Number(item.quantity),
    0,
  );

  return moneyNumber(String(productsAmount));
}

function focusSaleDiscountAmount(items: FiscalIssueRequest["sale"]["items"]) {
  const itemDiscountAmount = items.reduce(
    (sum, item) => sum + Number(item.discountAmount),
    0,
  );

  return moneyNumber(String(itemDiscountAmount));
}

function focusSaleItemsWithAllocatedDiscount(
  sale: FiscalIssueRequest["sale"],
): FiscalIssueRequest["sale"]["items"] {
  let remainingSaleDiscountCents = moneyCents(sale.discountAmount);

  if (remainingSaleDiscountCents <= 0) {
    return sale.items;
  }

  const itemAmounts = sale.items.map((item) => {
    const grossAmountCents = moneyCents(
      String(Number(item.unitPrice) * Number(item.quantity)),
    );
    const itemDiscountCents = moneyCents(item.discountAmount);

    return {
      availableAmountCents: Math.max(grossAmountCents - itemDiscountCents, 0),
      itemDiscountCents,
    };
  });
  let remainingAvailableAmountCents = itemAmounts.reduce(
    (sum, item) => sum + item.availableAmountCents,
    0,
  );
  let lastAdjustableIndex = -1;

  for (let index = itemAmounts.length - 1; index >= 0; index -= 1) {
    if (itemAmounts[index]?.availableAmountCents) {
      lastAdjustableIndex = index;
      break;
    }
  }

  return sale.items.map((item, index) => {
    const amounts = itemAmounts[index];

    if (
      !amounts ||
      amounts.availableAmountCents <= 0 ||
      remainingSaleDiscountCents <= 0
    ) {
      return item;
    }

    const allocatedDiscountCents =
      index === lastAdjustableIndex
        ? Math.min(
            remainingSaleDiscountCents,
            amounts.availableAmountCents,
          )
        : Math.min(
            Math.round(
              (remainingSaleDiscountCents * amounts.availableAmountCents) /
                remainingAvailableAmountCents,
            ),
            amounts.availableAmountCents,
          );

    remainingSaleDiscountCents -= allocatedDiscountCents;
    remainingAvailableAmountCents -= amounts.availableAmountCents;

    return {
      ...item,
      discountAmount: centsToMoneyString(
        amounts.itemDiscountCents + allocatedDiscountCents,
      ),
    };
  });
}

function focusCalculatedTaxTotals(
  items: FiscalIssueRequest["sale"]["items"],
): Partial<FocusNfePayload> {
  const totals = items.reduce(
    (current, item) => {
      const icms = focusCalculatedIcms(item);
      const pis = focusCalculatedTax(item.pisBaseCalculation, item.pisRate);
      const cofins = focusCalculatedTax(
        item.cofinsBaseCalculation,
        item.cofinsRate,
      );
      const ipi = focusCalculatedTax(item.ipiBaseCalculation, item.ipiRate);

      return {
        icmsBaseCalculation:
          current.icmsBaseCalculation + (icms?.baseCalculation ?? 0),
        icmsAmount: current.icmsAmount + (icms?.amount ?? 0),
        pisAmount: current.pisAmount + (pis?.amount ?? 0),
        cofinsAmount: current.cofinsAmount + (cofins?.amount ?? 0),
        ipiAmount: current.ipiAmount + (ipi?.amount ?? 0),
        hasIcms: current.hasIcms || Boolean(icms),
        hasPis: current.hasPis || Boolean(pis),
        hasCofins: current.hasCofins || Boolean(cofins),
        hasIpi: current.hasIpi || Boolean(ipi),
      };
    },
    {
      icmsBaseCalculation: 0,
      icmsAmount: 0,
      pisAmount: 0,
      cofinsAmount: 0,
      ipiAmount: 0,
      hasIcms: false,
      hasPis: false,
      hasCofins: false,
      hasIpi: false,
    },
  );

  return {
    ...(totals.hasIcms
      ? {
          icms_base_calculo: moneyNumber(
            String(totals.icmsBaseCalculation),
          ),
          icms_valor_total: moneyNumber(String(totals.icmsAmount)),
        }
      : {}),
    ...(totals.hasPis
      ? { valor_pis: moneyNumber(String(totals.pisAmount)) }
      : {}),
    ...(totals.hasCofins
      ? { valor_cofins: moneyNumber(String(totals.cofinsAmount)) }
      : {}),
    ...(totals.hasIpi
      ? { valor_ipi: moneyNumber(String(totals.ipiAmount)) }
      : {}),
  };
}

function focusCustomerDocument(request: FiscalIssueRequest) {
  const document = digits(request.sale.clientDocument);
  const documentFields: Record<string, Record<string, string | undefined>> = {
    ES: {},
    PF: { cpf_destinatario: document },
    PJ: { cnpj_destinatario: document },
  };

  return documentFields[request.sale.clientPersonType ?? "PF"];
}

function focusCustomerStateRegistrationIndicator(
  request: FiscalIssueRequest,
): 1 | 2 | 9 {
  if (request.sale.clientPersonType === "ES") {
    return 9;
  }

  const indicator = Number(request.sale.clientStateRegistrationIndicator ?? 9);
  const indicators: Record<number, 1 | 2 | 9> = {
    1: 1,
    2: 2,
    9: 9,
  };

  return indicators[indicator] ?? 9;
}

function focusCustomerStateRegistration(request: FiscalIssueRequest) {
  return focusCustomerStateRegistrationIndicator(request) === 1
    ? focusString(request.sale.clientStateRegistration) ?? undefined
    : undefined;
}

function focusDestinationOperation(
  destinationOperation: FiscalIssueRequest["destinationOperation"],
): 1 | 2 | 3 {
  const values: Record<
    NonNullable<FiscalIssueRequest["destinationOperation"]>,
    1 | 2 | 3
  > = {
    INTERNAL: 1,
    INTERSTATE: 2,
    EXTERIOR: 3,
  };

  return destinationOperation ? values[destinationOperation] : 1;
}

function focusIssuePurpose(
  purpose: FiscalIssueRequest["purpose"],
): 1 | 2 | 3 | 4 {
  const values: Record<NonNullable<FiscalIssueRequest["purpose"]>, 1 | 2 | 3 | 4> = {
    NORMAL: 1,
    COMPLEMENTARY: 2,
    ADJUSTMENT: 3,
    RETURN: 4,
    CREDIT_NOTE: 1,
    DEBIT_NOTE: 1,
  };

  return purpose ? values[purpose] : 1;
}

function focusNfeItemPayload(
  item: FiscalIssueRequest["sale"]["items"][number],
  request: FiscalIssueRequest,
): FocusNfeItemPayload {
  const quantity = quantityNumber(item.quantity);
  const unitPrice = unitPriceNumber(item.unitPrice);
  const grossAmount = moneyNumber(String(unitPrice * quantity));

  return {
    numero_item: item.position,
    codigo_produto: focusString(item.productInternalCode) ?? item.productId,
    descricao: focusString(item.productName) ?? item.productId,
    codigo_ncm: focusString(item.productNcm) ?? undefined,
    cfop: focusItemCfop(item, request),
    icms_origem: focusProductOrigin(item.productOrigin),
    icms_situacao_tributaria: focusTaxCode(
      item.productIcmsCst ?? request.defaultIcmsCst,
      "102",
    ),
    pis_situacao_tributaria: focusTaxCode(
      item.productPisCst ?? request.defaultPisCst,
      "49",
    ),
    cofins_situacao_tributaria: focusTaxCode(
      item.productCofinsCst ?? request.defaultCofinsCst,
      "49",
    ),
    ...focusItemCalculatedTaxes(item),
    unidade_comercial: focusProductUnit(item.productUnit),
    quantidade_comercial: quantity,
    valor_unitario_comercial: unitPrice,
    valor_bruto: grossAmount,
    valor_desconto: moneyNumber(item.discountAmount),
    unidade_tributavel: focusProductUnit(item.productUnit),
    quantidade_tributavel: quantity,
    valor_unitario_tributavel: unitPrice,
  };
}

function focusItemCfop(
  item: FiscalIssueRequest["sale"]["items"][number],
  request: FiscalIssueRequest,
) {
  const configuredCfop = request.operationType
    ? item.productCfop ?? request.defaultSaleCfop
    : request.defaultSaleCfop ?? item.productCfop;
  const cfop = focusTaxCode(configuredCfop, "5403");
  const destinationOperation = request.destinationOperation ?? "INTERNAL";
  const operationType = request.operationType ?? "EXIT";
  const expectedInitial =
    operationType === "ENTRY"
      ? destinationOperation === "INTERSTATE"
        ? "2"
        : destinationOperation === "EXTERIOR"
          ? "3"
          : "1"
      : destinationOperation === "INTERSTATE"
        ? "6"
        : destinationOperation === "EXTERIOR"
          ? "7"
          : "5";

  return /^[123567]/.test(cfop)
    ? `${expectedInitial}${cfop.slice(1)}`
    : cfop;
}

function focusItemCalculatedTaxes(
  item: FiscalIssueRequest["sale"]["items"][number],
): Partial<FocusNfeItemPayload> {
  const icms = focusCalculatedIcms(item);
  const pis = focusCalculatedTax(item.pisBaseCalculation, item.pisRate);
  const cofins = focusCalculatedTax(
    item.cofinsBaseCalculation,
    item.cofinsRate,
  );
  const ipi = focusCalculatedTax(item.ipiBaseCalculation, item.ipiRate);
  const ipiCst = focusString(item.productIpiCst);

  return {
    ...(icms
      ? {
          icms_modalidade_base_calculo: "3" as const,
          icms_base_calculo: icms.baseCalculation,
          icms_aliquota: icms.rate,
          icms_valor: icms.amount,
        }
      : {}),
    ...(pis
      ? {
          pis_base_calculo: pis.baseCalculation,
          pis_aliquota_porcentual: pis.rate,
          pis_valor: pis.amount,
        }
      : {}),
    ...(cofins
      ? {
          cofins_base_calculo: cofins.baseCalculation,
          cofins_aliquota_porcentual: cofins.rate,
          cofins_valor: cofins.amount,
        }
      : {}),
    ...(ipiCst
      ? {
          ipi_situacao_tributaria: focusTaxCode(ipiCst, ipiCst),
          ipi_codigo_enquadramento_legal: "999" as const,
        }
      : {}),
    ...(ipi
      ? {
          ipi_base_calculo: ipi.baseCalculation,
          ipi_aliquota: ipi.rate,
          ipi_valor: ipi.amount,
        }
      : {}),
  };
}

function focusCalculatedIcms(
  item: FiscalIssueRequest["sale"]["items"][number],
) {
  const code = focusString(item.productIcmsCst);

  if (!icmsCodeSupportsRegularCalculation(code)) {
    return null;
  }

  return focusCalculatedTax(item.icmsBaseCalculation, item.icmsRate);
}

function focusCalculatedTax(
  baseCalculation: string | null | undefined,
  rate: string | null | undefined,
) {
  if (baseCalculation == null || rate == null) {
    return null;
  }

  const parsedBaseCalculation = focusNumber(baseCalculation);
  const parsedRate = focusNumber(rate);

  if (parsedBaseCalculation === null || parsedRate === null) {
    return null;
  }

  return {
    amount: moneyNumber(String((parsedBaseCalculation * parsedRate) / 100)),
    baseCalculation: moneyNumber(String(parsedBaseCalculation)),
    rate: taxRateNumber(String(parsedRate)),
  };
}

function focusReferencedInvoicesPayload(
  request: FiscalIssueRequest,
): Partial<FocusNfePayload> {
  const referencedInvoices = (request.referencedAccessKeys ?? [])
    .map(digits)
    .filter((accessKey): accessKey is string => Boolean(accessKey));

  return referencedInvoices.length
    ? {
        notas_referenciadas: referencedInvoices.map((accessKey) => ({
          chave_nfe: accessKey,
        })),
      }
    : {};
}

function focusTransportedVolumesPayload(
  request: FiscalIssueRequest,
): Partial<FocusNfePayload> {
  const quantity = request.transportedVolumesQuantity;
  const grossWeight = request.transportedVolumesGrossWeight;
  const volume: FocusNfeVolumePayload = {};

  if (Number.isInteger(quantity) && Number(quantity) > 0) {
    volume.quantidade = Number(quantity);
  }

  if (Number.isFinite(grossWeight) && Number(grossWeight) > 0) {
    volume.peso_bruto = Number(grossWeight);
  }

  return Object.keys(volume).length > 0 ? { volumes: [volume] } : {};
}

function focusNfeUrl(request: FiscalIssueRequest) {
  const url = new URL(focusBaseUrl(request.environment));
  url.searchParams.set("ref", request.reference);
  return url;
}

function focusNfeReferenceUrl(
  environment: FiscalIssueRequest["environment"],
  reference: string,
) {
  return `${focusBaseUrl(environment)}/${encodeURIComponent(reference)}`;
}

function focusNfePreviewUrl(environment: FiscalIssueRequest["environment"]) {
  return `${focusBaseUrl(environment)}/danfe`;
}

function focusBaseUrl(environment: FiscalIssueRequest["environment"]) {
  const baseUrl = env.fiscal.focus.baseUrls[environment].replace(/\/$/, "");
  const path = baseUrl.endsWith("/v2/nfe") ? "" : "/v2/nfe";

  return `${baseUrl}${path}`;
}

function focusToken(
  environment: FiscalIssueRequest["environment"],
  companyCnpj?: string | null,
) {
  const companyToken =
    companyCnpj === undefined
      ? null
      : env.fiscal.focus.tokensByCompanyCnpj[environment][
          digits(companyCnpj) ?? ""
        ];

  return (
    companyToken ??
    env.fiscal.focus.tokens[environment] ??
    env.fiscal.focus.token
  );
}

function focusAuthorizationHeader(token: string | null) {
  return `Basic ${Buffer.from(`${token ?? ""}:`).toString("base64")}`;
}

async function focusFetch(input: string | URL, init?: RequestInit) {
  try {
    return await fetch(input, init);
  } catch {
    throw new AppError("Nao foi possivel conectar a Focus NFe.", 502);
  }
}

async function readFocusResponse(
  response: Response,
): Promise<FocusResponsePayload> {
  const text = await response.text();

  if (!text.trim()) {
    return {};
  }

  try {
    return JSON.parse(text) as FocusResponsePayload;
  } catch {
    return { raw: text };
  }
}

async function readFocusErrorResponse(
  response: Response,
): Promise<FocusResponsePayload> {
  const contentType = response.headers.get("content-type") ?? "";

  if (contentType.includes("application/json")) {
    return readFocusResponse(response);
  }

  return { raw: await response.text() };
}

function focusStatusFromResponse(
  response: Response,
  payload: FocusResponsePayload,
): FiscalProviderStatus {
  const payloadStatus = focusStatusFromPayloadValue(payload);

  if (payloadStatus) {
    return payloadStatus;
  }

  const statusByHttpStatus: Record<number, FiscalProviderStatus> = {
    201: "PROCESSING",
    202: "PROCESSING",
    400: "REJECTED",
    415: "REJECTED",
    422: "REJECTED",
  };
  const mappedStatus = statusByHttpStatus[response.status];

  if (mappedStatus) {
    return mappedStatus;
  }

  if (!response.ok) {
    throw focusHttpError(response, payload);
  }

  return "PROCESSING";
}

function focusStatusFromPayload(
  response: Response,
  payload: FocusResponsePayload,
): FiscalProviderStatus {
  if (!response.ok) {
    throw focusHttpError(response, payload);
  }

  return focusStatusFromPayloadValue(payload) ?? "PROCESSING";
}

function focusStatusFromPayloadValue(
  payload: FocusResponsePayload,
): FiscalProviderStatus | null {
  const status = focusStatusKey(payload.status);
  const statusByFocusStatus: Record<string, FiscalProviderStatus> = {
    autorizado: "AUTHORIZED",
    cancelado: "CANCELLED",
    erro_cancelamento: "REJECTED",
    erro_autorizacao: "REJECTED",
    processando_cancelamento: "PROCESSING",
    processando_autorizacao: "PROCESSING",
    requisicao_recebida: "PROCESSING",
  };

  return statusByFocusStatus[status] ?? null;
}

function focusCancelStatusFromPayload(
  response: Response,
  payload: FocusResponsePayload,
): FiscalProviderStatus {
  if (!response.ok) {
    throw focusHttpError(response, payload);
  }

  const status = focusStatusKey(payload.status);
  const statusByFocusStatus: Record<string, FiscalProviderStatus> = {
    cancelado: "CANCELLED",
    erro_cancelamento: "REJECTED",
    processando_cancelamento: "PROCESSING",
    requisicao_recebida: "PROCESSING",
  };

  return statusByFocusStatus[status] ?? "PROCESSING";
}

function focusStatusKey(value: unknown) {
  return (
    focusString(value)
      ?.normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-zA-Z0-9]+/g, "_")
      .replace(/^_+|_+$/g, "")
      .toLowerCase() ?? ""
  );
}

function focusHttpError(response: Response, payload: FocusResponsePayload) {
  const messagesByHttpStatus: Record<number, string> = {
    401: "Token da Focus NFe nao autorizado.",
  };

  return new AppError(
    messagesByHttpStatus[response.status] ?? focusRejectionReason(payload),
    502,
  );
}

function focusRejectionReason(payload: FocusResponsePayload) {
  const messages = [
    focusMessage(payload.mensagem_sefaz),
    focusMessage(payload.mensagem),
    focusMessage(payload.erros),
  ].filter((message): message is string => Boolean(message));
  const uniqueMessages = messages.filter(
    (message, index) =>
      messages.findIndex(
        (candidate) => candidate.toLowerCase() === message.toLowerCase(),
      ) === index,
  );

  if (uniqueMessages.length > 0) {
    const [reason, ...details] = uniqueMessages;

    return details.length > 0
      ? `${reason} Detalhes: ${details.join("; ")}`
      : reason;
  }

  return (
    focusMessage(payload.status) ??
    "Retorno da Focus NFe nao autorizado."
  );
}

function focusString(value: unknown) {
  return typeof value === "string" && value.trim() ? value.trim() : null;
}

function focusDateOnly(value: string | null) {
  const date = focusString(value);
  return date?.slice(0, 10) ?? null;
}

function focusFileUrl(
  environment: FiscalIssueRequest["environment"],
  value: unknown,
) {
  const path = focusString(value);

  if (!path) {
    return null;
  }

  if (path.startsWith("http://") || path.startsWith("https://")) {
    return path;
  }

  const baseUrl = focusFilesBaseUrl(environment);
  const normalizedPath = path.startsWith("/") ? path : `/${path}`;

  return `${baseUrl}${normalizedPath}`;
}

function focusFilesBaseUrl(environment: FiscalIssueRequest["environment"]) {
  return env.fiscal.focus.baseUrls[environment]
    .replace(/\/$/, "")
    .replace(/\/v2\/nfe$/, "")
    .replace(/\/v2$/, "");
}

function focusNumber(value: unknown) {
  if (typeof value === "string" && !value.trim()) {
    return null;
  }

  const number = Number(value);
  return Number.isFinite(number) ? number : null;
}

function focusMessage(value: unknown): string | null {
  const text = focusString(value);

  if (text) {
    return text;
  }

  if (Array.isArray(value) && value.length > 0) {
    const messages: string[] = value
      .map(focusMessage)
      .filter((message): message is string => Boolean(message));

    return messages.length > 0 ? messages.join("; ") : null;
  }

  if (!value || typeof value !== "object") {
    return null;
  }

  const payload = value as FocusResponsePayload;

  return (
    focusMessage(payload.mensagem_sefaz) ??
    focusMessage(payload.mensagem) ??
    focusMessage(payload.message) ??
    focusMessage(payload.erro) ??
    JSON.stringify(value)
  );
}

function focusProductUnit(unit: string) {
  const unitByProductUnit: Record<string, string> = {
    CJ: "CJ",
    KIT: "KIT",
    UN: "UN",
  };

  return unitByProductUnit[unit] ?? "UN";
}

function focusProductOrigin(origin: string | null) {
  return origin?.replace(/\D/g, "") || "0";
}

function focusTaxCode(value: string | null, fallback: string) {
  return value?.trim() || fallback;
}

function moneyNumber(value: string) {
  return Number(Number(value).toFixed(2));
}

function moneyCents(value: string) {
  return Math.round(Number(value) * 100);
}

function centsToMoneyString(value: number) {
  return (value / 100).toFixed(2);
}

function taxRateNumber(value: string) {
  return Number(Number(value).toFixed(4));
}

function unitPriceNumber(value: string) {
  return Number(Number(value).toFixed(10));
}

function quantityNumber(value: string) {
  return Number(Number(value).toFixed(3));
}

function digits(value: string | null) {
  const normalized = value?.replace(/\D/g, "");
  return normalized || undefined;
}
