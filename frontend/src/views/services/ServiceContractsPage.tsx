import Alert from '@mui/material/Alert'
import Box from '@mui/material/Box'
import Dialog from '@mui/material/Dialog'
import DialogActions from '@mui/material/DialogActions'
import DialogContent from '@mui/material/DialogContent'
import DialogTitle from '@mui/material/DialogTitle'
import Drawer from '@mui/material/Drawer'
import MenuItem from '@mui/material/MenuItem'
import Skeleton from '@mui/material/Skeleton'
import TextField from '@mui/material/TextField'
import {
  BriefcaseBusiness,
  BarChart3,
  ArrowLeft,
  CalendarDays,
  CircleDollarSign,
  Download,
  Eye,
  FileText,
  FilePenLine,
  Plus,
  Search,
  Upload,
  User,
  X,
} from 'lucide-react'
import {
  type FormEvent,
  type ReactNode,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react'
import {
  apiGetFile,
  apiGet,
  apiPost,
  apiPut,
  apiPutFile,
  downloadApiFile,
  type ApiResult,
  type Client,
  type FiscalService,
  type PaginatedServiceFiscalDocuments,
  type ServiceContract,
  type ServiceContractInput,
  type ServiceContractPage,
  type ServiceContractStatus,
  type ServiceContractValueCalculationMode,
  type ServiceFiscalDocument,
} from '../../api'
import { SearchableSelectField } from '../../components/SearchableSelectField'
import {
  InlineNote,
  PageHeader,
  PagePanel,
  ResponsiveTable,
} from '../../components/layout'
import {
  PrimaryButton,
  SecondaryButton,
  StatusChip,
  TableActionsMenu,
} from '../../components/ui'
import { formatCurrency } from '../../utils/format'
import { ServiceContractExpenses } from './ServiceContractExpenses'

type ServiceContractForm = {
  clientId: string
  fiscalServiceId: string
  name: string
  contractNumber: string
  valueCalculationMode: ServiceContractValueCalculationMode
  totalValue: string
  monthlyValue: string
  startDate: string
  endDate: string
  status: ServiceContractStatus
  notes: string
}

const statusOptions: Array<{
  value: ServiceContractStatus | 'ALL'
  label: string
}> = [
  { value: 'ALL', label: 'Todos os status' },
  { value: 'DRAFT', label: 'Rascunho' },
  { value: 'ACTIVE', label: 'Ativo' },
  { value: 'COMPLETED', label: 'Concluído' },
  { value: 'CANCELLED', label: 'Cancelado' },
]

const emptyPage: ServiceContractPage = {
  items: [],
  total: 0,
  page: 1,
  limit: 15,
  totalPages: 1,
}

export function ServiceContractsPage({
  activeBranchId,
  canViewFiscalDocuments,
  clients,
  fiscalServices,
}: {
  activeBranchId: string
  canViewFiscalDocuments: boolean
  clients: Client[]
  fiscalServices: FiscalService[]
}) {
  const [contractsPage, setContractsPage] = useState(emptyPage)
  const [page, setPage] = useState(0)
  const [rowsPerPage, setRowsPerPage] = useState(15)
  const [searchDraft, setSearchDraft] = useState('')
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState<ServiceContractStatus | 'ALL'>('ALL')
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [selectedContract, setSelectedContract] = useState<ServiceContract>()
  const [financialContract, setFinancialContract] = useState<ServiceContract>()
  const [attachmentContract, setAttachmentContract] = useState<ServiceContract>()
  const [editingContract, setEditingContract] = useState<ServiceContract>()
  const [form, setForm] = useState<ServiceContractForm>(() => emptyForm())
  const [formOpen, setFormOpen] = useState(false)
  const requestIdRef = useRef(0)

  const clientOptions = useMemo(
    () =>
      clients
        .filter(
          (client) =>
            client.active && client.branchId === activeBranchId,
        )
        .map((client) => ({
          value: client.id,
          label: client.document
            ? `${client.name} · ${formatDocument(client.document)}`
            : client.name,
          searchText: [client.document, client.phone, client.email]
            .filter(Boolean)
            .join(' '),
        })),
    [activeBranchId, clients],
  )

  const fiscalServiceOptions = useMemo(
    () =>
      fiscalServices
        .filter(
          (service) =>
            service.active && service.branchId === activeBranchId,
        )
        .map((service) => ({
          value: service.id,
          label: service.name,
          searchText: [
            service.nationalTaxCode,
            service.municipalTaxCode,
            service.nbsCode,
          ]
            .filter(Boolean)
            .join(' '),
        })),
    [activeBranchId, fiscalServices],
  )

  const loadContracts = useCallback(async () => {
    const requestId = ++requestIdRef.current
    setLoading(true)
    setError('')

    const query = new URLSearchParams({
      page: String(page + 1),
      limit: String(rowsPerPage),
    })

    if (search) {
      query.set('search', search)
    }

    if (status !== 'ALL') {
      query.set('status', status)
    }

    try {
      const result = await apiGet<ApiResult<ServiceContractPage>>(
        `/service-contracts?${query.toString()}`,
      )

      if (requestId === requestIdRef.current) {
        setContractsPage(result.data)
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
  }, [page, rowsPerPage, search, status])

  const refreshContract = useCallback(
    async (contractId: string) => {
      const result = await apiGet<ApiResult<ServiceContract>>(
        `/service-contracts/${contractId}`,
      )
      setSelectedContract((current) =>
        current?.id === contractId ? result.data : current,
      )
      setFinancialContract((current) =>
        current?.id === contractId ? result.data : current,
      )
      setAttachmentContract((current) =>
        current?.id === contractId ? result.data : current,
      )
      await loadContracts()
    },
    [loadContracts],
  )

  useEffect(() => {
    setPage(0)
    setSelectedContract(undefined)
    setFinancialContract(undefined)
    setAttachmentContract(undefined)
  }, [activeBranchId])

  useEffect(() => {
    void loadContracts()
  }, [activeBranchId, loadContracts])

  function openCreateForm() {
    setEditingContract(undefined)
    setForm(emptyForm())
    setError('')
    setSuccess('')
    setFormOpen(true)
  }

  function openEditForm(contract: ServiceContract) {
    setEditingContract(contract)
    setForm(formFromContract(contract))
    setError('')
    setSuccess('')
    setFormOpen(true)
  }

  function closeForm() {
    if (!saving) {
      setFormOpen(false)
    }
  }

  function submitSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setPage(0)
    setSearch(searchDraft.trim())
  }

  async function saveContract(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')
    setSuccess('')

    const valueInput =
      form.valueCalculationMode === 'MONTHLY'
        ? parseMoney(form.monthlyValue)
        : parseMoney(form.totalValue)

    if (!form.clientId) {
      setError('Selecione o cliente do contrato.')
      return
    }

    if (!Number.isFinite(valueInput) || valueInput <= 0) {
      setError(
        form.valueCalculationMode === 'MONTHLY'
          ? 'Informe um valor mensal maior que zero.'
          : 'Informe um valor total maior que zero.',
      )
      return
    }

    if (form.endDate < form.startDate) {
      setError('A data final deve ser igual ou posterior à data inicial.')
      return
    }

    const input: ServiceContractInput = {
      clientId: form.clientId,
      fiscalServiceId: form.fiscalServiceId || null,
      name: form.name.trim(),
      contractNumber: form.contractNumber.trim() || null,
      valueCalculationMode: form.valueCalculationMode,
      totalValue:
        form.valueCalculationMode === 'TOTAL' ? valueInput : undefined,
      monthlyValue:
        form.valueCalculationMode === 'MONTHLY' ? valueInput : null,
      startDate: form.startDate,
      endDate: form.endDate,
      status: form.status,
      notes: form.notes.trim() || null,
    }

    setSaving(true)

    try {
      const result = editingContract
        ? await apiPut<ApiResult<ServiceContract>>(
            `/service-contracts/${editingContract.id}`,
            input,
          )
        : await apiPost<ApiResult<ServiceContract>>(
            '/service-contracts',
            input,
          )

      setSelectedContract((current) =>
        current?.id === result.data.id ? result.data : current,
      )
      setFormOpen(false)
      setSuccess(
        editingContract
          ? 'Contrato atualizado com sucesso.'
          : 'Contrato cadastrado com sucesso.',
      )
      await loadContracts()
    } catch (saveError) {
      setError(errorMessage(saveError))
    } finally {
      setSaving(false)
    }
  }

  if (financialContract) {
    return (
      <ServiceContractFinancialPage
        contract={financialContract}
        onBack={() => setFinancialContract(undefined)}
        onChanged={refreshContract}
      />
    )
  }

  return (
    <section className='grid gap-5'>
      {error && !formOpen ? <Alert severity='error'>{error}</Alert> : null}
      {success ? (
        <Alert severity='success' onClose={() => setSuccess('')}>
          {success}
        </Alert>
      ) : null}

      <PagePanel wide>
        <PageHeader
          actions={
            <PrimaryButton icon={<Plus size={17} />} onClick={openCreateForm}>
              Novo contrato
            </PrimaryButton>
          }
          description='Cadastre valores, clientes e vigência dos serviços realizados pela filial.'
          title='Contratos de serviço'
        />

        <form
          className='grid gap-3 md:grid-cols-[minmax(0,1fr)_220px_auto]'
          onSubmit={submitSearch}>
          <TextField
            label='Pesquisar contrato ou cliente'
            placeholder='Nome, número, cliente ou CPF/CNPJ'
            size='small'
            value={searchDraft}
            onChange={(event) => setSearchDraft(event.target.value)}
          />
          <TextField
            label='Status'
            select
            size='small'
            value={status}
            onChange={(event) => {
              setPage(0)
              setStatus(event.target.value as ServiceContractStatus | 'ALL')
            }}>
            {statusOptions.map((option) => (
              <MenuItem key={option.value} value={option.value}>
                {option.label}
              </MenuItem>
            ))}
          </TextField>
          <SecondaryButton icon={<Search size={17} />} type='submit'>
            Pesquisar
          </SecondaryButton>
        </form>

        <ResponsiveTable
          columns={[
            {
              header: 'Contrato',
              render: (contract) => (
                <div className='grid gap-1'>
                  <strong>{contract.name}</strong>
                  <span className='text-xs text-[#5f665f]'>
                    {contract.contractNumber
                      ? `Nº ${contract.contractNumber}`
                      : 'Sem número informado'}
                  </span>
                </div>
              ),
            },
            {
              header: 'Cliente',
              render: (contract) => (
                <div className='grid gap-1'>
                  <span>{contract.clientName}</span>
                  {contract.clientDocument ? (
                    <span className='text-xs text-[#5f665f]'>
                      {formatDocument(contract.clientDocument)}
                    </span>
                  ) : null}
                </div>
              ),
            },
            {
              header: 'Vigência',
              render: (contract) =>
                `${formatDateOnly(contract.startDate)} a ${formatDateOnly(contract.endDate)}`,
            },
            {
              align: 'right',
              header: 'Valor do contrato',
              render: (contract) => (
                <div className='grid gap-1'>
                  <strong>{formatCurrency(contract.adjustedTotalValue)}</strong>
                  {contract.hasPeriodAdjustments ? <span className='text-xs text-[#5f665f]'>Ajustado por período · base original {formatCurrency(contract.totalValue)}</span> : null}
                  <span className='text-xs text-[#5f665f]'>
                    {contract.valueCalculationMode === 'MONTHLY'
                      ? 'Mensal informado: '
                      : 'Média estimada: '}
                    {formatCurrency(contract.averageMonthlyValue)}/mês ·{' '}
                    {formatDurationMonths(contract.durationMonths)} meses
                  </span>
                </div>
              ),
            },
            {
              align: 'right',
              header: 'Gastos / saldo',
              render: (contract) => (
                <div className='grid gap-1'>
                  <span>{formatCurrency(contract.recordedExpenseTotal)}</span>
                  <strong
                    className={
                      Number(contract.remainingValue) < 0
                        ? 'text-[#b42318]'
                        : 'text-[#203466]'
                    }>
                    {formatCurrency(contract.remainingValue)}
                  </strong>
                </div>
              ),
            },
            {
              header: 'Status',
              render: (contract) => <ContractStatus contract={contract} />,
            },
            {
              header: 'Ações',
              render: (contract) => (
                <div
                  className='flex justify-end'
                  onClick={(event) => event.stopPropagation()}>
                  <TableActionsMenu
                    actions={[
                      {
                        icon: <Eye size={15} />,
                        label: 'Ver detalhes',
                        onSelect: () => setSelectedContract(contract),
                      },
                      {
                        icon: <BarChart3 size={15} />,
                        label: 'Abrir painel financeiro',
                        onSelect: () => setFinancialContract(contract),
                      },
                      {
                        icon: <FileText size={15} />,
                        label: 'Arquivo do contrato',
                        onSelect: () => setAttachmentContract(contract),
                      },
                      {
                        icon: <FilePenLine size={15} />,
                        label: 'Editar contrato',
                        onSelect: () => openEditForm(contract),
                      },
                    ]}
                  />
                </div>
              ),
            },
          ]}
          emptyMessage='Nenhum contrato encontrado para os filtros informados.'
          getRowId={(contract) => contract.id}
          items={contractsPage.items}
          loading={loading}
          loadingLabel='Carregando contratos de serviço'
          onRowClick={setSelectedContract}
          pagination={{
            count: contractsPage.total,
            page,
            rowsPerPage,
            onPageChange: setPage,
            onRowsPerPageChange: (nextRowsPerPage) => {
              setPage(0)
              setRowsPerPage(nextRowsPerPage)
            },
          }}
        />
      </PagePanel>

      <ServiceContractFormDialog
        clientOptions={clientOptions}
        editingContract={editingContract}
        error={formOpen ? error : ''}
        fiscalServiceOptions={fiscalServiceOptions}
        form={form}
        open={formOpen}
        saving={saving}
        onChange={setForm}
        onClose={closeForm}
        onSubmit={saveContract}
      />
      <ServiceContractDrawer
        canViewFiscalDocuments={canViewFiscalDocuments}
        contract={selectedContract}
        onClose={() => setSelectedContract(undefined)}
        onEdit={openEditForm}
        onOpenAttachment={(contract) => {
          setSelectedContract(undefined)
          setAttachmentContract(contract)
        }}
        onOpenFinancial={(contract) => {
          setSelectedContract(undefined)
          setFinancialContract(contract)
        }}
      />
      <ServiceContractAttachmentDialog
        contract={attachmentContract}
        onChanged={refreshContract}
        onClose={() => setAttachmentContract(undefined)}
      />
    </section>
  )
}

function ServiceContractFormDialog({
  clientOptions,
  editingContract,
  error,
  fiscalServiceOptions,
  form,
  open,
  saving,
  onChange,
  onClose,
  onSubmit,
}: {
  clientOptions: Array<{ value: string; label: string; searchText: string }>
  editingContract?: ServiceContract
  error: string
  fiscalServiceOptions: Array<{
    value: string
    label: string
    searchText: string
  }>
  form: ServiceContractForm
  open: boolean
  saving: boolean
  onChange: (form: ServiceContractForm) => void
  onClose: () => void
  onSubmit: (event: FormEvent<HTMLFormElement>) => void
}) {
  const valueReference = calculateContractValueReference(form)

  function change<Key extends keyof ServiceContractForm>(
    key: Key,
    value: ServiceContractForm[Key],
  ) {
    onChange({ ...form, [key]: value })
  }

  return (
    <Dialog fullWidth maxWidth='md' open={open} onClose={onClose}>
      <form onSubmit={onSubmit}>
        <DialogTitle>
          {editingContract ? 'Editar contrato de serviço' : 'Novo contrato de serviço'}
        </DialogTitle>
        <DialogContent dividers>
          <div className='grid gap-4 pt-1'>
            {error ? <Alert severity='error'>{error}</Alert> : null}
            <SearchableSelectField
              label='Cliente'
              noOptionsText='Nenhum cliente ativo encontrado nesta filial'
              options={clientOptions}
              placeholder='Pesquise por nome ou CPF/CNPJ'
              required
              value={form.clientId}
              onChange={(value) => change('clientId', value)}
            />
            <SearchableSelectField
              label='Serviço fiscal relacionado (opcional)'
              noOptionsText='Nenhum serviço fiscal ativo encontrado'
              options={fiscalServiceOptions}
              placeholder='Pesquise um serviço cadastrado'
              value={form.fiscalServiceId}
              onChange={(value) => change('fiscalServiceId', value)}
            />
            <div className='grid gap-4 sm:grid-cols-2'>
              <TextField
                label='Nome do contrato'
                required
                slotProps={{ htmlInput: { maxLength: 160 } }}
                value={form.name}
                onChange={(event) => change('name', event.target.value)}
              />
              <TextField
                helperText='Opcional, mas não pode se repetir nesta filial.'
                label='Número do contrato'
                slotProps={{ htmlInput: { maxLength: 80 } }}
                value={form.contractNumber}
                onChange={(event) => change('contractNumber', event.target.value)}
              />
              <TextField
                helperText='Escolha qual valor será usado como base do cálculo.'
                disabled={editingContract?.hasPeriodAdjustments}
                label='Forma de informar o valor'
                select
                value={form.valueCalculationMode}
                onChange={(event) =>
                  change(
                    'valueCalculationMode',
                    event.target.value as ServiceContractValueCalculationMode,
                  )
                }>
                <MenuItem value='TOTAL'>Informar valor total</MenuItem>
                <MenuItem value='MONTHLY'>Informar valor mensal</MenuItem>
              </TextField>
              <TextField
                label='Status'
                select
                value={form.status}
                onChange={(event) =>
                  change('status', event.target.value as ServiceContractStatus)
                }>
                {statusOptions.slice(1).map((option) => (
                  <MenuItem key={option.value} value={option.value}>
                    {option.label}
                  </MenuItem>
                ))}
              </TextField>
              <TextField
                label='Data inicial'
                disabled={editingContract?.hasPeriodAdjustments}
                required
                slotProps={{ inputLabel: { shrink: true } }}
                type='date'
                value={form.startDate}
                onChange={(event) => change('startDate', event.target.value)}
              />
              <TextField
                label='Data final'
                disabled={editingContract?.hasPeriodAdjustments}
                required
                slotProps={{ inputLabel: { shrink: true } }}
                type='date'
                value={form.endDate}
                onChange={(event) => change('endDate', event.target.value)}
              />
              <TextField
                disabled={editingContract?.hasPeriodAdjustments}
                helperText={
                  form.valueCalculationMode === 'MONTHLY'
                    ? 'O total será recalculado quando o período mudar.'
                    : 'A referência mensal será calculada automaticamente.'
                }
                label={
                  form.valueCalculationMode === 'MONTHLY'
                    ? 'Valor mensal do contrato'
                    : 'Valor total do contrato'
                }
                placeholder='0,00'
                required
                slotProps={{ htmlInput: { inputMode: 'decimal' } }}
                value={
                  form.valueCalculationMode === 'MONTHLY'
                    ? form.monthlyValue
                    : form.totalValue
                }
                onChange={(event) =>
                  change(
                    form.valueCalculationMode === 'MONTHLY'
                      ? 'monthlyValue'
                      : 'totalValue',
                    event.target.value,
                  )
                }
              />
            </div>
            {editingContract?.hasPeriodAdjustments ? <Alert severity='info'>Este contrato tem valores ajustados por mês. Para alterar a previsão, use Valores por período no painel financeiro. A base original e a vigência ficam preservadas.</Alert> : null}
            {valueReference ? (
              <div className='rounded-lg border border-[#dbe3df] bg-[#f7f9f8] px-4 py-3 text-sm text-[#2c281e]'>
                <strong className='block text-[#203466]'>
                  {form.valueCalculationMode === 'MONTHLY'
                    ? `Valor total calculado: ${formatCurrency(valueReference.totalValue)}`
                    : `Referência mensal: ${formatCurrency(valueReference.monthlyValue)}/mês`}
                </strong>
                <span className='text-xs text-[#5f665f]'>
                  Cálculo para aproximadamente{' '}
                  {formatDurationMonths(valueReference.months)} meses. Esta
                  referência não cria parcelas nem vencimentos.
                </span>
              </div>
            ) : null}
            <TextField
              label='Observações internas'
              minRows={3}
              multiline
              slotProps={{ htmlInput: { maxLength: 4000 } }}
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
            {saving ? 'Salvando…' : 'Salvar contrato'}
          </PrimaryButton>
        </DialogActions>
      </form>
    </Dialog>
  )
}

function ServiceContractDrawer({
  canViewFiscalDocuments,
  contract,
  onClose,
  onEdit,
  onOpenAttachment,
  onOpenFinancial,
}: {
  canViewFiscalDocuments: boolean
  contract?: ServiceContract
  onClose: () => void
  onEdit: (contract: ServiceContract) => void
  onOpenAttachment: (contract: ServiceContract) => void
  onOpenFinancial: (contract: ServiceContract) => void
}) {
  return (
    <Drawer
      anchor='right'
      open={Boolean(contract)}
      onClose={onClose}
      slotProps={{
        paper: {
          sx: { maxWidth: '100%', width: { xs: '100%', sm: 480 } },
        },
      }}>
      {contract ? (
        <Box className='grid min-h-full grid-rows-[auto_1fr_auto] bg-white'>
          <div className='sticky top-0 z-10 flex items-start justify-between gap-3 border-b border-[#e4e9e5] bg-white px-5 py-4'>
            <button
              aria-label='Fechar detalhes'
              className='rounded-lg border border-[#cfd8d5] p-1.5 text-[#5f665f] hover:bg-[#f3f5f4]'
              type='button'
              onClick={onClose}>
              <X size={16} />
            </button>
            <div className='grid justify-items-end gap-1 text-right'>
              <div className='flex flex-wrap items-center justify-end gap-2'>
                <ContractStatus contract={contract} />
                <strong className='text-[#203466]'>{contract.name}</strong>
              </div>
              <InlineNote>
                {contract.contractNumber
                  ? `Contrato nº ${contract.contractNumber}`
                  : 'Sem número informado'}
              </InlineNote>
            </div>
          </div>
          <div className='divide-y divide-[#eef1ee] overflow-auto text-left'>
            <DrawerSection icon={<User size={15} />} title='Cliente'>
              <strong>{contract.clientName}</strong>
              <InlineNote>
                {contract.clientDocument
                  ? formatDocument(contract.clientDocument)
                  : 'Sem CPF/CNPJ informado'}
              </InlineNote>
            </DrawerSection>
            <DrawerSection icon={<CalendarDays size={15} />} title='Vigência'>
              <strong>
                {formatDateOnly(contract.startDate)} a{' '}
                {formatDateOnly(contract.endDate)}
              </strong>
            </DrawerSection>
            <DrawerSection icon={<CircleDollarSign size={15} />} title='Valor'>
              <strong>{formatCurrency(contract.adjustedTotalValue)}</strong>
              {contract.hasPeriodAdjustments ? <InlineNote>Ajustado por período · base original {formatCurrency(contract.totalValue)}</InlineNote> : null}
              <InlineNote>
                {contract.valueCalculationMode === 'MONTHLY'
                  ? 'Valor mensal informado de '
                  : 'Média estimada de '}
                {formatCurrency(contract.averageMonthlyValue)}/mês por{' '}
                aproximadamente {formatDurationMonths(contract.durationMonths)} meses.
              </InlineNote>
            </DrawerSection>
            <DrawerSection
              icon={<BriefcaseBusiness size={15} />}
              title='Serviço relacionado'>
              <strong>{contract.fiscalServiceName ?? 'Não vinculado'}</strong>
            </DrawerSection>
            <DrawerSection icon={<FileText size={15} />} title='Arquivo do contrato'>
              {contract.attachmentFileName ? (
                <div className='grid gap-2'>
                  <strong className='break-all'>{contract.attachmentFileName}</strong>
                  <InlineNote>
                    {formatFileSize(contract.attachmentSize)}
                    {contract.attachmentUploadedByUserName
                      ? ` · enviado por ${contract.attachmentUploadedByUserName}`
                      : ''}
                  </InlineNote>
                </div>
              ) : (
                <InlineNote>Nenhum PDF anexado a este contrato.</InlineNote>
              )}
              <SecondaryButton
                fullWidth
                icon={<FileText size={16} />}
                type='button'
                onClick={() => onOpenAttachment(contract)}>
                {contract.attachmentFileName
                  ? 'Visualizar e gerenciar arquivo'
                  : 'Anexar arquivo'}
              </SecondaryButton>
            </DrawerSection>
            {canViewFiscalDocuments ? (
              <DrawerSection icon={<FileText size={15} />} title='NFS-e vinculadas'>
                <ServiceContractFiscalDocuments contractId={contract.id} />
              </DrawerSection>
            ) : null}
            <DrawerSection icon={<FilePenLine size={15} />} title='Observações'>
              <span>{contract.notes ?? 'Nenhuma observação informada.'}</span>
            </DrawerSection>
            <DrawerSection icon={<User size={15} />} title='Responsável pelo cadastro'>
              <strong>{contract.createdByUserName}</strong>
            </DrawerSection>
            <DrawerSection icon={<CircleDollarSign size={15} />} title='Gestão financeira'>
              <div className='grid grid-cols-2 gap-2'>
                <FinancialSummary
                  label='Gastos pagos'
                  value={formatCurrency(contract.recordedExpenseTotal)}
                />
                <FinancialSummary
                  label='Saldo atual'
                  negative={Number(contract.remainingValue) < 0}
                  value={formatCurrency(contract.remainingValue)}
                />
              </div>
              <PrimaryButton
                fullWidth
                icon={<BarChart3 size={17} />}
                onClick={() => onOpenFinancial(contract)}>
                Abrir painel financeiro
              </PrimaryButton>
            </DrawerSection>
          </div>
          <div className='border-t border-[#e4e9e5] bg-white p-4'>
            <PrimaryButton
              fullWidth
              icon={<FilePenLine size={17} />}
              onClick={() => onEdit(contract)}>
              Editar contrato
            </PrimaryButton>
          </div>
        </Box>
      ) : null}
    </Drawer>
  )
}

function ServiceContractFinancialPage({
  contract,
  onBack,
  onChanged,
}: {
  contract: ServiceContract
  onBack: () => void
  onChanged: (contractId: string) => Promise<void>
}) {
  return (
    <section className='grid gap-5'>
      <PagePanel wide>
        <PageHeader
          actions={
            <SecondaryButton
              icon={<ArrowLeft size={16} />}
              type='button'
              onClick={onBack}>
              Voltar aos contratos
            </SecondaryButton>
          }
          description={`${contract.clientName} · ${formatDateOnly(contract.startDate)} a ${formatDateOnly(contract.endDate)}`}
          icon={<BarChart3 size={18} />}
          title={`Painel financeiro — ${contract.name}`}
        />
        <ServiceContractExpenses contract={contract} onChanged={onChanged} />
      </PagePanel>
    </section>
  )
}

function FinancialSummary({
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

function ServiceContractFiscalDocuments({ contractId }: { contractId: string }) {
  const [documents, setDocuments] = useState<ServiceFiscalDocument[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    const query = new URLSearchParams({
      serviceContractId: contractId,
      limit: '100',
      offset: '0',
    })

    setLoading(true)
    setError('')
    apiGet<ApiResult<PaginatedServiceFiscalDocuments>>(
      `/service-fiscal-documents?${query.toString()}`,
    )
      .then((result) => {
        if (active) {
          setDocuments(result.data.items)
        }
      })
      .catch((loadError: unknown) => {
        if (active) {
          setError(errorMessage(loadError))
        }
      })
      .finally(() => {
        if (active) {
          setLoading(false)
        }
      })

    return () => {
      active = false
    }
  }, [contractId])

  if (loading) {
    return <InlineNote>Carregando notas de serviço…</InlineNote>
  }

  if (error) {
    return <Alert severity='warning'>{error}</Alert>
  }

  if (documents.length === 0) {
    return <InlineNote>Nenhuma NFS-e vinculada a este contrato.</InlineNote>
  }

  return (
    <div className='grid gap-2'>
      {documents.map((document) => (
        <div
          className='grid gap-2 rounded-lg border border-[#e4e9e5] bg-[#fbfcfb] p-3'
          key={document.id}>
          <div className='flex flex-wrap items-center justify-between gap-2'>
            <strong>
              {document.nfseNumber
                ? `NFS-e ${document.nfseNumber}`
                : `DPS ${document.dpsNumber}`}
            </strong>
            <StatusChip
              label={serviceFiscalStatusPresentation(document.status).label}
              tone={serviceFiscalStatusPresentation(document.status).tone}
            />
          </div>
          <InlineNote>
            {document.fiscalServiceName} ·{' '}
            {new Date(document.issuedAt).toLocaleDateString('pt-BR')}
          </InlineNote>
          {document.pdfUrl || document.xmlUrl ? (
            <div className='flex flex-wrap gap-2'>
              {document.pdfUrl ? (
                <SecondaryButton
                  icon={<Download size={15} />}
                  type='button'
                  onClick={() => openExternalFiscalFile(document.pdfUrl)}>
                  DANFSe
                </SecondaryButton>
              ) : null}
              {document.xmlUrl ? (
                <SecondaryButton
                  icon={<Download size={15} />}
                  type='button'
                  onClick={() => openExternalFiscalFile(document.xmlUrl)}>
                  XML
                </SecondaryButton>
              ) : null}
            </div>
          ) : null}
        </div>
      ))}
    </div>
  )
}

function DrawerSection({
  children,
  icon,
  title,
}: {
  children: ReactNode
  icon: ReactNode
  title: string
}) {
  return (
    <section className='grid gap-3 px-5 py-4'>
      <div className='flex items-center gap-2 text-xs font-bold uppercase text-[#5f665f]'>
        {icon}
        {title}
      </div>
      <div className='grid gap-1 text-sm text-[#2c281e]'>{children}</div>
    </section>
  )
}

function ServiceContractAttachmentDialog({
  contract,
  onChanged,
  onClose,
}: {
  contract?: ServiceContract
  onChanged: (contractId: string) => Promise<void>
  onClose: () => void
}) {
  return (
    <Dialog
      fullWidth
      maxWidth='lg'
      open={Boolean(contract)}
      onClose={onClose}>
      {contract ? (
        <>
          <DialogTitle>Arquivo do contrato — {contract.name}</DialogTitle>
          <DialogContent dividers>
            <div className='grid gap-5'>
              <ServiceContractAttachment
                contract={contract}
                onChanged={onChanged}
              />
              {contract.attachmentFileName ? (
                <ServiceContractPdfPreview contract={contract} />
              ) : (
                <div className='grid min-h-56 place-items-center rounded-xl border border-dashed border-[#cfd8d5] bg-[#f8faf9] p-6 text-center'>
                  <div className='grid max-w-md gap-2'>
                    <FileText className='mx-auto text-[#5f665f]' size={32} />
                    <strong>Nenhum contrato anexado</strong>
                    <InlineNote>
                      Selecione um PDF para visualizá-lo dentro do sistema.
                    </InlineNote>
                  </div>
                </div>
              )}
            </div>
          </DialogContent>
          <DialogActions sx={{ px: 3, py: 2 }}>
            <SecondaryButton type='button' onClick={onClose}>
              Fechar
            </SecondaryButton>
          </DialogActions>
        </>
      ) : null}
    </Dialog>
  )
}

function ServiceContractPdfPreview({
  contract,
}: {
  contract: ServiceContract
}) {
  const [fileUrl, setFileUrl] = useState<string>()
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    let currentUrl: string | undefined

    setFileUrl(undefined)
    setLoading(true)
    setError('')

    apiGetFile(`/service-contracts/${contract.id}/attachment`)
      .then((file) => {
        currentUrl = URL.createObjectURL(file)

        if (active) {
          setFileUrl(currentUrl)
        } else {
          URL.revokeObjectURL(currentUrl)
          currentUrl = undefined
        }
      })
      .catch((loadError: unknown) => {
        if (active) {
          setError(errorMessage(loadError))
        }
      })
      .finally(() => {
        if (active) {
          setLoading(false)
        }
      })

    return () => {
      active = false

      if (currentUrl) {
        URL.revokeObjectURL(currentUrl)
      }
    }
  }, [
    contract.attachmentFileName,
    contract.attachmentSize,
    contract.attachmentUploadedAt,
    contract.id,
  ])

  if (loading) {
    return <Skeleton height='65vh' variant='rounded' />
  }

  if (error) {
    return <Alert severity='error'>{error}</Alert>
  }

  if (!fileUrl) {
    return <Alert severity='warning'>Não foi possível preparar a visualização.</Alert>
  }

  return (
    <div className='overflow-hidden rounded-xl border border-[#dfe5e1] bg-[#f3f5f4]'>
      <iframe
        className='h-[65vh] min-h-[420px] w-full bg-white'
        src={fileUrl}
        title={`Visualização do contrato ${contract.name}`}
      />
    </div>
  )
}

function ServiceContractAttachment({
  contract,
  onChanged,
}: {
  contract: ServiceContract
  onChanged: (contractId: string) => Promise<void>
}) {
  const inputRef = useRef<HTMLInputElement>(null)
  const [pendingAction, setPendingAction] = useState<'upload' | 'download'>()
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  async function selectFile(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    event.target.value = ''

    if (!file) {
      return
    }

    setError('')
    setSuccess('')

    if (file.type && file.type !== 'application/pdf') {
      setError('Selecione um arquivo PDF.')
      return
    }

    if (file.size === 0 || file.size > 10 * 1024 * 1024) {
      setError('O PDF deve ter entre 1 byte e 10 MB.')
      return
    }

    setPendingAction('upload')

    try {
      await apiPutFile<ApiResult<ServiceContract>>(
        `/service-contracts/${contract.id}/attachment?filename=${encodeURIComponent(file.name)}`,
        file,
      )
      setSuccess(
        contract.attachmentFileName
          ? 'Arquivo do contrato substituído.'
          : 'Arquivo do contrato anexado.',
      )
      await onChanged(contract.id)
    } catch (uploadError) {
      setError(errorMessage(uploadError))
    } finally {
      setPendingAction(undefined)
    }
  }

  async function downloadFile() {
    setPendingAction('download')
    setError('')

    try {
      await downloadApiFile(
        `/service-contracts/${contract.id}/attachment`,
        contract.attachmentFileName ?? 'contrato.pdf',
      )
    } catch (downloadError) {
      setError(errorMessage(downloadError))
    } finally {
      setPendingAction(undefined)
    }
  }

  return (
    <div className='grid gap-3'>
      <input
        accept='.pdf,application/pdf'
        aria-label='Selecionar PDF do contrato'
        hidden
        ref={inputRef}
        type='file'
        onChange={selectFile}
      />
      {contract.attachmentFileName ? (
        <div className='grid gap-1 rounded-lg border border-[#e4e9e5] bg-[#fbfcfb] p-3'>
          <strong className='break-all'>{contract.attachmentFileName}</strong>
          <InlineNote>
            {formatFileSize(contract.attachmentSize)}
            {contract.attachmentUploadedByUserName
              ? ` · enviado por ${contract.attachmentUploadedByUserName}`
              : ''}
          </InlineNote>
        </div>
      ) : (
        <InlineNote>Nenhum PDF anexado a este contrato.</InlineNote>
      )}
      {error ? <Alert severity='error'>{error}</Alert> : null}
      {success ? <Alert severity='success'>{success}</Alert> : null}
      <div className='flex flex-wrap gap-2'>
        {contract.attachmentFileName ? (
          <SecondaryButton
            disabled={Boolean(pendingAction)}
            icon={<Download size={16} />}
            type='button'
            onClick={downloadFile}>
            {pendingAction === 'download' ? 'Baixando…' : 'Baixar PDF'}
          </SecondaryButton>
        ) : null}
        <PrimaryButton
          disabled={Boolean(pendingAction)}
          icon={<Upload size={16} />}
          type='button'
          onClick={() => inputRef.current?.click()}>
          {pendingAction === 'upload'
            ? 'Enviando…'
            : contract.attachmentFileName
              ? 'Substituir PDF'
              : 'Anexar PDF'}
        </PrimaryButton>
      </div>
    </div>
  )
}

function ContractStatus({ contract }: { contract: ServiceContract }) {
  const presentation = statusPresentation(contract.status)

  return <StatusChip label={presentation.label} tone={presentation.tone} />
}

function statusPresentation(status: ServiceContractStatus) {
  switch (status) {
    case 'ACTIVE':
      return { label: 'Ativo', tone: 'success' as const }
    case 'COMPLETED':
      return { label: 'Concluído', tone: 'success' as const }
    case 'CANCELLED':
      return { label: 'Cancelado', tone: 'error' as const }
    default:
      return { label: 'Rascunho', tone: 'neutral' as const }
  }
}

function serviceFiscalStatusPresentation(
  status: ServiceFiscalDocument['status'],
) {
  switch (status) {
    case 'AUTHORIZED':
      return { label: 'Autorizada', tone: 'success' as const }
    case 'REJECTED':
      return { label: 'Rejeitada', tone: 'error' as const }
    case 'CANCELLED':
      return { label: 'Cancelada', tone: 'neutral' as const }
    default:
      return { label: 'Processando', tone: 'warning' as const }
  }
}

function openExternalFiscalFile(url: string | null) {
  if (!url) {
    return
  }

  try {
    const resolved = new URL(url, window.location.origin)

    if (resolved.protocol === 'http:' || resolved.protocol === 'https:') {
      window.open(resolved.toString(), '_blank', 'noopener,noreferrer')
    }
  } catch {
    // URL inválida retornada pelo provedor não deve abrir uma nova janela.
  }
}

function emptyForm(): ServiceContractForm {
  const startDate = new Date()
  const endDate = new Date(startDate)
  endDate.setDate(endDate.getDate() + 30)

  return {
    clientId: '',
    fiscalServiceId: '',
    name: '',
    contractNumber: '',
    valueCalculationMode: 'TOTAL',
    totalValue: '',
    monthlyValue: '',
    startDate: localIsoDate(startDate),
    endDate: localIsoDate(endDate),
    status: 'DRAFT',
    notes: '',
  }
}

function formFromContract(contract: ServiceContract): ServiceContractForm {
  return {
    clientId: contract.clientId,
    fiscalServiceId: contract.fiscalServiceId ?? '',
    name: contract.name,
    contractNumber: contract.contractNumber ?? '',
    valueCalculationMode: contract.valueCalculationMode,
    totalValue: Number(contract.totalValue).toFixed(2).replace('.', ','),
    monthlyValue: Number(
      contract.monthlyValue ?? contract.averageMonthlyValue,
    )
      .toFixed(2)
      .replace('.', ','),
    startDate: contract.startDate.slice(0, 10),
    endDate: contract.endDate.slice(0, 10),
    status: contract.status,
    notes: contract.notes ?? '',
  }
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

function calculateContractValueReference(form: ServiceContractForm) {
  const sourceValue = parseMoney(
    form.valueCalculationMode === 'MONTHLY'
      ? form.monthlyValue
      : form.totalValue,
  )
  const startTime = parseDateOnly(form.startDate)
  const endTime = parseDateOnly(form.endDate)

  if (
    !Number.isFinite(sourceValue) ||
    sourceValue <= 0 ||
    startTime === null ||
    endTime === null ||
    endTime < startTime
  ) {
    return null
  }

  const inclusiveDays = Math.floor((endTime - startTime) / 86_400_000) + 1
  const months = Math.max(
    1,
    Math.round((inclusiveDays / (365.25 / 12)) * 10) / 10,
  )

  return {
    months,
    monthlyValue:
      form.valueCalculationMode === 'MONTHLY'
        ? sourceValue
        : sourceValue / months,
    totalValue:
      form.valueCalculationMode === 'MONTHLY'
        ? Math.round((sourceValue * months + Number.EPSILON) * 100) / 100
        : sourceValue,
  }
}

function parseDateOnly(value: string) {
  const [year, month, day] = value.split('-').map(Number)

  if (!year || !month || !day) {
    return null
  }

  const time = Date.UTC(year, month - 1, day)
  const parsed = new Date(time)

  return parsed.getUTCFullYear() === year &&
    parsed.getUTCMonth() === month - 1 &&
    parsed.getUTCDate() === day
    ? time
    : null
}

function formatDurationMonths(value: number) {
  return value.toLocaleString('pt-BR', { maximumFractionDigits: 1 })
}

function formatFileSize(value: number | null) {
  if (!value) {
    return 'Tamanho não informado'
  }

  return value >= 1024 * 1024
    ? `${(value / (1024 * 1024)).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} MB`
    : `${Math.ceil(value / 1024).toLocaleString('pt-BR')} KB`
}

function formatDocument(value: string) {
  const digits = value.replace(/\D/g, '')

  if (digits.length === 14) {
    return digits.replace(
      /^(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})$/,
      '$1.$2.$3/$4-$5',
    )
  }

  if (digits.length === 11) {
    return digits.replace(/^(\d{3})(\d{3})(\d{3})(\d{2})$/, '$1.$2.$3-$4')
  }

  return value
}

function errorMessage(error: unknown) {
  return error instanceof Error
    ? error.message
    : 'Não foi possível concluir a operação.'
}
