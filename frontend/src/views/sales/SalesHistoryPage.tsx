import MenuItem from '@mui/material/MenuItem'
import Button from '@mui/material/Button'
import TextField from '@mui/material/TextField'
import { FileText, ReceiptText, Trash2 } from 'lucide-react'
import { type FormEvent, useEffect, useMemo, useRef, useState } from 'react'
import type {
  FiscalDocument,
  PaymentMethod,
  PickupReservation,
  Sale,
  ShippingOrder,
} from '../../api'
import { downloadApiFile } from '../../api'
import {
  ActionStack,
  InlineNote,
  PageHeader,
  PagePanel,
  ResponsiveTable,
} from '../../components/layout'
import {
  StatusChip,
  TableActionsMenu,
  type TableActionsMenuAction,
} from '../../components/ui'
import { usePaginatedRows } from '../../hooks/usePaginatedRows'
import {
  formatCurrency,
  formatDateTime,
  formatQuantity,
} from '../../utils/format'
import {
  positiveMoneyInputProps,
  positiveWholeNumberInputProps,
} from '../../utils/numericInput'
import {
  fiscalDocumentCanBeIssuedAgain,
  fiscalDocumentStatusLabel,
  fiscalDocumentStatusTone,
} from '../finance/fiscalPresentation'
import { SaleReturnForm, type SaleReturnHandler } from './SaleReturnForm'
import {
  SaleCancellationForm,
  type SaleCancellationHandler,
} from './SaleCancellationForm'
import { salePaymentsAllowBilling } from './saleBilling'

type SalesHistoryOrigin =
  | 'ALL'
  | 'PICKUP_RESERVATION'
  | 'SALE'
  | 'SHIPPING_ORDER'
type SalesHistoryFiscalFilter =
  | 'ALL'
  | 'AUTHORIZED'
  | 'CANCELLED'
  | 'MISSING'
  | 'PENDING'
  | 'PROCESSING'
  | 'REJECTED'
type SalesHistorySaleStatusFilter =
  | 'ALL'
  | 'CANCELLED'
  | 'COMPLETED'
  | 'OPEN'
  | 'RETURNED'

type SalesHistoryRow = {
  id: string
  saleNumber: number | null
  sourceId: string
  sourceType: FiscalDocument['sourceType']
  originLabel: string
  clientName: string
  totalAmount: string
  refundAmount: number
  netAmount: number
  operatorName: string
  completedAt: string
  saleId: string | null
  sale: Sale | null
  fiscalDocument?: FiscalDocument
}

export type SaleCommercialDetailsHandler = (
  event: FormEvent<HTMLFormElement>,
  sale: Sale,
) => Promise<boolean | void> | boolean | void

export type SaleStatusActionHandler = (
  sale: Sale,
) => Promise<boolean | void> | boolean | void

export type SaleEditActionHandler = (
  sale: Sale,
) => Promise<boolean | void> | boolean | void

export function SalesHistoryPage({
  embedded = false,
  fiscalDocuments = [],
  paymentMethods = [],
  pickupReservations = [],
  sales = [],
  shippingOrders = [],
  onCancelSale,
  onCompleteReopenedSale,
  onEditSale,
  onOpenSaleFiscalQueue,
  onUpdateSaleCommercialDetails,
  onReturnItem,
}: {
  embedded?: boolean
  fiscalDocuments: FiscalDocument[]
  paymentMethods: PaymentMethod[]
  pickupReservations: PickupReservation[]
  sales: Sale[]
  shippingOrders: ShippingOrder[]
  onCancelSale: SaleCancellationHandler
  onCompleteReopenedSale: SaleStatusActionHandler
  onEditSale: SaleEditActionHandler
  onOpenSaleFiscalQueue: (sale: Sale) => void
  onUpdateSaleCommercialDetails: SaleCommercialDetailsHandler
  onReturnItem: SaleReturnHandler
}) {
  const [search, setSearch] = useState('')
  const [origin, setOrigin] = useState<SalesHistoryOrigin>('ALL')
  const [fiscalStatus, setFiscalStatus] =
    useState<SalesHistoryFiscalFilter>('ALL')
  const [saleStatus, setSaleStatus] =
    useState<SalesHistorySaleStatusFilter>('ALL')
  const [paymentMethodId, setPaymentMethodId] = useState('ALL')
  const rows = useMemo(
    () =>
      filterSalesHistoryRows(
        buildSalesHistoryRows({
          fiscalDocuments,
          pickupReservations,
          sales,
          shippingOrders,
        }),
        { fiscalStatus, origin, paymentMethodId, saleStatus, search },
      ),
    [
      fiscalDocuments,
      fiscalStatus,
      origin,
      paymentMethodId,
      pickupReservations,
      sales,
      saleStatus,
      search,
      shippingOrders,
    ],
  )
  const { pagination, visibleItems } = usePaginatedRows(
    rows,
    [fiscalStatus, origin, paymentMethodId, saleStatus, search].join('|'),
  )
  const paymentFilterOptions = paymentMethods.filter((method) =>
    sales.some((sale) =>
      sale.payments.some((payment) => payment.paymentMethodId === method.id),
    ),
  )

  return (
    <PagePanel className='min-w-0' wide={!embedded}>
      {embedded ? null : (
        <PageHeader
          description={`${rows.length} registro(s) encontrado(s).`}
          icon={<ReceiptText size={18} />}
          title='Histórico de vendas'
        />
      )}
      <div className='mb-4 rounded-xl border border-[#d8b769]/70 bg-[#fff8e6] p-3 text-sm text-[#2c281e]'>
        <strong className='text-[#203466]'>Comprovante de venda:</strong> use o
        botão de comprovante para baixar um resumo comercial da venda concluída.
        Este arquivo não substitui NF-e, NFC-e, DANFE ou XML fiscal.
      </div>

      <div className='mb-4 grid gap-3 xl:grid-cols-[minmax(220px,1fr)_170px_170px_170px_190px]'>
        <TextField
          label='Buscar'
          placeholder='Cliente, nº da venda, produto, NF-e…'
          size='small'
          value={search}
          onChange={(event) => setSearch(event.target.value)}
        />
        <TextField
          label='Origem'
          select
          size='small'
          value={origin}
          onChange={(event) =>
            setOrigin(event.target.value as SalesHistoryOrigin)
          }>
          <MenuItem value='ALL'>Todas</MenuItem>
          <MenuItem value='SALE'>Venda direta</MenuItem>
          <MenuItem value='SHIPPING_ORDER'>Pedidos</MenuItem>
          <MenuItem value='PICKUP_RESERVATION'>Retirada</MenuItem>
        </TextField>
        <TextField
          label='NF-e'
          select
          size='small'
          value={fiscalStatus}
          onChange={(event) =>
            setFiscalStatus(event.target.value as SalesHistoryFiscalFilter)
          }>
          <MenuItem value='ALL'>Todas</MenuItem>
          <MenuItem value='MISSING'>Sem NF-e</MenuItem>
          <MenuItem value='AUTHORIZED'>Autorizadas</MenuItem>
          <MenuItem value='CANCELLED'>Canceladas</MenuItem>
          <MenuItem value='PENDING'>Pendentes</MenuItem>
          <MenuItem value='PROCESSING'>Processando</MenuItem>
          <MenuItem value='REJECTED'>Rejeitadas</MenuItem>
        </TextField>
        <TextField
          label='Status da venda'
          select
          size='small'
          value={saleStatus}
          onChange={(event) =>
            setSaleStatus(event.target.value as SalesHistorySaleStatusFilter)
          }>
          <MenuItem value='ALL'>Todos</MenuItem>
          <MenuItem value='COMPLETED'>Concluídas</MenuItem>
          <MenuItem value='OPEN'>Abertas</MenuItem>
          <MenuItem value='CANCELLED'>Canceladas</MenuItem>
          <MenuItem value='RETURNED'>Com devolução</MenuItem>
        </TextField>
        <TextField
          label='Pagamento'
          select
          size='small'
          value={paymentMethodId}
          onChange={(event) => setPaymentMethodId(event.target.value)}>
          <MenuItem value='ALL'>Todos</MenuItem>
          {paymentFilterOptions.map((method) => (
            <MenuItem key={method.id} value={method.id}>
              {method.name}
            </MenuItem>
          ))}
        </TextField>
      </div>

      <ResponsiveTable
        columns={[
          {
            header: 'Nº da venda',
            render: (row) => row.saleNumber ?? '-',
          },
          {
            header: 'Data',
            render: (row) => formatDateTime(row.completedAt),
          },
          {
            header: 'Cliente',
            render: (row) => row.clientName,
          },
          {
            header: 'Status da venda',
            render: (row) => <SalesHistorySaleStatus row={row} />,
          },
          {
            align: 'right',
            header: 'Total',
            render: (row) => <SalesHistoryTotal row={row} />,
          },
          {
            header: 'NF-e',
            render: (row) => <SalesHistoryFiscalStatus row={row} />,
          },
          {
            header: 'Operador',
            render: (row) => row.operatorName,
          },
          {
            align: 'right',
            header: embedded ? 'Arquivos' : 'Ações',
            render: (row) =>
              embedded ? (
                <SalesHistoryDownloadActions row={row} />
              ) : (
                <SalesHistoryActions
                  onCancelSale={onCancelSale}
                  onCompleteReopenedSale={onCompleteReopenedSale}
                  onEditSale={onEditSale}
                  onOpenSaleFiscalQueue={onOpenSaleFiscalQueue}
                  paymentMethods={paymentMethods}
                  row={row}
                  onUpdateSaleCommercialDetails={onUpdateSaleCommercialDetails}
                  onReturnItem={onReturnItem}
                />
              ),
          },
        ]}
        emptyMessage='Nenhuma venda fechada encontrada.'
        getRowId={(row) => row.id}
        items={visibleItems}
        pagination={pagination}
      />
    </PagePanel>
  )
}

function SalesHistoryFiscalStatus({ row }: { row: SalesHistoryRow }) {
  if (row.sale?.status === 'CANCELLED') {
    return <StatusChip label='Sem emissão' tone='neutral' />
  }

  if (row.sale?.status === 'OPEN') {
    return (
      <>
        <StatusChip label='Aberta para correção' tone='warning' />
        <InlineNote>Conclua a venda para emitir NF-e.</InlineNote>
      </>
    )
  }

  return row.fiscalDocument ? (
    <>
      <StatusChip
        label={fiscalDocumentStatusLabel(row.fiscalDocument.status)}
        tone={fiscalDocumentStatusTone(row.fiscalDocument.status)}
      />
      <InlineNote>
        {row.fiscalDocument.number
          ? `NF-e #${row.fiscalDocument.number}`
          : 'Sem numero'}
      </InlineNote>
    </>
  ) : (
    <StatusChip label='Sem NF-e' tone='neutral' />
  )
}

function SalesHistorySaleStatus({ row }: { row: SalesHistoryRow }) {
  if (row.sale?.status === 'OPEN') {
    return (
      <>
        <StatusChip label='Aberta para correção' tone='warning' />
        <InlineNote>Concluir novamente para emitir NF-e.</InlineNote>
      </>
    )
  }

  if (row.sale?.status === 'CANCELLED') {
    return (
      <>
        <StatusChip label='Cancelada' tone='neutral' />
        {row.sale.cancellationReason ? (
          <InlineNote>{row.sale.cancellationReason}</InlineNote>
        ) : null}
      </>
    )
  }

  return row.refundAmount > 0 ? (
    <>
      <StatusChip label='Concluída com devolução' tone='warning' />
      <InlineNote>Estorno registrado.</InlineNote>
    </>
  ) : (
    <StatusChip label='Concluída' tone='success' />
  )
}

function SalesHistoryTotal({ row }: { row: SalesHistoryRow }) {
  return row.refundAmount > 0 ? (
    <>
      <strong>{formatCurrency(row.netAmount)}</strong>
      <InlineNote>
        Original {formatCurrency(row.totalAmount)} | Estornos{' '}
        {formatCurrency(row.refundAmount)}
      </InlineNote>
    </>
  ) : (
    formatCurrency(row.totalAmount)
  )
}

function SalesHistoryActions({
  onCancelSale,
  onCompleteReopenedSale,
  onEditSale,
  onOpenSaleFiscalQueue,
  paymentMethods,
  row,
  onUpdateSaleCommercialDetails,
  onReturnItem,
}: {
  onCancelSale: SaleCancellationHandler
  onCompleteReopenedSale: SaleStatusActionHandler
  onEditSale: SaleEditActionHandler
  onOpenSaleFiscalQueue: (sale: Sale) => void
  paymentMethods: PaymentMethod[]
  row: SalesHistoryRow
  onUpdateSaleCommercialDetails: SaleCommercialDetailsHandler
  onReturnItem: SaleReturnHandler
}) {
  const [showReturnForm, setShowReturnForm] = useState(false)
  const [showCancellationForm, setShowCancellationForm] = useState(false)
  const [showCommercialDetailsForm, setShowCommercialDetailsForm] =
    useState(false)
  const [pendingAction, setPendingAction] = useState<'complete' | 'edit'>()
  const pendingActionRef = useRef(false)

  async function runSaleAction(
    action: 'complete' | 'edit',
    handler: () => Promise<boolean | void> | boolean | void,
  ) {
    if (pendingActionRef.current) {
      return
    }

    pendingActionRef.current = true
    setPendingAction(action)

    try {
      await handler()
    } finally {
      pendingActionRef.current = false
      setPendingAction(undefined)
    }
  }
  const fiscalDocumentBlocksReturn = Boolean(
    row.fiscalDocument &&
    returnBlockingFiscalStatuses.includes(row.fiscalDocument.status),
  )
  const fiscalLinks = [
    { fileType: 'danfe', label: 'DANFE', url: row.fiscalDocument?.pdfUrl },
    { fileType: 'xml', label: 'XML', url: row.fiscalDocument?.xmlUrl },
  ].filter(
    (link): link is {
      fileType: 'danfe' | 'xml'
      label: 'DANFE' | 'XML'
      url: string
    } => Boolean(link.url),
  )
  const actions: TableActionsMenuAction[] = [
    ...fiscalLinks.map((link) => ({
      icon: <FileText size={14} />,
      label: `Baixar ${link.label}`,
      onSelect: () =>
        row.fiscalDocument &&
        void downloadApiFile(
          `/fiscal-documents/${row.fiscalDocument.id}/files/${link.fileType}`,
          fiscalDocumentDownloadName(row.fiscalDocument, link.label),
        ),
    })),
  ]

  row.saleId &&
    row.sale?.status === 'COMPLETED' &&
    actions.unshift({
      icon: <ReceiptText size={14} />,
      label: 'Baixar comprovante',
      onSelect: () =>
        void downloadApiFile(
          `/sales/${row.saleId}/receipt`,
          `comprovante-${row.saleId}.pdf`,
        ),
    })

  row.sale?.status === 'COMPLETED' &&
    fiscalDocumentCanBeIssuedAgain(row.fiscalDocument) &&
    actions.push({
      icon: <FileText size={14} />,
      label:
        row.fiscalDocument?.status === 'CANCELLED'
          ? 'Gerar nova NF-e'
          : 'Gerar NF-e',
      onSelect: () => onOpenSaleFiscalQueue(row.sale as Sale),
    })

  row.sale?.status === 'COMPLETED' &&
    actions.push({
      disabled: fiscalDocumentBlocksReturn || Boolean(pendingAction),
      label: pendingAction === 'edit' ? 'Reabrindo venda…' : 'Editar venda',
      onSelect: () =>
        void runSaleAction('edit', () => onEditSale(row.sale as Sale)),
    })

  row.sale?.status === 'OPEN' &&
    actions.push({
      disabled: Boolean(pendingAction),
      label: pendingAction === 'edit' ? 'Abrindo venda…' : 'Editar venda',
      onSelect: () =>
        void runSaleAction('edit', () => onEditSale(row.sale as Sale)),
    })

  row.sale?.status === 'OPEN' &&
    actions.push({
      disabled: Boolean(pendingAction),
      label:
        pendingAction === 'complete' ? 'Concluindo venda…' : 'Concluir venda',
      onSelect: () =>
        void runSaleAction('complete', () =>
          onCompleteReopenedSale(row.sale as Sale),
        ),
    })

  row.sale?.status === 'COMPLETED' &&
    actions.push({
      disabled: fiscalDocumentBlocksReturn,
      label: 'Corrigir pagamento e fatura',
      onSelect: () => setShowCommercialDetailsForm(true),
    })

  row.sale?.status === 'COMPLETED' &&
    actions.push({
      disabled: fiscalDocumentBlocksReturn,
      label: 'Registrar devolucao',
      onSelect: () => setShowReturnForm(true),
    })

  if (
    (row.sale?.status === 'OPEN' || row.sale?.status === 'COMPLETED') &&
    !fiscalDocumentBlocksReturn
  ) {
    actions.push({
      icon: <Trash2 size={14} />,
      label: 'Cancelar venda',
      onSelect: () => setShowCancellationForm(true),
    })
  }

  return (
    <ActionStack>
      <div className='flex justify-end'>
        <TableActionsMenu actions={actions} />
      </div>
      {pendingAction ? (
        <InlineNote>
          {pendingAction === 'edit'
            ? 'Preparando a venda para edição…'
            : 'Concluindo a venda…'}
        </InlineNote>
      ) : null}
      {showCommercialDetailsForm && row.sale && !fiscalDocumentBlocksReturn ? (
        <SaleCommercialDetailsForm
          onCancel={() => setShowCommercialDetailsForm(false)}
          paymentMethods={paymentMethods}
          sale={row.sale}
          onUpdateSaleCommercialDetails={onUpdateSaleCommercialDetails}
        />
      ) : null}
      {showReturnForm && row.sale && !fiscalDocumentBlocksReturn ? (
        <SaleReturnForm
          onCancel={() => setShowReturnForm(false)}
          paymentMethods={paymentMethods}
          sale={row.sale}
          onReturnItem={onReturnItem}
        />
      ) : null}
      {showCancellationForm && row.sale && !fiscalDocumentBlocksReturn ? (
        <SaleCancellationForm
          sale={row.sale}
          onCancel={() => setShowCancellationForm(false)}
          onCancelSale={onCancelSale}
        />
      ) : null}
      {row.sale && fiscalDocumentBlocksReturn ? (
        <InlineNote>
          Cancele a NF-e antes de editar dados comerciais ou devolver itens.
        </InlineNote>
      ) : null}
      {row.sale?.status === 'OPEN' ? (
        <InlineNote>
          Venda aberta para correção. Conclua novamente antes de emitir NF-e.
        </InlineNote>
      ) : null}
      {!row.saleId && fiscalLinks.length === 0 ? (
        <InlineNote>Sem arquivos</InlineNote>
      ) : null}
      {row.sale?.status === 'COMPLETED' ? (
        <SaleReturnSummary sale={row.sale} />
      ) : null}
    </ActionStack>
  )
}

function SalesHistoryDownloadActions({ row }: { row: SalesHistoryRow }) {
  const fiscalLinks = [
    { fileType: 'danfe', label: 'DANFE', url: row.fiscalDocument?.pdfUrl },
    { fileType: 'xml', label: 'XML', url: row.fiscalDocument?.xmlUrl },
  ].filter(
    (link): link is {
      fileType: 'danfe' | 'xml'
      label: 'DANFE' | 'XML'
      url: string
    } => Boolean(link.url),
  )
  const actions: TableActionsMenuAction[] = [
    ...fiscalLinks.map((link) => ({
      icon: <FileText size={14} />,
      label: `Baixar ${link.label}`,
      onSelect: () =>
        row.fiscalDocument &&
        void downloadApiFile(
          `/fiscal-documents/${row.fiscalDocument.id}/files/${link.fileType}`,
          fiscalDocumentDownloadName(row.fiscalDocument, link.label),
        ),
    })),
  ]

  row.saleId &&
    row.sale?.status === 'COMPLETED' &&
    actions.unshift({
      icon: <ReceiptText size={14} />,
      label: 'Baixar comprovante',
      onSelect: () =>
        void downloadApiFile(
          `/sales/${row.saleId}/receipt`,
          `comprovante-${row.saleId}.pdf`,
        ),
    })

  return actions.length > 0 ? (
    <div className='flex justify-end'>
      <TableActionsMenu actions={actions} />
    </div>
  ) : (
    <InlineNote>Sem arquivos</InlineNote>
  )
}

export function SaleCommercialDetailsForm({
  paymentMethods,
  sale,
  onCancel,
  onUpdateSaleCommercialDetails,
}: {
  paymentMethods: PaymentMethod[]
  sale: Sale
  onCancel: () => void
  onUpdateSaleCommercialDetails: SaleCommercialDetailsHandler
}) {
  const [submitting, setSubmitting] = useState(false)
  const submittingRef = useRef(false)
  const [payments, setPayments] = useState(() => saleCommercialPaymentDrafts(sale))
  const [billingIssueDate, setBillingIssueDate] = useState(
    sale.billingIssueDate?.slice(0, 10) ?? todayInputDate(),
  )
  const [billingDueDate, setBillingDueDate] = useState(
    sale.billingDueDate?.slice(0, 10) ?? todayInputDate(),
  )
  const [installmentCount, setInstallmentCount] = useState(
    Math.max(sale.paymentInstallments.length, 1),
  )
  const availablePaymentMethods = paymentMethods.filter(
    (method) =>
      method.active ||
      payments.some((payment) => payment.paymentMethodId === method.id),
  )
  const paymentTotal = saleCommercialPaymentTotal(payments)
  const difference = Number((Number(sale.totalAmount) - paymentTotal).toFixed(2))
  const hasPaymentDifference = Math.abs(difference) >= 0.01
  const saleAllowsBilling = salePaymentsAllowBilling(paymentMethods, payments)
  const installmentTargetAmount = saleInstallmentTargetAmount(
    paymentMethods,
    payments,
  )
  const [paymentInstallments, setPaymentInstallments] = useState(() =>
    saleInstallmentDrafts(
      sale,
      Math.max(sale.paymentInstallments.length, 1),
      sale.billingDueDate?.slice(0, 10) ?? todayInputDate(),
      saleInstallmentTargetAmount(paymentMethods, saleCommercialPaymentDrafts(sale)),
    ),
  )
  const installmentTotal = saleInstallmentTotal(paymentInstallments)
  const hasInstallmentDifference =
    saleAllowsBilling &&
    Math.abs(installmentTargetAmount - installmentTotal) >= 0.01

  useEffect(() => {
    if (!saleAllowsBilling) {
      setPaymentInstallments([])
      return
    }

    setPaymentInstallments((currentInstallments) =>
      syncSaleInstallments(
        currentInstallments,
        installmentCount,
        billingDueDate || billingIssueDate || todayInputDate(),
        installmentTargetAmount,
      ),
    )
  }, [
    billingDueDate,
    billingIssueDate,
    installmentCount,
    installmentTargetAmount,
    saleAllowsBilling,
  ])

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()

    if (submittingRef.current) {
      return
    }

    submittingRef.current = true
    setSubmitting(true)

    try {
      const saved = await onUpdateSaleCommercialDetails(event, sale)

      if (saved !== false) {
        onCancel()
      }
    } finally {
      submittingRef.current = false
      setSubmitting(false)
    }
  }

  return (
    <form
      className='grid gap-3 rounded-xl border border-[#d8b769]/60 bg-white p-3 text-left'
      onSubmit={(event) => void handleSubmit(event)}>
      <strong className='text-sm text-[#203466]'>
        Corrigir pagamento e fatura
      </strong>
      <div className='grid gap-2'>
        {payments.map((payment, index) => (
          <div
            className='grid gap-2 sm:grid-cols-[minmax(150px,1fr)_120px_150px_auto]'
            key={index}>
            <TextField
              label={`Pagamento ${index + 1}`}
              name='saleCommercialPaymentMethodId'
              onChange={(event) =>
                setPayments((currentPayments) =>
                  updateSaleCommercialPayment(currentPayments, index, {
                    paymentMethodId: event.target.value,
                  }),
                )
              }
              required
              select
              size='small'
              value={payment.paymentMethodId}>
              <MenuItem value='' disabled>
                Pagamento
              </MenuItem>
              {availablePaymentMethods.map((method) => (
                <MenuItem key={method.id} value={method.id}>
                  {method.name}
                </MenuItem>
              ))}
            </TextField>
            <TextField
              label='Valor'
              name='saleCommercialPaymentAmount'
              onChange={(event) =>
                setPayments((currentPayments) =>
                  updateSaleCommercialPayment(currentPayments, index, {
                    amount: event.target.value,
                  }),
                )
              }
              required
              size='small'
              slotProps={{ htmlInput: positiveMoneyInputProps }}
              type='number'
              value={payment.amount}
            />
            <TextField
              label='Data do pagamento'
              name='saleCommercialPaymentDate'
              onChange={(event) =>
                setPayments((currentPayments) =>
                  updateSaleCommercialPayment(currentPayments, index, {
                    paymentDate: event.target.value,
                  }),
                )
              }
              required
              size='small'
              slotProps={{ inputLabel: { shrink: true } }}
              type='date'
              value={payment.paymentDate}
            />
            {payments.length > 1 ? (
              <Button
                color='inherit'
                size='small'
                type='button'
                onClick={() =>
                  setPayments((currentPayments) =>
                    currentPayments.filter(
                      (_payment, paymentIndex) => paymentIndex !== index,
                    ),
                  )
                }>
                Remover
              </Button>
            ) : null}
          </div>
        ))}
        <div className='flex flex-wrap items-center justify-between gap-2'>
          <Button
            color='inherit'
            size='small'
            type='button'
            onClick={() =>
              setPayments((currentPayments) => [
                ...currentPayments,
                {
                  amount: '',
                  paymentMethodId: '',
                  paymentDate: todayInputDate(),
                },
              ])
            }>
            Adicionar forma
          </Button>
          <InlineNote>
            Pagamentos {formatCurrency(paymentTotal)} | Diferença{' '}
            {formatCurrency(Math.abs(difference))}
          </InlineNote>
        </div>
      </div>
      {saleAllowsBilling ? (
        <>
          <TextField
            label='Data da fatura'
            name='saleBillingIssueDate'
            onChange={(event) => setBillingIssueDate(event.target.value)}
            size='small'
            slotProps={{ inputLabel: { shrink: true } }}
            type='date'
            value={billingIssueDate}
          />
          <TextField
            label='Primeiro vencimento'
            name='saleBillingDueDate'
            onChange={(event) => {
              const nextDueDate = event.target.value

              setBillingDueDate(nextDueDate)
              setPaymentInstallments(
                buildSaleInstallments(
                  installmentCount,
                  nextDueDate || billingIssueDate || todayInputDate(),
                  installmentTargetAmount,
                ).map((installment, index) => ({
                  ...installment,
                  amount: paymentInstallments[index]?.amount ?? installment.amount,
                })),
              )
            }}
            size='small'
            slotProps={{ inputLabel: { shrink: true } }}
            type='date'
            value={billingDueDate}
          />
          <TextField
            label='Número de parcelas'
            onChange={(event) =>
              setInstallmentCount(
                normalizeSaleInstallmentCount(Number(event.target.value || 1)),
              )
            }
            size='small'
            slotProps={{
              htmlInput: { ...positiveWholeNumberInputProps, max: 24 },
            }}
            type='number'
            value={installmentCount}
          />
          <div className='grid gap-2'>
            {paymentInstallments.map((installment, index) => (
              <div
                className='grid gap-2 sm:grid-cols-[auto_minmax(140px,1fr)_minmax(120px,0.8fr)] sm:items-center'
                key={installment.position}>
                <InlineNote>Parcela {installment.position}</InlineNote>
                <input
                  name='saleCommercialInstallmentPosition'
                  type='hidden'
                  value={installment.position}
                />
                <TextField
                  label='Vencimento'
                  name='saleCommercialInstallmentDueDate'
                  onChange={(event) =>
                    setPaymentInstallments((currentInstallments) =>
                      updateSaleInstallment(currentInstallments, index, {
                        dueDate: event.target.value,
                      }),
                    )
                  }
                  required
                  size='small'
                  slotProps={{ inputLabel: { shrink: true } }}
                  type='date'
                  value={installment.dueDate}
                />
                <TextField
                  label='Valor'
                  name='saleCommercialInstallmentAmount'
                  onChange={(event) =>
                    setPaymentInstallments((currentInstallments) =>
                      updateSaleInstallment(currentInstallments, index, {
                        amount: event.target.value,
                      }),
                    )
                  }
                  required
                  size='small'
                  slotProps={{ htmlInput: positiveMoneyInputProps }}
                  type='number'
                  value={installment.amount}
                />
              </div>
            ))}
            <InlineNote>
              Parcelas {formatCurrency(installmentTotal)} | Valor faturável{' '}
              {formatCurrency(installmentTargetAmount)}
            </InlineNote>
          </div>
        </>
      ) : null}
      <div className='flex flex-wrap justify-end gap-2'>
        <Button
          color='inherit'
          disabled={submitting}
          size='small'
          type='button'
          onClick={onCancel}>
          Cancelar
        </Button>
        <Button
          disabled={hasPaymentDifference || hasInstallmentDifference || submitting}
          loading={submitting}
          size='small'
          type='submit'
          variant='contained'>
          {submitting ? 'Salvando…' : 'Salvar'}
        </Button>
      </div>
    </form>
  )
}

type SaleInstallmentDraft = {
  amount: string
  dueDate: string
  position: number
}

function todayInputDate() {
  return new Date().toLocaleDateString('en-CA')
}

function saleInstallmentTargetAmount(
  paymentMethods: PaymentMethod[],
  payments: Array<{ amount: string; paymentMethodId: string }>,
) {
  const bankSlipIds = new Set(
    paymentMethods
      .filter((method) => method.code === 'BOLETO')
      .map((method) => method.id),
  )
  const creditIds = new Set(
    paymentMethods
      .filter((method) => method.code === 'CREDIT')
      .map((method) => method.id),
  )
  const usesBankSlip = payments.some((payment) =>
    bankSlipIds.has(payment.paymentMethodId),
  )
  const installmentPaymentMethodIds = usesBankSlip ? bankSlipIds : creditIds

  return Number(
    payments
      .filter((payment) =>
        installmentPaymentMethodIds.has(payment.paymentMethodId),
      )
      .reduce((sum, payment) => sum + Number(payment.amount || 0), 0)
      .toFixed(2),
  )
}

function saleInstallmentDrafts(
  sale: Sale,
  count: number,
  firstDueDate: string,
  totalAmount: number,
) {
  if (sale.paymentInstallments.length > 0) {
    return sale.paymentInstallments.map((installment, index) => ({
      amount: installment.amount,
      dueDate: installment.dueDate.slice(0, 10),
      position: index + 1,
    }))
  }

  return buildSaleInstallments(count, firstDueDate, totalAmount)
}

function syncSaleInstallments(
  currentInstallments: SaleInstallmentDraft[],
  count: number,
  firstDueDate: string,
  totalAmount: number,
) {
  const nextInstallments = buildSaleInstallments(count, firstDueDate, totalAmount)
  const preservesAmounts =
    currentInstallments.length === nextInstallments.length &&
    Math.abs(saleInstallmentTotal(currentInstallments) - totalAmount) < 0.01

  return nextInstallments.map((installment, index) => ({
    ...installment,
    dueDate: currentInstallments[index]?.dueDate ?? installment.dueDate,
    amount: preservesAmounts
      ? currentInstallments[index]?.amount ?? installment.amount
      : installment.amount,
  }))
}

function buildSaleInstallments(
  count: number,
  firstDueDate: string,
  totalAmount: number,
): SaleInstallmentDraft[] {
  const installmentCount = normalizeSaleInstallmentCount(count)
  const baseAmount = Math.floor((totalAmount / installmentCount) * 100) / 100
  const baseTotal = Number((baseAmount * installmentCount).toFixed(2))
  const lastAmount = Number((baseAmount + totalAmount - baseTotal).toFixed(2))

  return Array.from({ length: installmentCount }, (_item, index) => ({
    amount: String(index === installmentCount - 1 ? lastAmount : baseAmount),
    dueDate: saleInstallmentDueDate(firstDueDate, index),
    position: index + 1,
  }))
}

function updateSaleInstallment(
  installments: SaleInstallmentDraft[],
  index: number,
  changes: Partial<SaleInstallmentDraft>,
) {
  return installments.map((installment, installmentIndex) =>
    installmentIndex === index ? { ...installment, ...changes } : installment,
  )
}

function saleInstallmentTotal(installments: SaleInstallmentDraft[]) {
  return Number(
    installments
      .reduce((sum, installment) => sum + Number(installment.amount || 0), 0)
      .toFixed(2),
  )
}

function normalizeSaleInstallmentCount(count: number) {
  return Math.min(Math.max(Math.trunc(count) || 1, 1), 24)
}

function saleInstallmentDueDate(firstDueDate: string, index: number) {
  const date = new Date(`${firstDueDate || todayInputDate()}T00:00:00`)
  date.setMonth(date.getMonth() + index)

  return date.toLocaleDateString('en-CA')
}

type SaleCommercialPaymentDraft = {
  amount: string
  paymentMethodId: string
  paymentDate: string
}

function saleCommercialPaymentDrafts(sale: Sale): SaleCommercialPaymentDraft[] {
  const payments = Array.isArray(sale.payments) ? sale.payments : []

  return payments.length
    ? payments.map((payment) => ({
        amount: String(payment.amount),
        paymentMethodId: payment.paymentMethodId,
        paymentDate:
          payment.paymentDate?.slice(0, 10) ?? sale.createdAt.slice(0, 10),
      }))
    : [
        {
          amount: String(sale.totalAmount),
          paymentMethodId: '',
          paymentDate: sale.createdAt.slice(0, 10),
        },
      ]
}

function updateSaleCommercialPayment(
  payments: SaleCommercialPaymentDraft[],
  index: number,
  changes: Partial<SaleCommercialPaymentDraft>,
) {
  return payments.map((payment, paymentIndex) =>
    paymentIndex === index ? { ...payment, ...changes } : payment,
  )
}

function saleCommercialPaymentTotal(payments: SaleCommercialPaymentDraft[]) {
  return Number(
    payments
      .reduce((sum, payment) => sum + Number(payment.amount || 0), 0)
      .toFixed(2),
  )
}

function SaleReturnSummary({ sale }: { sale: Sale }) {
  const returns = saleItems(sale).flatMap((item) =>
    saleItemReturns(item).map((itemReturn) => ({
      ...itemReturn,
      productName: item.productName,
    })),
  )

  return returns.length > 0 ? (
    <div className='grid gap-1 rounded-lg border border-[#e4e9e5] bg-[#fbfcfb] p-2 text-left'>
      <strong className='text-xs uppercase tracking-wide text-[#203466]'>
        Estornos registrados
      </strong>
      {returns.map((itemReturn) => (
        <div className='text-xs text-[#2c281e]' key={itemReturn.id}>
          <strong>{itemReturn.productName}</strong> | Qtd.{' '}
          {formatQuantity(itemReturn.quantity)} |{' '}
          {formatCurrency(itemReturn.refundAmount)} via{' '}
          {itemReturn.refundPaymentMethodName}
          <InlineNote>
            {formatDateTime(itemReturn.refundedAt)}
            {itemReturn.refundReference
              ? ` | Ref. ${itemReturn.refundReference}`
              : ''}
          </InlineNote>
        </div>
      ))}
    </div>
  ) : null
}

const returnBlockingFiscalStatuses: FiscalDocument['status'][] = [
  'AUTHORIZED',
  'PENDING',
  'PROCESSING',
]

function buildSalesHistoryRows({
  fiscalDocuments,
  pickupReservations,
  sales,
  shippingOrders,
}: {
  fiscalDocuments: FiscalDocument[]
  pickupReservations: PickupReservation[]
  sales: Sale[]
  shippingOrders: ShippingOrder[]
}) {
  const linkedSaleIds = new Set([
    ...shippingOrders.flatMap((order) => (order.saleId ? [order.saleId] : [])),
    ...pickupReservations.flatMap((reservation) =>
      reservation.saleId ? [reservation.saleId] : [],
    ),
  ])
  const directSaleRows = sales
    .filter((sale) => !linkedSaleIds.has(sale.id))
    .map(
      (sale): SalesHistoryRow => ({
        clientName: sale.clientName ?? 'Nao identificado',
        completedAt: sale.createdAt,
        fiscalDocument: findFiscalDocument(fiscalDocuments, 'SALE', sale.id),
        id: `SALE-${sale.id}`,
        netAmount: saleNetAmount(sale, sale.totalAmount),
        operatorName: sale.createdByUserName,
        originLabel: 'Venda direta',
        refundAmount: saleRefundAmount(sale),
        sale,
        saleId: sale.id,
        saleNumber: sale.saleNumber,
        sourceId: sale.id,
        sourceType: 'SALE',
        totalAmount: sale.totalAmount,
      }),
    )
  const shippingRows = shippingOrders
    .filter((order) => order.status === 'COMPLETED')
    .map((order): SalesHistoryRow => {
      const sale = findSale(sales, order.saleId)

      return {
        clientName: sale?.clientName ?? order.clientName,
        completedAt: order.completedAt ?? order.createdAt,
        fiscalDocument: findFiscalDocument(
          fiscalDocuments,
          'SHIPPING_ORDER',
          order.id,
        ),
        id: `SHIPPING_ORDER-${order.id}`,
        netAmount: saleNetAmount(sale, order.totalAmount),
        operatorName: order.completedByUserName ?? order.createdByUserName,
        originLabel: 'Pedidos',
        refundAmount: saleRefundAmount(sale),
        sale,
        saleId: order.saleId,
        saleNumber: sale?.saleNumber ?? null,
        sourceId: order.id,
        sourceType: 'SHIPPING_ORDER',
        totalAmount: order.totalAmount,
      }
    })
  const pickupRows = pickupReservations
    .filter((reservation) => reservation.status === 'COMPLETED')
    .map((reservation): SalesHistoryRow => {
      const sale = findSale(sales, reservation.saleId)

      return {
        clientName: sale?.clientName ?? reservation.clientName,
        completedAt: reservation.completedAt ?? reservation.createdAt,
        fiscalDocument: findFiscalDocument(
          fiscalDocuments,
          'PICKUP_RESERVATION',
          reservation.id,
        ),
        id: `PICKUP_RESERVATION-${reservation.id}`,
        netAmount: saleNetAmount(sale, reservation.totalAmount),
        operatorName:
          reservation.completedByUserName ?? reservation.createdByUserName,
        originLabel: 'Retirada',
        refundAmount: saleRefundAmount(sale),
        sale,
        saleId: reservation.saleId,
        saleNumber: sale?.saleNumber ?? null,
        sourceId: reservation.id,
        sourceType: 'PICKUP_RESERVATION',
        totalAmount: reservation.totalAmount,
      }
    })

  return [...directSaleRows, ...shippingRows, ...pickupRows].sort(
    (current, next) =>
      new Date(next.completedAt).getTime() -
      new Date(current.completedAt).getTime(),
  )
}

function findSale(sales: Sale[], saleId: string | null) {
  return saleId ? (sales.find((sale) => sale.id === saleId) ?? null) : null
}

function saleRefundAmount(sale: Sale | null) {
  return saleItems(sale).reduce(
    (total, item) =>
      total +
      saleItemReturns(item).reduce(
        (itemTotal, itemReturn) => itemTotal + Number(itemReturn.refundAmount),
        0,
      ),
    0,
  )
}

function saleItems(sale: Sale | null) {
  return Array.isArray(sale?.items) ? sale.items : []
}

function saleItemReturns(item: Sale['items'][number]) {
  return Array.isArray(item.returns) ? item.returns : []
}

function saleNetAmount(sale: Sale | null, fallbackTotalAmount: string) {
  return Math.max(Number(fallbackTotalAmount) - saleRefundAmount(sale), 0)
}

function filterSalesHistoryRows(
  rows: SalesHistoryRow[],
  filters: {
    fiscalStatus: SalesHistoryFiscalFilter
    origin: SalesHistoryOrigin
    paymentMethodId: string
    saleStatus: SalesHistorySaleStatusFilter
    search: string
  },
) {
  const normalizedSearch = normalizeSalesHistorySearchText(filters.search)

  return rows.filter((row) => {
    const matchesOrigin =
      filters.origin === 'ALL' || row.sourceType === filters.origin
    const matchesFiscalStatus =
      filters.fiscalStatus === 'ALL' ||
      (filters.fiscalStatus === 'MISSING'
        ? !row.fiscalDocument
        : row.fiscalDocument?.status === filters.fiscalStatus)
    const matchesSaleStatus = salesHistoryRowMatchesStatus(
      row,
      filters.saleStatus,
    )
    const matchesPaymentMethod =
      filters.paymentMethodId === 'ALL' ||
      row.sale?.payments.some(
        (payment) => payment.paymentMethodId === filters.paymentMethodId,
      )
    const matchesSearch =
      !normalizedSearch ||
      salesHistorySearchText(row).includes(normalizedSearch)

    return (
      matchesOrigin &&
      matchesFiscalStatus &&
      matchesPaymentMethod &&
      matchesSaleStatus &&
      matchesSearch
    )
  })
}

function salesHistoryRowMatchesStatus(
  row: SalesHistoryRow,
  status: SalesHistorySaleStatusFilter,
) {
  if (status === 'ALL') {
    return true
  }

  if (status === 'RETURNED') {
    return row.refundAmount > 0
  }

  return row.sale?.status === status
}

function salesHistorySearchText(row: SalesHistoryRow) {
  return normalizeSalesHistorySearchText(
    [
      row.clientName,
      row.operatorName,
      row.sourceId,
      row.originLabel,
      row.saleNumber ? String(row.saleNumber) : '',
      row.sale?.status ? saleStatusSearchLabel(row.sale.status) : '',
      ...(row.sale?.payments.map((payment) => payment.paymentMethodName) ?? []),
      ...(row.sale?.items.map((item) => item.productName) ?? []),
      row.fiscalDocument?.documentType,
      row.fiscalDocument?.number,
      row.fiscalDocument?.series,
      row.fiscalDocument?.providerReference,
      row.fiscalDocument?.accessKey,
      row.fiscalDocument
        ? fiscalDocumentStatusLabel(row.fiscalDocument.status)
        : 'Sem NF-e',
    ].join(' '),
  )
}

function saleStatusSearchLabel(status: Sale['status']) {
  const labels: Record<Sale['status'], string> = {
    CANCELLED: 'Cancelada',
    COMPLETED: 'Concluída',
    OPEN: 'Aberta para correção',
  }

  return labels[status]
}

function normalizeSalesHistorySearchText(value: string | number | null | undefined) {
  return String(value ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLocaleLowerCase('pt-BR')
}

function findFiscalDocument(
  fiscalDocuments: FiscalDocument[],
  sourceType: FiscalDocument['sourceType'],
  sourceId: string,
) {
  return fiscalDocuments.find(
    (document) =>
      document.sourceType === sourceType && document.sourceId === sourceId,
  )
}

function fiscalDocumentDownloadName(
  document: FiscalDocument,
  label: 'DANFE' | 'XML',
) {
  const extensionByLabel = {
    DANFE: 'pdf',
    XML: 'xml',
  }
  const reference = document.providerReference ?? document.id

  return `${reference}.${extensionByLabel[label]}`
}
