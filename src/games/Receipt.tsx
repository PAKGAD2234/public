import { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import type { PlayRow } from '../lib/types'
import { PRESETS } from './presets'
import { BILL_W, billStory, printBill, type Bill, type Printed } from './receiptArt'
import type { PlayProps } from './registry'

const LINE_MS = 105

/** A shop receipt comes out of the printer line by line, gets stamped unpaid, and is paid with a hug. */
export default function Receipt({ c, play, frame, still, reduced, onWin }: PlayProps) {
  const [step, setStep] = useState<'print' | 'due' | 'paid'>(still || reduced ? 'due' : 'print')
  const [paper, setPaper] = useState<Printed | null>(null)
  const [broken, setBroken] = useState(false)
  const [opened] = useState(() => new Date())
  const base = PRESETS.receipt![0].play
  const text = (k: string) => (typeof play[k] === 'string' && (play[k] as string).trim()) || (base[k] as string)
  const photo = play.photo === 'hide' ? null : c.images?.find((i) => i.url)?.url ?? null

  const key = JSON.stringify([play, c.to, c.from])
  const bill = useMemo<Bill>(() => {
    const rows = (Array.isArray(play.items) ? (play.items as PlayRow[]) : []).filter((r) => Object.values(r).some((x) => x.trim()))
    return {
      shop: text('shop'), due: text('due'), footer: text('footer'), date: opened,
      to: (c.to ?? '').replace(/^ถึง\s*/, '').trim() || 'เธอ', from: (c.from ?? '').trim(),
      items: rows.length ? rows : (base.items as PlayRow[]),
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- key holds every text used here
  }, [key, opened])

  const shown = useRef<HTMLCanvasElement | null>(null)
  useEffect(() => {
    let alive = true
    // in the editor every key press lands here: wait for a pause, and free each picture that is no longer shown
    const t = window.setTimeout(() => {
      printBill(bill, photo, still ? 2 : 3)
        .then((p) => { if (alive) { shown.current = p.canvas; setPaper(p) } else p.canvas.width = 0 })
        .catch(() => { if (alive) setBroken(true) })
    }, shown.current ? 250 : 0)
    return () => { alive = false; clearTimeout(t) }
  }, [bill, photo, still])

  const W = Math.min(340, frame.w - 8)
  const box = useRef<HTMLDivElement>(null)
  const sheet = useRef<HTMLDivElement>(null)
  // still pictures show the whole receipt; real ones stay readable and scroll
  const room = Math.max(120, frame.h - 118)
  const k = paper ? (still ? Math.min(W / BILL_W, room / paper.h) : W / BILL_W) : 1
  const printing = step === 'print'

  useLayoutEffect(() => {
    const el = sheet.current
    if (!paper || !el) return
    if (!el.contains(paper.canvas)) {
      const old = el.querySelector('canvas')
      if (old) { old.remove(); old.width = 0 }
      el.prepend(paper.canvas)
    }
    if (!printing) {
      el.style.transform = ''
      const b = box.current!
      const end = b.scrollHeight - b.clientHeight
      const at = paper.stamp * k
      b.scrollTop = at - end > 40 ? end : at - b.clientHeight * 0.6 // on a short screen the stamp matters more than the barcode
      return
    }
    const last = paper.h * k
    let i = 0
    const feed = (to: number) => { el.style.transform = `translateY(${last - to * k}px)`; if (box.current) box.current.scrollTop = box.current.scrollHeight }
    feed(8)
    const t = window.setInterval(() => {
      if (i < paper.steps.length) { feed(paper.steps[i++] + 8); return }
      clearInterval(t)
      setStep('due')
    }, LINE_MS)
    return () => clearInterval(t)
  }, [paper, printing, k, frame.h])

  // hand keyboard focus to the new button, but never take it from someone typing in the editor
  const payBtn = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    const now = document.activeElement
    if (step === 'due' && !still && (now === document.body || now?.closest('.gate'))) payBtn.current?.focus({ preventScroll: true })
  }, [step, still])

  if (broken) throw new Error('receipt failed') // GameGate then offers the letter

  const pay = play.pay ? text('pay') : 'จ่ายด้วยกอด'
  const win = () => onWin({
    title: `ใบเสร็จจาก${bill.shop}`, bg: '#20347d', photo: Boolean(photo),
    draw: (ctx, own) => billStory(ctx, bill, own ?? null),
  })

  return (
    <div className={`rc${still ? ' still' : ''}`}>
      <div className={`rc-win${printing ? ' feeding' : ''}`} ref={box} tabIndex={still || printing ? -1 : 0} role="region" aria-label="ใบเสร็จ" onClick={() => { if (printing && paper) setStep('due') }}>
        <div className="rc-sheet" ref={sheet} style={{ width: BILL_W * k, height: paper ? paper.h * k : 0, '--k': k } as CSSProperties}>
          {paper && !printing && (
            <div className="rc-spot" style={{ top: paper.stamp * k }}>
              <span className={`rc-stamp${step === 'paid' ? ' paid' : ''}`} key={step}>{step === 'paid' ? 'ชำระแล้ว' : 'ค้างชำระ'}</span>
            </div>
          )}
          <div className="run-live">
            <p>{bill.shop} ใบเสร็จรับรัก</p>
            <ul>{bill.items.map((r, i) => <li key={i}>{[r.name, r.qty, r.price].filter(Boolean).join(' ')}</li>)}</ul>
            <p>ยอดค้างชำระ {bill.due}</p><p>{bill.footer}</p><p>ใช้แลกได้แค่ความรัก</p>
          </div>
        </div>
      </div>
      <div className="rc-machine">
        {printing
          ? <p className="rc-busy" role="status">กำลังพิมพ์…</p>
          : <button type="button" className="gate-btn rc-pay" disabled={still} ref={payBtn}
              onClick={() => (step === 'paid' ? win() : setStep('paid'))}>{step === 'paid' ? 'เปิดจดหมาย' : pay}</button>}
        <p className="run-live" role="status">{step === 'paid' ? 'ประทับตราชำระแล้ว' : ''}</p>
      </div>
    </div>
  )
}
