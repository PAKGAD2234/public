import { Component, Suspense, useCallback, useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore, type ReactNode } from 'react'
import Effects from '../components/Effects'
import { Letter, useMusic } from '../components/GiftParts'
import StorySheet from '../components/StorySheet'
import type { StoryCard } from '../lib/storyImage'
import type { GiftContent, TemplateConfig } from '../lib/types'
import { PAPER_IDS, PLAY, mergePlay, type PlayId } from './play'
import { GAMES, preload } from './registry'

type Phase = 'start' | 'play' | 'lost' | 'letter'
const LIVES = 3

const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)')
const onMotion = (cb: () => void) => { motionQuery.addEventListener('change', cb); return () => motionQuery.removeEventListener('change', cb) }

/** A broken or undownloaded game must never keep someone from their gift. */
class Safety extends Component<{ fallback: ReactNode; children: ReactNode }, { broken: boolean }> {
  state = { broken: false }
  static getDerivedStateFromError() { return { broken: true } }
  render() { return this.state.broken ? this.props.fallback : this.props.children }
}

/** Wraps every game and funny paper: start, play, then the same letter the other layouts use. */
export default function GameGate({ id, c, config, autoOpen, startAt }: { id: PlayId; c: GiftContent; config: TemplateConfig; autoOpen: boolean; startAt?: number }) {
  const info = PLAY[id]
  const isGame = !(PAPER_IDS as string[]).includes(id)
  const still = startAt !== undefined
  const [phase, setPhase] = useState<Phase>(autoOpen || (startAt ?? 0) >= 2 ? 'letter' : startAt === 1 ? 'play' : 'start')
  const [losses, setLosses] = useState(0)
  const [story, setStory] = useState<StoryCard>({ title: 'ได้การ์ดจากคนพิเศษ' })
  const [sheet, setSheet] = useState(false)
  const [frame, setFrame] = useState({ w: 0, h: 0 })
  const reduced = useSyncExternalStore(onMotion, () => motionQuery.matches)
  const music = useMusic(c)
  const Game = GAMES[id]

  useEffect(() => { if (!still) preload(id) }, [id, still])

  // the play area is measured from the card itself; clientWidth ignores the zoom used by small mock-ups
  const measure = useCallback((el: HTMLDivElement | null) => {
    if (!el) return
    const ro = new ResizeObserver(() => setFrame((f) => (f.w === el.clientWidth && f.h === el.clientHeight ? f : { w: el.clientWidth, h: el.clientHeight })))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  // after a tap, move focus along with the screen (keyboard and screen readers)
  const stage = useRef<HTMLDivElement>(null)
  const go = (p: Phase) => { setPhase(p); requestAnimationFrame(() => stage.current?.focus({ preventScroll: true })) }
  // photos marked data-fly in a game travel from there to their place in the letter
  const flying = useRef(new Map<string, DOMRect>())
  const letter = (s?: StoryCard) => {
    flying.current.clear()
    if (!reduced) stage.current?.querySelectorAll<HTMLImageElement>('img[data-fly]').forEach((i) => flying.current.set(i.src, i.getBoundingClientRect()))
    if (s) setStory(s)
    go('letter')
  }
  useLayoutEffect(() => {
    if (phase !== 'letter' || !flying.current.size) return
    const paper = stage.current?.querySelector<HTMLElement>('.letter')
    if (paper) paper.style.animation = 'none' // the paper must hold still while the photos land on it
    stage.current?.querySelectorAll<HTMLImageElement>('.letter img').forEach((img, i) => {
      const from = flying.current.get(img.src)
      const el = img.closest<HTMLElement>('.pb-photo') ?? img
      const to = el.getBoundingClientRect()
      if (!from || !to.width) return
      const zoom = stage.current!.getBoundingClientRect().width / stage.current!.offsetWidth || 1
      const x = (from.left + from.width / 2 - to.left - to.width / 2) / zoom, y = (from.top + from.height / 2 - to.top - to.height / 2) / zoom
      el.animate([{ translate: `${x}px ${y}px`, scale: String(from.width / to.width) }, { translate: '0 0', scale: '1' }], { duration: 700, delay: i * 50, easing: 'cubic-bezier(.77, 0, .175, 1)', fill: 'backwards' })
    })
    flying.current.clear()
  }, [phase])
  const over = useRef(false) // a fast double tap must not win and lose the same round
  const once = (fn: () => void) => { if (!over.current && !still) { over.current = true; fn() } }
  const begin = () => { over.current = false; go('play') }

  return (
    <>
      <div className={`gift-stage gate gate-${phase}`} ref={stage} tabIndex={-1}>
        <Effects effect={c.effect ?? 'hearts'} active={phase === 'letter' && !still} />

        {(phase === 'start' || phase === 'lost') && (
          <div className="ticket" key={phase}>
            <div className="ticket-main">
              {phase === 'start' ? <>
                <p className="ticket-to">{c.to || 'ถึงเธอ'}</p>
                <h2>{info.invite}</h2>
              </> : <>
                <p className="ticket-to">โดนเจาะตั๋วไป {Math.min(losses, LIVES)} รู</p>
                <h2>{losses >= LIVES ? 'เอาน่า เห็นความพยายามแล้ว' : 'เกือบแล้ว ลองอีกทีนะ'}</h2>
              </>}
              {isGame && !info.safe && <div className="punches" role="img" aria-label={`แพ้ไป ${Math.min(losses, LIVES)} จาก ${LIVES} ครั้ง`}>{Array.from({ length: LIVES }, (_, i) => <i key={i} className={i < losses ? 'hit' : ''} />)}</div>}
            </div>
            <div className="ticket-stub">
              {phase === 'start'
                ? <button type="button" className="gate-btn" onClick={() => { music.play(); begin() }}>{c.button || info.button}</button>
                : <>
                    <button type="button" className="gate-btn" onClick={begin}>เล่นอีกครั้ง</button>
                    {losses >= LIVES && <button type="button" className="gate-btn ghost" onClick={() => letter({ title: 'แพ้ 3 รอบ แต่เขายอมให้ผ่านเพราะสงสาร' })}>ยอมให้ผ่านเพราะสงสาร</button>}
                  </>}
            </div>
          </div>
        )}

        {phase === 'play' && (
          <div className="gate-area" ref={measure}>
            <Safety fallback={<div className="gate-card"><h2>เกมนี้เปิดไม่ขึ้น</h2><p>ไม่เป็นไร จดหมายยังอยู่ครบ</p><button type="button" className="gate-btn" onClick={() => letter()}>เปิดจดหมายเลย</button></div>}>
              <Suspense fallback={<p className="gate-wait" role="status">กำลังเตรียมของ…</p>}>
                {frame.w > 0 && <Game key={losses} id={id} c={c} play={mergePlay(id, config, c)} frame={frame} still={still} reduced={reduced}
                  onWin={(s) => once(() => letter(s))} onLose={() => once(() => { setLosses((n) => n + 1); go('lost') })} />}
              </Suspense>
            </Safety>
          </div>
        )}

        {phase === 'letter' && (
          <div className="gate-end">
            <Letter c={c} />
            {!still && <div className="gate-after">
              <button type="button" className="gate-btn" onClick={() => setSheet(true)}>{story.save ?? 'เซฟลงสตอรี่'}</button>
              {isGame && <button type="button" className="gate-btn" onClick={() => { setLosses(0); go('start') }}>เล่นอีกรอบ</button>}
            </div>}
          </div>
        )}
      </div>
      {music.el}
      {sheet && <StorySheet card={story} photo={c.images?.find((i) => i.url)?.url ?? null} onClose={() => setSheet(false)} />}
    </>
  )
}
