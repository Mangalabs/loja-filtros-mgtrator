import Alert from '@mui/material/Alert'
import Dialog from '@mui/material/Dialog'
import DialogActions from '@mui/material/DialogActions'
import DialogContent from '@mui/material/DialogContent'
import DialogTitle from '@mui/material/DialogTitle'
import MenuItem from '@mui/material/MenuItem'
import Skeleton from '@mui/material/Skeleton'
import TablePagination from '@mui/material/TablePagination'
import TextField from '@mui/material/TextField'
import { Bot, FileDown, FilePenLine, Plus } from 'lucide-react'
import {
  type FormEvent,
  lazy,
  Suspense,
  useCallback,
  useEffect,
  useRef,
  useState,
} from 'react'
import {
  apiGet,
  apiPost,
  apiPut,
  downloadApiFile,
  type ApiResult,
  type ServiceContractAnalytics,
  type ServiceContract,
  type ServiceContractExpense,
  type ServiceContractExpenseCategory,
  type ServiceContractExpenseInput,
  type ServiceContractExpensePage,
} from '../../api'
import { InlineNote } from '../../components/layout'
import {
  PrimaryButton,
  SecondaryButton,
  TableActionsMenu,
} from '../../components/ui'
import { formatCurrency } from '../../utils/format'
import { ServiceContractReceipts } from './ServiceContractReceipts'
import { ServiceContractPeriodsEditor } from './ServiceContractPeriods'

const ServiceContractCharts = lazy(() =>
  import('./ServiceContractCharts').then((module) => ({
    default: module.ServiceContractCharts,
  })),
)

type ExpenseForm = {
  category: ServiceContractExpenseCategory
  description: string
  amount: string
  expenseDate: string
  notes: string
}

const categoryOptions: Array<{
  value: ServiceContractExpenseCategory
  label: string
}> = [
  { value: 'MATERIALS', label: 'Materiais e peças' },
  { value: 'LABOR', label: 'Mão de obra' },
  { value: 'TRAVEL', label: 'Deslocamento' },
  { value: 'FUEL', label: 'Combustível' },
  { value: 'ACCOMMODATION', label: 'Hospedagem' },
  { value: 'MEALS', label: 'Alimentação' },
  { value: 'THIRD_PARTY', label: 'Terceirizados' },
  { value: 'TAXES', label: 'Impostos e taxas' },
  { value: 'OTHER', label: 'Outros' },
]

const emptyExpensePage: ServiceContractExpensePage = {
  items: [],
  total: 0,
  page: 1,
  limit: 10,
  totalPages: 1,
}

export function ServiceContractExpenses({
  contract,
  onChanged,
}: {
  contract: ServiceContract
  onChanged: (contractId: string) => Promise<void>
}) {
  const [expensesPage, setExpensesPage] = useState(emptyExpensePage)
  const [analytics, setAnalytics] = useState<ServiceContractAnalytics>()
  const [page, setPage] = useState(0)
  const [loading, setLoading] = useState(true)
  const [analyticsLoading, setAnalyticsLoading] = useState(true)
  const [exportingAiAnalysis, setExportingAiAnalysis] = useState(false)
  const [reporting, setReporting] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [formOpen, setFormOpen] = useState(false)
  const [editingExpense, setEditingExpense] =
    useState<ServiceContractExpense>()
  const [form, setForm] = useState<ExpenseForm>(() => emptyExpenseForm())
  const requestIdRef = useRef(0)

  const loadExpenses = useCallback(async () => {
    const requestId = ++requestIdRef.current
    setLoading(true)
    setError('')

    try {
      const result = await apiGet<ApiResult<ServiceContractExpensePage>>(
        `/service-contracts/${contract.id}/expenses?page=${page + 1}&limit=10`,
      )

      if (requestId === requestIdRef.current) {
        setExpensesPage(result.data)
      }
    } catch (loadError) {
      if (requestId === requestIdRef.current) {
        setError(errorMessage(loadError))
      }
    } finally {
      if (requestId === requestIdRef.current) {
        setLoading(false)
      }
    }
  }, [contract.id, page])

  const loadAnalytics = useCallback(async () => {
    setAnalyticsLoading(true)

    try {
      const result = await apiGet<ApiResult<ServiceContractAnalytics>>(
        `/service-contracts/${contract.id}/analytics`,
      )
      setAnalytics(result.data)
    } catch (loadError) {
      setError(errorMessage(loadError))
    } finally {
      setAnalyticsLoading(false)
    }
  }, [contract.id])

  useEffect(() => {
    setPage(0)
    setAnalytics(undefined)
    setError('')
    setSuccess('')
  }, [contract.id])

  useEffect(() => {
    void loadExpenses()
  }, [loadExpenses])

  useEffect(() => {
    void loadAnalytics()
  }, [loadAnalytics])

  function openCreateForm() {
    setEditingExpense(undefined)
    setForm(emptyExpenseForm())
    setError('')
    setSuccess('')
    setFormOpen(true)
  }

  function openEditForm(expense: ServiceContractExpense) {
    setEditingExpense(expense)
    setForm(formFromExpense(expense))
    setError('')
    setSuccess('')
    setFormOpen(true)
  }

  function closeForm() {
    if (!saving) {
      setFormOpen(false)
    }
  }

  async function saveExpense(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')
    setSuccess('')
    const amount = parseMoney(form.amount)

    if (!Number.isFinite(amount) || amount <= 0) {
      setError('Informe um valor de gasto maior que zero.')
      return
    }

    const input: ServiceContractExpenseInput = {
      category: form.category,
      description: form.description.trim(),
      amount,
      expenseDate: form.expenseDate,
      notes: form.notes.trim() || null,
    }

    setSaving(true)

    try {
      const wasEditing = Boolean(editingExpense)

      if (editingExpense) {
        await apiPut<ApiResult<ServiceContractExpense>>(
          `/service-contracts/${contract.id}/expenses/${editingExpense.id}`,
          input,
        )
      } else {
        await apiPost<ApiResult<ServiceContractExpense>>(
          `/service-contracts/${contract.id}/expenses`,
          input,
        )
      }

      setFormOpen(false)
      setSuccess(
        wasEditing
          ? 'Gasto atualizado com sucesso.'
          : 'Gasto registrado com sucesso.',
      )
      const refreshCurrentPage = wasEditing || page === 0

      if (!wasEditing) {
        setPage(0)
      }

      await Promise.all([
        refreshCurrentPage ? loadExpenses() : Promise.resolve(),
        loadAnalytics(),
        onChanged(contract.id),
      ])
    } catch (saveError) {
      setError(errorMessage(saveError))
    } finally {
      setSaving(false)
    }
  }

  async function downloadReport() {
    setReporting(true)
    setError('')

    try {
      await downloadApiFile(
        `/service-contracts/${contract.id}/report.pdf`,
        `relatorio-${safeFileName(contract.name)}.pdf`,
      )
    } catch (downloadError) {
      setError(errorMessage(downloadError))
    } finally {
      setReporting(false)
    }
  }

  async function downloadAiAnalysis() {
    setExportingAiAnalysis(true)
    setError('')

    try {
      await downloadApiFile(
        `/service-contracts/${contract.id}/analysis.json`,
        `analise-ia-${safeFileName(contract.name)}.json`,
      )
    } catch (downloadError) {
      setError(errorMessage(downloadError))
    } finally {
      setExportingAiAnalysis(false)
    }
  }

  return (
    <div className='grid gap-4'>
      <div className='flex flex-wrap items-start justify-between gap-3'>
        <div>
          <strong className='block text-sm text-[#2c281e]'>Visão financeira</strong>
          <InlineNote>
            Compare o valor previsto com os recebimentos e gastos efetivamente registrados.
          </InlineNote>
        </div>
        <div className='flex flex-wrap gap-2'>
          <ServiceContractPeriodsEditor key={contract.id} contractId={contract.id} onChanged={async () => {
            await Promise.all([loadAnalytics(), onChanged(contract.id)])
          }} />
          <SecondaryButton
            disabled={exportingAiAnalysis}
            icon={<Bot size={16} />}
            type='button'
            onClick={() => void downloadAiAnalysis()}>
            {exportingAiAnalysis ? 'Gerando…' : 'Dados para IA'}
          </SecondaryButton>
          <SecondaryButton
            disabled={reporting}
            icon={<FileDown size={16} />}
            type='button'
            onClick={() => void downloadReport()}>
            {reporting ? 'Gerando…' : 'Relatório PDF'}
          </SecondaryButton>
        </div>
      </div>

      {analyticsLoading ? (
        <div className='grid grid-cols-1 gap-2 sm:grid-cols-2 xl:grid-cols-4'>
          {Array.from({ length: 6 }, (_, index) => (
            <Skeleton height={72} key={index} variant='rounded' />
          ))}
        </div>
      ) : (
        <div className='grid grid-cols-1 gap-2 sm:grid-cols-2 xl:grid-cols-4'>
          <SummaryCard
            label='Total previsto do contrato'
            value={formatCurrency(analytics?.totalPlannedRevenue ?? contract.adjustedTotalValue)}
          />
          <SummaryCard
            label='Receita prevista média mensal'
            value={`${formatCurrency(analytics?.monthlyRevenue ?? contract.averageMonthlyValue)}/mês`}
          />
          <SummaryCard
            label='Total recebido'
            value={formatCurrency(analytics?.totalReceived ?? 0)}
          />
          <SummaryCard
            negative={Number(analytics?.receivableAmount ?? contract.adjustedTotalValue) < 0}
            label='Valor a receber'
            value={formatCurrency(
              analytics?.receivableAmount ?? contract.adjustedTotalValue,
            )}
          />
          <SummaryCard
            label='Gastos pagos'
            value={formatCurrency(
              analytics?.totalExpenses ?? contract.recordedExpenseTotal,
            )}
          />
          <SummaryCard
            negative={
              Number(analytics?.remainingValue ?? contract.remainingValue) < 0
            }
            label='Saldo do contrato'
            value={formatCurrency(
              analytics?.remainingValue ?? contract.remainingValue,
            )}
          />
          <SummaryCard
            negative={Number(analytics?.actualCashResult ?? 0) < 0}
            label='Caixa realizado'
            value={formatCurrency(analytics?.actualCashResult ?? 0)}
          />
          <SummaryCard
            label='Contrato recebido'
            value={formatPercentage(analytics?.receiptProgressPercentage ?? 0)}
          />
          <SummaryCard
            label='Recebimento médio mensal'
            value={`${formatCurrency(analytics?.averageMonthlyReceived ?? 0)}/mês`}
          />
          <SummaryCard
            label='Gasto médio mensal'
            value={`${formatCurrency(analytics?.averageMonthlyExpense ?? 0)}/mês`}
          />
          <SummaryCard
            negative={Number(analytics?.averageMonthlyCashResult ?? 0) < 0}
            label='Caixa médio mensal'
            value={`${formatCurrency(analytics?.averageMonthlyCashResult ?? 0)}/mês`}
          />
          <SummaryCard
            label='Contrato consumido'
            value={formatPercentage(analytics?.costPercentage ?? 0)}
          />
          <SummaryCard
            negative={Number(analytics?.remainingPercentage ?? 0) < 0}
            label='Margem atual'
            value={formatPercentage(analytics?.remainingPercentage ?? 0)}
          />
        </div>
      )}

      {analytics ? (
        <Suspense fallback={<ChartsSkeleton />}>
          <ServiceContractCharts
            analytics={analytics}
            categoryLabel={categoryLabel}
          />
        </Suspense>
      ) : null}

      <ServiceContractReceipts
        contractId={contract.id}
        onChanged={async () => {
          await Promise.all([loadAnalytics(), onChanged(contract.id)])
        }}
      />

      <div className='flex flex-wrap items-start justify-between gap-3'>
        <div>
          <strong className='block text-sm text-[#2c281e]'>Gastos do contrato</strong>
          <InlineNote>
            {contract.expenseCount} gasto(s) contabilizado(s) no saldo.
          </InlineNote>
        </div>
        <PrimaryButton
          icon={<Plus size={16} />}
          onClick={openCreateForm}>
          Registrar gasto
        </PrimaryButton>
      </div>

      {error && !formOpen ? <Alert severity='error'>{error}</Alert> : null}
      {success ? (
        <Alert severity='success' onClose={() => setSuccess('')}>
          {success}
        </Alert>
      ) : null}

      {loading ? (
        <div className='grid gap-2'>
          {Array.from({ length: 3 }, (_, index) => (
            <Skeleton height={92} key={index} variant='rounded' />
          ))}
        </div>
      ) : expensesPage.items.length > 0 ? (
        <div className='grid gap-2'>
          {expensesPage.items.map((expense) => (
            <div
              className='grid gap-2 rounded-lg border border-[#e4e9e5] bg-[#fbfcfb] p-3'
              key={expense.id}>
              <div className='flex items-start justify-between gap-3'>
                <div className='grid min-w-0 gap-0.5'>
                  <strong className='text-sm text-[#2c281e]'>
                    {expense.description}
                  </strong>
                  <span className='text-xs text-[#5f665f]'>
                    {categoryLabel(expense.category)} ·{' '}
                    {formatDateOnly(expense.expenseDate)}
                  </span>
                </div>
                <div className='flex shrink-0 items-center gap-2'>
                  <strong className='text-sm text-[#203466]'>
                    {formatCurrency(expense.amount)}
                  </strong>
                  <TableActionsMenu
                    actions={[
                      {
                        icon: <FilePenLine size={15} />,
                        label: 'Editar gasto',
                        onSelect: () => openEditForm(expense),
                      },
                    ]}
                  />
                </div>
              </div>
              {expense.notes ? (
                <span className='text-sm text-[#5f665f]'>{expense.notes}</span>
              ) : null}
              <span className='text-xs text-[#5f665f]'>
                Registrado por {expense.createdByUserName}
              </span>
              {expense.updatedAt !== expense.createdAt ? (
                <span className='text-xs text-[#5f665f]'>
                  Última alteração por {expense.updatedByUserName}
                </span>
              ) : null}
            </div>
          ))}
          <TablePagination
            component='div'
            count={expensesPage.total}
            labelDisplayedRows={({ count, from, to }) =>
              `${from}-${to} de ${count}`
            }
            labelRowsPerPage=''
            page={page}
            rowsPerPage={10}
            rowsPerPageOptions={[]}
            onPageChange={(_event, nextPage) => setPage(nextPage)}
          />
        </div>
      ) : (
        <div className='rounded-lg border border-dashed border-[#cfd8d5] p-4 text-center text-sm text-[#5f665f]'>
          Nenhum gasto registrado neste contrato.
        </div>
      )}

      <ExpenseFormDialog
        editingExpense={editingExpense}
        error={formOpen ? error : ''}
        form={form}
        open={formOpen}
        saving={saving}
        onChange={setForm}
        onClose={closeForm}
        onSubmit={saveExpense}
      />
    </div>
  )
}

function ChartsSkeleton() {
  return (
    <div className='grid gap-3 xl:grid-cols-2'>
      <Skeleton height={390} variant='rounded' />
      <Skeleton height={390} variant='rounded' />
      <Skeleton className='xl:col-span-2' height={350} variant='rounded' />
    </div>
  )
}

function ExpenseFormDialog({
  editingExpense,
  error,
  form,
  open,
  saving,
  onChange,
  onClose,
  onSubmit,
}: {
  editingExpense?: ServiceContractExpense
  error: string
  form: ExpenseForm
  open: boolean
  saving: boolean
  onChange: (form: ExpenseForm) => void
  onClose: () => void
  onSubmit: (event: FormEvent<HTMLFormElement>) => void
}) {
  function change<Key extends keyof ExpenseForm>(
    key: Key,
    value: ExpenseForm[Key],
  ) {
    onChange({ ...form, [key]: value })
  }

  return (
    <Dialog fullWidth maxWidth='sm' open={open} onClose={onClose}>
      <form onSubmit={onSubmit}>
        <DialogTitle>
          {editingExpense ? 'Editar gasto do contrato' : 'Registrar gasto do contrato'}
        </DialogTitle>
        <DialogContent dividers>
          <div className='grid gap-4 pt-1'>
            {error ? <Alert severity='error'>{error}</Alert> : null}
            <TextField
              label='Categoria'
              select
              value={form.category}
              onChange={(event) =>
                change(
                  'category',
                  event.target.value as ServiceContractExpenseCategory,
                )
              }>
              {categoryOptions.map((option) => (
                <MenuItem key={option.value} value={option.value}>
                  {option.label}
                </MenuItem>
              ))}
            </TextField>
            <TextField
              label='Descrição do gasto'
              required
              slotProps={{ htmlInput: { maxLength: 160 } }}
              value={form.description}
              onChange={(event) => change('description', event.target.value)}
            />
            <div className='grid gap-4 sm:grid-cols-2'>
              <TextField
                label='Valor'
                placeholder='0,00'
                required
                slotProps={{ htmlInput: { inputMode: 'decimal' } }}
                value={form.amount}
                onChange={(event) => change('amount', event.target.value)}
              />
              <TextField
                label='Data do gasto'
                required
                slotProps={{ inputLabel: { shrink: true } }}
                type='date'
                value={form.expenseDate}
                onChange={(event) => change('expenseDate', event.target.value)}
              />
            </div>
            <TextField
              label='Observações'
              minRows={3}
              multiline
              slotProps={{ htmlInput: { maxLength: 2000 } }}
              value={form.notes}
              onChange={(event) => change('notes', event.target.value)}
            />
          </div>
        </DialogContent>
        <DialogActions sx={{ px: 3, py: 2 }}>
          <SecondaryButton disabled={saving} type='button' onClick={onClose}>
            Cancelar
          </SecondaryButton>
          <PrimaryButton disabled={saving} type='submit'>
            {saving ? 'Salvando…' : 'Salvar gasto'}
          </PrimaryButton>
        </DialogActions>
      </form>
    </Dialog>
  )
}

function SummaryCard({
  label,
  negative = false,
  value,
}: {
  label: string
  negative?: boolean
  value: string
}) {
  return (
    <div className='grid gap-1 rounded-lg border border-[#e4e9e5] bg-[#fbfcfb] p-3'>
      <span className='text-xs font-bold uppercase text-[#5f665f]'>{label}</span>
      <strong className={negative ? 'text-[#b42318]' : 'text-[#203466]'}>
        {value}
      </strong>
    </div>
  )
}

function emptyExpenseForm(): ExpenseForm {
  return {
    category: 'MATERIALS',
    description: '',
    amount: '',
    expenseDate: localIsoDate(new Date()),
    notes: '',
  }
}

function formFromExpense(expense: ServiceContractExpense): ExpenseForm {
  return {
    category: expense.category,
    description: expense.description,
    amount: Number(expense.amount).toFixed(2).replace('.', ','),
    expenseDate: expense.expenseDate.slice(0, 10),
    notes: expense.notes ?? '',
  }
}

function categoryLabel(category: ServiceContractExpenseCategory) {
  return (
    categoryOptions.find((option) => option.value === category)?.label ??
    category
  )
}

function localIsoDate(date: Date) {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

function formatDateOnly(value: string) {
  const [year, month, day] = value.slice(0, 10).split('-')
  return year && month && day ? `${day}/${month}/${year}` : value
}

function parseMoney(value: string) {
  const normalized = value.includes(',')
    ? value.replace(/\./g, '').replace(',', '.')
    : value
  return Number(normalized.trim())
}

function formatPercentage(value: string | number) {
  return `${Number(value).toLocaleString('pt-BR', { maximumFractionDigits: 2 })}%`
}

function safeFileName(value: string) {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .toLowerCase() || 'contrato'
}

function errorMessage(error: unknown) {
  return error instanceof Error
    ? error.message
    : 'Não foi possível concluir a operação.'
}
