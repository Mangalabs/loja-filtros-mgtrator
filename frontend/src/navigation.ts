import type { AuthUser, EmployeePermission } from './api'

export type LoadState = 'idle' | 'loading' | 'ready' | 'error'

export type View =
  | 'products'
  | 'new-product'
  | 'edit-product'
  | 'commercial-settings'
  | 'stock-entries'
  | 'purchase-invoices'
  | 'stock-adjustments'
  | 'stock-movements'
  | 'low-stock'
  | 'payment-methods'
  | 'fiscal-settings'
  | 'fiscal-operations'
  | 'fiscal-documents'
  | 'fiscal-issued-documents'
  | 'manual-fiscal-document'
  | 'service-fiscal-document'
  | 'service-contracts'
  | 'cash-register'
  | 'reports'
  | 'new-quote'
  | 'quotes'
  | 'edit-quote'
  | 'sales-operations'
  | 'sales'
  | 'edit-sale'
  | 'sales-history'
  | 'shipping-orders'
  | 'pickup-reservations'
  | 'brands'
  | 'clients'
  | 'suppliers'
  | 'branches'
  | 'employees'
  | 'customer-service'

export type NavSectionKey =
  | 'products'
  | 'catalog'
  | 'stock'
  | 'finance'
  | 'fiscal'
  | 'cash'
  | 'reports'
  | 'quotes'
  | 'sales'
  | 'services'
  | 'administration'
  | 'customer-service'

export const navSectionViews: Record<NavSectionKey, View[]> = {
  products: ['products', 'new-product', 'edit-product', 'commercial-settings'],
  catalog: ['brands', 'clients', 'suppliers'],
  stock: [
    'stock-entries',
    'purchase-invoices',
    'stock-adjustments',
    'stock-movements',
    'low-stock',
  ],
  finance: ['payment-methods'],
  fiscal: [
    'fiscal-settings',
    'fiscal-operations',
    'fiscal-documents',
    'fiscal-issued-documents',
    'manual-fiscal-document',
    'service-fiscal-document',
  ],
  services: ['service-contracts'],
  cash: ['cash-register'],
  reports: ['reports'],
  quotes: ['new-quote', 'quotes', 'edit-quote'],
  sales: [
    'sales-operations',
    'sales',
    'edit-sale',
    'sales-history',
    'shipping-orders',
    'pickup-reservations',
  ],
  administration: ['branches', 'employees'],
  'customer-service': ['customer-service'],
}

const initialOpenNavSections: Record<NavSectionKey, boolean> = {
  products: false,
  catalog: false,
  stock: false,
  finance: false,
  fiscal: false,
  cash: false,
  reports: false,
  quotes: false,
  sales: false,
  services: false,
  administration: false,
  'customer-service': false,
}

export const navSectionsStorageKey = 'loja-filtros.nav-sections.v2'
export const activeViewStorageKey = 'loja-filtros.active-view.v1'

const viewValues: View[] = [
  'products',
  'new-product',
  'edit-product',
  'commercial-settings',
  'stock-entries',
  'purchase-invoices',
  'stock-adjustments',
  'stock-movements',
  'low-stock',
  'payment-methods',
  'fiscal-settings',
  'fiscal-operations',
  'fiscal-documents',
  'fiscal-issued-documents',
  'manual-fiscal-document',
  'service-fiscal-document',
  'service-contracts',
  'cash-register',
  'reports',
  'new-quote',
  'quotes',
  'edit-quote',
  'sales-operations',
  'sales',
  'edit-sale',
  'sales-history',
  'shipping-orders',
  'pickup-reservations',
  'brands',
  'clients',
  'suppliers',
  'branches',
  'employees',
  'customer-service',
]

export const viewPermissionRequirements: Partial<
  Record<View, EmployeePermission>
> = {
  'commercial-settings': 'MANAGE_COMMERCIAL_SETTINGS',
  'purchase-invoices': 'IMPORT_PURCHASE_INVOICES',
  'stock-adjustments': 'MANAGE_STOCK_ADJUSTMENTS',
  'payment-methods': 'MANAGE_PAYMENT_METHODS',
  'fiscal-settings': 'MANAGE_FISCAL_SETTINGS',
  'fiscal-operations': 'MANAGE_FISCAL_DOCUMENTS',
  'fiscal-documents': 'MANAGE_FISCAL_DOCUMENTS',
  'fiscal-issued-documents': 'MANAGE_FISCAL_DOCUMENTS',
  'manual-fiscal-document': 'MANAGE_FISCAL_DOCUMENTS',
  'service-fiscal-document': 'MANAGE_FISCAL_DOCUMENTS',
  'service-contracts': 'MANAGE_SERVICE_CONTRACTS',
  'cash-register': 'MANAGE_CASH_REGISTER',
  reports: 'VIEW_REPORTS',
  'customer-service': 'VIEW_WHATSAPP_CHATS',
}

const adminOnlyViews = new Set<View>(['branches', 'employees'])

export function canAccessView(user: AuthUser, view: View) {
  if (adminOnlyViews.has(view)) {
    return user.role === 'ADMIN'
  }

  const requiredPermission = viewPermissionRequirements[view]

  return (
    user.role === 'ADMIN' ||
    !requiredPermission ||
    user.permissions.includes(requiredPermission)
  )
}

export function isView(value: string | null): value is View {
  return viewValues.includes(value as View)
}

export function findActiveNavSection(view: View) {
  return (Object.keys(navSectionViews) as NavSectionKey[]).find((section) =>
    navSectionViews[section].includes(view),
  )
}

export function readInitialOpenNavSections() {
  if (typeof window === 'undefined') {
    return initialOpenNavSections
  }

  const storedValue = window.localStorage.getItem(navSectionsStorageKey)

  if (!storedValue) {
    return initialOpenNavSections
  }

  try {
    const parsedValue = JSON.parse(storedValue) as Partial<
      Record<NavSectionKey, boolean>
    >

    return (Object.keys(initialOpenNavSections) as NavSectionKey[]).reduce(
      (sections, section) => ({
        ...sections,
        [section]:
          typeof parsedValue[section] === 'boolean'
            ? parsedValue[section]
            : sections[section],
      }),
      { ...initialOpenNavSections },
    )
  } catch {
    return initialOpenNavSections
  }
}

export const viewTitles: Record<View, { title: string; description: string }> =
  {
    products: {
      title: 'Produtos',
      description: 'Consulte e acompanhe o catalogo da filial.',
    },
    'new-product': {
      title: 'Novo produto',
      description:
        'Cadastre filtros com códigos, fabricante, locação e dados fiscais.',
    },
    'edit-product': {
      title: 'Editar produto',
      description: 'Atualize os dados cadastrais do produto selecionado.',
    },
    'commercial-settings': {
      title: 'Configuração comercial',
      description: 'Defina margem, prazos e sugestões de preço de venda.',
    },
    'customer-service': {
      title: 'Central de atendimento',
      description: 'Acompanhe as conversas dos números comerciais da filial.',
    },
    'stock-entries': {
      title: 'Entrada de mercadoria',
      description:
        'Registre produtos recebidos e atualize o estoque da filial.',
    },
    'purchase-invoices': {
      title: 'Importação XML',
      description:
        'Leia XML de compra, revise os itens e confirme os produtos internos.',
    },
    'stock-adjustments': {
      title: 'Ajuste de estoque',
      description: 'Corrija divergências de saldo com motivo registrado.',
    },
    'stock-movements': {
      title: 'Histórico de estoque',
      description:
        'Acompanhe entradas e ajustes que alteraram o saldo da filial.',
    },
    'low-stock': {
      title: 'Reposição',
      description: 'Consulte produtos ativos que atingiram o estoque mínimo.',
    },
    'payment-methods': {
      title: 'Formas de pagamento',
      description:
        'Configure as formas disponiveis para o futuro fechamento de vendas.',
    },
    'fiscal-settings': {
      title: 'Configuração fiscal',
      description:
        'Defina provedor, ambiente e CNPJ usados na emissão de NF-e.',
    },
    'fiscal-operations': {
      title: 'NF-e',
      description:
        'Gerencie fila de emissão, pendências, notas emitidas e arquivos fiscais.',
    },
    'fiscal-documents': {
      title: 'Fila de emissão',
      description:
        'Acompanhe a fila de emissão fiscal das vendas.',
    },
    'fiscal-issued-documents': {
      title: 'Histórico de notas emitidas',
      description:
        'Consulte status, arquivos e ações das notas fiscais emitidas.',
    },
    'manual-fiscal-document': {
      title: 'NF-e avulsa',
      description:
        'Preencha uma NF-e manual para operações específicas, como devolução.',
    },
    'service-fiscal-document': {
      title: 'Notas de serviço',
      description:
        'Prepare, acompanhe e consulte NFS-e emitidas pelo Ambiente Nacional.',
    },
    'service-contracts': {
      title: 'Contratos de serviço',
      description:
        'Acompanhe contratos, prazos, valores e a futura gestão de gastos dos serviços.',
    },
    'cash-register': {
      title: 'Caixa',
      description:
        'Abra o caixa da filial antes de iniciar operacoes de venda.',
    },
    reports: {
      title: 'Relatórios',
      description: 'Acompanhe indicadores operacionais e pendências da filial.',
    },
    'new-quote': {
      title: 'Novo orçamento',
      description:
        'Monte orçamentos com cliente, múltiplos produtos e valores personalizados.',
    },
    quotes: {
      title: 'Fila de orçamentos',
      description: 'Acompanhe orçamentos salvos, PDFs e conversão em venda.',
    },
    'edit-quote': {
      title: 'Editar orçamento',
      description: 'Corrija um orçamento em rascunho antes de criar a venda.',
    },
    'sales-operations': {
      title: 'Vendas',
      description:
        'Acompanhe vendas diretas, vendas via orçamento, retiradas, devoluções e emissão fiscal.',
    },
    sales: {
      title: 'Venda direta',
      description: 'Registre vendas imediatas com baixa de estoque.',
    },
    'edit-sale': {
      title: 'Editar venda',
      description: 'Corrija uma venda aberta antes de concluir novamente.',
    },
    'sales-history': {
      title: 'Histórico de vendas',
      description:
        'Consulte vendas fechadas, comprovantes e documentos fiscais.',
    },
    'shipping-orders': {
      title: 'Pedidos',
      description:
        'Conclua pedidos confirmados e acompanhe separação, pagamento e baixa.',
    },
    'pickup-reservations': {
      title: 'Reservas para retirada',
      description:
        'Reserve produtos para clientes retirarem na loja e conclua a venda no caixa.',
    },
    brands: {
      title: 'Fabricantes',
      description: 'Cadastre os fabricantes usados no catalogo de produtos.',
    },
    clients: {
      title: 'Clientes',
      description:
        'Cadastre clientes para reservas e futuros documentos fiscais.',
    },
    suppliers: {
      title: 'Fornecedores',
      description: 'Mantenha fornecedores disponiveis para compras e produtos.',
    },
    branches: {
      title: 'Filiais',
      description:
        'Cadastre as unidades usadas para organizar os funcionarios.',
    },
    employees: {
      title: 'Funcionários',
      description:
        'Crie acessos individuais e vincule cada funcionário a uma filial.',
    },
  }
