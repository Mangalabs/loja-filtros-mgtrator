import { useEffect, useRef, useState } from "react";
import {
  apiGet,
  setActiveBranchHeader,
  type ApiResult,
  type AuthUser,
  type Branch,
  type CashReport,
  type CashRegisterSession,
  type CestOption,
  type Client,
  type CommercialSettings,
  type FiscalDocument,
  type FiscalService,
  type ManualFiscalDocumentDraft,
  type PaginatedServiceFiscalDocuments,
  type ServiceFiscalDocument,
  type ServiceFiscalDocumentDraft,
  type FiscalSettings,
  type InventoryReport,
  type NamedEntity,
  type NcmOption,
  type PaymentMethod,
  type PickupReservation,
  type Product,
  type ProductPage,
  type PurchaseReport,
  type PurchaseInvoice,
  type Quote,
  type QuoteFormDraft,
  type ReportsOverview,
  type Sale,
  type SalesReport,
  type ShippingOrder,
  type StockReport,
  type StockAdjustment,
  type StockEntry,
  type StockMovement,
  type Supplier,
  type UserPerformanceReport,
} from "../api";
import type { LoadState } from "../navigation";
import { canAccessView } from "../navigation";

const defaultProductPage: ProductPage = {
  items: [],
  total: 0,
  page: 1,
  limit: 15,
  totalPages: 1,
};

export type ProductStatusFilter = "ALL" | "ACTIVE" | "INACTIVE";
export type ProductStockStatusFilter =
  | "ALL"
  | "LOW"
  | "NEGATIVE"
  | "AVAILABLE"
  | "OUT_OF_STOCK";

export function useCatalogData(user: AuthUser, activeBranchId: string) {
  const [products, setProducts] = useState<Product[]>([]);
  const [productPage, setProductPage] =
    useState<ProductPage>(defaultProductPage);
  const [productPageIndex, setProductPageIndex] = useState(0);
  const [productRowsPerPage, setProductRowsPerPage] = useState(
    defaultProductPage.limit,
  );
  const [productStatusFilter, setProductStatusFilter] =
    useState<ProductStatusFilter>("ALL");
  const [productStockStatusFilter, setProductStockStatusFilter] =
    useState<ProductStockStatusFilter>("ALL");
  const [branches, setBranches] = useState<Branch[]>([]);
  const [brands, setBrands] = useState<NamedEntity[]>([]);
  const [cestOptions, setCestOptions] = useState<CestOption[]>([]);
  const [ncmOptions, setNcmOptions] = useState<NcmOption[]>([]);
  const [clients, setClients] = useState<Client[]>([]);
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [stockEntries, setStockEntries] = useState<StockEntry[]>([]);
  const [stockAdjustments, setStockAdjustments] = useState<StockAdjustment[]>(
    [],
  );
  const [stockMovements, setStockMovements] = useState<StockMovement[]>([]);
  const [purchaseInvoices, setPurchaseInvoices] = useState<PurchaseInvoice[]>(
    [],
  );
  const [lowStockProducts, setLowStockProducts] = useState<Product[]>([]);
  const [paymentMethods, setPaymentMethods] = useState<PaymentMethod[]>([]);
  const [cashRegister, setCashRegister] = useState<CashRegisterSession | null>(
    null,
  );
  const [reportsOverview, setReportsOverview] =
    useState<ReportsOverview | null>(null);
  const [salesReport, setSalesReport] = useState<SalesReport | null>(null);
  const [stockReport, setStockReport] = useState<StockReport | null>(null);
  const [inventoryReport, setInventoryReport] =
    useState<InventoryReport | null>(null);
  const [purchaseReport, setPurchaseReport] = useState<PurchaseReport | null>(
    null,
  );
  const [cashReport, setCashReport] = useState<CashReport | null>(null);
  const [userPerformanceReport, setUserPerformanceReport] =
    useState<UserPerformanceReport | null>(null);
  const [quotes, setQuotes] = useState<Quote[]>([]);
  const [quoteFormDrafts, setQuoteFormDrafts] = useState<QuoteFormDraft[]>([]);
  const [sales, setSales] = useState<Sale[]>([]);
  const [fiscalDocuments, setFiscalDocuments] = useState<FiscalDocument[]>([]);
  const [manualFiscalDocumentDrafts, setManualFiscalDocumentDrafts] = useState<
    ManualFiscalDocumentDraft[]
  >([]);
  const [serviceFiscalDocuments, setServiceFiscalDocuments] = useState<
    ServiceFiscalDocument[]
  >([]);
  const [serviceFiscalDocumentDrafts, setServiceFiscalDocumentDrafts] = useState<
    ServiceFiscalDocumentDraft[]
  >([]);
  const [fiscalSettings, setFiscalSettings] = useState<FiscalSettings | null>(
    null,
  );
  const [fiscalServices, setFiscalServices] = useState<FiscalService[]>([]);
  const [commercialSettings, setCommercialSettings] =
    useState<CommercialSettings | null>(null);
  const [shippingOrders, setShippingOrders] = useState<ShippingOrder[]>([]);
  const [pickupReservations, setPickupReservations] = useState<
    PickupReservation[]
  >([]);
  const [state, setState] = useState<LoadState>("idle");
  const [initialLoadComplete, setInitialLoadComplete] = useState(false);
  const [message, setMessage] = useState("");
  const [pendingActionCount, setPendingActionCount] = useState(0);
  const [productQueryLoading, setProductQueryLoading] = useState(false);
  const [search, setSearch] = useState("");
  const productQueryRequestRef = useRef(0);
  const searchRefreshReadyRef = useRef(false);

  async function loadCatalog() {
    setState("loading");
    setMessage("");

    try {
      const branchesResult = await fetchBranches(user);
      setBranches(branchesResult.data);

      if (requiresBranchSelection(user, activeBranchId)) {
        setState("ready");
        return;
      }

      const [
        productsResult,
        productPageResult,
        brandsResult,
        cestOptionsResult,
        ncmOptionsResult,
        clientsResult,
        suppliersResult,
        stockEntriesResult,
        stockAdjustmentsResult,
        stockMovementsResult,
        purchaseInvoicesResult,
        lowStockResult,
        paymentMethodsResult,
        cashRegisterResult,
        reportsOverviewResult,
        salesReportResult,
        stockReportResult,
        inventoryReportResult,
        purchaseReportResult,
        cashReportResult,
        userPerformanceReportResult,
        quotesResult,
        quoteFormDraftsResult,
        salesResult,
        fiscalDocumentsResult,
        manualFiscalDocumentDraftsResult,
        serviceFiscalDocumentsResult,
        serviceFiscalDocumentDraftsResult,
        fiscalSettingsResult,
        fiscalServicesResult,
        commercialSettingsResult,
        shippingOrdersResult,
        pickupReservationsResult,
      ] = await Promise.all([
        fetchProductCatalog(),
        fetchProductPage({
          limit: productRowsPerPage,
          page: productPageIndex + 1,
          search,
          statusFilter: productStatusFilter,
          stockStatus: productStockStatusFilter,
        }),
        apiGet<ApiResult<NamedEntity[]>>("/brands"),
        fetchCestOptions(),
        fetchNcmOptions(),
        apiGet<ApiResult<Client[]>>("/clients"),
        apiGet<ApiResult<Supplier[]>>("/suppliers"),
        apiGet<ApiResult<StockEntry[]>>("/stock-entries"),
        canAccessView(user, "stock-adjustments")
          ? apiGet<ApiResult<StockAdjustment[]>>("/stock-adjustments")
          : emptyResult<StockAdjustment[]>([]),
        apiGet<ApiResult<StockMovement[]>>("/stock-movements"),
        canAccessView(user, "purchase-invoices")
          ? fetchPurchaseInvoices()
          : emptyResult<PurchaseInvoice[]>([]),
        apiGet<ApiResult<Product[]>>("/products/low-stock"),
        apiGet<ApiResult<PaymentMethod[]>>("/payment-methods"),
        apiGet<ApiResult<CashRegisterSession | null>>("/cash-register/current"),
        apiGet<ApiResult<ReportsOverview>>("/reports/overview"),
        canAccessView(user, "reports")
          ? apiGet<ApiResult<SalesReport>>("/reports/sales")
          : emptyResult<SalesReport | null>(null),
        canAccessView(user, "reports")
          ? apiGet<ApiResult<StockReport>>("/reports/stock")
          : emptyResult<StockReport | null>(null),
        canAccessView(user, "reports")
          ? apiGet<ApiResult<InventoryReport>>("/reports/inventory?active=true")
          : emptyResult<InventoryReport | null>(null),
        canAccessView(user, "reports")
          ? apiGet<ApiResult<PurchaseReport>>("/reports/purchases")
          : emptyResult<PurchaseReport | null>(null),
        canAccessView(user, "reports")
          ? apiGet<ApiResult<CashReport>>("/reports/cash")
          : emptyResult<CashReport | null>(null),
        canAccessView(user, "reports")
          ? apiGet<ApiResult<UserPerformanceReport>>(
              userPerformanceReportPath({ page: 1, pageSize: 10 }),
            )
          : emptyResult<UserPerformanceReport | null>(null),
        apiGet<ApiResult<Quote[]>>("/quotes"),
        apiGet<ApiResult<QuoteFormDraft[]>>("/quotes/drafts"),
        apiGet<ApiResult<Sale[]>>("/sales"),
        canAccessView(user, "fiscal-documents")
          ? apiGet<ApiResult<FiscalDocument[]>>("/fiscal-documents")
          : emptyResult<FiscalDocument[]>([]),
        canAccessView(user, "fiscal-documents")
          ? apiGet<ApiResult<ManualFiscalDocumentDraft[]>>(
              "/fiscal-documents/manual/drafts",
            )
          : emptyResult<ManualFiscalDocumentDraft[]>([]),
        canAccessView(user, "service-fiscal-document")
          ? apiGet<ApiResult<PaginatedServiceFiscalDocuments>>(
              "/service-fiscal-documents?limit=50&offset=0",
            )
          : emptyResult<PaginatedServiceFiscalDocuments>({
              items: [],
              total: 0,
              limit: 50,
              offset: 0,
            }),
        canAccessView(user, "service-fiscal-document")
          ? apiGet<ApiResult<ServiceFiscalDocumentDraft[]>>(
              "/service-fiscal-documents/drafts",
            )
          : emptyResult<ServiceFiscalDocumentDraft[]>([]),
        canAccessView(user, "fiscal-settings") ||
        canAccessView(user, "service-fiscal-document")
          ? apiGet<ApiResult<FiscalSettings>>("/fiscal-settings")
          : emptyResult<FiscalSettings | null>(null),
        canAccessView(user, "fiscal-settings") ||
        canAccessView(user, "service-fiscal-document") ||
        canAccessView(user, "service-contracts")
          ? apiGet<ApiResult<FiscalService[]>>("/fiscal-services")
          : emptyResult<FiscalService[]>([]),
        fetchCommercialSettings(),
        apiGet<ApiResult<ShippingOrder[]>>("/shipping-orders"),
        apiGet<ApiResult<PickupReservation[]>>("/pickup-reservations"),
      ]);

      setProducts(productsResult);
      setProductPage(productPageResult);
      setBrands(brandsResult.data);
      setCestOptions(cestOptionsResult.data);
      setNcmOptions(ncmOptionsResult.data);
      setClients(clientsResult.data);
      setSuppliers(suppliersResult.data);
      setStockEntries(stockEntriesResult.data);
      setStockAdjustments(stockAdjustmentsResult.data);
      setStockMovements(stockMovementsResult.data);
      setPurchaseInvoices(purchaseInvoicesResult.data);
      setLowStockProducts(lowStockResult.data);
      setPaymentMethods(paymentMethodsResult.data);
      setCashRegister(cashRegisterResult.data);
      setReportsOverview(reportsOverviewResult.data);
      setSalesReport(salesReportResult.data);
      setStockReport(stockReportResult.data);
      setInventoryReport(inventoryReportResult.data);
      setPurchaseReport(purchaseReportResult.data);
      setCashReport(cashReportResult.data);
      setUserPerformanceReport(userPerformanceReportResult.data);
      setQuotes(quotesResult.data);
      setQuoteFormDrafts(quoteFormDraftsResult.data);
      setSales(salesResult.data);
      setFiscalDocuments(fiscalDocumentsResult.data);
      setManualFiscalDocumentDrafts(manualFiscalDocumentDraftsResult.data);
      setServiceFiscalDocuments(serviceFiscalDocumentsResult.data.items);
      setServiceFiscalDocumentDrafts(serviceFiscalDocumentDraftsResult.data);
      setFiscalSettings(fiscalSettingsResult.data);
      setFiscalServices(fiscalServicesResult.data);
      setCommercialSettings(commercialSettingsResult);
      setShippingOrders(shippingOrdersResult.data);
      setPickupReservations(pickupReservationsResult.data);
      setState("ready");
    } catch (error) {
      setState("error");
      setMessage(error instanceof Error ? error.message : "Erro inesperado");
    } finally {
      setInitialLoadComplete(true);
    }
  }

  async function refreshQuoteFlow() {
    const [quotesResult, quoteFormDraftsResult, shippingOrdersResult] = await Promise.all([
      apiGet<ApiResult<Quote[]>>("/quotes"),
      apiGet<ApiResult<QuoteFormDraft[]>>("/quotes/drafts"),
      apiGet<ApiResult<ShippingOrder[]>>("/shipping-orders"),
    ]);

    setQuotes(quotesResult.data);
    setQuoteFormDrafts(quoteFormDraftsResult.data);
    setShippingOrders(shippingOrdersResult.data);
  }

  async function refreshSalesFlow() {
    const [
      productsResult,
      productPageResult,
      lowStockResult,
      cashRegisterResult,
      reportsOverviewResult,
      salesResult,
      fiscalDocumentsResult,
      shippingOrdersResult,
      pickupReservationsResult,
    ] = await Promise.all([
      fetchProductCatalog(),
      fetchProductPage({
        limit: productRowsPerPage,
        page: productPageIndex + 1,
        search,
        statusFilter: productStatusFilter,
        stockStatus: productStockStatusFilter,
      }),
      apiGet<ApiResult<Product[]>>("/products/low-stock"),
      apiGet<ApiResult<CashRegisterSession | null>>("/cash-register/current"),
      apiGet<ApiResult<ReportsOverview>>("/reports/overview"),
      apiGet<ApiResult<Sale[]>>("/sales"),
      canAccessView(user, "fiscal-documents")
        ? apiGet<ApiResult<FiscalDocument[]>>("/fiscal-documents")
        : emptyResult<FiscalDocument[]>([]),
      apiGet<ApiResult<ShippingOrder[]>>("/shipping-orders"),
      apiGet<ApiResult<PickupReservation[]>>("/pickup-reservations"),
    ]);

    setProducts(productsResult);
    setProductPage(productPageResult);
    setLowStockProducts(lowStockResult.data);
    setCashRegister(cashRegisterResult.data);
    setReportsOverview(reportsOverviewResult.data);
    setSales(salesResult.data);
    setFiscalDocuments(fiscalDocumentsResult.data);
    setShippingOrders(shippingOrdersResult.data);
    setPickupReservations(pickupReservationsResult.data);
  }

  async function refreshStockFlow() {
    const [
      productsResult,
      productPageResult,
      suppliersResult,
      stockEntriesResult,
      stockAdjustmentsResult,
      stockMovementsResult,
      purchaseInvoicesResult,
      lowStockResult,
      reportsOverviewResult,
      stockReportResult,
      purchaseReportResult,
    ] = await Promise.all([
      fetchProductCatalog(),
      fetchProductPage({
        limit: productRowsPerPage,
        page: productPageIndex + 1,
        search,
        statusFilter: productStatusFilter,
        stockStatus: productStockStatusFilter,
      }),
      apiGet<ApiResult<Supplier[]>>("/suppliers"),
      apiGet<ApiResult<StockEntry[]>>("/stock-entries"),
      canAccessView(user, "stock-adjustments")
        ? apiGet<ApiResult<StockAdjustment[]>>("/stock-adjustments")
        : emptyResult<StockAdjustment[]>([]),
      apiGet<ApiResult<StockMovement[]>>("/stock-movements"),
      canAccessView(user, "purchase-invoices")
        ? fetchPurchaseInvoices()
        : emptyResult<PurchaseInvoice[]>([]),
      apiGet<ApiResult<Product[]>>("/products/low-stock"),
      apiGet<ApiResult<ReportsOverview>>("/reports/overview"),
      canAccessView(user, "reports")
        ? apiGet<ApiResult<StockReport>>("/reports/stock")
        : emptyResult<StockReport | null>(null),
      canAccessView(user, "reports")
        ? apiGet<ApiResult<PurchaseReport>>("/reports/purchases")
        : emptyResult<PurchaseReport | null>(null),
    ]);

    setProducts(productsResult);
    setProductPage(productPageResult);
    setSuppliers(suppliersResult.data);
    setStockEntries(stockEntriesResult.data);
    setStockAdjustments(stockAdjustmentsResult.data);
    setStockMovements(stockMovementsResult.data);
    setPurchaseInvoices(purchaseInvoicesResult.data);
    setLowStockProducts(lowStockResult.data);
    setReportsOverview(reportsOverviewResult.data);
    setStockReport(stockReportResult.data);
    setPurchaseReport(purchaseReportResult.data);
  }

  async function refreshReplenishmentFlow() {
    const [productsResult, productPageResult, lowStockResult] =
      await Promise.all([
        fetchProductCatalog(),
        fetchProductPage({
          limit: productRowsPerPage,
          page: productPageIndex + 1,
          search,
          statusFilter: productStatusFilter,
          stockStatus: productStockStatusFilter,
        }),
        apiGet<ApiResult<Product[]>>("/products/low-stock"),
      ]);

    setProducts(productsResult);
    setProductPage(productPageResult);
    setLowStockProducts(lowStockResult.data);
  }

  async function refreshCashFlow() {
    const [cashRegisterResult, reportsOverviewResult, cashReportResult] =
      await Promise.all([
        apiGet<ApiResult<CashRegisterSession | null>>(
          "/cash-register/current",
        ),
        apiGet<ApiResult<ReportsOverview>>("/reports/overview"),
        canAccessView(user, "reports")
          ? apiGet<ApiResult<CashReport>>("/reports/cash")
          : emptyResult<CashReport | null>(null),
      ]);

    setCashRegister(cashRegisterResult.data);
    setReportsOverview(reportsOverviewResult.data);
    setCashReport(cashReportResult.data);
  }

  async function refreshFiscalFlow() {
    const [
      fiscalDocumentsResult,
      manualFiscalDocumentDraftsResult,
      serviceFiscalDocumentsResult,
      serviceFiscalDocumentDraftsResult,
      fiscalSettingsResult,
      fiscalServicesResult,
      reportsOverviewResult,
    ] = await Promise.all([
      canAccessView(user, "fiscal-documents")
        ? apiGet<ApiResult<FiscalDocument[]>>("/fiscal-documents")
        : emptyResult<FiscalDocument[]>([]),
      canAccessView(user, "fiscal-documents")
        ? apiGet<ApiResult<ManualFiscalDocumentDraft[]>>(
            "/fiscal-documents/manual/drafts",
          )
        : emptyResult<ManualFiscalDocumentDraft[]>([]),
      canAccessView(user, "service-fiscal-document")
        ? apiGet<ApiResult<PaginatedServiceFiscalDocuments>>(
            "/service-fiscal-documents?limit=50&offset=0",
          )
        : emptyResult<PaginatedServiceFiscalDocuments>({
            items: [],
            total: 0,
            limit: 50,
            offset: 0,
          }),
      canAccessView(user, "service-fiscal-document")
        ? apiGet<ApiResult<ServiceFiscalDocumentDraft[]>>(
            "/service-fiscal-documents/drafts",
          )
        : emptyResult<ServiceFiscalDocumentDraft[]>([]),
      canAccessView(user, "fiscal-settings") ||
      canAccessView(user, "service-fiscal-document")
        ? apiGet<ApiResult<FiscalSettings>>("/fiscal-settings")
        : emptyResult<FiscalSettings | null>(null),
      canAccessView(user, "fiscal-settings") ||
      canAccessView(user, "service-fiscal-document") ||
      canAccessView(user, "service-contracts")
        ? apiGet<ApiResult<FiscalService[]>>("/fiscal-services")
        : emptyResult<FiscalService[]>([]),
      apiGet<ApiResult<ReportsOverview>>("/reports/overview"),
    ]);

    setFiscalDocuments(fiscalDocumentsResult.data);
    setManualFiscalDocumentDrafts(manualFiscalDocumentDraftsResult.data);
    setServiceFiscalDocuments(serviceFiscalDocumentsResult.data.items);
    setServiceFiscalDocumentDrafts(serviceFiscalDocumentDraftsResult.data);
    setFiscalSettings(fiscalSettingsResult.data);
    setFiscalServices(fiscalServicesResult.data);
    setReportsOverview(reportsOverviewResult.data);
  }

  async function refreshPaymentMethods() {
    const result = await apiGet<ApiResult<PaymentMethod[]>>(
      "/payment-methods",
    );

    setPaymentMethods(result.data);
  }

  async function refreshCatalogFlow() {
    const [
      productsResult,
      productPageResult,
      brandsResult,
      cestOptionsResult,
      ncmOptionsResult,
      clientsResult,
      suppliersResult,
      lowStockResult,
      reportsOverviewResult,
      commercialSettingsResult,
    ] = await Promise.all([
      fetchProductCatalog(),
      fetchProductPage({
        limit: productRowsPerPage,
        page: productPageIndex + 1,
        search,
        statusFilter: productStatusFilter,
        stockStatus: productStockStatusFilter,
      }),
      apiGet<ApiResult<NamedEntity[]>>("/brands"),
      fetchCestOptions(),
      fetchNcmOptions(),
      apiGet<ApiResult<Client[]>>("/clients"),
      apiGet<ApiResult<Supplier[]>>("/suppliers"),
      apiGet<ApiResult<Product[]>>("/products/low-stock"),
      apiGet<ApiResult<ReportsOverview>>("/reports/overview"),
      fetchCommercialSettings(),
    ]);

    setProducts(productsResult);
    setProductPage(productPageResult);
    setBrands(brandsResult.data);
    setCestOptions(cestOptionsResult.data);
    setNcmOptions(ncmOptionsResult.data);
    setClients(clientsResult.data);
    setSuppliers(suppliersResult.data);
    setLowStockProducts(lowStockResult.data);
    setReportsOverview(reportsOverviewResult.data);
    setCommercialSettings(commercialSettingsResult);
  }

  async function loadSalesReport(filters: SalesReportFilters = {}) {
    setMessage("");

    try {
      const result = await apiGet<ApiResult<SalesReport>>(
        salesReportPath(filters),
      );

      setSalesReport(result.data);
      setState("ready");
      return true;
    } catch (error) {
      setState("error");
      setMessage(error instanceof Error ? error.message : "Erro inesperado");
      return false;
    }
  }

  async function loadStockReport(filters: ReportPeriodFilters = {}) {
    setMessage("");

    try {
      const result = await apiGet<ApiResult<StockReport>>(
        reportPath("/reports/stock", filters),
      );

      setStockReport(result.data);
      setState("ready");
      return true;
    } catch (error) {
      setState("error");
      setMessage(error instanceof Error ? error.message : "Erro inesperado");
      return false;
    }
  }

  async function loadPurchaseReport(filters: ReportPeriodFilters = {}) {
    setMessage("");

    try {
      const result = await apiGet<ApiResult<PurchaseReport>>(
        reportPath("/reports/purchases", filters),
      );

      setPurchaseReport(result.data);
      setState("ready");
      return true;
    } catch (error) {
      setState("error");
      setMessage(error instanceof Error ? error.message : "Erro inesperado");
      return false;
    }
  }

  async function loadCashReport(filters: ReportPeriodFilters = {}) {
    setMessage("");

    try {
      const result = await apiGet<ApiResult<CashReport>>(
        reportPath("/reports/cash", filters),
      );

      setCashReport(result.data);
      setState("ready");
      return true;
    } catch (error) {
      setState("error");
      setMessage(error instanceof Error ? error.message : "Erro inesperado");
      return false;
    }
  }

  async function loadUserPerformanceReport(
    filters: UserPerformanceReportFilters = {},
  ) {
    setMessage("");

    try {
      const result = await apiGet<ApiResult<UserPerformanceReport>>(
        userPerformanceReportPath({
          ...filters,
          page: filters.page ?? 1,
          pageSize: filters.pageSize ?? 10,
        }),
      );

      setUserPerformanceReport(result.data);
      setState("ready");
      return true;
    } catch (error) {
      setState("error");
      setMessage(error instanceof Error ? error.message : "Erro inesperado");
      return false;
    }
  }

  async function loadInventoryReport(filters: InventoryReportFilters = {}) {
    setMessage("");

    try {
      const result = await apiGet<ApiResult<InventoryReport>>(
        inventoryReportPath(filters),
      );

      setInventoryReport(result.data);
      setState("ready");
      return true;
    } catch (error) {
      setState("error");
      setMessage(error instanceof Error ? error.message : "Erro inesperado");
      return false;
    }
  }

  useEffect(() => {
    productQueryRequestRef.current += 1;
    searchRefreshReadyRef.current = false;
    setInitialLoadComplete(false);
    setProductQueryLoading(false);
    setActiveBranchHeader(activeBranchId);
    void loadCatalog();
  }, [activeBranchId, user.id]);

  useEffect(() => {
    if (requiresBranchSelection(user, activeBranchId)) {
      return;
    }

    if (!searchRefreshReadyRef.current) {
      searchRefreshReadyRef.current = true;
      return;
    }

    const timeout = window.setTimeout(() => {
      void changeProductPage(0, productRowsPerPage);
    }, 300);

    return () => window.clearTimeout(timeout);
  }, [
    activeBranchId,
    productStatusFilter,
    productStockStatusFilter,
    search,
    user.role,
  ]);

  async function runAction(action: () => Promise<void>) {
    setMessage("");
    setPendingActionCount((currentCount) => currentCount + 1);

    try {
      await action();
      setState("ready");
      setMessage("Operação concluída com sucesso.");
      return true;
    } catch (error) {
      setState("error");
      setMessage(error instanceof Error ? error.message : "Erro inesperado");
      return false;
    } finally {
      setPendingActionCount((currentCount) => Math.max(0, currentCount - 1));
    }
  }

  async function changeProductPage(pageIndex: number, rowsPerPage?: number) {
    const nextRowsPerPage = rowsPerPage ?? productRowsPerPage;
    const requestId = ++productQueryRequestRef.current;

    setProductPageIndex(pageIndex);
    setProductRowsPerPage(nextRowsPerPage);
    setProductQueryLoading(true);
    setMessage("");

    try {
      const nextPage = await fetchProductPage({
        limit: nextRowsPerPage,
        page: pageIndex + 1,
        search,
        statusFilter: productStatusFilter,
        stockStatus: productStockStatusFilter,
      });

      if (requestId !== productQueryRequestRef.current) {
        return;
      }

      setProductPage(nextPage);
      setState("ready");
    } catch (error) {
      if (requestId !== productQueryRequestRef.current) {
        return;
      }

      setState("error");
      setMessage(error instanceof Error ? error.message : "Erro inesperado");
    } finally {
      if (requestId === productQueryRequestRef.current) {
        setProductQueryLoading(false);
      }
    }
  }

  async function changeProductFilters(filters: {
    status?: ProductStatusFilter;
    stockStatus?: ProductStockStatusFilter;
  }) {
    const nextStatus = filters.status ?? productStatusFilter;
    const nextStockStatus = filters.stockStatus ?? productStockStatusFilter;
    const requestId = ++productQueryRequestRef.current;

    setProductStatusFilter(nextStatus);
    setProductStockStatusFilter(nextStockStatus);
    setProductPageIndex(0);
    setProductQueryLoading(true);
    setMessage("");

    try {
      const nextPage = await fetchProductPage({
        limit: productRowsPerPage,
        page: 1,
        search,
        statusFilter: nextStatus,
        stockStatus: nextStockStatus,
      });

      if (requestId !== productQueryRequestRef.current) {
        return;
      }

      setProductPage(nextPage);
      setState("ready");
    } catch (error) {
      if (requestId !== productQueryRequestRef.current) {
        return;
      }

      setState("error");
      setMessage(error instanceof Error ? error.message : "Erro inesperado");
    } finally {
      if (requestId === productQueryRequestRef.current) {
        setProductQueryLoading(false);
      }
    }
  }

  return {
    brands,
    branches,
    cashRegister,
    cashReport,
    cestOptions,
    clients,
    commercialSettings,
    fiscalDocuments,
    fiscalServices,
    fiscalSettings,
    inventoryReport,
    initialLoadComplete,
    loadCatalog,
    loadCashReport,
    loadInventoryReport,
    loadUserPerformanceReport,
    manualFiscalDocumentDrafts,
    serviceFiscalDocuments,
    serviceFiscalDocumentDrafts,
    lowStockProducts,
    loadPurchaseReport,
    loadStockReport,
    message,
    ncmOptions,
    pendingActionCount,
    paymentMethods,
    pickupReservations,
    productPage,
    productPageIndex,
    productQueryLoading,
    productRowsPerPage,
    productStatusFilter,
    productStockStatusFilter,
    products,
    purchaseReport,
    purchaseInvoices,
    quoteFormDrafts,
    quotes,
    refreshCatalogFlow,
    refreshCashFlow,
    refreshFiscalFlow,
    refreshPaymentMethods,
    refreshQuoteFlow,
    refreshReplenishmentFlow,
    refreshSalesFlow,
    refreshStockFlow,
    reportsOverview,
    runAction,
    sales,
    salesReport,
    searchProducts,
    loadSalesReport,
    search,
    setProductPage: changeProductPage,
    setProductFilters: changeProductFilters,
    setMessage,
    setSearch,
    shippingOrders,
    state,
    stockAdjustments,
    stockEntries,
    stockMovements,
    stockReport,
    suppliers,
    userPerformanceReport,
  };
}

type SalesReportFilters = ReportPeriodFilters & {
  fiscalStatus?: "ALL" | "ISSUED" | "NOT_ISSUED";
};

type ReportPeriodFilters = {
  dateFrom?: string;
  dateTo?: string;
};

type UserPerformanceReportFilters = ReportPeriodFilters & {
  page?: number;
  pageSize?: number;
  userId?: string;
};

type InventoryReportFilters = {
  active?: boolean;
  columns?: string[];
  limit?: number;
  locations?: string[];
  search?: string;
  stockStatus?: "ALL" | "LOW" | "NEGATIVE" | "AVAILABLE" | "OUT_OF_STOCK";
};

function salesReportPath(filters: SalesReportFilters) {
  return reportPath("/reports/sales", filters);
}

function userPerformanceReportPath(filters: UserPerformanceReportFilters) {
  const params = new URLSearchParams();

  if (filters.dateFrom) {
    params.set("dateFrom", filters.dateFrom);
  }

  if (filters.dateTo) {
    params.set("dateTo", filters.dateTo);
  }

  if (filters.page !== undefined) {
    params.set("page", String(filters.page));
  }

  if (filters.pageSize !== undefined) {
    params.set("pageSize", String(filters.pageSize));
  }

  if (filters.userId) {
    params.set("userId", filters.userId);
  }

  const query = params.toString();

  return query ? `/reports/users?${query}` : "/reports/users";
}

function inventoryReportPath(filters: InventoryReportFilters) {
  const params = new URLSearchParams();

  if (filters.active !== undefined) {
    params.set("active", String(filters.active));
  }

  if (filters.search) {
    params.set("search", filters.search);
  }

  if (filters.limit !== undefined) {
    params.set("limit", String(filters.limit));
  }

  filters.locations?.forEach((location) => {
    if (location) {
      params.append("locations", location);
    }
  });

  filters.columns?.forEach((column) => {
    if (column) {
      params.append("columns", column);
    }
  });

  if (filters.stockStatus && filters.stockStatus !== "ALL") {
    params.set("stockStatus", filters.stockStatus);
  }

  const query = params.toString();

  return query ? `/reports/inventory?${query}` : "/reports/inventory";
}

function reportPath(path: string, filters: ReportPeriodFilters) {
  const params = new URLSearchParams();

  if (filters.dateFrom) {
    params.set("dateFrom", filters.dateFrom);
  }

  if (filters.dateTo) {
    params.set("dateTo", filters.dateTo);
  }

  const query = params.toString();

  return query ? `${path}?${query}` : path;
}

async function fetchProductCatalog(search?: string) {
  const params = new URLSearchParams({
    limit: "100",
    page: "1",
  });
  const term = search?.trim();

  if (term) {
    params.set("search", term);
  }

  const result = await apiGet<ApiResult<Product[]>>(
    `/products?${params.toString()}`,
  );

  return result.data;
}

async function searchProducts(search: string) {
  const term = search.trim();

  if (!term) {
    return [];
  }

  return fetchProductCatalog(term);
}

async function fetchProductPage({
  limit,
  page,
  search,
  statusFilter = "ALL",
  stockStatus = "ALL",
}: {
  limit: number;
  page: number;
  search?: string;
  statusFilter?: ProductStatusFilter;
  stockStatus?: ProductStockStatusFilter;
}) {
  const params = new URLSearchParams({
    includeMeta: "true",
    limit: String(limit),
    page: String(page),
  });
  const term = search?.trim();

  if (term) {
    params.set("search", term);
  }

  if (statusFilter === "ACTIVE") {
    params.set("active", "true");
  }

  if (statusFilter === "INACTIVE") {
    params.set("active", "false");
  }

  if (stockStatus !== "ALL") {
    params.set("stockStatus", stockStatus);
  }

  const result = await apiGet<ApiResult<ProductPage>>(
    `/products?${params.toString()}`,
  );

  return result.data;
}

async function fetchBranches(user: AuthUser) {
  if (user.role === "ADMIN") {
    return apiGet<ApiResult<Branch[]>>("/branches");
  }

  return emptyResult<Branch[]>(
    employeeBranches(user).map((branch) => ({
      id: branch.id,
      name: branch.name,
      code: null,
      legalName: null,
      tradeName: null,
      document: null,
      stateRegistration: null,
      addressStreet: null,
      addressNumber: null,
      addressComplement: null,
      addressDistrict: null,
      addressCity: null,
      addressState: null,
      addressZipCode: null,
      phone: null,
      email: null,
      active: true,
    })),
  );
}

function employeeBranches(user: AuthUser) {
  if (user.branches.length > 0) {
    return user.branches;
  }

  return user.branchId
    ? [{ id: user.branchId, name: user.branchName ?? "Filial vinculada" }]
    : [];
}

function requiresBranchSelection(_user: AuthUser, activeBranchId: string) {
  return !activeBranchId;
}

async function fetchCommercialSettings() {
  try {
    const result = await apiGet<ApiResult<CommercialSettings>>(
      "/commercial-settings",
    );

    return result.data;
  } catch (error) {
    if (error instanceof Error && error.message.includes("Route not found")) {
      return null;
    }

    throw error;
  }
}

async function fetchNcmOptions() {
  try {
    return await apiGet<ApiResult<NcmOption[]>>("/fiscal/ncm-options");
  } catch (error) {
    if (error instanceof Error && error.message.includes("Route not found")) {
      return { code: 200, status: "success", data: [] } as ApiResult<
        NcmOption[]
      >;
    }

    throw error;
  }
}

async function fetchCestOptions() {
  try {
    return await apiGet<ApiResult<CestOption[]>>("/fiscal/cest-options");
  } catch (error) {
    if (error instanceof Error && error.message.includes("Route not found")) {
      return { code: 200, status: "success", data: [] } as ApiResult<
        CestOption[]
      >;
    }

    throw error;
  }
}

async function fetchPurchaseInvoices() {
  try {
    const result = await apiGet<ApiResult<PurchaseInvoice[]>>(
      "/purchase-invoices",
    );

    return result;
  } catch (error) {
    if (error instanceof Error && error.message.includes("Route not found")) {
      return { code: 200, status: "success", data: [] } as ApiResult<
        PurchaseInvoice[]
      >;
    }

    throw error;
  }
}

function emptyResult<T>(data: T): Promise<ApiResult<T>> {
  return Promise.resolve({
    code: 200,
    status: "success",
    data,
  });
}
