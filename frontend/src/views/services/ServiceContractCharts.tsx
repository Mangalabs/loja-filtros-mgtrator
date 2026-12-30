import { BarChart } from '@mui/x-charts/BarChart'
import { LineChart } from '@mui/x-charts/LineChart'
import { PieChart } from '@mui/x-charts/PieChart'
import { BarChart3, ChartNoAxesCombined, ChartPie } from 'lucide-react'
import type { ReactNode } from 'react'
import type {
  ServiceContractAnalytics,
  ServiceContractExpenseCategory,
} from '../../api'
import { InlineNote } from '../../components/layout'
import { formatCurrency } from '../../utils/format'

const chartColors = {
  expenses: '#d97706',
  plannedRevenue: '#203466',
  receivedRevenue: '#577049',
  remaining: '#466ca8',
  cash: '#3b7d75',
}

export function ServiceContractCharts({
  analytics,
  categoryLabel,
}: {
  analytics: ServiceContractAnalytics
  categoryLabel: (category: ServiceContractExpenseCategory) => string
}) {
  const periods = analytics.monthly.map((month) => shortPeriod(month.period))
  const currencyAxis = (value: number | null) => compactCurrency(value ?? 0)
  const currencyTooltip = (value: number | null) => formatCurrency(value ?? 0)

  return (
    <div className='grid gap-3 xl:grid-cols-2'>
      <ChartPanel
        icon={<BarChart3 size={18} />}
        note='Compare a parcela prevista com os valores recebidos e os gastos pagos em cada período.'
        title='Previsto, recebido e gastos por mês'>
        <BarChart
          colors={[
            chartColors.plannedRevenue,
            chartColors.receivedRevenue,
            chartColors.expenses,
          ]}
          dataset={analytics.monthly.map((month, index) => ({
            expenses: Number(month.expenses),
            period: periods[index],
            plannedRevenue: Number(month.plannedRevenue),
            receivedRevenue: Number(month.receivedRevenue),
          }))}
          grid={{ horizontal: true }}
          height={320}
          margin={{ bottom: 44, left: 16, right: 16, top: 28 }}
          series={[
            {
              dataKey: 'plannedRevenue',
              label: 'Receita prevista',
              valueFormatter: currencyTooltip,
            },
            {
              dataKey: 'receivedRevenue',
              label: 'Recebido',
              valueFormatter: currencyTooltip,
            },
            {
              dataKey: 'expenses',
              label: 'Gastos pagos',
              valueFormatter: currencyTooltip,
            },
          ]}
          skipAnimation
          xAxis={[
            {
              dataKey: 'period',
              scaleType: 'band',
              tickLabelStyle: { fontSize: 11 },
              tickLabelMinGap: 12,
            },
          ]}
          yAxis={[{ valueFormatter: currencyAxis, width: 76 }]}
        />
      </ChartPanel>

      <ChartPanel
        icon={<ChartNoAxesCombined size={18} />}
        note='O caixa realizado considera recebimentos menos gastos; o saldo do contrato considera o valor contratado menos os gastos.'
        title='Evolução financeira acumulada'>
        <LineChart
          colors={[chartColors.cash, chartColors.remaining]}
          grid={{ horizontal: true }}
          height={320}
          margin={{ bottom: 44, left: 16, right: 24, top: 28 }}
          series={[
            {
              curve: 'linear',
              data: analytics.monthly.map((month) =>
                Number(month.actualCashBalance),
              ),
              label: 'Caixa realizado',
              showMark: analytics.monthly.length <= 18,
              valueFormatter: currencyTooltip,
            },
            {
              area: true,
              curve: 'linear',
              data: analytics.monthly.map((month) =>
                Number(month.remainingContractValue),
              ),
              label: 'Saldo do contrato',
              showMark: analytics.monthly.length <= 18,
              valueFormatter: currencyTooltip,
            },
          ]}
          skipAnimation
          xAxis={[
            {
              data: periods,
              scaleType: 'point',
              tickLabelStyle: { fontSize: 11 },
              tickLabelMinGap: 12,
            },
          ]}
          yAxis={[{ valueFormatter: currencyAxis, width: 76 }]}
        />
      </ChartPanel>

      <ChartPanel
        className='xl:col-span-2'
        icon={<ChartPie size={18} />}
        note='A composição facilita identificar quais grupos mais consomem o valor do contrato.'
        title='Composição dos gastos por categoria'>
        {analytics.categories.length > 0 ? (
          <div className='grid items-center gap-4 lg:grid-cols-[minmax(320px,0.9fr)_minmax(300px,1.1fr)]'>
            <PieChart
              colors={[
                '#203466',
                '#577049',
                '#d97706',
                '#466ca8',
                '#8a5a44',
                '#7d5aa6',
                '#3b7d75',
                '#b24c63',
                '#6b7280',
              ]}
              height={300}
              hideLegend
              series={[
                {
                  arcLabel: (item) =>
                    item.value / Number(analytics.totalExpenses) >= 0.08
                      ? `${Math.round((item.value / Number(analytics.totalExpenses)) * 100)}%`
                      : '',
                  arcLabelMinAngle: 12,
                  cornerRadius: 4,
                  data: analytics.categories.map((category) => ({
                    id: category.category,
                    label: categoryLabel(category.category),
                    value: Number(category.amount),
                  })),
                  innerRadius: 56,
                  outerRadius: 104,
                  paddingAngle: 2,
                  valueFormatter: (item) => currencyTooltip(item.value),
                },
              ]}
              skipAnimation
            />
            <div className='grid gap-2'>
              {analytics.categories.map((category) => (
                <div
                  className='flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#e4e9e5] bg-white px-3 py-2'
                  key={category.category}>
                  <span className='text-sm text-[#2c281e]'>
                    {categoryLabel(category.category)}
                  </span>
                  <strong className='text-sm text-[#203466]'>
                    {formatCurrency(category.amount)} ·{' '}
                    {formatPercentage(category.percentage)}
                  </strong>
                </div>
              ))}
            </div>
          </div>
        ) : (
          <div className='rounded-lg border border-dashed border-[#cfd8d5] p-5 text-center text-sm text-[#5f665f]'>
            Registre um gasto para visualizar a distribuição por categoria.
          </div>
        )}
      </ChartPanel>
    </div>
  )
}

function ChartPanel({
  children,
  className = '',
  icon,
  note,
  title,
}: {
  children: ReactNode
  className?: string
  icon: ReactNode
  note: string
  title: string
}) {
  return (
    <section
      className={`min-w-0 rounded-lg border border-[#e4e9e5] bg-[#fbfcfb] p-3 ${className}`}>
      <div className='flex items-start gap-2'>
        <span className='mt-0.5 text-[#203466]'>{icon}</span>
        <div>
          <strong className='block text-sm text-[#2c281e]'>{title}</strong>
          <InlineNote>{note}</InlineNote>
        </div>
      </div>
      <div className='mt-2 min-w-0'>{children}</div>
    </section>
  )
}

function shortPeriod(period: string) {
  const [year, month] = period.split('-')
  return year && month ? `${month}/${year.slice(-2)}` : period
}

function compactCurrency(value: number) {
  return new Intl.NumberFormat('pt-BR', {
    currency: 'BRL',
    maximumFractionDigits: 1,
    notation: 'compact',
    style: 'currency',
  }).format(value)
}

function formatPercentage(value: string | number) {
  return `${Number(value).toLocaleString('pt-BR', { maximumFractionDigits: 2 })}%`
}
