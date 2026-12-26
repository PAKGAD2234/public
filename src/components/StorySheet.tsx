import { useEffect, useRef, useState } from 'react'
import { makeStory, type StoryCard } from '../lib/storyImage'

/** In-app browsers (LINE, Facebook, Instagram, TikTok) ignore downloads, so people hold the picture to save it. */
const IN_APP = /\bLine\/|FBAN|FBAV|Instagram|BytedanceWebview|musical_ly/i.test(navigator.userAgent)

const toDataUrl = (b: Blob) => new Promise<string>((res, rej) => {
  const r = new FileReader()
  r.onload = () => res(r.result as string)
  r.onerror = () => rej(r.error)
  r.readAsDataURL(b)
})

/** Shows the finished picture first: sharing must follow a tap directly, and holding the picture always works. */
export default function StorySheet({ card, photo, onClose }: { card: StoryCard; photo: string | null; onClose: () => void }) {
  const [withPhoto, setWithPhoto] = useState(false)
  const [pic, setPic] = useState<{ file: File; src: string } | null>(null)
  const [note, setNote] = useState('')
  const box = useRef<HTMLDivElement>(null)

  useEffect(() => {
    let alive = true
    makeStory(card, withPhoto ? photo : null)
      .then(async (b) => { const src = await toDataUrl(b); if (alive) { setPic({ file: new File([b], 'thuengthoe-story.jpg', { type: 'image/jpeg' }), src }); setNote('') } })
      .catch(() => { if (!alive) return; if (withPhoto) { setWithPhoto(false); setNote('ใส่รูปไม่สำเร็จ เลยใช้ภาพแบบไม่มีรูปแทน') } else setNote('ทำภาพไม่สำเร็จ ลองปิดแล้วเปิดใหม่') })
    return () => { alive = false }
  }, [card, photo, withPhoto])

  useEffect(() => {
    const before = document.activeElement as HTMLElement | null
    box.current?.focus({ preventScroll: true })
    return () => before?.focus?.({ preventScroll: true })
  }, [])

  const canShare = Boolean(pic && navigator.canShare?.({ files: [pic.file] }))
  const HOLD = 'กดค้างที่ภาพ แล้วเลือกบันทึก'

  async function save() {
    if (!pic) return
    if (canShare) {
      try { await navigator.share({ files: [pic.file] }); return } catch (e) { if ((e as Error).name === 'AbortError') return }
    }
    if (IN_APP) { setNote(HOLD); return }
    const url = URL.createObjectURL(pic.file)
    const a = document.createElement('a')
    a.href = url
    a.download = pic.file.name
    a.click()
    setTimeout(() => URL.revokeObjectURL(url), 10_000)
    setNote(`ถ้าภาพไม่ลงเครื่อง ${HOLD}`)
  }

  return (
    <div className="story-sheet" onClick={(e) => { if (e.target === e.currentTarget) onClose() }}>
      <div className="story-box" role="dialog" aria-modal="true" aria-label="เซฟลงสตอรี่" tabIndex={-1} ref={box}
        onKeyDown={(e) => {
          if (e.key === 'Escape') { e.stopPropagation(); onClose() }
          if (e.key !== 'Tab') return
          const all = [...e.currentTarget.querySelectorAll<HTMLElement>('button:not(:disabled), input')]
          const edge = e.shiftKey ? all[0] : all[all.length - 1]
          if (document.activeElement === edge || document.activeElement === e.currentTarget) { e.preventDefault(); (e.shiftKey ? all[all.length - 1] : all[0])?.focus() }
        }}>
        <div className="story-pic">{pic ? <img src={pic.src} alt={`ภาพสตอรี่: ${card.title}`} /> : <span role="status">{note || 'กำลังทำภาพ…'}</span>}</div>
        {photo && (!card.draw || card.photo) && (
          <label className="story-opt"><input type="checkbox" checked={withPhoto} onChange={(e) => setWithPhoto(e.target.checked)} />ใส่รูปในการ์ดด้วย</label>
        )}
        {pic && (note || (IN_APP && !canShare)) && <p className="story-note" role="status">{note || HOLD}</p>}
        <div className="story-acts">
          {(canShare || !IN_APP) && <button type="button" className="gate-btn" disabled={!pic} onClick={save}>{canShare ? 'แชร์ภาพ' : 'บันทึกภาพ'}</button>}
          <button type="button" className="gate-btn ghost" onClick={onClose}>ปิด</button>
        </div>
      </div>
    </div>
  )
}
