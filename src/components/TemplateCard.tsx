import { useEffect, useRef, type CSSProperties } from 'react'
import { Link } from 'react-router-dom'
import { pauseOffscreen } from '../lib/inView'
import type { GiftContent, Template } from '../lib/types'
import { CatIcon, LIcon } from './Icon'
import { EnvelopeArt, envStyle } from './Envelopes'

export function MiniCover({ t }: { t: Template }) {
  const cfg = t.version?.config
  const envId = cfg?.defaults?.envelope
  if (t.layout === 'envelope' && envId) {
    const e = envStyle(envId)
    return (
      <div className="mini-cover" ref={pauseOffscreen} style={{ background: e.id === 'classic' ? cfg?.theme?.bg : e.bg, '--gift-env': cfg?.theme?.envelope, '--gift-seal': cfg?.theme?.seal } as CSSProperties}>
        <div className="mini-envx"><EnvelopeArt id={envId} /></div>
      </div>
    )
  }
  const style = {
    background: cfg?.theme?.bg,
    '--env': cfg?.theme?.envelope,
    '--seal': cfg?.theme?.seal,
  } as CSSProperties
  return (
    <div className="mini-cover" ref={pauseOffscreen} style={style}>
      {t.layout === 'story' ? <div className="mini-pol"><CatIcon icon={t.category?.icon} size={48} /></div> : t.layout === 'envelope' ? <div className="mini-env" /> : <div className="mini-ticket" />}
    </div>
  )
}

/** Muted video plays when the card scrolls into view (the customer sees the result before buying). */
function AutoVideo({ src, poster }: { src: string; poster?: string | null }) {
  const ref = useRef<HTMLVideoElement>(null)
  useEffect(() => {
    const v = ref.current
    if (!v) return
    const io = new IntersectionObserver(([e]) => (e.isIntersecting ? v.play().catch(() => {}) : v.pause()), { threshold: 0.5 })
    io.observe(v)
    return () => io.disconnect()
  }, [])
  return <video ref={ref} src={src} poster={poster ?? undefined} muted loop playsInline preload="metadata" />
}

export default function TemplateCard({ t }: { t: Template }) {
  const href = `/t/${t.slug}`
  return (
    <article className="tcard">
      <Link to={href} className="tcard-media">
        {t.preview_video_url
          ? <AutoVideo src={t.preview_video_url} poster={t.cover_url} />
          : t.cover_url ? <img src={t.cover_url} alt={t.name} loading="lazy" /> : <MiniCover t={t} />}
        {t.category && <span className="tag"><CatIcon icon={t.category.icon} size={22} target=".tcard" />{t.category.name_th}</span>}
        {t.plan && <span className="ptag">{t.plan.price_thb}.-</span>}
        <span className="play"><LIcon name="eye" size={20} target=".tcard" />ดูข้างในการ์ด</span>
      </Link>
      <div className="tcard-body">
        <h3>{t.name}</h3>
        <p>{t.description}</p>
        <div className="row between" style={{ marginTop: 4 }}>
          <span className="small muted">{t.plan?.name}</span>
          <Link className="btn sm" to={href}>ดูตัวอย่าง</Link>
        </div>
      </div>
    </article>
  )
}

/** Stand-in photos so mock-ups show what the customer's pictures will look like. */
export const SAMPLE_PHOTOS = ['/samples/1.svg', '/samples/2.svg', '/samples/3.svg', '/samples/4.svg']

export function sampleContent(t: Template): GiftContent {
  const d = t.version?.config?.defaults ?? {}
  const max = t.plan?.max_images ?? 3
  return { ...d, images: SAMPLE_PHOTOS.slice(0, Math.max(1, Math.min(max, 4))).map((url) => ({ url })) }
}
