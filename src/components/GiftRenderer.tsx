import { useEffect, useRef, useState, type CSSProperties, type PointerEvent as ReactPointerEvent } from 'react'
import Effects from './Effects'
import PhotoBoard, { usesBoard } from './PhotoBoard'
import { LIcon, ON_DARK } from './Icon'
import { EnvelopeArt, envStyle } from './Envelopes'
import { pauseOffscreen } from '../lib/inView'
import { fromLabel, type GiftContent, type Layout, type TemplateConfig } from '../lib/types'

interface Props {
  layout: Layout
  config: TemplateConfig
  content: GiftContent
  /** compact = inside cards / editor frame; full = recipient screen */
  variant?: 'compact' | 'full'
  autoOpen?: boolean
  /** for still mock-ups: envelope 0 closed / 2 letter; story -1 cover, 0..n pages, n = final letter */
  startAt?: number
}

/**
 * The one central renderer. Every template is just data (layout + config + content)
 * drawn by this component, so new templates need no new pages.
 */
export default function GiftRenderer({ layout, config, content, variant = 'full', autoOpen = false, startAt }: Props) {
  const merged: GiftContent = { ...(config.defaults ?? {}), ...stripEmpty(content) }
  // envelope designs bring their own page background and accent (the plain pink one follows the template theme)
  const env = layout === 'envelope' && merged.envelope && merged.envelope !== 'classic' ? envStyle(merged.envelope) : null
  const color = merged.color || env?.accent || '#ff4d8d'
  const font = merged.font || config.fonts?.[0] || 'Mali'
  const style = {
    '--gift-color': color,
    '--gift-bg': env?.bg || config.theme?.bg || 'linear-gradient(160deg,#ffe3ef,#f3dcff 55%,#dbe8ff)',
    '--gift-env': config.theme?.envelope || '#ffd0e2',
    '--gift-seal': config.theme?.seal || color,
    fontFamily: `'${font}', 'Mali', sans-serif`,
  } as CSSProperties

  return (
    <div className={`gift gift-${variant}`} style={style} ref={pauseOffscreen}>
      {layout === 'story'
        ? <StoryLayout c={merged} autoOpen={autoOpen} startAt={startAt} />
        : <EnvelopeLayout c={merged} autoOpen={autoOpen} startAt={startAt} />}
    </div>
  )
}

function stripEmpty(c: GiftContent): GiftContent {
  const out: Record<string, unknown> = {}
  for (const [k, v] of Object.entries(c ?? {})) {
    if (v === '' || v === null || v === undefined) continue
    if (Array.isArray(v) && v.length === 0 && k !== 'images') continue
    out[k] = v
  }
  return out as GiftContent
}

function useMusic(c: GiftContent) {
  const ref = useRef<HTMLAudioElement | null>(null)
  const [muted, setMuted] = useState(false)
  const play = () => { ref.current?.play().catch(() => {}) }
  useEffect(() => { if (ref.current) ref.current.muted = muted }, [muted])
  const el = c.music?.file_url
    ? <>
        <audio ref={ref} src={c.music.file_url} loop preload="auto" />
        <button className="gift-mute" onClick={() => setMuted((m) => !m)} aria-label="เปิด/ปิดเสียง" style={{ opacity: muted ? .55 : 1 }}><LIcon name="music" size={26} trigger={muted ? 'hover' : 'loop'} /></button>
      </>
    : null
  return { el, play }
}

function EnvelopeLayout({ c, autoOpen, startAt }: { c: GiftContent; autoOpen: boolean; startAt?: number }) {
  const [stage, setStage] = useState<0 | 1 | 2>(startAt === 2 || autoOpen ? 2 : 0)
  const music = useMusic(c)
  const images = (c.images ?? []).filter((i) => i.url)
  const open = () => {
    music.play()
    setStage(1)
    setTimeout(() => setStage(2), 1100)
  }

  return (
    <div className="gift-stage">
      <Effects effect={c.effect ?? 'hearts'} active={stage > 0} />
      {stage < 2 && (
        <div className={`env ${stage === 1 ? 'env-open' : ''}`}>
          <p className="env-to">{c.to || 'ถึงเธอ'}</p>
          <div className="env-body env-art"><EnvelopeArt id={c.envelope} open={stage === 1} /></div>
          {stage === 0 && <button className="btn btn-gift" onClick={open}><LIcon name="mail" size={26} trigger="loop" delay={1500} colors={ON_DARK} />{c.button || 'เปิดจดหมาย'}</button>}
        </div>
      )}
      {stage === 2 && (
        <div className={`letter pop-in paper paper-${envStyle(c.envelope).paper}`}>
          <h2 className="letter-title">{c.title}</h2>
          <div className="letter-msg">
            {(c.message ?? '').split('\n').map((line, i) => (
              <p key={i} style={{ animationDelay: `${0.25 + i * 0.35}s` }}>{line || '\u00a0'}</p>
            ))}
          </div>
          {usesBoard(c) && images.length > 0 && <PhotoBoard images={images} layout={c.photo_layout} />}
          {!usesBoard(c) && images.length > 0 && (
            <div className="letter-photos">
              {images.map((img, i) => (
                <img key={i} src={img.url!} alt="" style={{ ['--r' as string]: `${(i % 2 ? 1 : -1) * (3 + i)}deg` }} />
              ))}
            </div>
          )}
          {c.from && <p className="letter-from">{fromLabel(c) && <span className="from-label">{fromLabel(c)}</span>}{c.from}</p>}
        </div>
      )}
      {music.el}
    </div>
  )
}

function StoryLayout({ c, autoOpen, startAt }: { c: GiftContent; autoOpen: boolean; startAt?: number }) {
  const images = (c.images ?? []).filter((i) => i.url)
  const pages = c.pages?.length ? c.pages : [{ text: c.message ?? '' }]
  const total = pages.length + 1 // + final message
  const [i, setI] = useState(startAt !== undefined ? Math.min(startAt, total - 1) : autoOpen ? 0 : -1)
  const music = useMusic(c)
  const start = () => { music.play(); setI(0) }
  // swipe between pages (finger or mouse drag), no next/prev buttons
  const [dir, setDir] = useState<1 | -1>(1)
  const [dx, setDx] = useState(0)
  const drag = useRef<{ x: number; y: number; id: number } | null>(null)
  const go = (n: number) => {
    if (n < 0 || n > total - 1 || n === i) return
    setDir(n > i ? 1 : -1); setI(n)
  }
  const interactive = startAt === undefined // still mock-ups don't react
  const swipe = i >= 0 && interactive ? {
    onPointerDown: (e: ReactPointerEvent) => { drag.current = { x: e.clientX, y: e.clientY, id: e.pointerId } },
    onPointerMove: (e: ReactPointerEvent) => {
      const d = drag.current
      if (!d || d.id !== e.pointerId) return
      const mx = e.clientX - d.x
      if (Math.abs(mx) > Math.abs(e.clientY - d.y)) {
        // resist at the ends
        setDx((i === 0 && mx > 0) || (i === total - 1 && mx < 0) ? mx / 4 : mx)
      }
    },
    onPointerUp: (e: ReactPointerEvent) => {
      const d = drag.current
      drag.current = null
      if (!d) return
      const mx = e.clientX - d.x
      setDx(0)
      if (mx < -50) go(i + 1)
      else if (mx > 50) go(i - 1)
    },
    onPointerCancel: () => { drag.current = null; setDx(0) },
  } : {}
  useEffect(() => {
    if (i < 0 || !interactive) return
    const k = (e: KeyboardEvent) => { if (e.key === 'ArrowRight') go(i + 1); if (e.key === 'ArrowLeft') go(i - 1) }
    window.addEventListener('keydown', k)
    return () => window.removeEventListener('keydown', k)
  })
  const slideCls = `swipe-in-${dir > 0 ? 'next' : 'prev'}`
  const slideStyle: CSSProperties = dx ? { transform: `translateX(${dx}px) rotate(${dx / 40}deg)`, transition: 'none' } : {}

  return (
    <div className={`gift-stage${i >= 0 && interactive ? ' swipeable' : ''}`} {...swipe}>
      <Effects effect={c.effect ?? 'hearts'} active={i >= 0} count={i === total - 1 ? 28 : 14} />
      {i < 0 && (
        <div className="story-cover pop-in">
          <p className="env-to">{c.to}</p>
          <h2 className="story-title">{c.title}</h2>
          {images[0] && <div className="polaroid big" style={{ ['--r' as string]: '-4deg' }}><img src={images[0].url!} alt="" /></div>}
          <button className="btn btn-gift" onClick={start}><LIcon name="magic" size={26} trigger="loop" delay={1500} colors={ON_DARK} />{c.button || 'เริ่มเลย'}</button>
        </div>
      )}
      {i >= 0 && i < pages.length && (
        <div className={`story-page ${slideCls}`} key={i} style={slideStyle}>
          {(() => {
            const img = images.length ? images[(pages[i].image ?? i) % images.length] : null
            return img
              ? <div className="polaroid big" style={{ ['--r' as string]: `${i % 2 ? 3 : -3}deg` }}><img src={img.url!} alt="" /><span>{i + 1}</span></div>
              : <div className="story-emoji"><LIcon name={(['love', 'flower', 'star', 'balloons', 'mail'] as const)[i % 5]} size={120} trigger="loop" /></div>
          })()}
          <p className="story-text">{pages[i].text}</p>
        </div>
      )}
      {i === pages.length && (
        <div className={`letter ${slideCls}`} key="final" style={slideStyle}>
          <h2 className="letter-title">{c.title}</h2>
          <div className="letter-msg">
            {(c.message ?? '').split('\n').map((line, k) => <p key={k} style={{ animationDelay: `${0.2 + k * 0.3}s` }}>{line || '\u00a0'}</p>)}
          </div>
          {usesBoard(c) && images.length > 1 && <PhotoBoard images={images} layout={c.photo_layout} />}
          {!usesBoard(c) && images.length > 1 && (
            <div className="letter-photos">
              {images.slice(0, 6).map((img, k) => <img key={k} src={img.url!} alt="" style={{ ['--r' as string]: `${(k % 2 ? 1 : -1) * (2 + k)}deg` }} />)}
            </div>
          )}
          {c.from && <p className="letter-from">{fromLabel(c) && <span className="from-label">{fromLabel(c)}</span>}{c.from}</p>}
        </div>
      )}
      {i >= 0 && (
        <div className="story-nav">
          <span className="dots">{Array.from({ length: total }, (_, k) => <button type="button" key={k} aria-label={`หน้า ${k + 1}`} className={k === i ? 'on' : ''} onClick={() => go(k)} />)}</span>
          {i === 0 && <span className="swipe-hint"><LIcon name="left" size={22} trigger="loop" colors={ON_DARK} />ปัดเพื่อดูต่อ</span>}
        </div>
      )}
      {music.el}
    </div>
  )
}
