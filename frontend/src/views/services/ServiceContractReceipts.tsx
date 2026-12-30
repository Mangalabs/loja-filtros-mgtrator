import Alert from '@mui/material/Alert'
import Dialog from '@mui/material/Dialog'
import DialogActions from '@mui/material/DialogActions'
import DialogContent from '@mui/material/DialogContent'
import DialogTitle from '@mui/material/DialogTitle'
import Skeleton from '@mui/material/Skeleton'
import TablePagination from '@mui/material/TablePagination'
import TextField from '@mui/material/TextField'
import { Download, Eye, FilePenLine, Paperclip, Plus, Upload } from 'lucide-react'
import {
  type FormEvent,
  useCallback,
  useEffect,
  useRef,
  useState,
} from 'react'
import {
  apiGet,
  apiGetFile,
  apiPost,
  apiPostFile,
  apiPut,
  downloadApiFile,
  type ApiResult,
  type ServiceContractReceipt,
  type ServiceContractReceiptAttachment,
  type ServiceContractReceiptInput,
  type ServiceContractReceiptPage,
} from '../../api'
import { InlineNote } from '../../components/layout'
import {
  PrimaryButton,
  SecondaryButton,
  TableActionsMenu,
} from '../../components/ui'
import { formatCurrency } from '../../utils/format'

type ReceiptForm = {
  description: string
  amount: string
  receivedDate: string
  notes: string
}

const emptyReceiptPage: ServiceContractReceiptPage = {
  items: [],
  total: 0,
  page: 1,
  limit: 10,
  totalPages: 1,
}

export function ServiceContractReceipts({
  contractId,
  onChanged,
}: {
  contractId: string
  onChanged: () => Promise<void>
}) {
  const [receiptsPage, setReceiptsPage] = useState(emptyReceiptPage)
  const [page, setPage] = useState(0)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [formOpen, setFormOpen] = useState(false)
  const [editingReceipt, setEditingReceipt] =
    useState<ServiceContractReceipt>()
  const [attachmentsReceipt, setAttachmentsReceipt] =
    useState<ServiceContractReceipt>()
  const [form, setForm] = useState<ReceiptForm>(() => emptyReceiptForm())
  const requestIdRef = useRef(0)

  const loadReceipts = useCallback(async () => {
    const requestId = ++requestIdRef.current
    setLoading(true)
    setError('')

    try {
      const result = await apiGet<ApiResult<ServiceContractReceiptPage>>(
        `/service-contracts/${contractId}/receipts?page=${page + 1}&limit=10`,
      )

      if (requestId === requestIdRef.current) {
        setReceiptsPage(result.data)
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
  }, [contractId, page])

  useEffect(() => {
    setPage(0)
    setError('')
    setSuccess('')
  }, [contractId])

  useEffect(() => {
    void loadReceipts()
  }, [loadReceipts])

  function openCreateForm() {
    setEditingReceipt(undefined)
    setForm(emptyReceiptForm())
    setError('')
    setSuccess('')
    setFormOpen(true)
  }

  function openEditForm(receipt: ServiceContractReceipt) {
    setEditingReceipt(receipt)
    setForm(formFromReceipt(receipt))
    setError('')
    setSuccess('')
    setFormOpen(true)
  }

  function closeForm() {
    if (!saving) {
      setFormOpen(false)
    }
  }

  async function saveReceipt(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const attachAfterSave =
      (event.nativeEvent as SubmitEvent).submitter?.getAttribute('value') === 'attachments'
    setError('')
    setSuccess('')
    const amount = parseMoney(form.amount)

    if (!Number.isFinite(amount) || amount <= 0) {
      setError('Informe um valor recebido maior que zero.')
      return
    }

    const input: ServiceContractReceiptInput = {
      description: form.description.trim(),
      amount,
      receivedDate: form.receivedDate,
      notes: form.notes.trim() || null,
    }
    setSaving(true)

    try {
      const wasEditing = Boolean(editingReceipt)

      const saved = editingReceipt
        ? await apiPut<ApiResult<ServiceContractReceipt>>(
            `/service-contracts/${contractId}/receipts/${editingReceipt.id}`,
            input,
          )
        : await apiPost<ApiResult<ServiceContractReceipt>>(
            `/service-contracts/${contractId}/receipts`,
            input,
          )

      setFormOpen(false)
      if (attachAfterSave) setAttachmentsReceipt(saved.data)
      setSuccess(
        wasEditing
          ? 'Recebimento atualizado com sucesso.'
          : 'Recebimento registrado com sucesso.',
      )
      const refreshCurrentPage = wasEditing || page === 0

      if (!wasEditing) {
        setPage(0)
      }

      await Promise.all([
        refreshCurrentPage ? loadReceipts() : Promise.resolve(),
        onChanged(),
      ])
    } catch (saveError) {
      setError(errorMessage(saveError))
    } finally {
      setSaving(false)
    }
  }

  return (
    <section className='grid gap-3 rounded-lg border border-[#dfe5e1] bg-white p-4'>
      <div className='flex flex-wrap items-start justify-between gap-3'>
        <div>
          <strong className='block text-sm text-[#2c281e]'>Recebimentos do contrato</strong>
          <InlineNote>
            Registre somente valores efetivamente recebidos do cliente.
          </InlineNote>
        </div>
        <PrimaryButton icon={<Plus size={16} />} onClick={openCreateForm}>
          Registrar recebimento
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
          {Array.from({ length: 2 }, (_, index) => (
            <Skeleton height={88} key={index} variant='rounded' />
          ))}
        </div>
      ) : receiptsPage.items.length > 0 ? (
        <div className='grid gap-2'>
          {receiptsPage.items.map((receipt) => (
            <div
              className='grid gap-2 rounded-lg border border-[#e4e9e5] bg-[#fbfcfb] p-3'
              key={receipt.id}>
              <div className='flex items-start justify-between gap-3'>
                <div className='grid min-w-0 gap-0.5'>
                  <strong className='text-sm text-[#2c281e]'>
                    {receipt.description}
                  </strong>
                  <span className='text-xs text-[#5f665f]'>
                    Recebido em {formatDateOnly(receipt.receivedDate)}
                  </span>
                </div>
                <div className='flex shrink-0 items-center gap-2'>
                  <strong className='text-sm text-[#577049]'>
                    {formatCurrency(receipt.amount)}
                  </strong>
                  <TableActionsMenu
                    actions={[
                      {
                        icon: <FilePenLine size={15} />,
                        label: 'Editar recebimento',
                        onSelect: () => openEditForm(receipt),
                      },
                      {
                        icon: <Paperclip size={15} />,
                        label: 'Arquivos do recebimento',
                        onSelect: () => setAttachmentsReceipt(receipt),
                      },
                    ]}
                  />
                </div>
              </div>
              {receipt.notes ? (
                <span className='text-sm text-[#5f665f]'>{receipt.notes}</span>
              ) : null}
              <div>
                <SecondaryButton icon={<Paperclip size={16} />} onClick={() => setAttachmentsReceipt(receipt)}>
                  Notas fiscais e anexos
                </SecondaryButton>
              </div>
              <span className='text-xs text-[#5f665f]'>
                Registrado por {receipt.createdByUserName}
              </span>
              {receipt.updatedAt !== receipt.createdAt ? (
                <span className='text-xs text-[#5f665f]'>
                  Última alteração por {receipt.updatedByUserName}
                </span>
              ) : null}
            </div>
          ))}
          <TablePagination
            component='div'
            count={receiptsPage.total}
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
          Nenhum recebimento registrado neste contrato.
        </div>
      )}

      <ReceiptFormDialog
        editingReceipt={editingReceipt}
        error={formOpen ? error : ''}
        form={form}
        open={formOpen}
        saving={saving}
        onChange={setForm}
        onClose={closeForm}
        onSubmit={saveReceipt}
      />
      <ReceiptAttachmentsDialog
        contractId={contractId}
        receipt={attachmentsReceipt}
        onClose={() => setAttachmentsReceipt(undefined)}
      />
    </section>
  )
}

function ReceiptAttachmentsDialog({
  contractId,
  receipt,
  onClose,
}: {
  contractId: string
  receipt?: ServiceContractReceipt
  onClose: () => void
}) {
  const [attachments, setAttachments] = useState<
    ServiceContractReceiptAttachment[]
  >([])
  const [loading, setLoading] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [previewUrl, setPreviewUrl] = useState('')
  const [previewName, setPreviewName] = useState('')
  const previewUrlRef = useRef('')
  const inputRef = useRef<HTMLInputElement>(null)
  const requestIdRef = useRef(0)

  const clearPreview = useCallback(() => {
    if (previewUrlRef.current) {
      URL.revokeObjectURL(previewUrlRef.current)
      previewUrlRef.current = ''
    }
    setPreviewUrl('')
    setPreviewName('')
  }, [])

  const loadAttachments = useCallback(async () => {
    if (!receipt) return
    const requestId = ++requestIdRef.current
    setLoading(true)
    setError('')

    try {
      const result = await apiGet<
        ApiResult<ServiceContractReceiptAttachment[]>
      >(
        `/service-contracts/${contractId}/receipts/${receipt.id}/attachments`,
      )
      if (requestId === requestIdRef.current) {
        setAttachments(result.data)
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
  }, [contractId, receipt])

  useEffect(() => {
    requestIdRef.current += 1
    clearPreview()
    setAttachments([])
    setError('')
    setSuccess('')

    if (receipt) {
      void loadAttachments()
    }
  }, [clearPreview, loadAttachments, receipt])

  useEffect(
    () => () => {
      if (previewUrlRef.current) {
        URL.revokeObjectURL(previewUrlRef.current)
      }
    },
    [],
  )

  async function uploadAttachment(file: File) {
    if (!receipt) return
    setError('')
    setSuccess('')
    const extension = file.name.split('.').pop()?.toLowerCase()

    if (extension !== 'pdf' && extension !== 'xml') {
      setError('Selecione um arquivo PDF ou XML.')
      return
    }

    if (file.size === 0 || file.size > 10 * 1024 * 1024) {
      setError('O arquivo deve ter entre 1 byte e 10 MB.')
      return
    }

    const contentType =
      extension === 'pdf' ? 'application/pdf' : 'application/xml'
    setUploading(true)

    try {
      const result = await apiPostFile<
        ApiResult<ServiceContractReceiptAttachment>
      >(
        `/service-contracts/${contractId}/receipts/${receipt.id}/attachments?filename=${encodeURIComponent(file.name)}`,
        file,
        contentType,
      )
      setAttachments((current) => [result.data, ...current])
      setSuccess('Arquivo anexado ao recebimento.')
    } catch (uploadError) {
      setError(errorMessage(uploadError))
    } finally {
      setUploading(false)
    }
  }

  async function previewAttachment(
    attachment: ServiceContractReceiptAttachment,
  ) {
    if (!receipt || attachment.mimeType !== 'application/pdf') return
    setError('')

    try {
      const file = await apiGetFile(attachmentPath(attachment.id))
      clearPreview()
      const url = URL.createObjectURL(file)
      previewUrlRef.current = url
      setPreviewUrl(url)
      setPreviewName(attachment.fileName)
    } catch (previewError) {
      setError(errorMessage(previewError))
    }
  }

  function attachmentPath(attachmentId: string) {
    return `/service-contracts/${contractId}/receipts/${receipt?.id}/attachments/${attachmentId}`
  }

  function closeDialog() {
    if (!uploading) {
      clearPreview()
      onClose()
    }
  }

  return (
    <Dialog fullWidth maxWidth='md' open={Boolean(receipt)} onClose={closeDialog}>
      <DialogTitle>Notas fiscais e anexos do recebimento</DialogTitle>
      <DialogContent dividers>
        <div className='grid gap-4'>
          <div className='flex flex-wrap items-start justify-between gap-3'>
            <div>
              <strong className='block text-sm text-[#2c281e]'>
                {receipt?.description}
              </strong>
              <InlineNote>
                Anexe notas fiscais e comprovantes em PDF ou XML, com até 10 MB
                por arquivo.
              </InlineNote>
            </div>
            <input
              accept='.pdf,.xml,application/pdf,application/xml,text/xml'
              className='hidden'
              ref={inputRef}
              type='file'
              onChange={(event) => {
                const file = event.target.files?.[0]
                event.target.value = ''
                if (file) void uploadAttachment(file)
              }}
            />
            <PrimaryButton
              disabled={uploading}
              icon={<Upload size={16} />}
              type='button'
              onClick={() => inputRef.current?.click()}>
              {uploading ? 'Enviando…' : 'Anexar arquivo'}
            </PrimaryButton>
          </div>

          {error ? <Alert severity='error'>{error}</Alert> : null}
          {success ? (
            <Alert severity='success' onClose={() => setSuccess('')}>
              {success}
            </Alert>
          ) : null}

          {loading ? (
            <div className='grid gap-2'>
              <Skeleton height={66} variant='rounded' />
              <Skeleton height={66} variant='rounded' />
            </div>
          ) : attachments.length > 0 ? (
            <div className='grid gap-2'>
              {attachments.map((attachment) => (
                <div
                  className='flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[#e4e9e5] bg-[#fbfcfb] p-3'
                  key={attachment.id}>
                  <div className='min-w-0'>
                    <strong className='block break-all text-sm text-[#2c281e]'>
                      {attachment.fileName}
                    </strong>
                    <span className='text-xs text-[#5f665f]'>
                      {formatFileSize(attachment.fileSize)} · enviado por{' '}
                      {attachment.uploadedByUserName} em{' '}
                      {formatDateTime(attachment.createdAt)}
                    </span>
                  </div>
                  <TableActionsMenu
                    actions={[
                      ...(attachment.mimeType === 'application/pdf'
                        ? [
                            {
                              icon: <Eye size={15} />,
                              label: 'Visualizar PDF',
                              onSelect: () => void previewAttachment(attachment),
                            },
                          ]
                        : []),
                      {
                        icon: <Download size={15} />,
                        label: 'Baixar arquivo',
                        onSelect: () =>
                          void downloadApiFile(
                            attachmentPath(attachment.id),
                            attachment.fileName,
                          ).catch((downloadError) =>
                            setError(errorMessage(downloadError)),
                          ),
                      },
                    ]}
                  />
                </div>
              ))}
            </div>
          ) : (
            <div className='rounded-lg border border-dashed border-[#cfd8d5] p-4 text-center text-sm text-[#5f665f]'>
              Nenhum arquivo anexado a este recebimento.
            </div>
          )}

          {previewUrl ? (
            <div className='grid gap-2'>
              <div className='flex items-center justify-between gap-2'>
                <strong className='text-sm text-[#2c281e]'>
                  Visualização: {previewName}
                </strong>
                <SecondaryButton type='button' onClick={clearPreview}>
                  Fechar visualização
                </SecondaryButton>
              </div>
              <iframe
                className='h-[520px] w-full rounded-lg border border-[#dfe5e1]'
                src={previewUrl}
                title={`Visualização de ${previewName}`}
              />
            </div>
          ) : null}
        </div>
      </DialogContent>
      <DialogActions sx={{ px: 3, py: 2 }}>
        <SecondaryButton disabled={uploading} type='button' onClick={closeDialog}>
          Fechar
        </SecondaryButton>
      </DialogActions>
    </Dialog>
  )
}

function ReceiptFormDialog({
  editingReceipt,
  error,
  form,
  open,
  saving,
  onChange,
  onClose,
  onSubmit,
}: {
  editingReceipt?: ServiceContractReceipt
  error: string
  form: ReceiptForm
  open: boolean
  saving: boolean
  onChange: (form: ReceiptForm) => void
  onClose: () => void
  onSubmit: (event: FormEvent<HTMLFormElement>) => void
}) {
  function change<Key extends keyof ReceiptForm>(
    key: Key,
    value: ReceiptForm[Key],
  ) {
    onChange({ ...form, [key]: value })
  }

  return (
    <Dialog fullWidth maxWidth='sm' open={open} onClose={onClose}>
      <form onSubmit={onSubmit}>
        <DialogTitle>
          {editingReceipt
            ? 'Editar recebimento do contrato'
            : 'Registrar recebimento do contrato'}
        </DialogTitle>
        <DialogContent dividers>
          <div className='grid gap-4 pt-1'>
            {error ? <Alert severity='error'>{error}</Alert> : null}
            <TextField
              label='Descrição do recebimento'
              placeholder='Ex.: Parcela de janeiro'
              required
              slotProps={{ htmlInput: { maxLength: 160 } }}
              value={form.description}
              onChange={(event) => change('description', event.target.value)}
            />
            <div className='grid gap-4 sm:grid-cols-2'>
              <TextField
                label='Valor recebido'
                placeholder='0,00'
                required
                slotProps={{ htmlInput: { inputMode: 'decimal' } }}
                value={form.amount}
                onChange={(event) => change('amount', event.target.value)}
              />
              <TextField
                label='Data do recebimento'
                required
                slotProps={{ inputLabel: { shrink: true } }}
                type='date'
                value={form.receivedDate}
                onChange={(event) => change('receivedDate', event.target.value)}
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
        <DialogActions sx={{ px: 3, py: 2, flexWrap: 'wrap', gap: 1 }}>
          <SecondaryButton disabled={saving} type='button' onClick={onClose}>
            Cancelar
          </SecondaryButton>
          <SecondaryButton disabled={saving} type='submit' name='nextAction' value='attachments' icon={<Paperclip size={16} />}>
            Salvar e anexar notas
          </SecondaryButton>
          <PrimaryButton disabled={saving} type='submit'>
            {saving ? 'Salvando…' : 'Salvar recebimento'}
          </PrimaryButton>
        </DialogActions>
      </form>
    </Dialog>
  )
}

function emptyReceiptForm(): ReceiptForm {
  return {
    description: '',
    amount: '',
    receivedDate: localIsoDate(new Date()),
    notes: '',
  }
}

function formFromReceipt(receipt: ServiceContractReceipt): ReceiptForm {
  return {
    description: receipt.description,
    amount: Number(receipt.amount).toFixed(2).replace('.', ','),
    receivedDate: receipt.receivedDate.slice(0, 10),
    notes: receipt.notes ?? '',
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

function formatDateTime(value: string) {
  return new Date(value).toLocaleString('pt-BR')
}

function formatFileSize(bytes: number) {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

function parseMoney(value: string) {
  const normalized = value.includes(',')
    ? value.replace(/\./g, '').replace(',', '.')
    : value
  return Number(normalized.trim())
}

function errorMessage(error: unknown) {
  return error instanceof Error
    ? error.message
    : 'Não foi possível concluir a operação.'
}
