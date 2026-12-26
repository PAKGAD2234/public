import type { GiftImage, PlayRow } from '../lib/types'
import { BLANK_QUESTION, QUIZ_BANK, QUIZ_MAX, QUIZ_MIN, questionProblem } from './quizData'

const keyOf = (i: GiftImage) => i.path ?? i.url ?? ''

/** Quiz questions: text, 2 to 4 choices, which one is right, a tease and one photo each. */
export function QuizFields({ list, images, onChange }: { list: PlayRow[]; images: GiftImage[]; onChange: (v: PlayRow[]) => void }) {
  const edit = (i: number, x: PlayRow) => onChange(list.map((q, k) => (k === i ? { ...q, ...x } : q)))
  const left = QUIZ_BANK.filter((b) => !list.some((q) => q.q === b.q))
  return (
    <div className="stack" style={{ gap: 14 }}>
      <span className="small muted row between">คำถาม {QUIZ_MIN} ถึง {QUIZ_MAX} ข้อ<small>{list.length}/{QUIZ_MAX}</small></span>
      {list.map((q, i) => {
        const n = Number(q.n) || 2
        const why = questionProblem(q)
        return (
          <fieldset className="qf" key={i}>
            <legend>ข้อ {i + 1}</legend>
            <div className="play-row">
              <input className="input" aria-label={`คำถามข้อ ${i + 1}`} placeholder="คำถาม" maxLength={80} value={q.q ?? ''} onChange={(e) => edit(i, { q: e.target.value })} />
              <button type="button" className="icon-btn" aria-label={`ลบข้อ ${i + 1}`} onClick={() => onChange(list.filter((_, k) => k !== i))}>✕</button>
            </div>
            <span className="small muted">กดวงกลมหน้าข้อที่ถูก</span>
            {['a', 'b', 'c', 'd'].slice(0, n).map((id, k) => (
              <div className="play-row" key={id}>
                <label className="qf-right"><input type="radio" name={`right-${i}`} checked={q.right === id} aria-label={`ข้อ ${i + 1} ตัวเลือก ${k + 1} คือข้อที่ถูก`} onChange={() => edit(i, { right: id })} /></label>
                <input className="input" aria-label={`ข้อ ${i + 1} ตัวเลือก ${k + 1}`} placeholder={`ตัวเลือก ${k + 1}`} maxLength={30} value={q[id] ?? ''} onChange={(e) => edit(i, { [id]: e.target.value })} />
              </div>
            ))}
            <div className="chips play-chips">
              {n < 4 && <button type="button" className="chip" onClick={() => edit(i, { n: String(n + 1) })}>เพิ่มตัวเลือก</button>}
              {n > 2 && <button type="button" className="chip" onClick={() => { const id = 'abcd'[n - 1]; edit(i, { n: String(n - 1), [id]: '', ...(q.right === id ? { right: '' } : {}) }) }}>ลบตัวเลือกสุดท้าย</button>}
            </div>
            <input className="input" aria-label={`คำแซวข้อ ${i + 1} ตอนตอบผิด`} placeholder="คำแซวตอนตอบผิด" maxLength={60} value={q.tease ?? ''} onChange={(e) => edit(i, { tease: e.target.value })} />
            {images.length > 0 && (
              <div className="pick" role="group" aria-label={`รูปประกอบข้อ ${i + 1}`}>
                <span className="small muted">รูปประกอบ</span>
                {images.map((im, k) => im.url && <button type="button" key={k} aria-label={`รูปที่ ${k + 1}`} aria-pressed={q.img === keyOf(im)} onClick={() => edit(i, { img: q.img === keyOf(im) ? '' : keyOf(im) })}><img src={im.url} alt="" /></button>)}
              </div>
            )}
            {why && <p className="qf-why">{why}</p>}
          </fieldset>
        )
      })}
      {list.length < QUIZ_MAX && (
        <>
          <button type="button" className="btn btn-soft sm" onClick={() => onChange([...list, BLANK_QUESTION])}>เพิ่มคำถามเอง</button>
          <label className="field">หรือหยิบคำถามสำเร็จรูป
            <select className="input" value="" onChange={(e) => { const b = left[Number(e.target.value)]; if (b) onChange([...list, b]) }}>
              <option value="">เลือกคำถาม</option>
              {left.map((b, k) => <option key={b.q} value={k}>{b.q}</option>)}
            </select>
          </label>
        </>
      )}
      <p className="small muted" style={{ margin: 0 }}>คนที่เก่งคอมอาจแอบดูคำตอบได้ อย่าใช้ควิซแทนรหัสลับ</p>
    </div>
  )
}

/** Which photos become cards, and a caption for each. */
export function PhotoFields({ list, images, pairs, onChange }: { list: PlayRow[]; images: GiftImage[]; pairs: number; onChange: (v: PlayRow[]) => void }) {
  const usable = images.filter((i) => i.url)
  const live = list.filter((r) => usable.some((i) => keyOf(i) === r.img)) // a deleted photo drops out by itself
  const used = live.length ? Math.min(live.length, pairs) : Math.min(usable.length, pairs)
  return (
    <div className="stack" style={{ gap: 8 }}>
      <span className="small muted">รูปบนการ์ด แตะเพื่อเลือก {pairs} รูป ถ้าไม่เลือกจะใช้รูปแรกๆ</span>
      {usable.length > 0 && (
        <div className="pick" role="group" aria-label="รูปบนการ์ด">
          {usable.map((im, k) => {
            const on = live.some((r) => r.img === keyOf(im))
            return <button type="button" key={k} aria-label={`รูปที่ ${k + 1}`} aria-pressed={on} disabled={!on && live.length >= pairs}
              onClick={() => onChange(on ? live.filter((r) => r.img !== keyOf(im)) : [...live, { img: keyOf(im), cap: '' }])}><img src={im.url!} alt="" /></button>
          })}
        </div>
      )}
      {live.map((r, i) => (
        <div className="play-row" key={r.img}>
          <img className="pick-one" src={usable.find((im) => keyOf(im) === r.img)!.url!} alt="" />
          <input className="input" aria-label={`แคปชันรูปที่เลือก ${i + 1}`} placeholder="แคปชันตอนจับคู่ได้" maxLength={40} value={r.cap ?? ''} onChange={(e) => onChange(live.map((x, k) => (k === i ? { ...x, cap: e.target.value } : x)))} />
        </div>
      ))}
      {live.length > pairs && <p className="qf-why">ระดับนี้ใช้ {pairs} รูป รูปที่เกินจะไม่ขึ้นบนการ์ด</p>}
      {used < pairs && <p className="qf-why">ตอนนี้มีรูป {used} จาก {pairs} คู่ ที่เหลือจะเป็นลายไอคอน เพิ่มรูปได้ในช่องรูปภาพด้านล่าง</p>}
    </div>
  )
}
