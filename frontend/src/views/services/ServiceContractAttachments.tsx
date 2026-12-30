import Alert from '@mui/material/Alert'
import Dialog from '@mui/material/Dialog'
import DialogActions from '@mui/material/DialogActions'
import DialogContent from '@mui/material/DialogContent'
import DialogTitle from '@mui/material/DialogTitle'
import Skeleton from '@mui/material/Skeleton'
import TablePagination from '@mui/material/TablePagination'
import { Download, Eye, Upload } from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'
import {
  apiGet, apiGetFile, apiPostFile, downloadApiFile, type ApiResult,
  type ServiceContract, type ServiceContractAttachment, type ServiceContractAttachmentPage,
} from '../../api'
import { PrimaryButton, SecondaryButton } from '../../components/ui'
import { InlineNote } from '../../components/layout'

export function ServiceContractAttachmentDialog({ contract, onChanged, onClose }: {
  contract?: ServiceContract
  onChanged: (id: string) => Promise<void>
  onClose: () => void
}) {
  const [uploading, setUploading] = useState(false)
  function close() { if (!uploading) onClose() }

  return <Dialog fullWidth maxWidth='lg' open={Boolean(contract)} onClose={close}>
    <DialogTitle>Arquivos do contrato — {contract?.name}</DialogTitle>
    <DialogContent dividers>
      {contract ? <ContractFiles key={contract.id} contractId={contract.id}
        onChanged={onChanged} onUploading={setUploading} /> : null}
    </DialogContent>
    <DialogActions>
      <SecondaryButton disabled={uploading} onClick={close}>Fechar</SecondaryButton>
    </DialogActions>
  </Dialog>
}

function ContractFiles({ contractId, onChanged, onUploading }: {
  contractId: string
  onChanged: (id: string) => Promise<void>
  onUploading: (uploading: boolean) => void
}) {
  const [data, setData] = useState<ServiceContractAttachmentPage>()
  const [page, setPage] = useState(0)
  const [loading, setLoading] = useState(true)
  const [uploading, setUploading] = useState(false)
  const [progress, setProgress] = useState('')
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [selected, setSelected] = useState<ServiceContractAttachment>()
  const inputRef = useRef<HTMLInputElement>(null)
  const loadId = useRef(0)

  const load = useCallback(async () => {
    const id = ++loadId.current
    setLoading(true)
    try {
      const result = await apiGet<ApiResult<ServiceContractAttachmentPage>>(
        `/service-contracts/${contractId}/attachments?page=${page + 1}&limit=10`,
      )
      if (id === loadId.current) setData(result.data)
    } catch (cause) {
      if (id === loadId.current) setError(message(cause))
    } finally {
      if (id === loadId.current) setLoading(false)
    }
  }, [contractId, page])

  useEffect(() => {
    void load()
    return () => { loadId.current += 1 }
  }, [load])

  async function upload(files: File[]) {
    if (!files.length || uploading) return
    setError('')
    setSuccess('')
    setUploading(true)
    onUploading(true)
    const failures: string[] = []
    let saved = 0
    try {
      // Each file is a separate upload; successful files remain saved if another fails.
      for (const [index, file] of files.entries()) {
        setProgress(`Enviando ${index + 1} de ${files.length}…`)
        if (!file.name.toLowerCase().endsWith('.pdf') || (file.type && file.type !== 'application/pdf')) {
          failures.push(`${file.name}: selecione um PDF.`)
          continue
        }
        if (!file.size || file.size > 50 * 1024 * 1024) {
          failures.push(`${file.name}: o limite é de 50 MB por arquivo; arquivos vazios não são aceitos.`)
          continue
        }
        try {
          await apiPostFile(`/service-contracts/${contractId}/attachments?filename=${encodeURIComponent(file.name)}`, file, 'application/pdf')
          saved += 1
        } catch (cause) {
          failures.push(`${file.name}: ${message(cause)}`)
        }
      }
      if (saved) {
        setSuccess(`${saved} arquivo(s) anexado(s). Os arquivos anteriores foram mantidos.`)
        if (page === 0) await load()
        else setPage(0)
        try { await onChanged(contractId) } catch {
          failures.push('Arquivos salvos. Atualize a página para conferir o resumo do contrato.')
        }
      }
      if (failures.length) setError(`Arquivos não enviados ou pendências:\n${failures.join('\n')}\nReenvie somente os arquivos que falharam.`)
    } finally {
      setUploading(false)
      onUploading(false)
      setProgress('')
    }
  }

  return <div className='grid gap-4'>
    <div className='flex flex-wrap items-center justify-between gap-3'>
      <InlineNote>Anexe contratos, aditivos e partes do documento. Selecione um ou mais PDFs, de até 50 MB cada.</InlineNote>
      <input ref={inputRef} hidden type='file' multiple accept='.pdf,application/pdf' aria-label='Selecionar PDFs do contrato'
        onChange={(event) => {
          const files = Array.from(event.target.files ?? [])
          event.target.value = ''
          void upload(files)
        }} />
      <PrimaryButton disabled={uploading || loading} icon={<Upload size={16} />} onClick={() => inputRef.current?.click()}>
        {uploading ? progress : 'Anexar PDFs'}
      </PrimaryButton>
    </div>
    {error ? <Alert severity='error' sx={{ whiteSpace: 'pre-line' }}>{error}</Alert> : null}
    {success ? <Alert severity='success'>{success}</Alert> : null}
    {loading ? <Skeleton height={180} variant='rounded' /> : data?.items.length ? <>
      {data.items.map((file) => <div key={file.id} className='flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[#dfe5e1] p-3'>
        <div className='min-w-0'>
          <strong className='break-all'>{file.fileName}</strong>
          <InlineNote>{(file.fileSize / 1024 / 1024).toLocaleString('pt-BR', { maximumFractionDigits: 2 })} MB · {file.uploadedByUserName} · {new Date(file.uploadedAt).toLocaleString('pt-BR')}</InlineNote>
        </div>
        <div className='flex flex-wrap gap-2'>
          <SecondaryButton icon={<Eye size={16} />} onClick={() => setSelected(file)}>Visualizar</SecondaryButton>
          <SecondaryButton icon={<Download size={16} />} onClick={() => {
            void downloadApiFile(`/service-contracts/${contractId}/attachments/${file.id}`, file.fileName)
              .catch((cause: unknown) => setError(message(cause)))
          }}>Baixar</SecondaryButton>
        </div>
      </div>)}
      <TablePagination component='div' count={data.total} page={page} rowsPerPage={10} rowsPerPageOptions={[]}
        labelRowsPerPage='' labelDisplayedRows={({ from, to, count }) => `${from}-${to} de ${count}`}
        onPageChange={(_event, next) => { if (!uploading) setPage(next) }} />
    </> : <InlineNote>Nenhum PDF anexado a este contrato.</InlineNote>}
    {selected ? <div className='grid gap-2'>
      <div className='flex flex-wrap items-center justify-between gap-2'>
        <strong className='break-all'>{selected.fileName}</strong>
        <SecondaryButton onClick={() => setSelected(undefined)}>Fechar visualização</SecondaryButton>
      </div>
      <ContractPdfPreview path={`/service-contracts/${contractId}/attachments/${selected.id}`} name={selected.fileName} />
    </div> : null}
  </div>
}

function ContractPdfPreview({ path, name }: { path: string; name: string }) {
  const [url, setUrl] = useState('')
  const [error, setError] = useState('')
  useEffect(() => {
    let active = true
    let objectUrl: string | undefined
    setUrl('')
    setError('')
    apiGetFile(path).then((file) => {
      if (!active) return
      objectUrl = URL.createObjectURL(file)
      setUrl(objectUrl)
    }).catch((cause: unknown) => { if (active) setError(message(cause)) })
    return () => {
      active = false
      if (objectUrl) URL.revokeObjectURL(objectUrl)
    }
  }, [path])
  if (error) return <Alert severity='error'>{error}</Alert>
  if (!url) return <Skeleton height='65vh' variant='rounded' />
  return <iframe src={url} title={`Visualização de ${name}`} className='h-[65vh] min-h-[420px] w-full rounded-lg border border-[#dfe5e1]' />
}

function message(cause: unknown) {
  return cause instanceof Error ? cause.message : 'Não foi possível concluir a operação.'
}
