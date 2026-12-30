export type ApiResult<T> = {
  code: number;
  status: "success";
  data: T;
};

const apiBaseUrl = import.meta.env.VITE_API_BASE_URL?.replace(/\/$/, "") ?? "";

type UnauthorizedHandler = () => void;

let unauthorizedHandler: UnauthorizedHandler | undefined;
let activeBranchId: string | undefined;

const ignoredUnauthorizedPaths = [
  "/auth/login",
  "/auth/logout",
  "/auth/password",
  "/auth/session",
  "/auth/setup",
];

export function setUnauthorizedHandler(handler?: UnauthorizedHandler) {
  unauthorizedHandler = handler;
}

export function setActiveBranchHeader(branchId?: string | null) {
  activeBranchId = branchId ?? undefined;
}

export function apiUrl(path: string) {
  return apiBaseUrl ? `${apiBaseUrl}${path}` : `/api${path}`;
}

export type Product = {
  id: string;
  name: string;
  internalCode: string | null;
  barcode: string | null;
  branchId: string | null;
  branchName: string | null;
  brandId: string | null;
  brandName: string | null;
  groupName: string | null;
  unit: string;
  location: string | null;
  costPrice: string;
  accessoryExpenses: string;
  otherExpenses: string;
  salePrice: string;
  profitMarginPercentage: string | null;
  minimumStock: string;
  currentStock: string;
  reservedStock: string;
  availableStock: string;
  replenishmentMonitorEnabled: boolean;
  ncm: string | null;
  cest: string | null;
  cfop: string | null;
  icmsCst: string | null;
  pisCst: string | null;
  cofinsCst: string | null;
  origin: string | null;
  description: string | null;
  internalNotes: string | null;
  active: boolean;
};

export type ProductPage = {
  items: Product[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
};

export type ProductIdentifierDuplicates = {
  internalCodeExists: boolean;
  barcodeExists: boolean;
};

export type NcmOption = {
  code: string;
  label: string;
  productCount: number;
  sampleProducts: string[];
};

export type CestOption = {
  code: string;
  label: string;
  productCount: number;
  sampleProducts: string[];
};

export type NamedEntity = {
  id: string;
  name: string;
  active: boolean;
};

export type Supplier = NamedEntity & {
  branchId: string | null;
  branchName: string | null;
  document: string | null;
  email: string | null;
  phone: string | null;
};

export type Client = NamedEntity & {
  branchId: string | null;
  branchName: string | null;
  personType: "PF" | "PJ" | "ES";
  document: string | null;
  email: string | null;
  phone: string | null;
  stateRegistration: string | null;
  stateRegistrationIndicator: "1" | "2" | "9" | null;
  addressStreet: string | null;
  addressNumber: string | null;
  addressComplement: string | null;
  addressDistrict: string | null;
  addressCity: string | null;
  addressState: string | null;
  addressZipCode: string | null;
};

export type ClientCompanyLookup = {
  personType: "PJ";
  name: string;
  document: string;
  email: string | null;
  phone: string | null;
  stateRegistration: string | null;
  stateRegistrationIndicator: "9";
  addressStreet: string | null;
  addressNumber: string | null;
  addressComplement: string | null;
  addressDistrict: string | null;
  addressCity: string | null;
  addressState: string | null;
  addressZipCode: string | null;
};

export type StockEntry = {
  id: string;
  productId: string;
  productName: string;
  supplierId: string;
  supplierName: string;
  createdByUserName: string | null;
  quantity: string;
  unitCost: string;
  notes: string | null;
  createdAt: string;
};

export type StockAdjustment = {
  id: string;
  productId: string;
  productName: string;
  createdByUserName: string | null;
  quantity: string;
  reason: string;
  createdAt: string;
};

export type StockMovement = {
  id: string;
  type:
    | "ENTRY"
    | "ADJUSTMENT"
    | "SALE"
    | "SALE_CANCEL"
    | "SALE_RETURN"
    | "SALE_CORRECTION"
    | "PRODUCT_CREATED"
    | "PRODUCT_UPDATED"
    | "PRODUCT_STATUS_CHANGED"
    | "PRODUCT_DELETED"
    | "PRODUCT_REPLENISHMENT_CHANGED";
  productId: string;
  productName: string;
  supplierName: string | null;
  saleId: string | null;
  saleNumber: number | null;
  createdByUserId: string | null;
  createdByUserName: string | null;
  quantity: string | null;
  unitCost: string | null;
  notes: string | null;
  changes: Record<string, { before: unknown; after: unknown }> | null;
  createdAt: string;
};

export type PurchaseInvoiceItemDraft = {
  cest: string | null;
  cfop: string | null;
  description: string;
  ncm: string | null;
  position: number;
  productId?: string | null;
  quantity: number;
  supplierProductCode: string | null;
  totalAmount: number;
  unit: string | null;
  unitCost: number;
};

export type PurchaseInvoiceDraft = {
  accessKey: string;
  createSupplierFromXml?: boolean;
  installments?: Array<{
    dueDate: string | null;
    number: string | null;
    value: number;
  }>;
  issueDate?: string | null;
  items: PurchaseInvoiceItemDraft[];
  number?: string | null;
  series?: string | null;
  supplierDocument?: string | null;
  supplierId?: string | null;
  supplierName: string;
  totalAmount: number;
  transporterDocument?: string | null;
  transporterName?: string | null;
  xmlContent?: string | null;
};

export type PurchaseInvoice = {
  id: string;
  branchId: string | null;
  branchName: string | null;
  supplierId: string | null;
  supplierName: string;
  supplierDocument: string | null;
  transporterName: string | null;
  transporterDocument: string | null;
  createdByUserName: string;
  accessKey: string;
  number: string | null;
  series: string | null;
  issueDate: string | null;
  totalAmount: string;
  status: "IMPORTED" | "POSTED" | "CANCELLED";
  installments: Array<{
    id: string;
    position: number;
    number: string | null;
    dueDate: string | null;
    value: string;
  }>;
  items: Array<{
    id: string;
    productId: string | null;
    productName: string | null;
    position: number;
    supplierProductCode: string | null;
    description: string;
    cest: string | null;
    ncm: string | null;
    cfop: string | null;
    unit: string | null;
    quantity: string;
    unitCost: string;
    totalAmount: string;
  }>;
  createdAt: string;
  updatedAt: string;
};

export type PaymentMethod = {
  id: string;
  code: string;
  name: string;
  active: boolean;
};

export type AuthUser = {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  role: "ADMIN" | "EMPLOYEE";
  branchId: string | null;
  branchName: string | null;
  branches: Array<{
    id: string;
    name: string;
  }>;
  active: boolean;
  permissions: EmployeePermission[];
  lastLoginAt?: string | null;
  mustChangePassword: boolean;
};

export type AuthEvent = {
  id: string;
  userId: string | null;
  email: string;
  eventType:
    | "SETUP_SUCCESS"
    | "LOGIN_SUCCESS"
    | "LOGIN_FAILURE"
    | "LOGOUT"
    | "PASSWORD_CHANGED"
    | "PASSWORD_RESET"
    | "EMPLOYEE_CREATED"
    | "EMPLOYEE_UPDATED"
    | "EMPLOYEE_STATUS_CHANGED";
  ipAddress: string | null;
  userAgent: string | null;
  reason: string | null;
  createdAt: string;
};

export type AuthEventPage = {
  items: AuthEvent[];
  pagination: {
    total: number;
    page: number;
    limit: number;
  };
};

export type EmployeePermission =
  | "MANAGE_COMMERCIAL_SETTINGS"
  | "IMPORT_PURCHASE_INVOICES"
  | "MANAGE_STOCK_ADJUSTMENTS"
  | "MANAGE_PAYMENT_METHODS"
  | "MANAGE_FISCAL_SETTINGS"
  | "MANAGE_FISCAL_DOCUMENTS"
  | "MANAGE_CASH_REGISTER"
  | "VIEW_REPORTS"
  | "VIEW_WHATSAPP_CHATS"
  | "MANAGE_SERVICE_CONTRACTS";

export type WhatsappChannel = {
  id: string;
  phoneNumber: string;
  displayName: string;
  assignedUserId: string | null;
  assignedUserName: string | null;
  providerPhoneNumberId: string | null;
  providerBusinessAccountId: string | null;
  status: "PENDING" | "CONNECTING" | "ACTIVE" | "DISCONNECTED";
  contactsSyncRequestId: string | null;
  historySyncRequestId: string | null;
  historySyncStatus:
    | "NOT_STARTED"
    | "IN_PROGRESS"
    | "COMPLETED"
    | "DECLINED"
    | "FAILED";
  historySyncProgress: number;
  historySyncStartedAt: string | null;
  historySyncCompletedAt: string | null;
  connectedAt: string | null;
  lastWebhookAt: string | null;
  createdAt: string;
  updatedAt: string;
};

export type WhatsappConversation = {
  id: string;
  channelId: string;
  channelDisplayName: string;
  channelPhoneNumber: string;
  channelAssignedUserId: string | null;
  channelAssignedUserName: string | null;
  clientId: string | null;
  clientName: string | null;
  assignedToUserId: string | null;
  assignedToUserName: string | null;
  contactName: string | null;
  contactPhone: string | null;
  status: "OPEN" | "CLOSED";
  lastMessagePreview: string | null;
  lastMessageAt: string;
  lastCustomerMessageAt: string | null;
  unreadCount: number;
};

export type WhatsappMessage = {
  id: string;
  direction: "INBOUND" | "OUTBOUND";
  messageType:
    | "TEXT"
    | "IMAGE"
    | "AUDIO"
    | "VIDEO"
    | "DOCUMENT"
    | "CONTACT"
    | "LOCATION"
    | "STICKER"
    | "REACTION"
    | "UNKNOWN";
  status: "RECEIVED" | "SENT" | "DELIVERED" | "READ" | "FAILED";
  textBody: string | null;
  mediaFilename: string | null;
  mediaMimeType: string | null;
  sentByUserId: string | null;
  sentByUserName: string | null;
  occurredAt: string;
};

export type TimelinePage<T> = {
  items: T[];
  nextCursor: {
    beforeAt: string;
    beforeId: string;
  } | null;
};

export type Branch = {
  id: string;
  name: string;
  code: string | null;
  legalName: string | null;
  tradeName: string | null;
  document: string | null;
  stateRegistration: string | null;
  addressStreet: string | null;
  addressNumber: string | null;
  addressComplement: string | null;
  addressDistrict: string | null;
  addressCity: string | null;
  addressState: string | null;
  addressZipCode: string | null;
  phone: string | null;
  email: string | null;
  active: boolean;
};

export type CashRegisterSession = {
  id: string;
  branchId: string | null;
  branchName: string | null;
  openedByUserId: string;
  openedByUserName: string;
  openingBalance: string;
  closingBalance: string | null;
  closedByUserId: string | null;
  closedByUserName: string | null;
  status: "OPEN" | "CLOSED";
  openedAt: string;
  closedAt: string | null;
  salesTotal: string;
  supplyTotal: string;
  withdrawalTotal: string;
  expectedClosingBalance: string;
  difference: string | null;
  movements: Array<{
    id: string;
    cashRegisterSessionId: string;
    type: "SUPPLY" | "WITHDRAWAL";
    amount: string;
    reason: string;
    createdByUserId: string;
    createdByUserName: string;
    createdAt: string;
  }>;
  paymentSummary: Array<{
    paymentMethodId: string;
    paymentMethodName: string;
    paymentMethodCode: string;
    amount: string;
  }>;
  closingPaymentSummary: Array<{
    paymentMethodId: string;
    paymentMethodName: string;
    paymentMethodCode: string;
    amount: string;
    expectedAmount: string;
    difference: string;
  }>;
};

export type ReportsOverview = {
  salesCount: number;
  salesTotalAmount: string;
  lowStockProductsCount: number;
  openShippingOrdersCount: number;
  openPickupReservationsCount: number;
  openCashRegister: {
    id: string;
    openedByUserName: string;
    openedAt: string;
  } | null;
};

export type Sale = {
  id: string;
  saleNumber: number;
  branchId: string | null;
  branchName: string | null;
  productId: string;
  productName: string;
  quantity: string;
  unitPrice: string;
  subtotalAmount: string;
  discountAmount: string;
  totalAmount: string;
  billingIssueDate: string | null;
  billingDueDate: string | null;
  clientPersonType: "PF" | "PJ" | "ES" | null;
  clientDocument: string | null;
  clientEmail: string | null;
  clientPhone: string | null;
  clientStateRegistration: string | null;
  clientStateRegistrationIndicator: "1" | "2" | "9" | null;
  clientAddressStreet: string | null;
  clientAddressNumber: string | null;
  clientAddressComplement: string | null;
  clientAddressDistrict: string | null;
  clientAddressCity: string | null;
  clientAddressState: string | null;
  clientAddressZipCode: string | null;
  items: Array<{
    id: string;
    productId: string;
    productInternalCode: string | null;
    productName: string;
    productCfop: string | null;
    productIcmsCst: string | null;
    productNcm: string | null;
    productPisCst: string | null;
    productCofinsCst: string | null;
    productOrigin: string | null;
    productUnit: string;
    quantity: string;
    unitPrice: string;
    discountAmount: string;
    totalAmount: string;
    returnedQuantity: string;
    returnableQuantity: string;
    returns: Array<{
      id: string;
      quantity: string;
      reason: string;
      refundAmount: string;
      refundPaymentMethodId: string;
      refundPaymentMethodName: string;
      refundedAt: string;
      refundReference: string | null;
      createdByUserName: string;
      createdAt: string;
    }>;
    position: number;
  }>;
  clientId: string | null;
  clientName: string | null;
  paymentMethodCode: string;
  paymentMethodName: string;
  payments: Array<{
    id: string;
    paymentMethodId: string;
    paymentMethodCode: string;
    paymentMethodName: string;
    amount: string;
    paymentDate?: string | null;
  }>;
  paymentInstallments: Array<{
    id: string;
    saleId: string;
    position: number;
    dueDate: string;
    amount: string;
  }>;
  createdByUserName: string;
  createdAt: string;
  cancelledByUserName: string | null;
  cancelledAt: string | null;
  cancellationReason: string | null;
  status: "OPEN" | "COMPLETED" | "CANCELLED";
};

export type FiscalDocument = {
  id: string;
  branchId: string | null;
  branchName: string | null;
  sourceType: "SALE" | "SHIPPING_ORDER" | "PICKUP_RESERVATION" | "MANUAL_NFE";
  sourceId: string;
  documentType: "NFE" | "NFCE";
  provider: "MOCK" | "FOCUS";
  environment: "HOMOLOGATION" | "PRODUCTION";
  status: "PENDING" | "PROCESSING" | "AUTHORIZED" | "REJECTED" | "CANCELLED";
  accessKey: string | null;
  providerReference: string | null;
  number: number | null;
  series: number | null;
  xmlUrl: string | null;
  pdfUrl: string | null;
  rejectionReason: string | null;
  requestPayload: Record<string, unknown> | null;
  issuedByUserName: string;
  issuedAt: string | null;
  cancelledByUserName: string | null;
  cancelledAt: string | null;
  cancellationReason: string | null;
  correctionLetters: Array<{
    id: string;
    fiscalDocumentId: string;
    correctionText: string;
    responsePayload: Record<string, unknown>;
    createdByUserId: string;
    createdByUserName: string;
    createdAt: string;
  }>;
  createdAt: string;
};

export type ManualFiscalDocumentInput = {
  documentType: "NFE";
  operationType: "ENTRY" | "EXIT";
  destinationOperation: "INTERNAL" | "INTERSTATE" | "EXTERIOR";
  purpose:
    | "NORMAL"
    | "COMPLEMENTARY"
    | "ADJUSTMENT"
    | "RETURN"
    | "CREDIT_NOTE"
    | "DEBIT_NOTE";
  natureOperation: string;
  referencedAccessKeys: string[];
  transportedVolumesQuantity: number | null;
  transportedVolumesGrossWeight: number | null;
  billingEnabled: boolean;
  billingIssueDate: string | null;
  billingDueDate: string | null;
  payments: Array<{
    paymentMethodCode: string;
    paymentMethodName: string;
    amount: number;
  }>;
  paymentInstallments: Array<{
    position: number;
    dueDate: string;
    amount: number;
  }>;
  additionalInformation: string | null;
  client: {
    personType: "PF" | "PJ" | "ES";
    name: string;
    document: string | null;
    email: string | null;
    phone: string | null;
    stateRegistration: string | null;
    stateRegistrationIndicator: "1" | "2" | "9" | null;
    addressStreet: string;
    addressNumber: string;
    addressComplement: string | null;
    addressDistrict: string;
    addressCity: string;
    addressState: string;
    addressZipCode: string;
  };
  items: Array<{
    productId: string | null;
    productInternalCode: string | null;
    productName: string;
    productNcm: string | null;
    productCfop: string | null;
    productIcmsCst: string | null;
    productIcmsCstDescription: string | null;
    icmsBaseCalculation: number | null;
    icmsRate: number | null;
    productPisCst: string | null;
    productPisCstDescription: string | null;
    pisBaseCalculation: number | null;
    pisRate: number | null;
    productCofinsCst: string | null;
    productCofinsCstDescription: string | null;
    cofinsBaseCalculation: number | null;
    cofinsRate: number | null;
    productIpiCst: string | null;
    productIpiCstDescription: string | null;
    ipiBaseCalculation: number | null;
    ipiRate: number | null;
    productOrigin: string | null;
    productUnit: string;
    quantity: number;
    unitPrice: number;
    discountAmount: number;
  }>;
};

export type ManualFiscalDocumentDraft = {
  id: string;
  branchId: string;
  createdByUserId: string;
  createdByUserName: string;
  sharedWithUserId: string | null;
  sharedWithUserName: string | null;
  sharedWithUserEmail: string | null;
  title: string;
  payload: Record<string, unknown>;
  createdAt: string;
  updatedAt: string;
};

export type ServiceFiscalDocumentInput = {
  serviceContractId: string | null;
  serviceId: string;
  competenceDate: string;
  serviceDescription: string;
  serviceAmount: number;
  issRate: number;
  issRetained: boolean;
  consumerFinal: boolean;
  additionalInformation: string | null;
  taker: {
    clientId: string | null;
    personType: "PF" | "PJ" | "ES";
    name: string;
    document: string | null;
    email: string | null;
    phone: string | null;
    addressStreet: string;
    addressNumber: string;
    addressComplement: string | null;
    addressDistrict: string;
    addressCity: string;
    addressState: string;
    addressZipCode: string;
    municipalityIbgeCode: string;
  };
};

export type ServiceFiscalDocumentDraft = {
  id: string;
  branchId: string;
  createdByUserId: string;
  createdByUserName: string;
  sharedWithUserId: string | null;
  sharedWithUserName: string | null;
  sharedWithUserEmail: string | null;
  title: string;
  payload: ServiceFiscalDocumentInput;
  createdAt: string;
  updatedAt: string;
};

export type ServiceFiscalDocument = {
  id: string;
  branchId: string;
  serviceContractId: string | null;
  serviceContractName: string | null;
  serviceContractUpdatedByUserId: string | null;
  serviceContractUpdatedByUserName: string | null;
  serviceContractUpdatedAt: string | null;
  fiscalServiceId: string;
  fiscalServiceName: string;
  provider: "MOCK" | "FOCUS";
  environment: "HOMOLOGATION" | "PRODUCTION";
  status: "PROCESSING" | "AUTHORIZED" | "REJECTED" | "CANCELLED";
  providerReference: string;
  protocol: string | null;
  accessKey: string | null;
  dpsSeries: number;
  dpsNumber: string;
  nfseNumber: string | null;
  xmlUrl: string | null;
  pdfUrl: string | null;
  rejectionReason: string | null;
  issuedByUserId: string;
  issuedByUserName: string;
  issuedAt: string;
  authorizedAt: string | null;
  cancellationReason: string | null;
  cancelledAt: string | null;
  cancelledByUserId: string | null;
  cancelledByUserName: string | null;
  createdAt: string;
  updatedAt: string;
};

export type ServiceFiscalDocumentContractOption = {
  id: string;
  name: string;
  contractNumber: string | null;
  clientName: string;
  status: ServiceContractStatus;
};

export type PaginatedServiceFiscalDocuments = {
  items: ServiceFiscalDocument[];
  total: number;
  limit: number;
  offset: number;
};

export type FiscalSettings = {
  id: string;
  branchId: string | null;
  branchName: string | null;
  provider: "MOCK" | "FOCUS";
  environment: "HOMOLOGATION" | "PRODUCTION";
  companyCnpj: string | null;
  allowProduction: boolean;
  defaultNatureOperation: string | null;
  defaultSaleCfop: string | null;
  defaultIcmsCst: string | null;
  defaultPisCst: string | null;
  defaultCofinsCst: string | null;
  municipalRegistration: string | null;
  serviceMunicipalityName: string | null;
  serviceMunicipalityState: string | null;
  serviceMunicipalityIbgeCode: string | null;
  serviceTaxRegime: "SIMPLES_NACIONAL_NORMAL";
  defaultIssRate: string;
  simpleNationalNominalTaxRate: string | null;
  defaultRetainPis: boolean;
  defaultRetainCofins: boolean;
  defaultRetainCsll: boolean;
  defaultRetainIr: boolean;
  defaultRetainInss: boolean;
  createdAt: string;
  updatedAt: string;
};

export type FiscalService = {
  id: string;
  branchId: string;
  name: string;
  nationalTaxCode: string;
  municipalTaxCode: string | null;
  municipalActivityCode: string | null;
  nbsCode: string | null;
  description: string | null;
  issRate: string;
  active: boolean;
  createdAt: string;
  updatedAt: string;
};

export type ServiceContractStatus =
  | "DRAFT"
  | "ACTIVE"
  | "COMPLETED"
  | "CANCELLED";

export type ServiceContractValueCalculationMode = "TOTAL" | "MONTHLY";

export type ServiceContract = {
  id: string;
  branchId: string;
  clientId: string;
  clientName: string;
  clientDocument: string | null;
  fiscalServiceId: string | null;
  fiscalServiceName: string | null;
  createdByUserId: string;
  createdByUserName: string;
  name: string;
  contractNumber: string | null;
  totalValue: string;
  adjustedTotalValue: string;
  hasPeriodAdjustments: boolean;
  valueCalculationMode: ServiceContractValueCalculationMode;
  monthlyValue: string | null;
  startDate: string;
  endDate: string;
  durationMonths: number;
  averageMonthlyValue: string;
  status: ServiceContractStatus;
  notes: string | null;
  attachmentFileName: string | null;
  attachmentCount: number;
  attachmentSize: number | null;
  attachmentUploadedAt: string | null;
  attachmentUploadedByUserId: string | null;
  attachmentUploadedByUserName: string | null;
  recordedExpenseTotal: string;
  remainingValue: string;
  expenseCount: number;
  createdAt: string;
  updatedAt: string;
};

export type ServiceContractAttachment = {
  id: string;
  fileName: string;
  fileSize: number;
  uploadedAt: string;
  uploadedByUserName: string;
};

export type ServiceContractAttachmentPage = {
  items: ServiceContractAttachment[];
  total: number;
  page: number;
  limit: number;
};

export type ServiceContractExpenseCategory =
  | "MATERIALS"
  | "LABOR"
  | "TRAVEL"
  | "FUEL"
  | "ACCOMMODATION"
  | "MEALS"
  | "THIRD_PARTY"
  | "TAXES"
  | "OTHER";

export type ServiceContractExpense = {
  id: string;
  branchId: string;
  serviceContractId: string;
  createdByUserId: string;
  createdByUserName: string;
  updatedByUserId: string;
  updatedByUserName: string;
  category: ServiceContractExpenseCategory;
  description: string;
  amount: string;
  expenseDate: string;
  notes: string | null;
  createdAt: string;
  updatedAt: string;
};

export type ServiceContractExpensePage = {
  items: ServiceContractExpense[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
};

export type ServiceContractExpenseInput = {
  category: ServiceContractExpenseCategory;
  description: string;
  amount: number;
  expenseDate: string;
  notes: string | null;
};

export type ServiceContractReceipt = {
  id: string;
  branchId: string;
  serviceContractId: string;
  createdByUserId: string;
  createdByUserName: string;
  updatedByUserId: string;
  updatedByUserName: string;
  description: string;
  amount: string;
  receivedDate: string;
  notes: string | null;
  createdAt: string;
  updatedAt: string;
};

export type ServiceContractReceiptPage = {
  items: ServiceContractReceipt[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
};

export type ServiceContractReceiptInput = {
  description: string;
  amount: number;
  receivedDate: string;
  notes: string | null;
};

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
  createdAt: string;
};

export type ServiceContractAnalytics = {
  contractId: string;
  totalPlannedRevenue: string;
  monthlyRevenue: string;
  totalReceived: string;
  receivableAmount: string;
  totalExpenses: string;
  remainingValue: string;
  actualCashResult: string;
  receiptProgressPercentage: string;
  costPercentage: string;
  remainingPercentage: string;
  elapsedContractMonths: number;
  averageMonthlyReceived: string;
  averageMonthlyExpense: string;
  averageMonthlyResult: string;
  averageMonthlyCashResult: string;
  monthly: Array<{
    period: string;
    label: string;
    plannedRevenue: string;
    receivedRevenue: string;
    expenses: string;
    result: string;
    cashResult: string;
    plannedVariance: string;
    cumulativeReceived: string;
    cumulativeExpenses: string;
    actualCashBalance: string;
    remainingContractValue: string;
  }>;
  categories: Array<{
    category: ServiceContractExpenseCategory;
    amount: string;
    percentage: string;
  }>;
};

export type ServiceContractPeriods = {
  periods: Array<{ period: string; amount: string }>;
  history: Array<{
    id: string;
    userName: string;
    createdAt: string;
    reason: string;
    changes: Array<{ period: string; before: string; after: string }>;
  }>;
};

export type ServiceContractPage = {
  items: ServiceContract[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
};

export type ServiceContractInput = {
  clientId: string;
  fiscalServiceId: string | null;
  name: string;
  contractNumber: string | null;
  valueCalculationMode: ServiceContractValueCalculationMode;
  totalValue?: number;
  monthlyValue?: number | null;
  startDate: string;
  endDate: string;
  status: ServiceContractStatus;
  notes: string | null;
};

export type CommercialSettings = {
  id: string;
  branchId: string | null;
  branchName: string | null;
  defaultProfitMarginPercentage: string;
  defaultQuoteDueDays: number;
  defaultQuoteValidityDays: number;
  createdAt: string;
  updatedAt: string;
};

export type SalesReport = {
  summary: {
    salesCount: number;
    itemsQuantity: string;
    grossAmount: string;
    discountAmount: string;
    costAmount: string;
    netAmount: string;
    grossProfitAmount: string;
    profitPercentage: string;
    grossMarginPercentage: string;
  };
  byProduct: Array<{
    productId: string;
    internalCode: string | null;
    productName: string;
    quantity: string;
    costAmount: string;
    totalAmount: string;
    grossProfitAmount: string;
    profitPercentage: string;
    grossMarginPercentage: string;
  }>;
  byClient: Array<{
    clientId: string | null;
    clientName: string;
    salesCount: number;
    totalAmount: string;
  }>;
  byPaymentMethod: Array<{
    paymentMethodId: string;
    paymentMethodName: string;
    totalAmount: string;
  }>;
  abcProducts: Array<{
    productId: string;
    internalCode: string | null;
    productName: string;
    totalAmount: string;
    revenueSharePercentage: string;
    cumulativeRevenuePercentage: string;
    abcClass: "A" | "B" | "C";
  }>;
};

export type StockReport = {
  summary: {
    activeProductsCount: number;
    lowStockProductsCount: number;
    productsWithoutMovementCount: number;
    soldQuantity: string;
    movementsCount: number;
    entryQuantity: string;
    entryAmount: string;
    exitQuantity: string;
    exitCostAmount: string;
    adjustmentQuantity: string;
    adjustmentCostAmount: string;
    netQuantity: string;
  };
  byMovementType: Array<{
    type:
      | "ENTRY"
      | "ADJUSTMENT"
      | "SALE"
      | "SALE_CANCEL"
      | "SALE_RETURN"
      | "SALE_CORRECTION";
    movementsCount: number;
    quantity: string;
    costAmount: string;
  }>;
  movedProducts: Array<{
    productId: string;
    internalCode: string | null;
    productName: string;
    location: string | null;
    currentStock: string;
    movementsCount: number;
    entryQuantity: string;
    entryAmount: string;
    exitQuantity: string;
    exitCostAmount: string;
    adjustmentQuantity: string;
    adjustmentCostAmount: string;
    netQuantity: string;
    lastMovementAt: string | null;
  }>;
  lowStockProducts: Array<{
    productId: string;
    internalCode: string | null;
    productName: string;
    location: string | null;
    currentStock: string;
    reservedStock: string;
    availableStock: string;
    minimumStock: string;
  }>;
  productsWithoutMovement: Array<{
    productId: string;
    internalCode: string | null;
    productName: string;
    location: string | null;
    currentStock: string;
    minimumStock: string;
  }>;
  turnoverProducts: Array<{
    productId: string;
    internalCode: string | null;
    productName: string;
    location: string | null;
    soldQuantity: string;
    lastSaleAt: string | null;
  }>;
};

export type PurchaseReport = {
  summary: {
    entriesCount: number;
    totalQuantity: string;
    totalAmount: string;
    manualAmount: string;
    xmlAmount: string;
  };
  bySource: Array<{
    source: "MANUAL" | "XML";
    entriesCount: number;
    totalQuantity: string;
    totalAmount: string;
  }>;
  bySupplier: Array<{
    supplierId: string;
    supplierName: string;
    entriesCount: number;
    totalAmount: string;
  }>;
  byProduct: Array<{
    productId: string;
    productName: string;
    quantity: string;
    totalAmount: string;
  }>;
};

export type InventoryReport = {
  summary: {
    productsCount: number;
    returnedProductsCount: number;
    totalCurrentStock: string;
    totalReservedStock: string;
    totalAvailableStock: string;
    totalCostAmount: string;
    totalSaleAmount: string;
    potentialProfitAmount: string;
    lowStockProductsCount: number;
    negativeStockProductsCount: number;
  };
  locationOptions?: string[];
  items: Array<{
    productId: string;
    productName: string;
    internalCode: string | null;
    barcode: string | null;
    ncm: string | null;
    brandName: string | null;
    groupName: string | null;
    unit: string;
    location: string | null;
    costPrice: string;
    salePrice: string;
    currentStock: string;
    previousStock: string;
    entryQuantity: string;
    exitQuantity: string;
    reservedStock: string;
    availableStock: string;
    minimumStock: string;
    totalCostAmount: string;
    totalSaleAmount: string;
    stockStatus: "LOW" | "NEGATIVE" | "AVAILABLE" | "OUT_OF_STOCK";
    active: boolean;
  }>;
};

export type CashReport = {
  summary: {
    sessionsCount: number;
    openSessionsCount: number;
    closedSessionsCount: number;
    openingAmount: string;
    grossSalesAmount: string;
    refundAmount: string;
    netSalesAmount: string;
    supplyAmount: string;
    withdrawalAmount: string;
    expectedClosingAmount: string;
    closingAmount: string;
    closedDifferenceAmount: string;
  };
  byPaymentMethod: Array<{
    paymentMethodId: string;
    paymentMethodName: string;
    grossAmount: string;
    refundAmount: string;
    netAmount: string;
  }>;
  sessions: Array<{
    id: string;
    openedByUserName: string;
    closedByUserName: string | null;
    status: "OPEN" | "CLOSED";
    openedAt: string;
    closedAt: string | null;
    openingBalance: string;
    salesAmount: string;
    supplyAmount: string;
    withdrawalAmount: string;
    expectedClosingBalance: string;
    closingBalance: string | null;
    difference: string | null;
  }>;
};

export type UserPerformanceReport = {
  summary: {
    usersCount: number;
    totalSalesCount: number;
    salesCount: number;
    grossAmount: string;
    refundAmount: string;
    netAmount: string;
    quotesCreatedCount: number;
    stockMovementsCount: number;
    fiscalDocumentsIssuedCount: number;
  };
  users: Array<{
    userId: string;
    userName: string;
    totalSalesCount: number;
    salesCount: number;
    cancelledSalesCount: number;
    openSalesCount: number;
    grossAmount: string;
    refundAmount: string;
    netAmount: string;
    quotesCreatedCount: number;
    stockMovementsCount: number;
    fiscalDocumentsIssuedCount: number;
  }>;
  salesPagination: {
    page: number;
    pageSize: number;
    total: number;
  };
  sales: Array<{
    saleId: string;
    saleNumber: number;
    userId: string;
    userName: string;
    clientName: string;
    status: "OPEN" | "COMPLETED" | "CANCELLED";
    totalAmount: string;
    refundAmount: string;
    netAmount: string;
    createdAt: string;
  }>;
};

export type ShippingOrder = {
  id: string;
  quoteId: string | null;
  branchId: string | null;
  branchName: string | null;
  clientId: string;
  clientName: string;
  clientPhone: string | null;
  productId: string;
  productName: string;
  quantity: string;
  unitPrice: string;
  totalAmount: string;
  paymentMethodId: string | null;
  paymentMethodName: string | null;
  payments: Array<{
    id: string;
    quoteId: string;
    paymentMethodId: string;
    paymentMethodName: string;
    position: number;
    amount: string;
  }>;
  billingIssueDate: string | null;
  billingDueDate: string | null;
  paymentInstallments: Array<{
    id: string;
    quoteId: string;
    position: number;
    dueDate: string;
    amount: string;
  }>;
  items: Array<{
    id: string;
    productId: string;
    productName: string;
    description: string | null;
    quantity: string;
    unitPrice: string;
    totalAmount: string;
    position: number;
  }>;
  createdByUserName: string;
  createdAt: string;
  approvedByUserName: string | null;
  approvedAt: string | null;
  separatedByUserName: string | null;
  separatedAt: string | null;
  saleId: string | null;
  completedByUserName: string | null;
  completedAt: string | null;
  cancelledByUserName: string | null;
  cancelledAt: string | null;
  cancellationReason: string | null;
  status: "QUOTED" | "APPROVED" | "SEPARATED" | "CANCELLED" | "COMPLETED";
};

export type PickupReservation = {
  id: string;
  branchId: string | null;
  branchName: string | null;
  clientId: string;
  clientName: string;
  clientPhone: string | null;
  productId: string;
  productName: string;
  quantity: string;
  unitPrice: string;
  totalAmount: string;
  items: Array<{
    id: string;
    productId: string;
    productName: string;
    quantity: string;
    unitPrice: string;
    totalAmount: string;
    position: number;
  }>;
  createdByUserName: string;
  createdAt: string;
  saleId: string | null;
  completedByUserName: string | null;
  completedAt: string | null;
  cancelledByUserName: string | null;
  cancelledAt: string | null;
  cancellationReason: string | null;
  status: "RESERVED" | "CANCELLED" | "COMPLETED";
};

export type Quote = {
  id: string;
  quoteNumber: number;
  branchId: string | null;
  branchName: string | null;
  clientId: string;
  clientName: string;
  clientPhone: string | null;
  clientDocument: string | null;
  clientEmail: string | null;
  paymentMethodId: string | null;
  paymentMethodName: string | null;
  payments: Array<{
    id: string;
    quoteId: string;
    paymentMethodId: string;
    paymentMethodName: string;
    position: number;
    amount: string;
  }>;
  status: "DRAFT" | "CANCELLED";
  showBrand: boolean;
  showProductCode: boolean;
  freightType: "CIF" | "FOB" | null;
  freightAmount: string;
  subtotalAmount: string;
  discountPercentage: string;
  discountAmount: string;
  totalAmount: string;
  billingIssueDate: string | null;
  billingDueDate: string | null;
  validUntil: string | null;
  notes: string | null;
  cancelledByUserName: string | null;
  cancelledAt: string | null;
  cancellationReason: string | null;
  shippingOrderId: string | null;
  shippingOrderStatus:
    | "QUOTED"
    | "APPROVED"
    | "SEPARATED"
    | "CANCELLED"
    | "COMPLETED"
    | null;
  createdByUserName: string;
  createdByUserEmail: string;
  createdByUserPhone: string | null;
  createdAt: string;
  updatedAt: string;
  items: Array<{
    id: string;
    productId: string;
    productInternalCode: string | null;
    productName: string;
    productBrandName: string | null;
    productNcm: string | null;
    productCurrentStock: string;
    productUnit: string;
    productAvailableStock: string;
    description: string;
    quantity: string;
    unitPrice: string;
    discountPercentage: string;
    discountAmount: string;
    totalAmount: string;
    position: number;
  }>;
  paymentInstallments: Array<{
    id: string;
    quoteId: string;
    position: number;
    dueDate: string;
    amount: string;
  }>;
};

export type QuoteFormDraft = {
  id: string;
  branchId: string;
  createdByUserId: string;
  createdByUserName: string;
  sharedWithUserId: string | null;
  sharedWithUserName: string | null;
  sharedWithUserEmail: string | null;
  title: string;
  payload: Record<string, unknown>;
  createdAt: string;
  updatedAt: string;
};

export type DraftShareCandidate = {
  id: string;
  name: string;
  email: string;
  canManageFiscalDocuments: boolean;
};

export async function apiGet<T>(path: string): Promise<T> {
  const response = await fetch(apiUrl(path), {
    credentials: "include",
    headers: apiHeaders(),
  });
  return parseResponse<T>(response, path);
}

export async function apiPost<T>(path: string, body: unknown): Promise<T> {
  return apiWrite<T>(path, "POST", body);
}

export async function apiPut<T>(path: string, body: unknown): Promise<T> {
  return apiWrite<T>(path, "PUT", body);
}

export async function apiPutFile<T>(path: string, file: File): Promise<T> {
  const response = await fetch(apiUrl(path), {
    method: "PUT",
    credentials: "include",
    headers: apiHeaders({ "content-type": "application/pdf" }),
    body: file,
  });

  return parseResponse<T>(response, path);
}

export async function apiPostFile<T>(
  path: string,
  file: File,
  contentType = file.type || "application/octet-stream",
): Promise<T> {
  const response = await fetch(apiUrl(path), {
    method: "POST",
    credentials: "include",
    headers: apiHeaders({ "content-type": contentType }),
    body: file,
  });

  return parseResponse<T>(response, path);
}

export async function apiPatch<T>(path: string, body: unknown): Promise<T> {
  return apiWrite<T>(path, "PATCH", body);
}

export async function apiDelete<T>(path: string): Promise<T> {
  const response = await fetch(apiUrl(path), {
    method: "DELETE",
    credentials: "include",
    headers: apiHeaders(),
  });

  return parseResponse<T>(response, path);
}

export async function downloadApiFile(path: string, filename: string) {
  const response = await fetch(apiUrl(path), {
    credentials: "include",
    headers: apiHeaders(),
  });
  const file = await parseFileResponse(response, path);
  const resolvedFilename = responseFileName(response) ?? filename;
  const url = URL.createObjectURL(file);
  const link = document.createElement("a");

  link.href = url;
  link.download = resolvedFilename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

export async function apiGetFile(path: string) {
  const response = await fetch(apiUrl(path), {
    credentials: "include",
    headers: apiHeaders(),
  });

  return parseFileResponse(response, path);
}

export async function openApiFile(path: string, body?: unknown) {
  const response = await fetch(apiUrl(path), {
    method: body ? "POST" : "GET",
    credentials: "include",
    headers: apiHeaders(
      body ? { "content-type": "application/json" } : undefined,
    ),
    body: body ? JSON.stringify(body) : undefined,
  });
  const file = await parseFileResponse(response, path);
  const url = URL.createObjectURL(file);

  window.open(url, "_blank", "noopener,noreferrer");
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

async function apiWrite<T>(
  path: string,
  method: "POST" | "PUT" | "PATCH",
  body: unknown,
): Promise<T> {
  const response = await fetch(apiUrl(path), {
    method,
    credentials: "include",
    headers: apiHeaders({ "content-type": "application/json" }),
    body: JSON.stringify(body),
  });

  return parseResponse<T>(response, path);
}

function apiHeaders(extraHeaders: HeadersInit = {}) {
  return {
    ...extraHeaders,
    ...(activeBranchId ? { "x-active-branch-id": activeBranchId } : {}),
  };
}

async function parseResponse<T>(response: Response, path: string): Promise<T> {
  const payload = await response.json();

  if (!response.ok) {
    notifyUnauthorizedResponse(response, path);
    throw new Error(errorMessage(payload));
  }

  return payload;
}

async function parseFileResponse(
  response: Response,
  path: string,
): Promise<Blob> {
  if (response.ok) {
    return response.blob();
  }

  const payload = await response.json();
  notifyUnauthorizedResponse(response, path);
  throw new Error(errorMessage(payload));
}

function responseFileName(response: Response) {
  const disposition = response.headers.get("content-disposition");

  if (!disposition) {
    return null;
  }

  const encodedMatch = disposition.match(/filename\*=UTF-8''([^;]+)/i);

  if (encodedMatch?.[1]) {
    return decodeURIComponent(encodedMatch[1].trim());
  }

  const quotedMatch = disposition.match(/filename="([^"]+)"/i);

  if (quotedMatch?.[1]) {
    return quotedMatch[1].trim();
  }

  const plainMatch = disposition.match(/filename=([^;]+)/i);

  return plainMatch?.[1]?.trim() ?? null;
}

function notifyUnauthorizedResponse(response: Response, path: string) {
  const shouldNotify =
    response.status === 401 &&
    !ignoredUnauthorizedPaths.some((ignoredPath) =>
      path.startsWith(ignoredPath),
    );

  if (!shouldNotify) {
    return;
  }

  unauthorizedHandler?.();
}

function errorMessage(payload: {
  message?: string;
  errors?: Array<{ message: string }>;
}) {
  const details = payload.errors?.map((error) => error.message).join(" ");
  return [payload.message ?? "Erro ao comunicar com o backend", details]
    .filter(Boolean)
    .join(" ");
}
