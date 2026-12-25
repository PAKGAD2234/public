import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'

/* Small, dependency-free SVG charts for the admin dashboard.
   Rules: one axis, thin marks, recessive grid, text in text inks, hover tooltip on every mark. */

const TH_MONTH = ['ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.']
export const thShortDate = (iso: string) => { const d = new Date(iso + 'T00:00:00'); return `${d.getDate()} ${TH_MONTH[d.getMonth()]}` }
export const thDow = (iso: string) => ['อา.', 'จ.', 'อ.', 'พ.', 'พฤ.', 'ศ.', 'ส.'][new Date(iso + 'T00:00:00').getDay()]

function useWidth<T extends HTMLElement>() {
  const ref = useRef<T>(null)
  const [w, setW] = useState(0)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const ro = new ResizeObserver(([e]) => setW(Math.round(e.contentRect.width)))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  return [ref, w] as const
}

/** 0, nice step … covering max (4 intervals) */
function niceTicks(max: number, count = 4) {
  if (max <= 0) return [0, 1, 2, 3, 4].map((i) => i * (count >= 4 ? 1 : 1))
  const raw = max / count
  const mag = 10 ** Math.floor(Math.log10(raw))
  const step = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((s) => s >= raw) ?? raw
  return Array.from({ length: count + 1 }, (_, i) => +(i * step).toFixed(6))
}

const compact = (n: number) => (n >= 1e6 ? `${+(n / 1e6).toFixed(1)}M` : n >= 1e3 ? `${+(n / 1e3).toFixed(1)}k` : `${n}`)

export interface Point { day: string; value: number }

/** Area chart with crosshair tooltip. Height fixed, width follows the card. */
export function AreaChart({ data, format, color = 'var(--viz-1)', height = 240, label }: {
  data: Point[]; format: (n: number) => string; color?: string; height?: number; label: string
}) {
  const [ref, w] = useWidth<HTMLDivElement>()
  const [hover, setHover] = useState<number | null>(null)
  const pad = { t: 12, r: 12, b: 28, l: 44 }
  const iw = Math.max(0, w - pad.l - pad.r), ih = height - pad.t - pad.b
  const ticks = useMemo(() => niceTicks(Math.max(0, ...data.map((d) => d.value))), [data])
  const top = ticks[ticks.length - 1] || 1
  const x = (i: number) => pad.l + (data.length <= 1 ? iw / 2 : (i * iw) / (data.length - 1))
  const y = (v: number) => pad.t + ih - (v / top) * ih

  // ~1 label per 64px, always including the last day
  const every = Math.max(1, Math.ceil(data.length / Math.max(2, Math.floor(iw / 64))))
  const showLabel = (i: number) => (data.length - 1 - i) % every === 0

  const line = data.map((d, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)} ${y(d.value).toFixed(1)}`).join('')
  const area = data.length ? `${line}L${x(data.length - 1).toFixed(1)} ${pad.t + ih}L${x(0).toFixed(1)} ${pad.t + ih}Z` : ''

  const onMove = (e: React.PointerEvent<SVGRectElement>) => {
    const r = (e.currentTarget as SVGRectElement).getBoundingClientRect()
    const px = e.clientX - r.left
    const i = data.length <= 1 ? 0 : Math.round((px / r.width) * (data.length - 1))
    setHover(Math.max(0, Math.min(data.length - 1, i)))
  }
  const h = hover !== null ? data[hover] : null
  const gid = useMemo(() => `ag${Math.random().toString(36).slice(2, 8)}`, [])

  return (
    <div ref={ref} className="viz" style={{ height }}>
      {w > 0 && (
        <svg width={w} height={height} role="img" aria-label={label}>
          <defs>
            <linearGradient id={gid} x1="0" x2="0" y1="0" y2="1">
              <stop offset="0%" stopColor={color} stopOpacity=".28" />
              <stop offset="100%" stopColor={color} stopOpacity="0" />
            </linearGradient>
          </defs>
          {ticks.map((t) => (
            <g key={t}>
              <line x1={pad.l} x2={w - pad.r} y1={y(t)} y2={y(t)} className="viz-grid" />
              <text x={pad.l - 8} y={y(t)} className="viz-tick" textAnchor="end" dominantBaseline="middle">{compact(t)}</text>
            </g>
          ))}
          {data.map((d, i) => showLabel(i) && (
            <text key={d.day} x={x(i)} y={height - 8} className="viz-tick" textAnchor={i === 0 ? 'start' : i === data.length - 1 ? 'end' : 'middle'}>{thShortDate(d.day)}</text>
          ))}
          <path d={area} fill={`url(#${gid})`} />
          <path d={line} fill="none" stroke={color} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
          {h && hover !== null && (
            <g>
              <line x1={x(hover)} x2={x(hover)} y1={pad.t} y2={pad.t + ih} className="viz-cross" />
              <circle cx={x(hover)} cy={y(h.value)} r={5} fill={color} stroke="#fff" strokeWidth={2} />
            </g>
          )}
          <rect x={pad.l} y={pad.t} width={iw} height={ih} fill="transparent" onPointerMove={onMove} onPointerDown={onMove} onPointerLeave={() => setHover(null)} />
        </svg>
      )}
      {h && hover !== null && (
        <div className="viz-tip" style={{ left: Math.min(Math.max(x(hover), 70), w - 70), top: Math.max(0, y(h.value) - 64) }}>
          <span>{thDow(h.day)} {thShortDate(h.day)}</span>
          <b>{format(h.value)}</b>
        </div>
      )}
    </div>
  )
}

/** tiny trend line for KPI cards (no axes, decorative + aria-hidden) */
export function Sparkline({ values, color = 'var(--viz-1)' }: { values: number[]; color?: string }) {
  const w = 120, h = 36
  const max = Math.max(1, ...values)
  const pts = values.map((v, i) => `${((i / Math.max(1, values.length - 1)) * w).toFixed(1)},${(h - 3 - (v / max) * (h - 6)).toFixed(1)}`)
  return (
    <svg className="spark" viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none" aria-hidden="true">
      <polyline points={pts.join(' ')} fill="none" stroke={color} strokeWidth={2} vectorEffect="non-scaling-stroke" strokeLinejoin="round" strokeLinecap="round" />
    </svg>
  )
}

/** 24 columns, one hue; tooltip per column */
export function HourColumns({ data }: { data: { hour: number; orders: number }[] }) {
  const max = Math.max(1, ...data.map((d) => d.orders))
  const [hover, setHover] = useState<number | null>(null)
  const peak = data.reduce((a, b) => (b.orders > a.orders ? b : a), data[0] ?? { hour: 0, orders: 0 })
  return (
    <div className="hours">
      <div className="hours-cols" onPointerLeave={() => setHover(null)}>
        {data.map((d) => (
          <div key={d.hour} className="hours-col" onPointerEnter={() => setHover(d.hour)} onPointerDown={() => setHover(d.hour)}>
            <i style={{ height: `${Math.max(d.orders ? 8 : 3, (d.orders / max) * 100)}%`, opacity: d.orders ? 1 : 0.35 }} className={hover === d.hour ? 'on' : ''} />
          </div>
        ))}
        {hover !== null && (
          <div className="viz-tip" style={{ left: `${((hover + 0.5) / 24) * 100}%`, top: -6 }}>
            <span>{String(hover).padStart(2, '0')}:00–{String(hover).padStart(2, '0')}:59</span>
            <b>{data[hover]?.orders ?? 0} ออเดอร์</b>
          </div>
        )}
      </div>
      <div className="hours-axis"><span>00</span><span>06</span><span>12</span><span>18</span><span>23</span></div>
      {peak && peak.orders > 0 && <p className="small muted" style={{ margin: '8px 0 0' }}>ขายดีสุดช่วง <b>{String(peak.hour).padStart(2, '0')}:00 น.</b> ({peak.orders} ออเดอร์)</p>}
    </div>
  )
}

/** labelled horizontal bar row (lists: top templates, categories, funnel) */
export function BarRow({ label, value, max, right, color = 'var(--viz-1)', sub }: {
  label: ReactNode; value: number; max: number; right: ReactNode; color?: string; sub?: ReactNode
}) {
  return (
    <div className="barrow" title={typeof label === 'string' ? `${label}: ${value}` : undefined}>
      <div className="barrow-top"><span className="barrow-label">{label}</span><span className="barrow-right">{right}</span></div>
      <div className="barrow-track"><i style={{ width: `${max ? Math.max(value ? 3 : 0, (value / max) * 100) : 0}%`, background: color }} /></div>
      {sub && <span className="barrow-sub">{sub}</span>}
    </div>
  )
}
