import Alert from '@mui/material/Alert'
import Dialog from '@mui/material/Dialog'
import DialogTitle from '@mui/material/DialogTitle'
import DialogContent from '@mui/material/DialogContent'
import DialogActions from '@mui/material/DialogActions'
import MenuItem from '@mui/material/MenuItem'
import Skeleton from '@mui/material/Skeleton'
import TablePagination from '@mui/material/TablePagination'
import TextField from '@mui/material/TextField'
import { CalendarDays } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { apiGet, apiPut, type ApiResult, type ServiceContractPeriods } from '../../api'
import { PrimaryButton, SecondaryButton } from '../../components/ui'
import { formatCurrency } from '../../utils/format'

export function ServiceContractPeriodsEditor({ contractId, onChanged }: {
  contractId: string
  onChanged: () => Promise<void>
}) {
  const [open, setOpen] = useState(false)
  const [data, setData] = useState<ServiceContractPeriods>()
  const [loading, setLoading] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [period, setPeriod] = useState('')
  const [amount, setAmount] = useState('')
  const [reason, setReason] = useState('')
  const [scope, setScope] = useState<'SINGLE' | 'FROM_PERIOD'>('SINGLE')
  const [page, setPage] = useState(0)
  const editFormRef = useRef<HTMLFormElement>(null)

  useEffect(() => {
    if (period) editFormRef.current?.scrollIntoView({ block: 'nearest' })
  }, [period])

  useEffect(() => {
    if (!open) return
    let active = true
    setData(undefined)
    setLoading(true)
    setError('')
    setSuccess('')
    setPeriod('')
    setPage(0)
    apiGet<ApiResult<ServiceContractPeriods>>(`/service-contracts/${contractId}/periods`)
      .then((result) => { if (active) setData(result.data) })
      .catch((cause: unknown) => { if (active) setError(message(cause)) })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [contractId, open])

  const normalizedAmount = amount.includes(',') ? amount.replace(/\./g, '').replace(',', '.') : amount
  const parsedAmount = Number(normalizedAmount)
  const amountValid = /^\d+(\.\d{1,2})?$/.test(normalizedAmount.trim()) && parsedAmount <= 999999999999.99
  const affected = data?.periods.filter((row) => row.period === period || (scope === 'FROM_PERIOD' && row.period > period)) ?? []
  const originalTotal = data?.periods.reduce((sum, row) => sum + Math.round(Number(row.amount) * 100), 0) ?? 0
  const affectedTotal = affected.reduce((sum, row) => sum + Math.round(Number(row.amount) * 100), 0)
  const newTotal = (originalTotal - affectedTotal + Math.round(parsedAmount * 100) * affected.length) / 100

  async function save() {
    if (!amountValid || !reason.trim() || !period || saving) return
    setSaving(true)
    setError('')
    setSuccess('')
    try {
      const result = await apiPut<ApiResult<ServiceContractPeriods>>(`/service-contracts/${contractId}/periods`, {
        period, amount: parsedAmount, scope, reason: reason.trim(),
      })
      setData(result.data)
      setPeriod('')
      setSuccess('Valores dos períodos salvos.')
      try { await onChanged() } catch {
        setError('Os valores foram salvos. Atualize o painel para consultar os novos totais.')
      }
    } catch (cause) { setError(message(cause)) } finally { setSaving(false) }
  }

  return <>
    <SecondaryButton icon={<CalendarDays size={16} />} onClick={() => setOpen(true)}>
      Valores por período
    </SecondaryButton>
    <Dialog fullWidth maxWidth='md' open={open} onClose={() => { if (!saving) setOpen(false) }}>
      <DialogTitle>Valores previstos por período</DialogTitle>
      <DialogContent dividers>
        <div className='grid gap-4'>
          <Alert severity='info'>
            Ajuste um mês ou defina um novo valor mensal a partir dele. Recebimentos e gastos já registrados permanecem iguais.
            A previsão inicial divide o total pelos meses da vigência, com a diferença de centavos no último mês.
          </Alert>
          {error ? <Alert severity='error'>{error}</Alert> : null}
          {success ? <Alert severity='success'>{success}</Alert> : null}
          {loading ? <Skeleton variant='rounded' height={240} /> : null}
          {data ? <>
            <strong>Total previsto: {formatCurrency(originalTotal / 100)}</strong>
            <div className='grid gap-2'>
              {data.periods.slice(page * 12, (page + 1) * 12).map((row) => <div
                key={row.period} className='flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#dfe5e1] p-3'>
                <span>{periodLabel(row.period)} · <strong>{formatCurrency(row.amount)}</strong></span>
                <SecondaryButton disabled={saving} onClick={() => {
                  setPeriod(row.period); setAmount(row.amount.replace('.', ',')); setScope('SINGLE'); setReason(''); setError(''); setSuccess('')
                }}>Editar {periodLabel(row.period)}</SecondaryButton>
              </div>)}
            </div>
            <TablePagination component='div' count={data.periods.length} page={page} rowsPerPage={12}
              rowsPerPageOptions={[]} labelRowsPerPage='' labelDisplayedRows={({ from, to, count }) => `${from}-${to} de ${count}`}
              onPageChange={(_event, next) => setPage(next)} />
            {period ? <form ref={editFormRef} className='grid gap-3 rounded-lg border border-[#dfe5e1] p-4' onSubmit={(event) => { event.preventDefault(); void save() }}>
              <strong>Alterar {periodLabel(period)}</strong>
              <div className='grid gap-3 sm:grid-cols-2'>
                <TextField label='Aplicar alteração' select disabled={saving} value={scope}
                  onChange={(event) => setScope(event.target.value as typeof scope)}>
                  <MenuItem value='SINGLE'>Apenas este mês</MenuItem>
                  <MenuItem value='FROM_PERIOD'>Deste mês até o fim do contrato</MenuItem>
                </TextField>
                <TextField label='Novo valor previsto por mês' required placeholder='0,00' value={amount} disabled={saving}
                  slotProps={{ htmlInput: { inputMode: 'decimal' } }} onChange={(event) => setAmount(event.target.value)} />
              </div>
              <TextField label='Motivo do ajuste' required multiline minRows={2} value={reason} disabled={saving}
                slotProps={{ htmlInput: { maxLength: 500 } }} onChange={(event) => setReason(event.target.value)} />
              {amountValid ? <Alert severity={scope === 'FROM_PERIOD' ? 'warning' : 'info'}>
                {affected.length} mês(es) receberão o valor {formatCurrency(parsedAmount)}.
                {' '}Total previsto após o ajuste: {formatCurrency(newTotal)}.
                {scope === 'FROM_PERIOD' ? ' Isso substitui também ajustes anteriores feitos nesses meses.' : ''}
              </Alert> : null}
              <div className='flex flex-wrap gap-2'>
                <PrimaryButton type='submit' disabled={saving || !amountValid || !reason.trim()}>{saving ? 'Salvando…' : 'Salvar valores'}</PrimaryButton>
                <SecondaryButton disabled={saving} onClick={() => setPeriod('')}>Cancelar ajuste</SecondaryButton>
              </div>
            </form> : null}
            {data.history.length ? <div className='grid gap-2'>
              <strong>Últimos ajustes (até 50 registros)</strong>
              {data.history.map((entry) => <div key={entry.id} className='rounded-lg border border-[#dfe5e1] p-3 text-sm'>
                <strong>{entry.userName} · {new Date(entry.createdAt).toLocaleString('pt-BR')}</strong>
                <p>{entry.reason}</p>
                <p>{entry.changes.length} mês(es) alterados</p>
                <details><summary>Ver valores anteriores e novos</summary>
                  {entry.changes.map((change) => <p key={change.period}>{periodLabel(change.period)}: {formatCurrency(change.before)} → {formatCurrency(change.after)}</p>)}
                </details>
              </div>)}
            </div> : null}
          </> : null}
        </div>
      </DialogContent>
      <DialogActions><SecondaryButton disabled={saving} onClick={() => setOpen(false)}>Fechar</SecondaryButton></DialogActions>
    </Dialog>
  </>
}

function periodLabel(period: string) {
  const [year, month] = period.split('-')
  return `${month}/${year}`
}
function message(cause: unknown) {
  return cause instanceof Error ? cause.message : 'Não foi possível atualizar os períodos.'
}
