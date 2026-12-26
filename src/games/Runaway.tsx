import { useCallback, useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type PointerEvent as ReactPointerEvent } from 'react'
import { PRESETS } from './presets'
import type { PlayProps } from './registry'

const LAST = 6 // this dodge knocks the button over
const GROW = 0.05 // "yes" per dodge
const SHRINK = 0.035 // "no" per dodge; 56px high at the start, never under 44
const REST = 300 // ms between two dodges, so one tap or one mouse sweep counts once
const NEAR = 38 // px from the mouse to the button before it runs
const GAP = 8

interface Box { x: number; y: number; w: number; h: number } // x, y = centre
interface Point { x: number; y: number }
const hits = (a: Box, b: Box) => Math.abs(a.x - b.x) < (a.w + b.w) / 2 + GAP && Math.abs(a.y - b.y) < (a.h + b.h) / 2 + GAP
const inside = (b: Box, W: number, H: number): Box => ({ ...b, x: Math.min(W - b.w / 2, Math.max(b.w / 2, b.x)), y: Math.min(H - b.h / 2, Math.max(b.h / 2, b.y)) })

/** A free place inside the play area, well away from the finger and from where the button was. */
function findSpot(size: { w: number; h: number }, W: number, H: number, yes: Box, away: Point[]): Box | null {
  let best: Box | null = null
  let far = -1
  for (let i = 0; i < 90; i++) {
    const b: Box = { ...size, x: size.w / 2 + Math.random() * Math.max(0, W - size.w), y: size.h / 2 + Math.random() * Math.max(0, H - size.h) }
    if (hits(b, yes)) continue
    const d = Math.min(...away.map((p) => Math.hypot(p.x - b.x, p.y - b.y)), 9999)
    if (d > far) { best = b; far = d }
    if (d > Math.hypot(W, H) * 0.4) break // far enough; always taking the farthest would only bounce between two corners
  }
  return best
}

const SCRAPS = Array.from({ length: 34 }, (_, i) => {
  const r = (k: number) => ((i + 1) * k) % 1
  return { '--x': r(0.618) - 0.5, '--y': r(0.755), '--r': `${Math.round(r(0.37) * 900 - 450)}deg`, '--s': 0.6 + r(0.53) * 0.8 }
})

/** "Yes" stays put and grows; "no" runs off, gets sadder, then falls over and gives in. */
export default function Runaway({ c, play, frame, still, reduced, onWin }: PlayProps) {
  const base = PRESETS.runaway![0].play
  const text = (k: string) => (typeof play[k] === 'string' && (play[k] as string).trim()) || (base[k] as string)
  const typed = (Array.isArray(play.no) ? (play.no as string[]) : []).map((w) => w.trim()).filter(Boolean)
  const words = typed.length ? typed : (base.no as string[])
  const question = text('question')
  const photo = play.photo === 'hide' ? null : c.images?.find((i) => i.url)?.url ?? null

  const [n, setN] = useState(still ? 2 : 0)
  const [step, setStep] = useState<'ask' | 'fall' | 'ok' | 'said'>('ask')
  const label = step === 'ok' ? 'ก็ได้' : words[Math.min(n, words.length - 1)]

  const arena = useRef<HTMLDivElement>(null)
  const yes = useRef<HTMLButtonElement>(null)
  const no = useRef<HTMLButtonElement>(null)
  const spot = useRef<Point | null>(null)
  const finger = useRef<Point | null>(null)
  const calm = useRef(still) // true = change the words without running (keyboard, less motion)
  const lastMove = useRef(0)
  const lastDown = useRef(0)
  const timer = useRef(0)

  // a double tap on the start button must not answer the question
  useEffect(() => { lastMove.current = performance.now(); return () => clearTimeout(timer.current) }, [])

  /** Put "no" somewhere legal. Written straight to the element: this runs on every resize. */
  const place = useCallback((run: boolean) => {
    const a = arena.current, y = yes.current, b = no.current
    if (!a || !y || !b) return
    const W = a.clientWidth, H = a.clientHeight
    const k = step === 'ok' ? 1 : 1 - n * SHRINK
    const size = { w: b.offsetWidth * k, h: b.offsetHeight * k }
    const max = 1 + LAST * GROW // keep clear of the size "yes" will reach, not only its size now
    const yesBox: Box = { x: y.offsetLeft, y: y.offsetTop, w: y.offsetWidth * max, h: y.offsetHeight * max }
    const here = spot.current && inside({ ...size, ...spot.current }, W, H)
    const low = inside({ ...size, x: W / 2, y: yesBox.y + yesBox.h / 2 + size.h / 2 + 22 }, W, H)
    const stay = (box: Box | null) => (box && !hits(box, yesBox) ? box : null)
    const next = still ? stay(inside({ ...size, x: W * 0.74, y: H * 0.86 }, W, H)) ?? low
      : step === 'ok' || !here ? stay(low) ?? findSpot(size, W, H, yesBox, []) ?? low
      : run ? findSpot(size, W, H, yesBox, [here, ...(finger.current ? [finger.current] : [])]) ?? here
      : stay(here) ?? findSpot(size, W, H, yesBox, []) ?? here
    spot.current = { x: next.x, y: next.y }
    b.style.transition = run ? '' : 'none'
    b.style.transform = `translate(${next.x}px, ${next.y}px) translate(-50%, -50%) scale(${k})`
  }, [n, step, still])

  useLayoutEffect(() => { place(step === 'ask' && n > 0 && !calm.current) }, [place, n, step])
  useEffect(() => {
    if (!arena.current) return
    let first = true
    const ro = new ResizeObserver(() => { if (first) first = false; else place(false) }) // turning the phone
    ro.observe(arena.current)
    return () => ro.disconnect()
  }, [place])

  function dodge(quiet: boolean, at?: Point) {
    const now = performance.now()
    if (still || step !== 'ask' || now - lastMove.current < REST) return
    lastMove.current = now
    calm.current = quiet
    finger.current = at ?? null
    setN(n + 1)
    if (n + 1 < LAST) return
    if (reduced) { setStep('ok'); return }
    setStep('fall')
    timer.current = window.setTimeout(() => setStep('ok'), 620)
  }

  // the phone frame may be zoomed, so turn screen px into the arena's own px
  function local(e: ReactPointerEvent): Point {
    const r = arena.current!.getBoundingClientRect()
    const z = r.width / arena.current!.clientWidth || 1
    return { x: (e.clientX - r.left) / z, y: (e.clientY - r.top) / z }
  }
  function onMove(e: ReactPointerEvent) {
    if (reduced || e.pointerType === 'touch' || !spot.current || !no.current) return
    const p = local(e)
    const k = 1 - n * SHRINK
    const dx = Math.abs(p.x - spot.current.x) - (no.current.offsetWidth * k) / 2
    const dy = Math.abs(p.y - spot.current.y) - (no.current.offsetHeight * k) / 2
    if (Math.max(dx, dy) < NEAR) dodge(false, p)
  }
  function onNoDown(e: ReactPointerEvent) {
    lastDown.current = performance.now()
    if (!reduced) dodge(false, local(e))
  }
  function onNoClick() {
    const now = performance.now()
    if (step === 'ok') { if (now - lastMove.current > 900 || reduced && now - lastMove.current > REST) accept(); return }
    // no finger or mouse just before = keyboard or screen reader: never run away from them
    if (reduced || now - lastDown.current > 700) dodge(true)
  }
  function accept() {
    if (still || performance.now() - lastMove.current < REST) return
    clearTimeout(timer.current)
    setStep('said')
  }

  const win = () => onWin({
    title: `ถูกถามว่า\n"${question}"`,
    lines: n ? [`พยายามกด "ไม่" ${n} ครั้ง`, 'สุดท้ายก็ตกลง'] : ['ตอบตกลงตั้งแต่ครั้งแรก', 'ไม่ลองกด "ไม่" เลยด้วยซ้ำ'],
  })

  if (step === 'said') {
    return (
      <div className="run-said">
        {!reduced && <div className="scraps" aria-hidden style={{ '--w': `${frame.w}px`, '--h': `${Math.min(frame.h, 700)}px` } as CSSProperties}>{SCRAPS.map((s, i) => <i key={i} style={s as CSSProperties} />)}</div>}
        <div className="ticket">
          <div className="ticket-main"><h2 role="status" tabIndex={-1} ref={(el) => { el?.focus({ preventScroll: true }) }}>{text('reply')}</h2></div>
          <div className="ticket-stub"><button type="button" className="gate-btn" onClick={win}>เปิดจดหมาย</button></div>
        </div>
      </div>
    )
  }

  const wide = frame.w > frame.h * 1.15 && frame.w >= 480
  const len = Array.from(question).length
  const col = wide ? Math.min(frame.w, 860) / 2 : frame.w
  const size = Math.min(44, Math.max(22, col * (len > 40 ? 0.068 : len > 20 ? 0.085 : 0.108)))
  const pic = Math.min(170, col * 0.42, frame.h * (wide ? 0.42 : 0.23))

  return (
    <div className={`run${wide ? ' wide' : ''}`}>
      <div className="run-ask">
        {photo && <img className="run-pic" src={photo} alt="" style={{ width: pic, height: pic }} />}
        <h2 style={{ fontSize: size }}>{question}</h2>
      </div>
      <div className="run-arena" ref={arena} onPointerMove={onMove}>
        <button type="button" className="gate-btn run-yes" ref={yes} disabled={still} onClick={accept} style={{ scale: 1 + Math.min(n, LAST) * GROW }}>{text('yes')}</button>
        <button type="button" className={`run-no ${step}`} ref={no} disabled={still} aria-disabled={step === 'fall' || undefined} onPointerDown={onNoDown} onClick={onNoClick}><span>{label}</span></button>
        <p className="run-live" role="status">{n > 0 && !still ? `ปุ่มเปลี่ยนเป็น ${label}` : ''}</p>
      </div>
    </div>
  )
}
