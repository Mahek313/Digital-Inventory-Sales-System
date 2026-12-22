import { useState } from 'react'
import { TrendingUp } from 'lucide-react'

const money = value => '₹' + Number(value || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 })
const palette = ['#087E8B', '#38A9E8', '#F2A541', '#F47765', '#35B9AD', '#7068a7', '#718c99']
const tick = value => value >= 100000 ? '₹' + (value / 100000).toFixed(1) + 'L' : value >= 1000 ? '₹' + (value / 1000).toFixed(1) + 'k' : '₹' + Math.round(value)
const activate = (event, action) => {
  if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); action() }
}

export function TrendChart({ title, data = [], mode, onSelect }) {
  const series = mode === 'comparison' ? ['sales', 'purchases'] : [mode]
  const [hidden, setHidden] = useState([])
  const [active, setActive] = useState(null)
  const visible = series.filter(item => !hidden.includes(item))
  const value = (point, kind) => Number(point[kind === 'sales' ? 'sales_revenue' : 'purchase_expenditure'] || 0)
  const hasData = data.some(point => series.some(kind => Number(point[kind === 'sales' ? 'sales_transactions' : 'purchase_transactions'] || 0) > 0))
  const max = Math.max(1, ...data.flatMap(point => visible.map(kind => value(point, kind))))
  const left = 70, right = 620, top = 20, bottom = 190
  const step = (right - left) / Math.max(1, data.length)
  const x = index => left + step * (index + .5)
  const y = amount => bottom - amount / max * (bottom - top)
  const label = kind => kind === 'sales' ? 'Sales revenue' : 'Purchase expenditure'
  const select = (point, kind) => onSelect?.(point.period, kind)
  const toggle = kind => setHidden(previous => previous.includes(kind) ? previous.filter(item => item !== kind) : [...previous, kind])
  const selected = active && data.find(point => point.period === active.period)

  return <section className="panel interactive-chart">
    <div className="analytics-chart-heading"><div><h3>{title}</h3><p>Amounts in Indian rupees</p></div><TrendingUp size={20} aria-hidden="true" /></div>
    <div className="chart-legend-buttons" aria-label="Chart series">
      {series.map(kind => <button key={kind} type="button" aria-pressed={!hidden.includes(kind)} onClick={() => { toggle(kind); setActive(null) }}><i className={'series-' + kind} />{label(kind)}</button>)}
    </div>
    {!hasData ? <p className="chart-empty">No dated transactions are available for this period.</p>
      : !visible.length ? <p className="chart-empty">Select a series above to display it.</p>
      : <div className="interactive-chart-plot" onMouseLeave={() => setActive(null)}>
        <svg viewBox="0 0 640 235" className="interactive-chart-svg" aria-label={title}>
          {[0, 1, 2, 3, 4].map(n => <g key={n}><line x1={left} x2={right} y1={y(max * n / 4)} y2={y(max * n / 4)} className="chart-grid-line" /><text x={left - 9} y={y(max * n / 4) + 4} textAnchor="end" className="chart-axis-label">{tick(max * n / 4)}</text></g>)}
          {mode !== 'comparison' && visible.includes(mode) && data.length > 0 && <path d={data.map((point, index) => (index ? 'L' : 'M') + x(index) + ' ' + y(value(point, mode))).join(' ')} className={'chart-line series-line-' + mode} />}
          {data.map((point, index) => <g key={point.period}>
            {visible.map((kind, seriesIndex) => {
              const amount = value(point, kind)
              const show = () => setActive({ period: point.period, kind })
              const action = () => select(point, kind)
              const props = { tabIndex: 0, role: onSelect ? 'button' : 'img', 'aria-label': point.period + ', ' + label(kind) + ': ' + money(amount), onMouseEnter: show, onFocus: show, onBlur: () => setActive(null), onClick: action, onKeyDown: event => activate(event, action) }
              if (mode !== 'comparison') return <g key={kind} {...props} className="chart-target"><circle cx={x(index)} cy={y(amount)} r="11" fill="transparent" /><circle cx={x(index)} cy={y(amount)} r={active?.period === point.period ? 6 : 4} className={'series-fill-' + kind} /></g>
              const width = Math.min(24, step * .36)
              const barX = x(index) + (seriesIndex - visible.length / 2) * width
              return <g key={kind} {...props} className="chart-target"><rect x={barX} y={y(amount)} width={Math.max(2, width - 2)} height={Math.max(2, bottom - y(amount))} rx="3" className={'series-fill-' + kind} /></g>
            })}
            {index % Math.max(1, Math.ceil(data.length / 7)) === 0 && <text x={x(index)} y="216" textAnchor="middle" className="chart-period-label">{point.period}</text>}
          </g>)}
        </svg>
        {selected && <div className="chart-tooltip" role="status"><strong>{selected.period}</strong><span>{label(active.kind)} · {money(value(selected, active.kind))}</span>{onSelect && <small>Select to view transactions</small>}</div>}
      </div>}
  </section>
}

export function RankingChart({ products = [], onSelect }) {
  const max = Math.max(1, ...products.map(product => Number(product.quantity_sold || 0)))
  return <section className="panel interactive-chart"><div className="analytics-chart-heading"><div><h3>Top-selling products</h3><p>Units sold in the selected period</p></div></div>
    {products.length ? <div className="ranking-bars">{products.map(product => <button key={product.product_id} onClick={() => onSelect?.(product.product_name)} title={money(product.sales_amount) + ' in sales'}>
      <span>{product.product_name}<strong>{Number(product.quantity_sold).toLocaleString('en-IN')}</strong></span><i><b style={{ width: Number(product.quantity_sold) / max * 100 + '%' }} /></i>
    </button>)}</div> : <p className="chart-empty">No sales recorded for this period.</p>}
  </section>
}

export function DistributionChart({ title, items = [], onSelect }) {
  const [active, setActive] = useState(null)
  const total = items.reduce((sum, item) => sum + item.count, 0)
  const circumference = 2 * Math.PI * 72
  const offsets = items.map((_, index) => items.slice(0, index).reduce((sum, item) => sum + item.count, 0) / (total || 1) * circumference)
  return <section className="panel interactive-chart"><div className="analytics-chart-heading"><div><h3>{title}</h3><p>Current product count</p></div></div>
    {!total ? <p className="chart-empty">No inventory is available.</p> : <div className="distribution-chart">
      <svg viewBox="0 0 180 180" aria-label={title}>
        {items.map((item, index) => {
          const length = item.count / total * circumference
          const start = offsets[index]
          if (!item.count) return null
          const action = () => onSelect?.(item.name)
          return <circle key={item.name} cx="90" cy="90" r="72" fill="none" stroke={palette[index % palette.length]} strokeWidth={active === index ? 23 : 19} strokeDasharray={length + ' ' + (circumference - length)} strokeDashoffset={-start} transform="rotate(-90 90 90)" tabIndex={0} role="button" aria-label={item.name + ': ' + item.count + ' products'} onMouseEnter={() => setActive(index)} onMouseLeave={() => setActive(null)} onFocus={() => setActive(index)} onBlur={() => setActive(null)} onClick={action} onKeyDown={event => activate(event, action)} />
        })}
        <text x="90" y="88" textAnchor="middle" className="donut-total">{active === null ? total : items[active]?.count}</text>
        <text x="90" y="105" textAnchor="middle" className="chart-axis-label">{active === null ? 'Products' : items[active]?.name.slice(0, 17)}</text>
      </svg>
      <div className="distribution-legend">{items.map((item, index) => <button key={item.name} onMouseEnter={() => setActive(index)} onMouseLeave={() => setActive(null)} onFocus={() => setActive(index)} onBlur={() => setActive(null)} onClick={() => onSelect?.(item.name)}><i style={{ background: palette[index % palette.length] }} />{item.name}<strong>{item.count}</strong></button>)}</div>
    </div>}
  </section>
}
