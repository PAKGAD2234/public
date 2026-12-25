import QRCode from 'qrcode'

/**
 * Cute Gift QR: each dark module is drawn as a heart / flower / star / dot,
 * with a vector icon in the middle and an optional heart-shaped frame.
 * Error correction is 'H' (30%) so the cleared centre stays scannable.
 * Finder "eyes" stay rounded squares: scanners rely on their 1:1:3:1:1 ratio.
 */

export type QrPattern = 'heart' | 'flower' | 'star' | 'dot' | 'square'
export type QrFrame = 'none' | 'heart'

export interface QrTheme { id: string; label: string; dark: string; accent: string; frame: string }

export const QR_PATTERNS: { id: QrPattern; label: string }[] = [
  { id: 'heart', label: '💗 หัวใจ' },
  { id: 'flower', label: '🌸 ดอกไม้' },
  { id: 'star', label: '⭐ ดาว' },
  { id: 'dot', label: '⚪ จุดกลม' },
  { id: 'square', label: '⬛ คลาสสิก' },
]

// dark colours keep enough contrast on white for phone cameras
export const QR_THEMES: QrTheme[] = [
  { id: 'pink', label: 'ชมพู', dark: '#d6336c', accent: '#ff4d8d', frame: '#ffd1e3' },
  { id: 'plum', label: 'ม่วง', dark: '#5b2a6e', accent: '#b65cff', frame: '#ead7ff' },
  { id: 'red', label: 'แดง', dark: '#b3243a', accent: '#ff5470', frame: '#ffd5da' },
  { id: 'sky', label: 'ฟ้า', dark: '#2f5fb3', accent: '#5b9bff', frame: '#d6e6ff' },
  { id: 'mint', label: 'มิ้นต์', dark: '#1f7a63', accent: '#3cc39c', frame: '#cff3e6' },
  { id: 'ink', label: 'ดำ', dark: '#2b2233', accent: '#ff4d8d', frame: '#f6e3ec' },
]

export interface CuteQrOptions { text: string; pattern: QrPattern; theme: QrTheme; frame: QrFrame }

const f = (n: number) => +n.toFixed(3)

function heartPath(x: number, y: number, s: number) {
  const p = (dx: number, dy: number) => `${f(x + dx * s)} ${f(y + dy * s)}`
  return `M${p(.5, .9)}C${p(.12, .64)} ${p(0, .44)} ${p(.05, .27)}C${p(.11, .07)} ${p(.38, .03)} ${p(.5, .22)}`
    + `C${p(.62, .03)} ${p(.89, .07)} ${p(.95, .27)}C${p(1, .44)} ${p(.88, .64)} ${p(.5, .9)}Z`
}

function circle(cx: number, cy: number, r: number) {
  return `M${f(cx - r)} ${f(cy)}a${f(r)} ${f(r)} 0 1 0 ${f(r * 2)} 0a${f(r)} ${f(r)} 0 1 0 ${f(-r * 2)} 0Z`
}

function flowerPath(x: number, y: number, s: number) {
  const c = s / 2, o = s * .23, r = s * .25
  return circle(x + c - o, y + c, r) + circle(x + c + o, y + c, r) + circle(x + c, y + c - o, r)
    + circle(x + c, y + c + o, r) + circle(x + c, y + c, r * .9)
}

function starPath(x: number, y: number, s: number) {
  const cx = x + s / 2, cy = y + s * .53, R = s * .56, r = R * .5
  let d = ''
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5, rad = i % 2 ? r : R
    d += `${i ? 'L' : 'M'}${f(cx + rad * Math.cos(a))} ${f(cy + rad * Math.sin(a))}`
  }
  return d + 'Z'
}

function modulePath(pattern: QrPattern, x: number, y: number, s: number) {
  switch (pattern) {
    case 'heart': return heartPath(x - s * .06, y - s * .04, s * 1.12)
    case 'flower': return flowerPath(x, y, s)
    case 'star': return starPath(x, y, s)
    case 'dot': return circle(x + s / 2, y + s / 2, s * .46)
    default: return `M${x} ${y}h${s}v${s}h${-s}Z`
  }
}

function roundRect(x: number, y: number, w: number, h: number, r: number) {
  return `M${f(x + r)} ${f(y)}h${f(w - 2 * r)}a${f(r)} ${f(r)} 0 0 1 ${f(r)} ${f(r)}v${f(h - 2 * r)}`
    + `a${f(r)} ${f(r)} 0 0 1 ${f(-r)} ${f(r)}h${f(-(w - 2 * r))}a${f(r)} ${f(r)} 0 0 1 ${f(-r)} ${f(-r)}`
    + `v${f(-(h - 2 * r))}a${f(r)} ${f(r)} 0 0 1 ${f(r)} ${f(-r)}Z`
}

function centerIcon(pattern: QrPattern, cx: number, cy: number, s: number) {
  const x = cx - s / 2, y = cy - s / 2
  if (pattern === 'flower') return flowerPath(x, y, s)
  if (pattern === 'star') return starPath(x, y, s)
  return heartPath(x, y, s)
}

/** Returns a standalone SVG document (square viewBox). */
export function buildCuteQrSvg({ text, pattern, theme, frame }: CuteQrOptions): string {
  const { modules } = QRCode.create(text, { errorCorrectionLevel: 'H' })
  const n = modules.size
  const quiet = 4
  const total = n + quiet * 2

  // centre clearing: ~ 1/5 of the symbol, odd size so it stays centred
  let hole = Math.round(n * .2); if (hole % 2 === 0) hole += 1
  const h0 = (n - hole) / 2
  const inHole = (r: number, c: number) => r >= h0 && r < h0 + hole && c >= h0 && c < h0 + hole
  const inFinder = (r: number, c: number) => (r < 7 && c < 7) || (r < 7 && c >= n - 7) || (r >= n - 7 && c < 7)

  let dots = ''
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      if (!modules.data[r * n + c] || inFinder(r, c) || inHole(r, c)) continue
      // function patterns (timing, alignment, format) stay square so scanners can lock on
      const fixed = modules.reservedBit[r * n + c]
      dots += modulePath(fixed ? 'square' : pattern, c + quiet, r + quiet, 1)
    }
  }

  let eyes = ''
  for (const [er, ec] of [[0, 0], [0, n - 7], [n - 7, 0]]) {
    const x = ec + quiet, y = er + quiet
    eyes += roundRect(x, y, 7, 7, 2) + roundRect(x + 1, y + 1, 5, 5, 1.4) // evenodd ring
  }
  let pupils = ''
  for (const [er, ec] of [[0, 0], [0, n - 7], [n - 7, 0]]) pupils += roundRect(ec + quiet + 2, er + quiet + 2, 3, 3, .9)

  const mid = quiet + n / 2
  const qr = `<rect width="${total}" height="${total}" rx="${total * .06}" fill="#fff"/>`
    + `<path d="${dots}" fill="${theme.dark}"/>`
    + `<path d="${eyes}" fill="${theme.dark}" fill-rule="evenodd"/>`
    + `<path d="${pupils}" fill="${theme.dark}"/>`
    + `<path d="${circle(mid, mid, hole * .5)}" fill="#fff"/>`
    + `<path d="${centerIcon(pattern, mid, mid, hole * .78)}" fill="${theme.accent}"/>`

  if (frame === 'heart') {
    // QR (with its own white quiet zone) sits inside the heart: square 26..74 x 20..68 of a 100-unit heart
    const scale = 48 / total
    const big = 'M50 92C20 72 2 55 2 32C2 14 16 4 30 4C40 4 46 10 50 17C54 10 60 4 70 4C84 4 98 14 98 32C98 55 80 72 50 92Z'
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="1000" height="1000">`
      + `<path d="${big}" fill="${theme.frame}" stroke="${theme.accent}" stroke-width="1.6"/>`
      + `<g transform="translate(26 20) scale(${f(scale)})">${qr}</g>`
      + `<text x="50" y="80" text-anchor="middle" font-family="Mali, Itim, sans-serif" font-size="5" font-weight="700" fill="${theme.dark}">สแกนเปิดของขวัญ</text>`
      + `</svg>`
  }

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${total} ${total}" width="1000" height="1000">${qr}</svg>`
}

export const svgDataUrl = (svg: string) => `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`

/** Rasterise to PNG for download / sharing in chat apps. */
export function svgToPng(svg: string, size = 1200): Promise<string> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.onload = () => {
      const canvas = document.createElement('canvas')
      canvas.width = canvas.height = size
      const ctx = canvas.getContext('2d')
      if (!ctx) return reject(new Error('canvas unavailable'))
      ctx.drawImage(img, 0, 0, size, size)
      resolve(canvas.toDataURL('image/png'))
    }
    img.onerror = reject
    img.src = svgDataUrl(svg)
  })
}
