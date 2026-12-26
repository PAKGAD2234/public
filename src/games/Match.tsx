import { useEffect, useRef, useState } from 'react'
import { LIcon } from '../components/Icon'
import type { PlayRow } from '../lib/types'
import { shuffled } from './ink'
import { PAIRS } from './pairs'
import type { PlayProps } from './registry'

const ICONS = ['heart', 'star', 'cat', 'music', 'moon', 'clover', 'bear', 'rose']
const BACKS = ['ของเรา', 'จำได้ไหม', 'วันนั้น', 'เก็บไว้นะ']
interface Face { id: string; url?: string; icon?: string; cap: string }

/** Every photo is loaded before the cards are shown; one that will not load becomes an icon. */
const ready = (url: string) => Promise.race([
  (() => { const i = new Image(); i.src = url; return i.decode().then(() => true, () => false) })(),
  new Promise<boolean>((r) => setTimeout(() => r(false), 9000)),
])

export default function Match(props: PlayProps) {
  const { c, play } = props
  const pairs = PAIRS[play.level as string] ?? PAIRS.easy
  const all = (c.images ?? []).filter((i) => i.url)
  const rows = Array.isArray(play.photos) ? (play.photos as PlayRow[]) : []
  const chosen = rows.flatMap((r) => { const i = all.find((x) => (x.path ?? x.url) === r.img); return i ? [{ url: i.url!, cap: r.cap?.trim() ?? '' }] : [] })
  const photos = (chosen.length ? chosen : all.map((i) => ({ url: i.url!, cap: '' }))).slice(0, pairs)
  const faces: Face[] = Array.from({ length: pairs }, (_, i) => (photos[i] ? { id: `p${i}`, ...photos[i] } : { id: `i${i}`, icon: ICONS[i], cap: '' }))
  // other photos or another level = a new deck; editing a caption is not
  return <Deck key={faces.map((f) => f.url ?? f.icon).join()} {...props} faces={faces} />
}

function Deck({ play, frame, still, reduced, onWin, faces }: PlayProps & { faces: Face[] }) {
  const n = faces.length
  const [seed] = useState(() => String(Math.random()))
  const [bad, setBad] = useState<string[]>([])
  const [loaded, setLoaded] = useState(0)
  const [step, setStep] = useState<'load' | 'peek' | 'play' | 'won'>(still ? 'play' : 'load')
  const [open, setOpen] = useState<number[]>([])
  const [found, setFound] = useState<string[]>(still ? [faces[0].id] : [])
  const [moves, setMoves] = useState(0)
  const timer = useRef(0)
  const next = useRef<HTMLButtonElement>(null)
  const deck = shuffled(faces.flatMap((f) => [f, f]), still ? 'still' : seed)
  const photos = faces.filter((f) => f.url).length

  useEffect(() => {
    if (still) return
    let alive = true
    Promise.all(faces.filter((f) => f.url).map(async (f) => {
      const ok = await ready(f.url!)
      if (!alive) return
      setLoaded((x) => x + 1)
      if (!ok) setBad((b) => [...b, f.id])
    })).then(() => {
      if (!alive) return
      setStep('peek')
      timer.current = window.setTimeout(() => setStep('play'), 2000)
    })
    return () => { alive = false; clearTimeout(timer.current) }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- Deck is remounted when the photos change
  }, [])
  useEffect(() => { if (step === 'won') next.current?.focus({ preventScroll: true }) }, [step])

  function tap(i: number) {
    if (still || step !== 'play' || open.length >= 2 || open.includes(i) || found.includes(deck[i].id)) return
    if (!open.length) { setOpen([i]); return }
    setMoves(moves + 1)
    if (deck[open[0]].id === deck[i].id) {
      const now = [...found, deck[i].id]
      setFound(now); setOpen([])
      if (now.length === n) timer.current = window.setTimeout(() => setStep('won'), reduced ? 0 : 900)
      return
    }
    setOpen([open[0], i])
    timer.current = window.setTimeout(() => setOpen([]), 950)
  }
  function hint() {
    if (open.length >= 2) return
    const id = faces.find((f) => !found.includes(f.id))?.id
    setOpen(deck.flatMap((f, i) => (f.id === id ? [i] : [])))
    timer.current = window.setTimeout(() => setOpen([]), 1300)
  }

  if (step === 'load') return <p className="gate-wait" role="status">กำลังวางรูปลงบนโต๊ะ {loaded}/{photos}</p>

  const last = faces.find((f) => f.id === found[found.length - 1])
  const stuck = moves > n * 4 && step === 'play'
  const GAP = 8, W = Math.min(frame.w, 640), H = Math.max(frame.h - 150, 190)
  let cols = 2, cell = 0
  for (let k = 2; k <= 8; k++) {
    const r = Math.ceil((n * 2) / k)
    if ((n * 2) % k) continue // full rows only
    const s = Math.min((W - (k - 1) * GAP) / k, (H - (r - 1) * GAP) / r, 150)
    if (s > cell) { cell = s; cols = k }
  }
  const say = step === 'won' ? (typeof play.win === 'string' && play.win.trim()) || 'จำแม่นขนาดนี้ ให้เต็มร้อยเลย'
    : step === 'peek' ? 'จำไว้ให้ดีนะ' : last?.cap || (found.length ? `เจอแล้ว ${found.length} จาก ${n} คู่` : 'แตะเปิดทีละ 2 ใบ')

  return (
    <div className="mt">
      <p className="mt-say" role="status">{say}</p>
      <div className="mt-grid" style={{ gridTemplateColumns: `repeat(${cols}, ${Math.max(44, Math.floor(cell))}px)`, gap: GAP }}>
        {deck.map((f, i) => {
          const got = found.includes(f.id)
          const up = got || open.includes(i) || step === 'peek'
          const icon = f.icon ?? (bad.includes(f.id) ? ICONS[Number(f.id.slice(1))] : null)
          const what = icon ? 'ลายไอคอน' : f.cap || `รูปที่ ${Number(f.id.slice(1)) + 1}`
          return (
            <button type="button" key={i} className={`mt-card${up ? ' up' : ''}${got ? ' got' : ''}`} disabled={still} aria-disabled={got || undefined}
              aria-label={`ใบที่ ${i + 1} ${up ? what : 'ยังไม่เปิด'}${got ? ' จับคู่แล้ว' : ''}`} onClick={() => tap(i)}>
              <span className="mt-in">
                <span className="mt-back">{cell > 62 && BACKS[(i * 7 + Math.floor(i / cols)) % BACKS.length]}</span>
                <span className="mt-face">{icon ? <LIcon name={icon} size={Math.floor(cell * 0.6)} trigger="hover" /> : <img src={f.url} alt="" draggable={false} data-fly={got || undefined} />}</span>
              </span>
            </button>
          )
        })}
      </div>
      <div className="mt-foot">
        {step === 'won' && <button type="button" className="gate-btn" ref={next} onClick={() => onWin({ title: 'จำเรื่องของเราได้ครบ', lines: [`ใน ${moves} ครั้ง`] })}>เปิดจดหมาย</button>}
        {stuck && <button type="button" className="gate-btn" onClick={hint}>ใบ้ให้หน่อย</button>}
      </div>
    </div>
  )
}
