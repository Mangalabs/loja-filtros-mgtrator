import type { FormEvent } from "react";
import {
  apiDelete,
  apiPatch,
  apiPost,
  apiPut,
  openApiFile,
  type ApiResult,
  type FiscalDocument,
  type FiscalService,
  type FiscalSettings,
  type ManualFiscalDocumentDraft,
  type ManualFiscalDocumentInput,
  type PaymentMethod,
  type ServiceFiscalDocument,
  type ServiceFiscalDocumentDraft,
  type ServiceFiscalDocumentInput,
} from "../../api";

type FinanceActionsOptions = {
  refreshCashFlow: () => Promise<void>;
  refreshFiscalFlow: () => Promise<void>;
  refreshPaymentMethods: () => Promise<void>;
  requestConfirmation: (
    message: string,
    title?: string,
    confirmLabel?: string,
  ) => Promise<boolean>;
  runAction: (action: () => Promise<void>) => Promise<boolean>;
  showFiscalDocuments: () => void;
};

export function useFinanceActions({
  refreshCashFlow,
  refreshFiscalFlow,
  refreshPaymentMethods,
  requestConfirmation,
  runAction,
  showFiscalDocuments,
}: FinanceActionsOptions) {
  async function openCashRegister(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formElement = event.currentTarget;
    const form = new FormData(formElement);

    await runAction(async () => {
      await apiPost("/cash-register/open", {
        openingBalance: Number(form.get("openingBalance") || 0),
      });

      formElement.reset();
      await refreshCashFlow();
    });
  }

  async function closeCashRegister(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formElement = event.currentTarget;
    const confirmed = await requestConfirmation(
      "Depois disso, novas vendas exigirao uma nova abertura.",
      "Fechar caixa?",
      "Fechar caixa",
    );

    if (!confirmed) {
      return;
    }

    const form = new FormData(formElement);

    await runAction(async () => {
      await apiPatch("/cash-register/close", {
        closingBalance: Number(form.get("closingBalance") || 0),
        closingPayments: cashRegisterClosingPayments(form),
      });

      formElement.reset();
      await refreshCashFlow();
    });
  }

  async function createCashRegisterMovement(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    const type = String(form.get("cashMovementType") ?? "");
    const amount = Number(form.get("cashMovementAmount") || 0);
    const reason = String(form.get("cashMovementReason") ?? "").trim();
    const movementLabelByType: Record<string, string> = {
      SUPPLY: "suprimento",
      WITHDRAWAL: "sangria",
    };
    const movementLabel = movementLabelByType[type] ?? "movimentacao";
    const confirmed = await requestConfirmation(
      `Registrar ${movementLabel} no valor de ${amount.toFixed(2)}?`,
      "Registrar movimentacao de caixa?",
      "Registrar",
    );

    if (!confirmed) {
      return;
    }

    await runAction(async () => {
      await apiPost("/cash-register/movements", {
        type,
        amount,
        reason,
      });

      formElement.reset();
      await refreshCashFlow();
    });
  }

  async function changePaymentMethodStatus(paymentMethod: PaymentMethod) {
    const nextStatus = paymentMethod.active ? "inativar" : "ativar";
    const confirmed = await requestConfirmation(
      `Confirmar ${nextStatus} a forma de pagamento "${paymentMethod.name}"?`,
      "Alterar forma de pagamento?",
    );

    if (!confirmed) {
      return;
    }

    await runAction(async () => {
      await apiPatch(`/payment-methods/${paymentMethod.id}/status`, {
        active: !paymentMethod.active,
      });
      await refreshPaymentMethods();
    });
  }

  async function saveFiscalSettings(
    input: Pick<
      FiscalSettings,
      | "allowProduction"
      | "companyCnpj"
      | "defaultCofinsCst"
      | "defaultIcmsCst"
      | "defaultNatureOperation"
      | "defaultPisCst"
      | "defaultSaleCfop"
      | "municipalRegistration"
      | "serviceMunicipalityName"
      | "serviceMunicipalityState"
      | "serviceMunicipalityIbgeCode"
      | "serviceTaxRegime"
      | "defaultIssRate"
      | "simpleNationalNominalTaxRate"
      | "defaultRetainPis"
      | "defaultRetainCofins"
      | "defaultRetainCsll"
      | "defaultRetainIr"
      | "defaultRetainInss"
      | "environment"
      | "provider"
    > & { productionConfirmation?: string | null },
  ) {
    const productionWarning =
      input.environment === "PRODUCTION"
        ? "Voce esta habilitando ambiente de producao. Use somente quando a loja estiver pronta para emitir notas com validade fiscal."
        : "Salvar configuracao fiscal da loja?";
    const confirmed = await requestConfirmation(
      productionWarning,
      "Salvar configuracao fiscal?",
      "Salvar configuracao",
    );

    if (!confirmed) {
      return;
    }

    await runAction(async () => {
      const response = await apiPut<ApiResult<FiscalSettings>>(
        "/fiscal-settings",
        input,
      );

      if (
        input.simpleNationalNominalTaxRate &&
        !response.data.simpleNationalNominalTaxRate
      ) {
        throw new Error(
          "A aliquota nominal do Simples Nacional nao foi salva. Tente novamente.",
        );
      }

      await refreshFiscalFlow();
    });
  }

  async function saveFiscalService(
    input: Pick<
      FiscalService,
      | "active"
      | "description"
      | "issRate"
      | "municipalActivityCode"
      | "municipalTaxCode"
      | "name"
      | "nationalTaxCode"
      | "nbsCode"
    >,
    service?: FiscalService,
  ) {
    return runAction(async () => {
      if (service) {
        await apiPut(`/fiscal-services/${service.id}`, input);
      } else {
        await apiPost("/fiscal-services", input);
      }

      await refreshFiscalFlow();
    });
  }

  async function saveServiceFiscalDocumentDraft(
    input: ServiceFiscalDocumentInput,
    draft?: ServiceFiscalDocumentDraft,
  ) {
    let savedDraft: ServiceFiscalDocumentDraft | null = null;
    const completed = await runAction(async () => {
      const response = draft
        ? await apiPut<ApiResult<ServiceFiscalDocumentDraft>>(
            `/service-fiscal-documents/drafts/${draft.id}`,
            input,
          )
        : await apiPost<ApiResult<ServiceFiscalDocumentDraft>>(
            "/service-fiscal-documents/drafts",
            input,
          );
      savedDraft = response.data;
      await refreshFiscalFlow();
    });

    return completed ? savedDraft : null;
  }

  async function previewServiceFiscalDocument(
    input: ServiceFiscalDocumentInput,
  ) {
    await runAction(async () => {
      await openApiFile("/service-fiscal-documents/preview", input);
    });
  }

  async function issueServiceFiscalDocument(
    input: ServiceFiscalDocumentInput,
  ) {
    const confirmed = await requestConfirmation(
      "A DPS sera enviada a Focus para gerar uma NFS-e. Confira os dados e o ambiente antes de continuar.",
      "Emitir NFS-e?",
      "Emitir NFS-e",
    );

    if (!confirmed) {
      return null;
    }

    let issuedDocument: ServiceFiscalDocument | null = null;
    const completed = await runAction(async () => {
      const response = await apiPost<ApiResult<ServiceFiscalDocument>>(
        "/service-fiscal-documents",
        input,
      );
      issuedDocument = response.data;
      await refreshFiscalFlow();
    });

    return completed ? issuedDocument : null;
  }

  async function syncServiceFiscalDocument(document: ServiceFiscalDocument) {
    const response = await apiPatch<ApiResult<ServiceFiscalDocument>>(
      `/service-fiscal-documents/${document.id}/sync`,
      {},
    );

    await refreshFiscalFlow();

    return response.data;
  }

  async function linkServiceFiscalDocumentContract(
    document: ServiceFiscalDocument,
    serviceContractId: string | null,
  ) {
    let updatedDocument: ServiceFiscalDocument | null = null;
    const completed = await runAction(async () => {
      const response = await apiPatch<ApiResult<ServiceFiscalDocument>>(
        `/service-fiscal-documents/${document.id}/service-contract`,
        { serviceContractId },
      );
      updatedDocument = response.data;
      await refreshFiscalFlow();
    });

    return completed ? updatedDocument : null;
  }

  async function cancelServiceFiscalDocument(
    document: ServiceFiscalDocument,
    justification: string,
  ) {
    const confirmed = await requestConfirmation(
      "O cancelamento da NFS-e autorizada e definitivo.",
      "Cancelar NFS-e?",
      "Cancelar NFS-e",
    );

    if (!confirmed) {
      return false;
    }

    return runAction(async () => {
      await apiPost(`/service-fiscal-documents/${document.id}/cancel`, {
        justification,
      });
      await refreshFiscalFlow();
    });
  }

  async function deleteServiceFiscalDocumentDraft(
    draft: ServiceFiscalDocumentDraft,
  ) {
    const confirmed = await requestConfirmation(
      `Excluir o rascunho "${draft.title}"?`,
      "Excluir rascunho de NFS-e?",
      "Excluir",
    );

    if (!confirmed) {
      return;
    }

    await runAction(async () => {
      await apiDelete(`/service-fiscal-documents/drafts/${draft.id}`);
      await refreshFiscalFlow();
    });
  }

  async function shareServiceFiscalDocumentDraft(
    draft: ServiceFiscalDocumentDraft,
    sharedWithUserId: string | null,
  ) {
    return runAction(async () => {
      await apiPatch(`/service-fiscal-documents/drafts/${draft.id}/share`, {
        sharedWithUserId,
      });
      await refreshFiscalFlow();
    });
  }

  async function syncFiscalDocuments(fiscalDocuments: FiscalDocument[]) {
    let firstError: unknown;

    for (const fiscalDocument of fiscalDocuments) {
      try {
        await apiPatch(`/fiscal-documents/${fiscalDocument.id}/sync`, {});
      } catch (error) {
        firstError ??= error;
      }
    }

    await refreshFiscalFlow();

    if (firstError) {
      throw firstError;
    }
  }

  async function issueManualFiscalDocument(
    input: ManualFiscalDocumentInput,
    draft?: ManualFiscalDocumentDraft,
  ) {
    const confirmed = await requestConfirmation(
      "A NF-e avulsa sera enviada ao provedor fiscal. Confira os dados antes de emitir.",
      "Emitir NF-e avulsa?",
      "Emitir NF-e",
    );

    if (!confirmed) {
      return;
    }

    await runAction(async () => {
      await apiPost("/fiscal-documents/manual", input);

      if (draft) {
        await apiDelete(`/fiscal-documents/manual/drafts/${draft.id}`);
      }

      await refreshFiscalFlow();
      showFiscalDocuments();
    });
  }

  async function previewManualFiscalDocument(input: ManualFiscalDocumentInput) {
    await runAction(async () => {
      await openApiFile("/fiscal-documents/manual/preview", input);
    });
  }

  async function saveManualFiscalDocumentDraft(
    input: ManualFiscalDocumentInput,
    draft?: ManualFiscalDocumentDraft,
  ) {
    await runAction(async () => {
      if (draft) {
        await apiPut(`/fiscal-documents/manual/drafts/${draft.id}`, input);
      } else {
        await apiPost("/fiscal-documents/manual/drafts", input);
      }

      await refreshFiscalFlow();
    });
  }

  async function deleteManualFiscalDocumentDraft(
    draft: ManualFiscalDocumentDraft,
  ) {
    const confirmed = await requestConfirmation(
      `Excluir o rascunho "${draft.title}"?`,
      "Excluir rascunho?",
      "Excluir",
    );

    if (!confirmed) {
      return;
    }

    await runAction(async () => {
      await apiDelete(`/fiscal-documents/manual/drafts/${draft.id}`);
      await refreshFiscalFlow();
    });
  }

  async function shareManualFiscalDocumentDraft(
    draft: ManualFiscalDocumentDraft,
    sharedWithUserId: string | null,
  ) {
    return runAction(async () => {
      await apiPatch(`/fiscal-documents/manual/drafts/${draft.id}/share`, {
        sharedWithUserId,
      });
      await refreshFiscalFlow();
    });
  }

  async function cancelFiscalDocument(
    event: FormEvent<HTMLFormElement>,
    fiscalDocument: FiscalDocument,
  ) {
    event.preventDefault();
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    const reason = String(form.get("fiscalCancellationReason") ?? "").trim();
    const confirmed = await requestConfirmation(
      "A nota sera enviada ao provedor fiscal para cancelamento.",
      "Cancelar NF-e?",
      "Cancelar NF-e",
    );

    if (!confirmed) {
      return false;
    }

    return runAction(async () => {
      await apiPatch(`/fiscal-documents/${fiscalDocument.id}/cancel`, {
        reason,
      });

      formElement.reset();
      await refreshFiscalFlow();
    });
  }

  async function issueFiscalDocumentCorrectionLetter(
    event: FormEvent<HTMLFormElement>,
    fiscalDocument: FiscalDocument,
  ) {
    event.preventDefault();
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    const correctionText = String(
      form.get("fiscalCorrectionText") ?? "",
    ).trim();
    const confirmed = await requestConfirmation(
      "A carta de correcao sera enviada a SEFAZ e ficara vinculada a NF-e autorizada.",
      "Emitir carta de correcao?",
      "Emitir CC-e",
    );

    if (!confirmed) {
      return false;
    }

    return runAction(async () => {
      await apiPost(
        `/fiscal-documents/${fiscalDocument.id}/correction-letter`,
        { correctionText },
      );

      formElement.reset();
      await refreshFiscalFlow();
    });
  }

  return {
    cancelServiceFiscalDocument,
    cancelFiscalDocument,
    changePaymentMethodStatus,
    closeCashRegister,
    createCashRegisterMovement,
    issueManualFiscalDocument,
    issueServiceFiscalDocument,
    linkServiceFiscalDocumentContract,
    issueFiscalDocumentCorrectionLetter,
    openCashRegister,
    previewManualFiscalDocument,
    previewServiceFiscalDocument,
    saveManualFiscalDocumentDraft,
    saveServiceFiscalDocumentDraft,
    shareManualFiscalDocumentDraft,
    shareServiceFiscalDocumentDraft,
    deleteManualFiscalDocumentDraft,
    deleteServiceFiscalDocumentDraft,
    saveFiscalService,
    saveFiscalSettings,
    syncFiscalDocuments,
    syncServiceFiscalDocument,
  };
}

function cashRegisterClosingPayments(form: FormData) {
  return Array.from(form.entries())
    .filter(([key]) => key.startsWith("closingPayment."))
    .map(([key, value]) => ({
      paymentMethodId: key.replace("closingPayment.", ""),
      amount: Number(value || 0),
    }));
}
