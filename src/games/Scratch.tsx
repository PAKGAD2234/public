import { useCallback, useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react'
import { seeded } from './ink'
import { PRESETS } from './presets'
import type { PlayProps } from './registry'

const FW = 640, FH = 176 // foil resolution; CSS stretches it to the card
const COLS = 32, ROWS = 9
const ENOUGH = 0.55

/** One silver strip. Scratching works only on the strip, so the page still scrolls everywhere else. */
function Foil({ no, still, onOpen }: { no: number; still: boolean; onOpen: () => void }) {
  const cells = useRef(new Set<number>())
  const last = useRef<{ x: number; y: number } | null>(null)
  const done = useRef(false)
  const canvas = useRef<HTMLCanvasElement>(null)

  const paint = useCallback((el: HTMLCanvasElement | null) => {
    canvas.current = el
    const ctx = el?.getContext('2d')
    if (!el || !ctx) return
    const rnd = seeded(`foil${no}`)
    const g = ctx.createLinearGradient(0, 0, FW, FH)
    g.addColorStop(0, '#aeb4c0'); g.addColorStop(0.35, '#dfe3ea'); g.addColorStop(0.6, '#b9bfca'); g.addColorStop(1, '#d3d8e0')
    ctx.fillStyle = g; ctx.fillRect(0, 0, FW, FH)
    for (let i = 0; i < 1500; i++) { ctx.fillStyle = i % 2 ? 'rgba(255,255,255,.35)' : 'rgba(70,78,96,.16)'; ctx.fillRect(rnd() * FW, rnd() * FH, 2.4, 2.4) }
    const text = () => { ctx.fillStyle = '#4a5266'; ctx.font = '600 38px Prompt, sans-serif'; ctx.textAlign = 'center'; ctx.fillText('ขูดตรงนี้', FW / 2, FH / 2 + 13) }
    text()
    if (still && no === 1) { // the shop picture shows one strip half scratched
      ctx.globalCompositeOperation = 'destination-out'; ctx.lineWidth = 54; ctx.lineCap = ctx.lineJoin = 'round'
      ctx.beginPath(); ctx.moveTo(40, 130); [[150, 40], [180, 140], [290, 36], [320, 140], [430, 40]].forEach(([x, y]) => ctx.lineTo(x, y)); ctx.stroke()
    }
  }, [no, still])

  function rub(e: ReactPointerEvent) {
    const el = canvas.current, ctx = el?.getContext('2d')
    if (!el || !ctx || done.current) return
    const r = el.getBoundingClientRect()
    const p = { x: ((e.clientX - r.left) / r.width) * FW, y: ((e.clientY - r.top) / r.height) * FH }
    const from = last.current ?? p
    last.current = p
    const R = 34
    ctx.globalCompositeOperation = 'destination-out'
    ctx.lineWidth = R * 2; ctx.lineCap = 'round'
    ctx.beginPath(); ctx.moveTo(from.x, from.y); ctx.lineTo(p.x + 0.1, p.y); ctx.stroke()
    // count cleared squares instead of reading pixels back, which stutters on phones
    const steps = Math.max(1, Math.ceil(Math.hypot(p.x - from.x, p.y - from.y) / 14))
    for (let s = 0; s <= steps; s++) {
      const x = from.x + ((p.x - from.x) * s) / steps, y = from.y + ((p.y - from.y) * s) / steps
      for (let cx = 0; cx < COLS; cx++) for (let cy = 0; cy < ROWS; cy++) {
        if (Math.hypot(((cx + 0.5) * FW) / COLS - x, ((cy + 0.5) * FH) / ROWS - y) < R) cells.current.add(cy * COLS + cx)
      }
    }
    if (cells.current.size / (COLS * ROWS) > ENOUGH) { done.current = true; onOpen() }
  }
  const stop = () => { last.current = null }
  return <canvas ref={paint} width={FW} height={FH} aria-hidden onPointerDown={(e) => { if (still) return; e.currentTarget.setPointerCapture(e.pointerId); rub(e) }}
    onPointerMove={(e) => { if (last.current) rub(e) }} onPointerUp={stop} onPointerCancel={stop} />
}

/** Three gifts the sender promises; scratch them all, then keep one as a coupon. */
export default function Scratch({ c, play, still, onWin }: PlayProps) {
  const base = PRESETS.scratch![0].play.prizes as string[]
  const own = Array.isArray(play.prizes) ? (play.prizes as string[]) : []
  const prizes = base.map((d, i) => own[i]?.trim() || d)
  const [open, setOpen] = useState<number[]>([])
  const [keep, setKeep] = useState<number | null>(null)
  const all = open.length === 3
  const head = useRef<HTMLHeadingElement>(null)
  useEffect(() => { if (all) head.current?.focus({ preventScroll: true }) }, [all])
  const reveal = (i: number) => setOpen((o) => (o.includes(i) ? o : [...o, i]))
  const from = c.from?.trim()

  return (
    <div className="sc">
      <h2 ref={head} tabIndex={-1}>{all ? 'เลือกเก็บไว้ 1 อย่าง' : 'ขูดให้ครบ 3 ช่อง'}</h2>
      <div className="sc-list" role={all ? 'radiogroup' : undefined} aria-label={all ? 'เลือกของที่จะเก็บ' : undefined}>
        {prizes.map((p, i) => {
          const seen = open.includes(i)
          return (
            <div className={`sc-slot${seen ? ' seen' : ''}`} key={i}>
              {all
                ? <label className={keep === i ? 'on' : ''}><input type="radio" name="keep" checked={keep === i} onChange={() => setKeep(i)} /><span>{p}</span></label>
                : <><p aria-hidden={!seen || undefined}>{p}</p>{!seen && <span className="run-live">ช่องที่ {i + 1} ยังไม่ได้ขูด</span>}<Foil no={i} still={still} onOpen={() => reveal(i)} /></>}
            </div>
          )
        })}
      </div>
      {all
        ? <button type="button" className="gate-btn" disabled={keep === null} onClick={() => onWin({ title: prizes[keep!], lines: ['คูปองนี้ใช้ได้ 1 ครั้ง', from ? `ขอใช้ได้ที่ ${from}` : 'ขอใช้ได้ที่คนส่ง'], save: 'เซฟคูปอง' })}>{keep === null ? 'เลือกก่อน 1 อย่าง' : 'เก็บอันนี้ แล้วเปิดจดหมาย'}</button>
        : <button type="button" className="gate-btn ghost" disabled={still} onClick={() => setOpen([0, 1, 2])}>เปิดให้เลย</button>}
    </div>
  )
}
