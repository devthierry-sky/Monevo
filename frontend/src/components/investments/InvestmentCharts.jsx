import { useId, useState } from 'react'
import { formatCurrency } from '../../utils/formatters'
import '../../App.css'

const DONUT_SIZE = 240
const DONUT_STROKE = 26
const DONUT_RADIUS = (DONUT_SIZE - DONUT_STROKE * 2) / 2
const DONUT_CIRCUMFERENCE = 2 * Math.PI * DONUT_RADIUS

function niceCeil(value) {
  if (!Number.isFinite(value) || value <= 0) return 1
  const exponent = Math.floor(Math.log10(value))
  const fraction = value / (10 ** exponent)
  const niceFraction = fraction <= 1 ? 1 : fraction <= 2 ? 2 : fraction <= 5 ? 5 : 10
  return niceFraction * (10 ** exponent)
}

function formatCompactCurrency(value) {
  const absolute = Math.abs(value)
  if (absolute >= 1000000) return `R$ ${(value / 1000000).toFixed(1)} mi`
  if (absolute >= 1000) return `R$ ${Math.round(value / 1000)} mil`
  return `R$ ${Math.round(value)}`
}

function clamp(value, min, max) {
  return Math.min(Math.max(value, min), max)
}

function getLabelStep(length, maxLabels = 8) {
  return Math.max(1, Math.ceil(length / maxLabels))
}

export function DonutChart({
  data,
  centerLabel = 'Total aportado',
  formatValue = formatCurrency,
  ariaLabel = 'Distribuição dos aportes por classe de ativo'
}) {
  const [activeIndex, setActiveIndex] = useState(null)
  const total = data.reduce((sum, item) => sum + item.value, 0)
  const activeItem = activeIndex === null ? null : data[activeIndex]
  const centerValue = activeItem ? activeItem.value : total
  const centerCaption = activeItem
    ? `${activeItem.label} · ${total > 0 ? ((activeItem.value / total) * 100).toFixed(1) : 0}%`
    : centerLabel

  const segments = data.reduce((acc, item) => {
    const fraction = total > 0 ? item.value / total : 0
    const length = fraction * DONUT_CIRCUMFERENCE
    const start = acc.length > 0 ? acc[acc.length - 1].end : 0
    acc.push({ ...item, fraction, length, start, end: start + length })
    return acc
  }, [])

  return (
    <div className="investment-donut">
      <svg
        className="investment-donut-svg"
        viewBox={`0 0 ${DONUT_SIZE} ${DONUT_SIZE}`}
        role="img"
        aria-label={ariaLabel}
      >
        <circle
          cx={DONUT_SIZE / 2}
          cy={DONUT_SIZE / 2}
          r={DONUT_RADIUS}
          fill="none"
          stroke="var(--color-bg-secondary)"
          strokeWidth={DONUT_STROKE}
        />

        <g transform={`rotate(-90 ${DONUT_SIZE / 2} ${DONUT_SIZE / 2})`}>
          {segments.map((item, index) => (
            <circle
              key={item.label}
              cx={DONUT_SIZE / 2}
              cy={DONUT_SIZE / 2}
              r={DONUT_RADIUS}
              fill="none"
              stroke={item.color}
              strokeWidth={activeIndex === index ? DONUT_STROKE + 4 : DONUT_STROKE}
              strokeDasharray={`${item.length} ${Math.max(DONUT_CIRCUMFERENCE - item.length, 0)}`}
              strokeDashoffset={-item.start}
              className="investment-donut-segment"
              onMouseEnter={() => setActiveIndex(index)}
              onMouseLeave={() => setActiveIndex(null)}
            >
              <title>
                {`${item.label}: ${formatValue(item.value)} (${(item.fraction * 100).toFixed(1)}%)`}
              </title>
            </circle>
          ))}
        </g>

        <text
          x={DONUT_SIZE / 2}
          y={DONUT_SIZE / 2 - 6}
          textAnchor="middle"
          className="investment-donut-value"
        >
          {formatValue(centerValue)}
        </text>
        <text
          x={DONUT_SIZE / 2}
          y={DONUT_SIZE / 2 + 16}
          textAnchor="middle"
          className="investment-donut-caption"
        >
          {centerCaption}
        </text>
      </svg>

      <ul className="investment-donut-legend" aria-label="Legenda da alocação">
        {data.map((item, index) => {
          const percentage = total > 0 ? (item.value / total) * 100 : 0
          return (
            <li
              key={item.label}
              className={activeIndex === index ? 'is-active' : ''}
              onMouseEnter={() => setActiveIndex(index)}
              onMouseLeave={() => setActiveIndex(null)}
            >
              <span
                className="investment-donut-dot"
                style={{ background: item.color }}
                aria-hidden="true"
              />
              <span className="investment-donut-label">{item.label}</span>
              <span className="investment-donut-numbers">
                {formatValue(item.value)} · {percentage.toFixed(1)}%
              </span>
            </li>
          )
        })}
      </ul>
    </div>
  )
}

export function PortfolioEvolutionChart({
  data,
  formatValue = formatCurrency,
  ariaLabel = 'Evolução do patrimônio investido por aportes acumulados'
}) {
  const [hoverIndex, setHoverIndex] = useState(null)
  const gradientId = useId().replace(/:/g, '')

  if (!data.length) return null

  const width = 760
  const height = 320
  const padding = { top: 24, right: 18, bottom: 38, left: 74 }
  const chartWidth = width - padding.left - padding.right
  const chartHeight = height - padding.top - padding.bottom
  const maxCumulative = Math.max(...data.map(item => item.cumulative), 1)
  const maxContribution = Math.max(...data.map(item => item.contribution), 1)
  const yMax = niceCeil(maxCumulative)
  const labelStep = getLabelStep(data.length)

  const xScale = (index) => (
    data.length > 1
      ? padding.left + (index * chartWidth) / (data.length - 1)
      : padding.left + chartWidth / 2
  )
  const yScale = (value) => padding.top + chartHeight - ((value / yMax) * chartHeight)
  const baseline = padding.top + chartHeight

  const linePoints = data
    .map((item, index) => `${xScale(index)},${yScale(item.cumulative)}`)
    .join(' ')
  const areaPath = `M ${xScale(0)},${baseline} L ${linePoints} L ${xScale(data.length - 1)},${baseline} Z`

  const handlePointerMove = (event) => {
    if (data.length < 2) return
    const rect = event.currentTarget.getBoundingClientRect()
    const relativeX = ((event.clientX - rect.left) / rect.width) * width
    const index = Math.round((relativeX - padding.left) / (chartWidth / (data.length - 1)))
    setHoverIndex(clamp(index, 0, data.length - 1))
  }

  const active = hoverIndex === null ? null : data[hoverIndex]
  const activeX = hoverIndex === null ? 0 : xScale(hoverIndex)
  const activeY = active ? yScale(active.cumulative) : 0
  const tooltipWidth = 200
  const tooltipX = clamp(
    activeX - tooltipWidth / 2,
    padding.left,
    width - padding.right - tooltipWidth
  )

  return (
    <div className="investment-chart">
      <svg
        className="investment-chart-svg"
        viewBox={`0 0 ${width} ${height}`}
        role="img"
        aria-label={ariaLabel}
        onMouseMove={handlePointerMove}
        onMouseLeave={() => setHoverIndex(null)}
      >
        <defs>
          <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="var(--color-brand-primary)" stopOpacity="0.32" />
            <stop offset="100%" stopColor="var(--color-brand-primary)" stopOpacity="0.02" />
          </linearGradient>
        </defs>

        {[0, 0.25, 0.5, 0.75, 1].map((fraction) => {
          const value = yMax * fraction
          const y = yScale(value)
          return (
            <g key={fraction}>
              <line
                x1={padding.left}
                y1={y}
                x2={width - padding.right}
                y2={y}
                className="investment-chart-grid"
              />
              <text
                x={padding.left - 10}
                y={y + 4}
                textAnchor="end"
                className="investment-chart-axis"
              >
                {formatCompactCurrency(value)}
              </text>
            </g>
          )
        })}

        {data.map((item, index) => {
          if (item.contribution <= 0) return null
          const barHeight = (item.contribution / maxContribution) * chartHeight * 0.22
          const barWidth = Math.min(18, (chartWidth / data.length) * 0.46)
          return (
            <rect
              key={`bar-${item.month}`}
              x={xScale(index) - barWidth / 2}
              y={baseline - barHeight}
              width={barWidth}
              height={barHeight}
              rx={4}
              className="investment-chart-contribution-bar"
            >
              <title>{`${item.label}: ${formatValue(item.contribution)}`}</title>
            </rect>
          )
        })}

        <path d={areaPath} fill={`url(#${gradientId})`} />
        <path
          d={`M ${linePoints}`}
          fill="none"
          stroke="var(--color-brand-primary)"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />

        {data.map((item, index) => (
          <g key={`point-${item.month}`}>
            <circle
              cx={xScale(index)}
              cy={yScale(item.cumulative)}
              r={hoverIndex === index ? 6 : 4}
              fill="var(--color-brand-primary)"
              stroke="var(--color-bg-primary)"
              strokeWidth="2"
            />
            <circle
              cx={xScale(index)}
              cy={yScale(item.cumulative)}
              r="14"
              fill="transparent"
              tabIndex="0"
              role="img"
              aria-label={`${item.label}: patrimônio acumulado ${formatValue(item.cumulative)}, aporte no mês ${formatValue(item.contribution)}`}
              onMouseEnter={() => setHoverIndex(index)}
              onMouseLeave={() => setHoverIndex(null)}
              onFocus={() => setHoverIndex(index)}
              onBlur={() => setHoverIndex(null)}
            />
          </g>
        ))}

        {data.map((item, index) => (
          (index % labelStep === 0 || index === data.length - 1) && (
            <text
              key={`label-${item.month}`}
              x={xScale(index)}
              y={height - padding.bottom + 20}
              textAnchor="middle"
              className="investment-chart-axis"
            >
              {item.label}
            </text>
          )
        ))}

        {active && (
          <g transform={`translate(${tooltipX}, ${Math.max(activeY - 78, padding.top)})`} pointerEvents="none">
            <rect
              width={tooltipWidth}
              height="64"
              rx="8"
              className="investment-chart-tooltip-bg"
            />
            <text x="12" y="20" className="investment-chart-tooltip-title">
              {active.label}
            </text>
            <text x="12" y="39" className="investment-chart-tooltip-text">
              Patrimônio: {formatValue(active.cumulative)}
            </text>
            <text x="12" y="55" className="investment-chart-tooltip-text">
              Aporte no mês: {formatValue(active.contribution)}
            </text>
          </g>
        )}
      </svg>

      <div className="investment-chart-legend">
        <span>
          <i style={{ background: 'var(--color-brand-primary)' }} aria-hidden="true" />
          Patrimônio acumulado
        </span>
        <span>
          <i
            style={{ background: 'var(--color-info)', opacity: 0.55 }}
            aria-hidden="true"
          />
          Aportes no mês
        </span>
      </div>
    </div>
  )
}

export function MonthlyContributionsChart({
  data,
  formatValue = formatCurrency,
  ariaLabel = 'Aportes mensais no período selecionado'
}) {
  const [hoverIndex, setHoverIndex] = useState(null)

  if (!data.length) return null

  const width = 760
  const height = 300
  const padding = { top: 24, right: 18, bottom: 38, left: 74 }
  const chartWidth = width - padding.left - padding.right
  const chartHeight = height - padding.top - padding.bottom
  const maxValue = Math.max(...data.map(item => item.value), 1)
  const yMax = niceCeil(maxValue)
  const barSpacing = chartWidth / data.length
  const barWidth = Math.min(46, barSpacing * 0.58)
  const labelStep = getLabelStep(data.length)
  const showValueLabels = data.length <= 12

  const yScale = (value) => padding.top + chartHeight - ((value / yMax) * chartHeight)
  const baseline = padding.top + chartHeight

  const active = hoverIndex === null ? null : data[hoverIndex]
  const activeBarHeight = active ? chartHeight - yScale(active.value) : 0
  const activeX = hoverIndex === null
    ? 0
    : padding.left + hoverIndex * barSpacing + barSpacing / 2
  const tooltipWidth = 180
  const tooltipX = clamp(
    activeX - tooltipWidth / 2,
    padding.left,
    width - padding.right - tooltipWidth
  )

  return (
    <div className="investment-chart">
      <svg
        className="investment-chart-svg"
        viewBox={`0 0 ${width} ${height}`}
        role="img"
        aria-label={ariaLabel}
      >
        {[0, 0.25, 0.5, 0.75, 1].map((fraction) => {
          const value = yMax * fraction
          const y = yScale(value)
          return (
            <g key={fraction}>
              <line
                x1={padding.left}
                y1={y}
                x2={width - padding.right}
                y2={y}
                className="investment-chart-grid"
              />
              <text
                x={padding.left - 10}
                y={y + 4}
                textAnchor="end"
                className="investment-chart-axis"
              >
                {formatCompactCurrency(value)}
              </text>
            </g>
          )
        })}

        {data.map((item, index) => {
          const x = padding.left + index * barSpacing + barSpacing / 2
          const barHeight = chartHeight - yScale(item.value)

          return (
            <g
              key={item.month}
              onMouseEnter={() => setHoverIndex(index)}
              onMouseLeave={() => setHoverIndex(null)}
              onFocus={() => setHoverIndex(index)}
              onBlur={() => setHoverIndex(null)}
              tabIndex="0"
              role="img"
              aria-label={`${item.label}: ${formatValue(item.value)} em aportes`}
            >
              <rect
                x={x - barWidth / 2}
                y={baseline}
                width={barWidth}
                height={chartHeight}
                fill="transparent"
              />
              <rect
                x={x - barWidth / 2}
                y={yScale(item.value)}
                width={barWidth}
                height={Math.max(barHeight, item.value > 0 ? 3 : 0)}
                rx={6}
                className={hoverIndex === index ? 'investment-bar is-active' : 'investment-bar'}
              />
              {showValueLabels && item.value > 0 && (
                <text
                  x={x}
                  y={yScale(item.value) - 8}
                  textAnchor="middle"
                  className="investment-chart-bar-value"
                >
                  {formatCompactCurrency(item.value)}
                </text>
              )}
              {(index % labelStep === 0 || index === data.length - 1) && (
                <text
                  x={x}
                  y={height - padding.bottom + 20}
                  textAnchor="middle"
                  className="investment-chart-axis"
                >
                  {item.label}
                </text>
              )}
            </g>
          )
        })}

        {active && (
          <g
            transform={`translate(${tooltipX}, ${Math.max(baseline - activeBarHeight - 64, padding.top)})`}
            pointerEvents="none"
          >
            <rect
              width={tooltipWidth}
              height="52"
              rx="8"
              className="investment-chart-tooltip-bg"
            />
            <text x="12" y="20" className="investment-chart-tooltip-title">
              {active.label}
            </text>
            <text x="12" y="40" className="investment-chart-tooltip-text">
              Aportes: {formatValue(active.value)}
            </text>
          </g>
        )}
      </svg>
    </div>
  )
}
