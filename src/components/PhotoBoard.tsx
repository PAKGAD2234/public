import { useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent } from 'react'
import type { GiftContent, GiftImage, PhotoLayout } from '../lib/types'

export const PHOTO_LAYOUTS: { id: PhotoLayout; label: string }[] = [
  { id: 'classic', label: 'แบบเดิม' }, { id: 'row', label: 'แนวนอน' }, { id: 'column', label: 'แนวตั้ง' },
  { id: 'grid', label: 'ตาราง' }, { id: 'circle', label: 'วงกลม' }, { id: 'pile', label: 'กองโพลารอยด์' },
]

/** Gifts without a chosen layout or a dragged photo keep the original look, so links already sent never change. */
export const usesBoard = (c: GiftContent) => Boolean((c.photo_layout && c.photo_layout !== 'classic') || c.images?.some((i) => i.x !== undefined))

/** centre (x across, y down) and width in % of the board width; r = tilt */
interface Slot { x: number; y: number; w: number; r: number }
const TALL = 1.12 // a photo with its white frame is a little taller than wide

/** Rows of equal photos, each row centred. */
function rows(n: number, cols: number, w: number, gap: number, tilt: (i: number) => number): Slot[] {
  return Array.from({ length: n }, (_, i) => {
    const row = Math.floor(i / cols)
    const inRow = Math.min(cols, n - row * cols)
    return { x: 50 + ((i % cols) - (inRow - 1) / 2) * (w + gap), y: 4 + w * TALL / 2 + row * (w * TALL + gap), w, r: tilt(i) }
  })
}

function slots(layout: PhotoLayout, n: number): { list: Slot[]; height: number } {
  let list: Slot[]
  if (layout === 'row') {
    const cols = n > 5 ? Math.ceil(n / 2) : n
    list = rows(n, cols, Math.min(46, 94 / cols - 2), 2, () => 0)
  } else if (layout === 'column') {
    list = n > 3
      ? rows(n, 2, 43, 4, () => 0).map((s, i) => ({ ...s, x: i % 2 ? 73.5 : 26.5, y: s.y + (i % 2 ? 10 : 0) }))
      : rows(n, 1, 56, 4, () => 0)
  } else if (layout === 'grid') {
    const cols = n === 1 ? 1 : n === 2 || n === 4 ? 2 : 3
    list = rows(n, cols, [62, 45, 30][cols - 1], 3, () => 0)
  } else if (layout === 'circle' && n > 2) {
    const w = n <= 4 ? 32 : n <= 6 ? 27 : n <= 8 ? 23 : 20
    const rad = 48 - w * 0.58
    list = Array.from({ length: n }, (_, i) => {
      const a = (i / n) * Math.PI * 2 - Math.PI / 2
      return { x: 50 + Math.cos(a) * rad, y: 50 + Math.sin(a) * rad, w, r: 0 }
    })
  } else if (layout === 'pile') {
    const tilt = [-7, 6, -3, 9, -10, 4, -5, 8, -2, 5]
    const at = [[34, 32], [66, 36], [48, 60], [27, 68], [73, 70], [50, 30], [30, 48], [70, 52], [44, 74], [58, 48]]
    list = Array.from({ length: n }, (_, i) => ({ x: n === 1 ? 50 : at[i % 10][0], y: at[i % 10][1], w: n > 5 ? 38 : 46, r: tilt[i % 10] }))
  } else {
    list = rows(n, n === 4 ? 2 : Math.min(n, 3), 30, 3, (i) => (i % 2 ? 1 : -1) * (3 + (i % 4)))
  }
  return { list, height: Math.max(...list.map((s) => s.y + s.w * TALL / 2)) + 4 }
}

const clamp = (v: number) => Math.round(Math.min(94, Math.max(6, v)) * 10) / 10

/** The photo area of the letter. The editor passes onMove, which makes every photo draggable. */
export default function PhotoBoard({ images, layout = 'classic', disabled, onMove }: {
  images: GiftImage[]; layout?: PhotoLayout; disabled?: boolean; onMove?: (i: number, pos: { x: number; y: number }) => void
}) {
  const board = useRef<HTMLDivElement>(null)
  const grab = useRef<{ i: number; id: number; dx: number; dy: number; at?: { x: number; y: number } } | null>(null)
  const [drag, setDrag] = useState<{ i: number; x: number; y: number } | null>(null)
  if (!images.length) return null
  const { list, height } = slots(layout, images.length)
  const canMove = Boolean(onMove) && !disabled

  // positions are stored in % of the board's own width / height, so they fit any screen
  const base = (i: number) => ({ x: images[i].x ?? list[i].x, y: images[i].y ?? (list[i].y / height) * 100 })
  const point = (e: PointerEvent) => {
    const b = board.current!.getBoundingClientRect()
    return { x: ((e.clientX - b.left) / b.width) * 100, y: ((e.clientY - b.top) / b.height) * 100 }
  }
  const handlers = (i: number) => canMove ? {
    onPointerDown: (e: PointerEvent<HTMLElement>) => {
      if (grab.current || e.button !== 0) return
      const p = point(e), b = base(i)
      e.currentTarget.setPointerCapture(e.pointerId)
      grab.current = { i, id: e.pointerId, dx: b.x - p.x, dy: b.y - p.y }
    },
    onPointerMove: (e: PointerEvent) => {
      const g = grab.current
      if (g?.id !== e.pointerId) return
      const p = point(e)
      // kept in the ref too: a quick flick can end before React has drawn the last move
      g.at = { x: clamp(p.x + g.dx), y: clamp(p.y + g.dy) }
      setDrag({ i: g.i, ...g.at })
    },
    onPointerUp: (e: PointerEvent) => {
      const g = grab.current
      if (g?.id !== e.pointerId) return
      grab.current = null
      if (g.at) onMove!(g.i, g.at)
      setDrag(null)
    },
    onPointerCancel: () => { grab.current = null; setDrag(null) },
    onKeyDown: (e: KeyboardEvent) => {
      const d = ({ ArrowLeft: [-2, 0], ArrowRight: [2, 0], ArrowUp: [0, -2], ArrowDown: [0, 2] } as Record<string, number[]>)[e.key]
      if (!d) return
      e.preventDefault()
      const b = base(i)
      onMove!(i, { x: clamp(b.x + d[0]), y: clamp(b.y + d[1]) })
    },
    tabIndex: 0, role: 'button', 'aria-label': `รูปที่ ${i + 1} ลากหรือกดลูกศรเพื่อย้าย`,
  } : {}

  return (
    <div className={`photo-board${onMove ? ' editing' : ''}`} ref={board} style={{ aspectRatio: `100 / ${height}` }}>
      {images.map((img, i) => {
        const active = drag?.i === i
        const at = active ? drag : base(i)
        return (
          <div key={img.path ?? i} className={`pb-photo${active ? ' drag' : ''}`} {...handlers(i)}
            style={{ left: `${at.x}%`, top: `${at.y}%`, width: `${list[i].w}%`, zIndex: active ? 999 : img.z ?? 0, '--r': `${list[i].r}deg` } as CSSProperties}>
            {img.url && <img src={img.url} alt="" draggable={false} decoding="async" />}
          </div>
        )
      })}
    </div>
  )
}
