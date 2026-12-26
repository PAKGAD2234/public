import { wrapText } from '../lib/storyImage'
import { loadFonts, seeded, squarePhoto } from './ink'

export interface Poster { name: string; charges: string[]; reward: string; seen: string }
export interface Hung { canvas: HTMLCanvasElement; w: number; h: number; stamp: number }

export const POSTER_W = 360
const INK = '#3a2212'
const HEAD = "Chonburi, Prompt, sans-serif"
const BODY = "Trirong, Prompt, sans-serif"
const FONT_CSS = 'https://fonts.googleapis.com/css2?family=Chonburi&family=Trirong:wght@600&display=swap'

async function sepia(url: string, size: number) {
  const { canvas, ctx, data, grey } = await squarePhoto(url, size)
  const rnd = seeded(String(size))
  for (let i = 0; i < grey.length; i++) {
    const v = Math.min(1, Math.max(0, grey[i] / 255 + (rnd() - 0.5) * 0.12)) // film grain
    data.data[i * 4] = 52 + v * 178; data.data[i * 4 + 1] = 30 + v * 164; data.data[i * 4 + 2] = 16 + v * 116; data.data[i * 4 + 3] = 255
  }
  ctx.putImageData(data, 0, 0)
  return canvas
}

/** An old-west poster: sun-yellowed paper, burnt edge, four nails. No crest, badge or official form. */
export async function drawPoster(p: Poster, photo: string | null, scale: number): Promise<Hung> {
  await loadFonts('wanted', FONT_CSS, ['40px Chonburi', '600 17px Trirong'], ['ประกาศจับคนน่ารักข้อหารางวัลนำจับพบล่าสุดที่', p.name, p.reward, p.seen, ...p.charges].join(' '))
  const pic = photo ? await sepia(photo, 400).catch(() => null) : null
  const rnd = seeded(p.name + p.reward)
  const canvas = document.createElement('canvas')
  const ctx = canvas.getContext('2d')!
  const C = POSTER_W / 2, W = POSTER_W - 72
  const ops: (() => void)[] = []
  let y = 24
  const line = (t: string, f: string, px: number, lead: number, max = W) => {
    ctx.font = f
    for (const l of wrapText(ctx, t, max)) {
      y += lead
      const at = y - (lead - px) / 2 - px * 0.22
      ops.push(() => {
        ctx.font = f; ctx.textAlign = 'center'
        const w = ctx.measureText(l).width
        ctx.save(); ctx.translate(C, at); if (w > max) ctx.scale(max / w, 1); ctx.fillText(l, 0, 0); ctx.restore()
      })
    }
  }
  const rule = (thick = 2) => { y += 8; const at = y; ops.push(() => { ctx.fillRect(C - W / 2, at, W, thick); ctx.fillRect(C - W / 2, at + thick + 2.5, W, 0.8) }); y += 6 }

  // always one line: squeezed to the width of the sheet, never broken in two
  y += 70
  const title = y - 16
  ops.push(() => {
    ctx.font = `62px ${HEAD}`; ctx.textAlign = 'center'
    const k = Math.min(1, W / ctx.measureText('ประกาศจับ').width)
    ctx.save(); ctx.translate(C, title); ctx.scale(k, 1); ctx.fillText('ประกาศจับ', 0, 0); ctx.restore()
  })
  line('คนน่ารักหลบหนี', `600 17px ${BODY}`, 17, 24)
  rule()
  const S = 160
  y += 6
  const top = y
  ops.push(() => {
    ctx.fillRect(C - S / 2 - 5, top, S + 10, S + 10)
    if (pic) { ctx.drawImage(pic, C - S / 2, top + 5, S, S); return }
    ctx.fillStyle = '#dcb877'; ctx.fillRect(C - S / 2, top + 5, S, S); ctx.fillStyle = INK
    ctx.save(); ctx.translate(C, top + 5 + S / 2 - 34); ctx.scale(1.15, 1.15) // no photo: a heart stands in for the face
    ctx.beginPath(); ctx.moveTo(0, 68); ctx.bezierCurveTo(-78, 18, -46, -34, 0, 4); ctx.bezierCurveTo(46, -34, 78, 18, 0, 68); ctx.fill()
    ctx.restore()
  })
  const stamp = top + S - 18
  y += S + 14
  line(p.name, `31px ${HEAD}`, 31, 46)
  line('ข้อหา', `600 15px ${BODY}`, 15, 21)
  for (const t of p.charges) line(t, `600 18px ${BODY}`, 18, 27)
  rule()
  line('รางวัลนำจับ', `600 16px ${BODY}`, 16, 23)
  line(p.reward, `33px ${HEAD}`, 33, 46)
  if (p.seen) line(`พบล่าสุดที่ ${p.seen}`, `600 16px ${BODY}`, 16, 26)
  y += 26
  const h = Math.ceil(y)

  canvas.width = Math.round(POSTER_W * scale)
  canvas.height = Math.round(h * scale)
  ctx.scale(scale, scale)
  // ragged sheet
  const edge = (t: number, side: number) => 5 + Math.abs(Math.sin(t * 0.09 + side * 2) * 2.4 + Math.sin(t * 0.31 + side) * 1.5) + rnd() * 1.6
  ctx.beginPath(); ctx.moveTo(6, 6)
  for (let x = 6; x < POSTER_W - 6; x += 6) ctx.lineTo(x, edge(x, 0))
  for (let v = 6; v < h - 6; v += 6) ctx.lineTo(POSTER_W - edge(v, 1), v)
  for (let x = POSTER_W - 6; x > 6; x -= 6) ctx.lineTo(x, h - edge(x, 2))
  for (let v = h - 6; v > 6; v -= 6) ctx.lineTo(edge(v, 3), v)
  ctx.closePath()
  ctx.save(); ctx.clip()
  ctx.fillStyle = '#e6c485'; ctx.fillRect(0, 0, POSTER_W, h)
  for (let k = 0; k < 26; k++) { // sun and damp
    const x = rnd() * POSTER_W, v = rnd() * h, r = 30 + rnd() * 90
    const g = ctx.createRadialGradient(x, v, 0, x, v, r)
    const tone = k % 3 ? '150,96,38' : '255,236,190'
    g.addColorStop(0, `rgba(${tone},${0.05 + rnd() * 0.1})`); g.addColorStop(1, `rgba(${tone},0)`)
    ctx.fillStyle = g; ctx.fillRect(x - r, v - r, r * 2, r * 2)
  }
  for (const [x0, y0, x1, y1] of [[0, 0, 34, 0], [POSTER_W, 0, POSTER_W - 34, 0], [0, 0, 0, 34], [0, h, 0, h - 34]]) { // scorched rim
    const g = ctx.createLinearGradient(x0, y0, x1, y1)
    g.addColorStop(0, 'rgba(62,28,8,.8)'); g.addColorStop(0.3, 'rgba(104,54,18,.36)'); g.addColorStop(1, 'rgba(120,70,30,0)')
    ctx.fillStyle = g; ctx.fillRect(0, 0, POSTER_W, h)
  }
  for (const f of [0.34, 0.67]) { ctx.fillStyle = 'rgba(70,38,14,.16)'; ctx.fillRect(0, h * f, POSTER_W, 1.2); ctx.fillStyle = 'rgba(255,240,205,.3)'; ctx.fillRect(0, h * f + 1.2, POSTER_W, 1.4) }
  ctx.fillStyle = INK
  ops.forEach((f) => { ctx.fillStyle = INK; f() })
  ctx.fillStyle = 'rgba(230,196,133,.5)' // tired wood type
  for (let k = 0; k < h * 1.6; k++) ctx.fillRect(rnd() * POSTER_W, rnd() * h, rnd() * 1.6, 0.7)
  ctx.restore()
  for (const [x, v] of [[22, 22], [POSTER_W - 22, 22], [22, h - 22], [POSTER_W - 22, h - 22]]) {
    ctx.fillStyle = 'rgba(40,18,4,.45)'; ctx.beginPath(); ctx.arc(x + 1.5, v + 2.5, 5.5, 0, 7); ctx.fill()
    const g = ctx.createRadialGradient(x - 1.5, v - 1.5, 0.5, x, v, 5); g.addColorStop(0, '#cfc9c0'); g.addColorStop(1, '#4b4641')
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, v, 5, 0, 7); ctx.fill()
  }
  return { canvas, w: POSTER_W, h, stamp }
}

export async function posterStory(ctx: CanvasRenderingContext2D, p: Poster, photo: string | null) {
  const rnd = seeded('wall')
  for (let x = 0; x < 1080; x += 180) { // the same wooden wall as on screen
    ctx.fillStyle = (x / 180) % 2 ? '#5d3d26' : '#674630'; ctx.fillRect(x, 0, 180, 1920)
    ctx.fillStyle = 'rgba(35,18,8,.13)'
    for (let k = 0; k < 9; k++) ctx.fillRect(x + rnd() * 170, 0, 1 + rnd() * 4, 1920)
    ctx.fillStyle = 'rgba(22,10,4,.7)'; ctx.fillRect(x, 0, 5, 1920)
  }
  const d = await drawPoster(p, photo, 2.6)
  const s = Math.min(860 / d.w, 1640 / d.h), w = d.w * s, h = d.h * s
  ctx.save()
  ctx.translate(540, 930); ctx.rotate(-0.012)
  ctx.shadowColor = 'rgba(0,0,0,.55)'; ctx.shadowBlur = 40; ctx.shadowOffsetY = 20
  ctx.drawImage(d.canvas, -w / 2, -h / 2, w, h)
  ctx.shadowColor = 'transparent'
  ctx.translate(0, -h / 2 + d.stamp * s); ctx.rotate(-0.16); ctx.scale(s, s)
  ctx.fillStyle = 'rgba(240,214,160,.86)'; ctx.fillRect(-98, -30, 196, 60)
  ctx.strokeStyle = ctx.fillStyle = '#a32116'; ctx.lineWidth = 4; ctx.strokeRect(-96, -28, 192, 56)
  ctx.font = `30px ${HEAD}`; ctx.textAlign = 'center'; ctx.fillText('จับได้แล้ว', 0, 11)
  ctx.restore()
  d.canvas.width = 0
}
