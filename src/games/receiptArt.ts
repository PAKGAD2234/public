import type { PlayRow } from '../lib/types'
import { wrapText } from '../lib/storyImage'
import { loadFonts, seeded, squarePhoto } from './ink'

export interface Bill { shop: string; to: string; from: string; items: PlayRow[]; due: string; footer: string; date: Date }
/** steps = where the paper pauses while printing; stamp = centre of the empty space kept for the rubber stamp */
export interface Printed { canvas: HTMLCanvasElement; w: number; h: number; steps: number[]; stamp: number }

export const BILL_W = 360
const PAD = 26
const INK = '#26262e'
const FACE = "'Share Tech Mono', Sarabun, Prompt, sans-serif" // printer digits, and Thai with clear loops
const FONT_CSS = 'https://fonts.googleapis.com/css2?family=Sarabun:wght@500;700&family=Share+Tech+Mono&display=swap'

/** Black dots only, the way a thermal printer does photos. */
async function dots(url: string, size: number): Promise<HTMLCanvasElement> {
  const { canvas, ctx, data: d, grey: g } = await squarePhoto(url, size)
  for (let y = 0; y < size; y++) for (let c = 0; c < size; c++) {
    const i = y * size + c
    const on = g[i] < 128
    const e = (g[i] - (on ? 0 : 255)) / 16
    if (c + 1 < size) g[i + 1] += e * 7
    if (y + 1 < size) { if (c) g[i + size - 1] += e * 3; g[i + size] += e * 5; if (c + 1 < size) g[i + size + 1] += e }
    d.data[i * 4] = 38; d.data[i * 4 + 1] = 38; d.data[i * 4 + 2] = 46; d.data[i * 4 + 3] = on ? 255 : 0
  }
  ctx.putImageData(d, 0, 0)
  return canvas
}

export async function printBill(b: Bill, photo: string | null, scale: number): Promise<Printed> {
  await loadFonts('receipt', FONT_CSS, ['500 17px Sarabun', '700 17px Sarabun', "17px 'Share Tech Mono'"], ['0123456789', b.shop, b.to, b.from, b.due, b.footer, ...b.items.flatMap((r) => Object.values(r)), 'ใบเสร็จรับรัก'].join(' '))
  const pic = photo ? await dots(photo, 176).catch(() => null) : null
  const rnd = seeded(b.shop + b.to + b.due)
  const canvas = document.createElement('canvas')
  const ctx = canvas.getContext('2d')!
  const R = BILL_W - PAD, C = BILL_W / 2, W = R - PAD
  const font = (px: number, bold = false) => `${bold ? 700 : 500} ${px}px ${FACE}`
  const ops: (() => void)[] = []
  const steps: number[] = []
  let y = 26

  const put = (t: string, x: number, at: number, f: string, align: CanvasTextAlign, max?: number) => ops.push(() => {
    ctx.font = f; ctx.textAlign = align
    const w = ctx.measureText(t).width
    if (!max || w <= max) { ctx.fillText(t, x, at); return }
    ctx.save(); ctx.translate(x, at); ctx.scale(max / w, 1); ctx.fillText(t, 0, 0); ctx.restore() // squeeze, never cut
  })
  const center = (t: string, px: number, bold = false, gap = px * 1.65) => {
    ctx.font = font(px, bold)
    for (const l of wrapText(ctx, t, W)) { y += gap; put(l, C, y - px * 0.45, font(px, bold), 'center', W); steps.push(y) }
  }
  const pair = (l: string, r: string, px = 16, bold = false) => {
    y += px * 1.7
    ctx.font = font(px, bold)
    const rw = Math.min(ctx.measureText(r).width, W * 0.62)
    put(l, PAD, y - px * 0.5, font(px, bold), 'left', W - rw - 10); put(r, R, y - px * 0.5, font(px, bold), 'right', W * 0.62)
    steps.push(y)
  }
  const rule = () => { y += 16; const at = y - 5; ops.push(() => { for (let x = PAD; x < R - 3; x += 8) ctx.fillRect(x, at, 4.5, 1.6) }); steps.push(y) }

  center(b.shop, 25, true)
  center('ใบเสร็จรับรัก (ไม่ใช่ใบเสร็จจริง)', 14)
  y += 6
  const two = (n: number) => String(n).padStart(2, '0')
  pair(`วันที่ ${two(b.date.getDate())}/${two(b.date.getMonth() + 1)}/${b.date.getFullYear() + 543}`, `${two(b.date.getHours())}:${two(b.date.getMinutes())} น.`, 15)
  const no = String(Math.floor(rnd() * 1e8)).padStart(8, '0')
  pair('เลขที่', `${no.slice(0, 4)}-${no.slice(4)}`, 15)
  if (b.to) pair('ลูกค้า', b.to, 15)
  if (b.from) pair('พนักงาน', b.from, 15)
  if (pic) { y += 12; const at = y; ops.push(() => { ctx.imageSmoothingEnabled = false; ctx.drawImage(pic, C - 88, at) }); for (let k = 1; k < 5; k++) steps.push(y + k * 44); y += 180 }
  rule()

  ctx.font = font(16)
  const widest = (k: string, cap: number) => Math.min(cap, Math.max(0, ...b.items.map((r) => ctx.measureText(r[k] ?? '').width)))
  const pw = widest('price', 92), qw = widest('qty', 66)
  const nameW = W - pw - qw - 20
  for (const r of b.items) {
    ctx.font = font(16)
    const name = wrapText(ctx, r.name || '-', nameW)
    name.forEach((l, i) => {
      y += i ? 23 : 28
      put(l, PAD, y - 8, font(16), 'left', nameW)
      if (!i) { put(r.qty ?? '', R - pw - 10, y - 8, font(16), 'right', qw); put(r.price ?? '', R, y - 8, font(16), 'right', pw) }
    })
    steps.push(y)
  }
  rule()
  pair('ยอดรวม', `${b.items.length} รายการ`, 16)
  pair('ยอดค้างชำระ', '', 17, true)
  ctx.font = font(27, true)
  for (const l of wrapText(ctx, b.due, W)) { y += 41; put(l, R, y - 12, font(27, true), 'right', W); steps.push(y) }
  const stamp = y + 44
  y += 84 // clear space for the stamp, so it never covers a word
  steps.push(y)
  rule()
  center(b.footer, 16, false, 26)
  y += 14
  const at = y
  ops.push(() => {
    let x = C - 104
    const bar = seeded(no)
    while (x < C + 104) { const w = 1.3 + Math.floor(bar() * 3) * 1.3; ctx.fillRect(x, at, Math.min(w, C + 104 - x), 46); x += w + 1.3 + Math.floor(bar() * 3) * 1.3 }
  })
  y += 48; steps.push(y)
  center('ใช้แลกได้แค่ความรัก', 15, true)
  y += 28
  const h = Math.ceil(y)

  canvas.width = Math.round(BILL_W * scale)
  canvas.height = Math.round(h * scale)
  ctx.scale(scale, scale)
  // ink first, on its own, so it can fade without touching the paper
  ctx.fillStyle = INK
  ops.forEach((f) => f())
  ctx.globalCompositeOperation = 'destination-out'
  for (let k = 0; k < 7; k++) { // a worn print head leaves pale columns
    const x = rnd() * BILL_W, w = 14 + rnd() * 46
    const g = ctx.createLinearGradient(x, 0, x + w, 0)
    g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(0.5, `rgba(0,0,0,${0.12 + rnd() * 0.16})`); g.addColorStop(1, 'rgba(0,0,0,0)')
    ctx.fillStyle = g; ctx.fillRect(x, 0, w, h)
  }
  ctx.fillStyle = 'rgba(0,0,0,.3)'
  for (let k = 0; k < h * 2.2; k++) ctx.fillRect(rnd() * BILL_W, rnd() * h, 0.6 + rnd(), 0.6)
  // the paper goes behind the ink
  ctx.globalCompositeOperation = 'destination-over'
  for (let k = 0; k < 6; k++) { // soft crumples: one lit side, one shaded side
    const cx = rnd() * BILL_W, cy = rnd() * h, a = rnd() * Math.PI, len = 60 + rnd() * 130
    const dx = Math.cos(a), dy = Math.sin(a)
    const g = ctx.createLinearGradient(cx - dy * 26, cy + dx * 26, cx + dy * 26, cy - dx * 26)
    g.addColorStop(0, 'rgba(60,64,80,0)'); g.addColorStop(0.48, 'rgba(60,64,80,.07)'); g.addColorStop(0.52, 'rgba(255,255,255,.5)'); g.addColorStop(1, 'rgba(255,255,255,0)')
    ctx.fillStyle = g
    ctx.beginPath(); ctx.moveTo(cx - dx * len, cy - dy * len); ctx.lineTo(cx - dy * 26, cy + dx * 26); ctx.lineTo(cx + dx * len, cy + dy * len); ctx.lineTo(cx + dy * 26, cy - dx * 26); ctx.fill()
  }
  const side = ctx.createLinearGradient(0, 0, BILL_W, 0) // paper off a roll keeps its curl
  side.addColorStop(0, '#dcdddc'); side.addColorStop(0.1, '#ededea'); side.addColorStop(0.55, '#f3f3f0'); side.addColorStop(1, '#e1e2e1')
  ctx.fillStyle = side
  ctx.fillRect(0, 0, BILL_W, h)
  // torn teeth, top and bottom
  ctx.globalCompositeOperation = 'destination-in'
  ctx.beginPath(); ctx.moveTo(0, 7)
  for (let x = 0; x < BILL_W; x += 10) { ctx.lineTo(x + 5, 0.5); ctx.lineTo(x + 10, 7) }
  ctx.lineTo(BILL_W, h - 7)
  for (let x = BILL_W; x > 0; x -= 10) { ctx.lineTo(x - 5, h - 0.5); ctx.lineTo(x - 10, h - 7) }
  ctx.closePath(); ctx.fill()
  return { canvas, w: BILL_W, h, steps, stamp }
}

/** The whole paid receipt on a plain background. */
export async function billStory(ctx: CanvasRenderingContext2D, b: Bill, photo: string | null) {
  const p = await printBill(b, photo, 2.4)
  const s = Math.min(800 / p.w, 1620 / p.h)
  const w = p.w * s, h = p.h * s
  ctx.save()
  ctx.translate(540, 930)
  ctx.rotate(-0.018)
  ctx.shadowColor = 'rgba(0,0,0,.4)'; ctx.shadowBlur = 44; ctx.shadowOffsetY = 24
  ctx.drawImage(p.canvas, -w / 2, -h / 2, w, h)
  ctx.shadowColor = 'transparent'
  ctx.translate(0, -h / 2 + p.stamp * s)
  ctx.rotate(-0.1)
  ctx.scale(s, s)
  ctx.globalAlpha = 0.85
  ctx.strokeStyle = ctx.fillStyle = '#1b6b50'
  ctx.lineWidth = 4
  ctx.strokeRect(-82, -27, 164, 54)
  ctx.font = '700 29px Sarabun, Prompt, sans-serif'
  ctx.textAlign = 'center'
  ctx.fillText('ชำระแล้ว', 0, 11)
  ctx.restore()
  p.canvas.width = 0
}
