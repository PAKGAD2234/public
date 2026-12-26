import { useEffect, useRef, useState } from 'react'
import PhotoBoard, { usesBoard } from './PhotoBoard'
import { LIcon } from './Icon'
import { envStyle } from './Envelopes'
import { fromLabel, type GiftContent } from '../lib/types'

/** Background music; call play() from the recipient's first tap, browsers block it before that. */
export function useMusic(c: GiftContent) {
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

/** The opened letter, shared by the envelope layout and by every game / paper. */
export function Letter({ c }: { c: GiftContent }) {
  const images = (c.images ?? []).filter((i) => i.url)
  return (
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
  )
}
