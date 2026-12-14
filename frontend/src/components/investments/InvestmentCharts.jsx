import { formatCurrency } from '../../utils/formatters'
import { 
  Wallet, 
  ArrowDownCircle, 
  TrendingUp, 
  Percent, 
  Sun 
} from 'lucide-react'
import '../../App.css'

// Donut/Pie Chart Component
export function DonutChart({ 
  data, 
  colors, 
  size = 200, 
  strokeWidth = 24,
  showLabels = true,
  labelFormatter = (v) => v
}) {
  const total = data.reduce((sum, d) => sum + d.value, 0)
  const radius = (size - strokeWidth) / 2
  const circumference = 2 * Math.PI * radius

  return (
    <div className="donut-chart" style={{ width: size, height: size, position: 'relative' }}>
      <svg width={size} height={size} style={{ transform: 'rotate(-90deg)' }}>
        {data.map((item, index) => {
          const percentage = total > 0 ? (item.value / total) * 100 : 0
          const strokeDashoffset = circumference - (percentage / 100) * circumference
          const color = colors[index % colors.length]
          
          return (
            <g key={item.label}>
              <circle
                cx={size / 2}
                cy={size / 2}
                r={radius}
                fill="none"
                stroke={color}
                strokeWidth={strokeWidth}
                strokeDasharray={circumference}
                strokeDashoffset={strokeDashoffset}
                strokeLinecap="round"
                style={{ 
                  transition: 'stroke-dashoffset 0.8s ease-out',
                  filter: 'drop-shadow(0 2px 4px rgba(0,0,0,0.2))'
                }}
              />
            </g>
          )
        })}
      </svg>
      
      {showLabels && (
        <div className="donut-legend" style={{ 
          position: 'absolute', 
          bottom: 0, 
          left: '50%', 
          transform: 'translateX(-50%)',
          display: 'flex', 
          flexWrap: 'wrap', 
          justifyContent: 'center', 
          gap: '8px 16px',
          marginTop: '12px',
          pointerEvents: 'none'
        }}>
          {data.map((item, index) => {
            const percentage = total > 0 ? ((item.value / total) * 100).toFixed(1) : 0
            const color = colors[index % colors.length]
            return (
              <div key={item.label} className="legend-item" style={{ 
                display: 'flex', 
                alignItems: 'center', 
                gap: '6px',
                fontSize: '12px',
                color: 'var(--color-text-secondary)'
              }}>
                <span 
                  className="legend-color" 
                  style={{ 
                    width: '10px', 
                    height: '10px', 
                    borderRadius: '2px', 
                    background: color,
                    flexShrink: 0
                  }} 
                />
                <span className="legend-label">{item.label}</span>
                <span className="legend-value" style={{ 
                  color: 'var(--color-text-primary)', 
                  fontWeight: 600,
                  fontVariant: 'tabular-nums'
                }}>
                  {labelFormatter(item.value)} ({percentage}%)
                </span>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}

// Line Chart Component for Portfolio Evolution
export function LineChart({ 
  data, 
  xKey = 'date', 
  yKeys = [], 
  colors = [], 
  width = 600, 
  height = 300,
  padding = { top: 20, right: 80, bottom: 40, left: 60 },
  formatX = (d) => d,
  formatY = (d) => formatCurrency(d),
  showDots = true,
  showArea = true
}) {
  if (!data.length || !yKeys.length) return null

  const chartWidth = width - padding.left - padding.right
  const chartHeight = height - padding.top - padding.bottom

  // Find min/max for y-axis
  const allValues = data.flatMap(d => yKeys.map(key => d[key]))
  const minValue = Math.min(...allValues)
  const maxValue = Math.max(...allValues)
  const valueRange = maxValue - minValue || 1

  // Find min/max for x-axis (assuming date or numeric)
  const xValues = data.map(d => d[xKey])
  const xMin = Math.min(...xValues)
  const xMax = Math.max(...xValues)
  const xRange = xMax - xMin || 1

  const scaleX = (x) => ((x - xMin) / xRange) * chartWidth
  const scaleY = (y) => chartHeight - ((y - minValue) / valueRange) * chartHeight

  // Generate y-axis ticks
  const yTicks = 5
  const yTickValues = Array.from({ length: yTicks }, (_, i) => 
    minValue + (valueRange * i) / (yTicks - 1)
  ).reverse()

  return (
    <div className="line-chart" style={{ width, height, fontFamily: 'var(--font-sans)' }}>
      <svg width={width} height={height} style={{ overflow: 'visible' }}>
        <defs>
          {yKeys.map((key, index) => (
            <linearGradient key={key} id={`gradient-${key}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={colors[index % colors.length]} stopOpacity={0.3} />
              <stop offset="100%" stopColor={colors[index % colors.length]} stopOpacity={0} />
            </linearGradient>
          ))}
        </defs>

        {/* Grid lines */}
        <g className="grid-lines" stroke="var(--color-border-primary)" strokeWidth="0.5" opacity="0.5">
          {yTickValues.map((value) => (
            <line 
              key={value}
              x1={padding.left} 
              y1={padding.top + scaleY(value)} 
              x2={width - padding.right} 
              y2={padding.top + scaleY(value)} 
              strokeDasharray="4,4"
            />
          ))}
          {/* Vertical grid lines */}
          {data.map((_, i) => (
            <line 
              key={i}
              x1={padding.left + scaleX(data[i][xKey])} 
              y1={padding.top} 
              x2={padding.left + scaleX(data[i][xKey])} 
              y2={height - padding.bottom} 
            />
          ))}
        </g>

        {/* Y-axis labels */}
        <g className="y-axis-labels" fontSize="11" fill="var(--color-text-tertiary)" textAnchor="end">
          {yTickValues.map((value) => (
            <text 
              key={value}
              x={padding.left - 8} 
              y={padding.top + scaleY(value) + 4}
              dominantBaseline="middle"
            >
              {formatY(value)}
            </text>
          ))}
        </g>

        {/* X-axis labels */}
        <g className="x-axis-labels" fontSize="11" fill="var(--color-text-tertiary)" textAnchor="middle" dominantBaseline="hanging">
          {data.map((d, i) => (
            <text 
              key={i}
              x={padding.left + scaleX(d[xKey])} 
              y={height - padding.bottom + 8}
            >
              {formatX(d[xKey])}
            </text>
          ))}
        </g>

        {/* Lines and Areas */}
        <g className="series">
          {yKeys.map((key, index) => {
            const color = colors[index % colors.length]
            const points = data.map((d, i) => 
              `${padding.left + scaleX(d[xKey])},${padding.top + scaleY(d[key])}`
            ).join(' ')

            return (
              <g key={key}>
                {showArea && (
                  <path
                    d={`M ${padding.left},${height - padding.bottom} 
                       L ${points} 
                       L ${width - padding.right},${height - padding.bottom} 
                       Z`}
                    fill={`url(#gradient-${key})`}
                    opacity={0.6}
                  />
                )}
                <path
                  d={`M ${points}`}
                  fill="none"
                  stroke={color}
                  strokeWidth={2.5}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  style={{ 
                    filter: 'drop-shadow(0 2px 4px rgba(0,0,0,0.1))',
                    transition: 'stroke-dashoffset 0.8s ease-out'
                  }}
                />
                {showDots && data.map((d, i) => (
                  <circle
                    key={`${key}-${i}`}
                    cx={padding.left + scaleX(d[xKey])}
                    cy={padding.top + scaleY(d[key])}
                    r={4}
                    fill={color}
                    stroke="var(--color-bg-primary)"
                    strokeWidth={2}
                    style={{ 
                      transition: 'r 0.2s ease',
                      cursor: 'pointer'
                    }}
                  />
                ))}
              </g>
            )
          })}
        </g>

        {/* Tooltip layer */}
        <g className="tooltip-layer">
          {yKeys.map((key, index) => (
            <g key={key}>
              {data.map((d, i) => (
                <circle
                  key={`${key}-${i}`}
                  cx={padding.left + scaleX(d[xKey])}
                  cy={padding.top + scaleY(d[key])}
                  r={16}
                  fill="transparent"
                  style={{ cursor: 'pointer' }}
                  onMouseEnter={(e) => {
                    const tooltip = document.getElementById(`tooltip-${key}-${i}`)
                    if (tooltip) tooltip.style.opacity = '1'
                  }}
                  onMouseLeave={(e) => {
                    const tooltip = document.getElementById(`tooltip-${key}-${i}`)
                    if (tooltip) tooltip.style.opacity = '0'
                  }}
                />
              ))}
            </g>
          ))}
        </g>

        {/* Tooltips */}
        {yKeys.map((key, index) => (
          <g key={key}>
            {data.map((d, i) => (
              <g 
                key={`${key}-${i}`}
                id={`tooltip-${key}-${i}`}
                style={{ opacity: 0, transition: 'opacity 0.15s', pointerEvents: 'none' }}
                transform={`translate(${padding.left + scaleX(d[xKey])}, ${padding.top + scaleY(d[key]) - 40})`}
              >
                <rect 
                  x={-50} y={-30} width={100} height={32} 
                  rx={6} fill="var(--color-bg-secondary)" 
                  stroke="var(--color-border-primary)" strokeWidth="1"
                  filter="drop-shadow(0 4px 12px rgba(0,0,0,0.3))"
                />
                <text x={0} y={-8} textAnchor="middle" fill="var(--color-text-primary)" fontSize="12" fontWeight="600">
                  {formatY(d[key])}
                </text>
                <text x={0} y={8} textAnchor="middle" fill="var(--color-text-tertiary)" fontSize="10">
                  {formatX(d[xKey])}
                </text>
              </g>
            ))}
          </g>
        ))}
      </svg>
    </div>
  )
}

// Bar Chart Component for Monthly Contributions
export function BarChart({ 
  data, 
  xKey = 'month', 
  yKey = 'value', 
  color = 'var(--color-brand-primary)',
  width = 600, 
  height = 300,
  padding = { top: 20, right: 20, bottom: 40, left: 60 },
  formatX = (d) => d,
  formatY = (d) => formatCurrency(d),
  showValues = true,
  comparisonData = null,
  comparisonColor = 'var(--color-info)'
}) {
  if (!data.length) return null

  const chartWidth = width - padding.left - padding.right
  const chartHeight = height - padding.top - padding.bottom

  const maxValue = Math.max(...data.map(d => d[yKey]), comparisonData ? Math.max(...comparisonData.map(d => d[yKey])) : 0)
  const minValue = 0
  const valueRange = maxValue - minValue || 1

  const barCount = data.length
  const barWidth = Math.min(40, (chartWidth / barCount) * 0.7)
  const barSpacing = chartWidth / barCount

  const scaleY = (y) => chartHeight - ((y - minValue) / valueRange) * chartHeight

  return (
    <div className="bar-chart" style={{ width, height, fontFamily: 'var(--font-sans)' }}>
      <svg width={width} height={height} style={{ overflow: 'visible' }}>
        {/* Grid lines */}
        <g className="grid-lines" stroke="var(--color-border-primary)" strokeWidth="0.5" opacity="0.5">
          {Array.from({ length: 5 }, (_, i) => {
            const value = maxValue * (1 - i / 4)
            return (
              <line 
                key={i}
                x1={padding.left} 
                y1={padding.top + scaleY(value)} 
                x2={width - padding.right} 
                y2={padding.top + scaleY(value)} 
                strokeDasharray="4,4"
              />
            )
          })}
        </g>

        {/* Y-axis labels */}
        <g className="y-axis-labels" fontSize="11" fill="var(--color-text-tertiary)" textAnchor="end">
          {Array.from({ length: 5 }, (_, i) => {
            const value = maxValue * (1 - i / 4)
            return (
              <text 
                key={i}
                x={padding.left - 8} 
                y={padding.top + scaleY(value) + 4}
                dominantBaseline="middle"
              >
                {formatY(value)}
              </text>
            )
          })}
        </g>

        {/* X-axis labels */}
        <g className="x-axis-labels" fontSize="11" fill="var(--color-text-tertiary)" textAnchor="middle" dominantBaseline="hanging">
          {data.map((d, i) => (
            <text 
              key={i}
              x={padding.left + i * barSpacing + barSpacing / 2} 
              y={height - padding.bottom + 8}
            >
              {formatX(d[xKey])}
            </text>
          ))}
        </g>

        {/* Comparison bars (if provided) */}
        {comparisonData && (
          <g className="comparison-bars">
            {comparisonData.map((d, i) => {
              const barHeight = scaleY(d[yKey])
              return (
                <rect
                  key={i}
                  x={padding.left + i * barSpacing + barSpacing / 2 - barWidth / 2 + 4}
                  y={padding.top + barHeight}
                  width={barWidth * 0.5}
                  height={chartHeight - barHeight}
                  fill={comparisonColor}
                  opacity={0.6}
                  rx={2}
                />
              )
            })}
          </g>
        )}

        {/* Main bars */}
        <g className="main-bars">
          {data.map((d, i) => {
            const barHeight = scaleY(d[yKey])
            const x = padding.left + i * barSpacing + barSpacing / 2 - barWidth / 2
            
            return (
              <g key={i} style={{ cursor: 'pointer' }}>
                <rect
                  x={x}
                  y={padding.top + barHeight}
                  width={barWidth}
                  height={chartHeight - barHeight}
                  fill={color}
                  rx={4}
                  style={{ 
                    transition: 'fill 0.2s, transform 0.2s',
                    filter: 'drop-shadow(0 2px 4px rgba(0,0,0,0.1))'
                  }}
                  onMouseEnter={(e) => {
                    e.target.style.fill = 'var(--color-brand-primary-hover)'
                    e.target.style.transform = 'translateY(-2px)'
                  }}
                  onMouseLeave={(e) => {
                    e.target.style.fill = color
                    e.target.style.transform = 'translateY(0)'
                  }}
                />
                {showValues && (
                  <text
                    x={x + barWidth / 2}
                    y={padding.top + barHeight - 8}
                    textAnchor="middle"
                    fill="var(--color-text-primary)"
                    fontSize="11"
                    fontWeight="600"
                    dominantBaseline="bottom"
                  >
                    {formatY(d[yKey])}
                  </text>
                )}
              </g>
            )
          })}
        </g>

        {/* Legend */}
        {comparisonData && (
          <g className="legend" transform={`translate(${width - padding.right - 120}, ${padding.top})`}>
            <rect x={0} y={0} width={12} height={12} rx={2} fill={color} />
            <text x={18} y={10} fill="var(--color-text-primary)" fontSize="11">Aportes</text>
            <rect x={0} y={20} width={12} height={12} rx={2} fill={comparisonColor} opacity={0.6} />
            <text x={18} y={30} fill="var(--color-text-primary)" fontSize="11">Rendimentos</text>
          </g>
        )}
      </svg>
    </div>
  )
}

// Daily Yield Calculator Display
export function DailyYieldDisplay({ 
  dailyYield, 
  monthlyYield, 
  annualYield,
  currency = 'BRL',
  showDetails = true
}) {
  return (
    <div className="daily-yield-display" style={{ 
      background: 'linear-gradient(135deg, var(--color-brand-primary) 0%, var(--color-info) 100%)',
      borderRadius: 'var(--radius-xl)',
      padding: 'var(--space-6)',
      color: 'white'
    }}>
      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 'var(--space-6)', flexWrap: 'wrap' }}>
        <div>
          <p style={{ fontSize: 'var(--text-sm)', opacity: 0.8, marginBottom: 'var(--space-1)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
            Rendimento Diário Estimado
          </p>
          <p style={{ fontSize: 'var(--text-4xl)', fontWeight: '700', lineHeight: '1.1', marginBottom: 'var(--space-3)' }}>
            {formatCurrency(dailyYield)}
          </p>
          {showDetails && (
            <div style={{ display: 'flex', gap: 'var(--space-6)', flexWrap: 'wrap', fontSize: 'var(--text-sm)', opacity: 0.9 }}>
              <div>
                <span style={{ display: 'block', opacity: 0.7 }}>Mensal (proj.)</span>
                <span style={{ fontWeight: 600 }}>{formatCurrency(monthlyYield)}</span>
              </div>
              <div>
                <span style={{ display: 'block', opacity: 0.7 }}>Anual (proj.)</span>
                <span style={{ fontWeight: 600 }}>{formatCurrency(annualYield)}</span>
              </div>
            </div>
          )}
        </div>
        <div style={{ textAlign: 'right', opacity: 0.8 }}>
          <p style={{ fontSize: 'var(--text-xs)', marginBottom: 'var(--space-1)' }}>Baseado na taxa cadastrada</p>
          <p style={{ fontSize: 'var(--text-xs)' }}>Atualizado hoje</p>
        </div>
      </div>
    </div>
  )
}

// Portfolio Summary Cards
export function PortfolioSummaryCards({ 
  totalValue, 
  totalInvested, 
  totalReturns, 
  totalReturnPct,
  dailyYield,
  currency = 'BRL'
}) {
  const IconComponents = {
    Wallet,
    ArrowDownCircle,
    TrendingUp,
    Percent,
    Sun
  }

  const cards = [
    { 
      label: 'Patrimônio Atual', 
      value: formatCurrency(totalValue), 
      icon: Wallet,
      color: 'var(--color-text-primary)'
    },
    { 
      label: 'Total Aportado', 
      value: formatCurrency(totalInvested), 
      icon: ArrowDownCircle,
      color: 'var(--color-info)'
    },
    { 
      label: 'Rendimento Total', 
      value: formatCurrency(totalReturns), 
      icon: TrendingUp,
      color: totalReturns >= 0 ? 'var(--color-success)' : 'var(--color-danger)'
    },
    { 
      label: 'Rentabilidade', 
      value: `${totalReturnPct >= 0 ? '+' : ''}${totalReturnPct.toFixed(2)}%`, 
      icon: Percent,
      color: totalReturnPct >= 0 ? 'var(--color-success)' : 'var(--color-danger)'
    },
    { 
      label: 'Rendimento Diário', 
      value: formatCurrency(dailyYield), 
      icon: Sun,
      color: 'var(--color-warning)'
    }
  ]

  return (
    <div className="portfolio-summary" style={{ 
      display: 'grid', 
      gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', 
      gap: 'var(--space-4)',
      marginBottom: 'var(--space-8)'
    }}>
      {cards.map((card, index) => (
        <div key={index} className="summary-card" style={{ 
          background: 'var(--color-bg-tertiary)',
          border: '1px solid var(--color-border-primary)',
          borderRadius: 'var(--radius-xl)',
          padding: 'var(--space-5)',
          transition: 'border-color var(--transition-fast), box-shadow var(--transition-fast)'
        }}>
          <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: 'var(--space-3)' }}>
            <p style={{ fontSize: 'var(--text-sm)', color: 'var(--color-text-secondary)', fontWeight: 500, margin: 0 }}>
              {card.label}
            </p>
            <div style={{ 
              width: '36px', 
              height: '36px', 
              borderRadius: 'var(--radius-lg)', 
              background: card.color + '15', 
              display: 'flex', 
              alignItems: 'center', 
              justifyContent: 'center',
              color: card.color
            }}>
              <card.icon size={20} />
            </div>
          </div>
          <p style={{ fontSize: 'var(--text-2xl)', fontWeight: '700', color: card.color, margin: 0, lineHeight: '1.2' }}>
            {card.value}
          </p>
        </div>
      ))}
    </div>
  )
}

// Exports are already declared with 'export function' above