/** What a game says about how it ended. Never include the gift link or the secret code. */
export interface StoryCard {
  /** \n starts a new line */
  title: string
  lines?: string[]
  /** background behind the ticket */
  bg?: string
  /** draw something else than the ticket (a receipt, a poster) inside the 1080x1920 picture */
  draw?: (ctx: CanvasRenderingContext2D, photo?: string | null) => void | Promise<void>
  /** a drawn picture that can also hold the photo; StorySheet then offers the tick box */
  photo?: boolean
  /** label for the save button, e.g. a coupon */
  save?: string
}

export const STORY_W = 1080
export const STORY_H = 1920

/** Thai has no spaces between words, so break with the browser's own dictionary when there is one. */
export function wrapText(ctx: CanvasRenderingContext2D, text: string, width: number): string[] {
  const parts = 'Segmenter' in Intl
    ? Array.from(new Intl.Segmenter('th', { granularity: 'word' }).segment(text), (s) => s.segment)
    : text.match(/[^\s\u0E31\u0E34-\u0E3A\u0E47-\u0E4E][\u0E31\u0E34-\u0E3A\u0E47-\u0E4E]*|\s/g) ?? [text]
  const lines: string[] = []
  let line = ''
  for (const p of parts) {
    if (line && ctx.measureText(line + p).width > width) { lines.push(line.trim()); line = p.trimStart() } else line += p
  }
  if (line.trim()) lines.push(line.trim())
  return lines
}

async function loadPhoto(url: string): Promise<HTMLImageElement> {
  const img = new Image()
  img.crossOrigin = 'anonymous' // otherwise the canvas may not be saved
  img.src = url
  await img.decode()
  return img
}

/** Draw the story on this device; nothing is uploaded. The photo is passed only when the recipient asked for it. */
export async function makeStory(card: StoryCard, photo?: string | null): Promise<Blob> {
  const text = [card.title, ...(card.lines ?? []), 'ถึงเธอ'].join(' ')
  await Promise.race([
    Promise.all([document.fonts.load('700 80px Mali', text), document.fonts.load('500 40px Prompt', text)]).catch(() => {}),
    new Promise((r) => setTimeout(r, 2500)),
  ])
  const canvas = document.createElement('canvas')
  canvas.width = STORY_W
  canvas.height = STORY_H
  const ctx = canvas.getContext('2d')!
  const bg = card.bg ?? '#1d6b57'
  ctx.fillStyle = bg
  ctx.fillRect(0, 0, STORY_W, STORY_H)
  ctx.textAlign = 'center'

  if (card.draw) await card.draw(ctx, photo)
  else {
    const img = photo ? await loadPhoto(photo) : null
    const w = 860
    const x = (STORY_W - w) / 2
    ctx.font = "700 84px Mali, sans-serif"
    const title = card.title.split('\n').flatMap((l) => wrapText(ctx, l, w - 130))
    ctx.font = "500 44px Prompt, sans-serif"
    const lines = (card.lines ?? []).flatMap((l) => wrapText(ctx, l, w - 130))
    const photoH = img ? 620 : 0
    const h = 150 + photoH + title.length * 124 + (lines.length ? 40 + lines.length * 72 : 0) + 100
    let y = Math.max(220, (STORY_H - h) / 2)
    ctx.fillStyle = '#ffd34e'
    ctx.fillRect(x, y, w, h)
    ctx.fillStyle = bg // perforated sides
    for (let cy = y + 30; cy < y + h; cy += 60) for (const cx of [x, x + w]) { ctx.beginPath(); ctx.arc(cx, cy, 14, 0, Math.PI * 2); ctx.fill() }
    y += 90
    if (img) {
      const s = Math.min(img.naturalWidth, img.naturalHeight)
      ctx.fillStyle = '#fffdf5'
      ctx.fillRect(STORY_W / 2 - 290, y - 10, 580, 580)
      ctx.drawImage(img, (img.naturalWidth - s) / 2, (img.naturalHeight - s) / 2, s, s, STORY_W / 2 - 270, y + 10, 540, 540)
      y += photoH
    }
    ctx.fillStyle = '#20347d'
    ctx.font = "700 84px Mali, sans-serif"
    for (const l of title) { y += 100; ctx.fillText(l, STORY_W / 2, y); y += 24 }
    ctx.font = "500 44px Prompt, sans-serif"
    if (lines.length) y += 40
    for (const l of lines) { y += 52; ctx.fillText(l, STORY_W / 2, y); y += 20 }
  }

  ctx.textAlign = 'right'
  ctx.font = "700 40px Mali, sans-serif"
  ctx.fillStyle = 'rgba(255, 255, 255, .9)'
  ctx.fillText('ถึงเธอ', STORY_W - 60, STORY_H - 64)

  const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, 'image/jpeg', 0.92))
  canvas.width = canvas.height = 0
  if (!blob) throw new Error('ทำภาพไม่สำเร็จ')
  return blob
}
