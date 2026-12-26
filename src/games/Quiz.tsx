import { useEffect, useRef, useState } from 'react'
import type { PlayRow } from '../lib/types'
import { shuffled } from './ink'
import { QUIZ_SAMPLE, questionProblem } from './quizData'
import type { PlayProps } from './registry'

const MARK = ['ก', 'ข', 'ค', 'ง']
const PRAISE = ['ถูกต้อง', 'แม่นมาก', 'จำได้ด้วย', 'เก่งเกินไปแล้ว']
const rank = (score: number, n: number) =>
  score === n ? 'แฟนพันธุ์แท้' : score === 0 ? 'ขอดูบัตรประชาชนหน่อย ใช่คนเดียวกันไหม' : score * 2 >= n ? 'รู้จักกันดีนี่นา' : 'คบกันมาได้ไงเนี่ย'

/** An exam paper about the sender. A wrong answer may be tried again, but only first answers score. */
export default function Quiz({ c, play, frame, still, onWin, onLose }: PlayProps) {
  const own = (Array.isArray(play.questions) ? (play.questions as PlayRow[]) : []).filter((q) => !questionProblem(q))
  const list = own.length ? own : QUIZ_SAMPLE
  const n = list.length
  const need = play.pass === 'all' ? n : Math.ceil(n * (play.pass === 'most' ? 0.75 : 0.5))

  const [seed] = useState(() => String(Math.random())) // a new order every round
  const [at, setAt] = useState(0)
  const [score, setScore] = useState(0)
  const [wrong, setWrong] = useState<string[]>([])
  const [step, setStep] = useState<'ask' | 'right' | 'end'>('ask')
  const busy = useRef(0)
  const timer = useRef(0)
  const head = useRef<HTMLHeadingElement>(null)
  useEffect(() => { busy.current = performance.now() + 300; return () => clearTimeout(timer.current) }, [])
  useEffect(() => { if (!still && (at > 0 || step === 'end')) head.current?.focus({ preventScroll: true }) }, [at, step, still])

  const i = Math.min(at, n - 1) // the editor may remove questions while the preview runs
  const q = list[i]
  const ids = ['a', 'b', 'c', 'd'].slice(0, Number(q.n) || 2)
  const order = still ? ids : shuffled(ids, seed + i)
  const pic = q.img ? c.images?.find((x) => (x.path ?? x.url) === q.img)?.url : null

  function pick(id: string) {
    const now = performance.now()
    if (still || step !== 'ask' || now < busy.current || wrong.includes(id)) return
    if (id !== q.right) { busy.current = now + 350; setWrong([...wrong, id]); return }
    const first = wrong.length === 0
    if (first) setScore(score + 1)
    setStep('right')
    timer.current = window.setTimeout(() => {
      busy.current = performance.now() + 250
      setWrong([])
      if (i + 1 >= n) setStep('end')
      else { setAt(i + 1); setStep('ask') }
    }, 1000)
  }

  if (step === 'end') {
    const pass = score >= need
    return (
      <div className="qz qz-end">
        <p className="qz-top">ผลสอบวิชาเรื่องของเรา</p>
        <p className="qz-score" aria-label={`ได้ ${score} จาก ${n} คะแนน`}><b>{score}</b><i>{n}</i></p>
        <h2 ref={head} tabIndex={-1}>{rank(score, n)}</h2>
        {!pass && <p>ต้องได้ {need} คะแนนถึงจะผ่าน นับเฉพาะข้อที่ตอบถูกตั้งแต่ครั้งแรก</p>}
        <button type="button" className="gate-btn" onClick={() => (pass ? onWin({ title: rank(score, n), lines: [`สอบวิชาเรื่องของเรา ได้ ${score} เต็ม ${n}`] }) : onLose())}>{pass ? 'เปิดจดหมาย' : 'ส่งใบสอบแล้วแก้ตัว'}</button>
      </div>
    )
  }

  const size = Math.min(150, frame.h * 0.22)
  return (
    <div className="qz">
      <p className="qz-top"><span>ข้อ {i + 1} จาก {n}</span></p>
      <div className="qz-bar" role="progressbar" aria-label="ทำไปแล้ว" aria-valuemin={0} aria-valuemax={n} aria-valuenow={i}>{list.map((_, k) => <i key={k} className={k < i || (k === i && step === 'right') ? 'on' : ''} />)}</div>
      <div className={`qz-body${wrong.length ? ' shake' : ''}`} key={`${i}-${wrong.length}`}>
        {pic && <img src={pic} alt="" style={{ width: size, height: size }} />}
        <h2 ref={head} tabIndex={-1}>{q.q}</h2>
      </div>
      <div className="qz-choices">
        {order.map((id, k) => {
          const no = wrong.includes(id)
          const yes = step === 'right' && id === q.right
          return (
            <button type="button" key={`${i}${id}`} className={`qz-choice${no ? ' no' : ''}${yes ? ' yes' : ''}`} aria-disabled={no || undefined} disabled={still} onClick={() => pick(id)}>
              <b>{MARK[k]}</b><span>{q[id]}</span>{no && <em>ผิด</em>}{yes && <em>ถูก</em>}
            </button>
          )
        })}
      </div>
      <p className={`qz-say${step === 'right' ? ' good' : ''}`} role="status">{step === 'right' ? PRAISE[i % PRAISE.length] : wrong.length ? q.tease || 'ยังไม่ใช่ ลองอีกที' : ''}</p>
    </div>
  )
}
