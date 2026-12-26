import { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import { POSTER_W, drawPoster, posterStory, type Hung, type Poster } from './posterArt'
import { PRESETS } from './presets'
import type { PlayProps } from './registry'

/** A wanted poster on a wooden wall; the recipient turns themselves in. */
export default function Wanted({ c, play, frame, still, onWin }: PlayProps) {
  const base = PRESETS.wanted![0].play
  const text = (k: string) => (typeof play[k] === 'string' && (play[k] as string).trim()) || (base[k] as string)
  const photo = play.photo === 'hide' ? null : c.images?.find((i) => i.url)?.url ?? null
  const key = JSON.stringify(play)
  const data = useMemo<Poster>(() => {
    const list = (Array.isArray(play.charges) ? (play.charges as string[]) : []).map((x) => x.trim()).filter(Boolean)
    return { name: text('name'), charges: list.length ? list : (base.charges as string[]), reward: text('reward'), seen: text('seen') }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- key holds every text used here
  }, [key])

  const [caught, setCaught] = useState(false)
  const [sheet, setSheet] = useState<Hung | null>(null)
  const [broken, setBroken] = useState(false)
  const holder = useRef<HTMLDivElement>(null)
  const shown = useRef(false)
  useEffect(() => {
    let alive = true
    const t = window.setTimeout(() => {
      drawPoster(data, photo, still ? 2 : 3)
        .then((p) => { if (alive) { shown.current = true; setSheet(p) } else p.canvas.width = 0 })
        .catch(() => { if (alive) setBroken(true) })
    }, shown.current ? 250 : 0)
    return () => { alive = false; clearTimeout(t) }
  }, [data, photo, still])
  useLayoutEffect(() => {
    const el = holder.current
    if (!el || !sheet || el.contains(sheet.canvas)) return
    const old = el.querySelector('canvas')
    if (old) { old.remove(); old.width = 0 }
    el.prepend(sheet.canvas)
  }, [sheet])
  if (broken) throw new Error('poster failed') // GameGate then offers the letter

  const wide = Math.min(1.1, (frame.w - 4) / POSTER_W)
  const fit = sheet ? (frame.h - 76) / sheet.h : 1
  // shrink a little to fit, but never so far that the charges are hard to read; then it scrolls
  const k = still ? Math.min(wide, fit) : Math.min(wide, Math.max(fit, 0.82))

  return (
    <div className="wt">
      <div className="wt-win" tabIndex={still ? -1 : 0} role="region" aria-label="ประกาศจับ">
        <div className="wt-sheet" ref={holder} style={{ width: POSTER_W * k, height: sheet ? sheet.h * k : 0, '--k': k } as CSSProperties}>
          {caught && sheet && <div className="rc-spot" style={{ top: sheet.stamp * k }}><span className="rc-stamp wt-stamp">จับได้แล้ว</span></div>}
          <div className="run-live"><p>ประกาศจับ {data.name}</p><ul>{data.charges.map((x, i) => <li key={i}>{x}</li>)}</ul><p>รางวัลนำจับ {data.reward}</p><p>พบล่าสุดที่ {data.seen}</p></div>
        </div>
      </div>
      <button type="button" className="gate-btn rc-pay" disabled={still || !sheet} onClick={() => {
        if (!caught) { setCaught(true); return }
        onWin({ title: `ประกาศจับ ${data.name}`, bg: '#5d3d26', photo: Boolean(photo), draw: (ctx, own) => posterStory(ctx, data, own ?? null) })
      }}>{caught ? 'เปิดจดหมาย' : 'มอบตัว'}</button>
      <p className="run-live" role="status">{caught ? 'ประทับตราจับได้แล้ว' : ''}</p>
    </div>
  )
}
