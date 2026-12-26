/** Helpers shared by the papers that are drawn on a canvas (receipt, wanted poster). */

/** Only gifts that use a paper download its fonts. Gives up after 2.5 s and draws with the fallback. */
export async function loadFonts(id: string, css: string, specs: string[], text: string) {
  let link = document.querySelector<HTMLLinkElement>(`link[data-paper="${id}"]`)
  if (!link) {
    link = document.createElement('link')
    link.rel = 'stylesheet'
    link.href = css
    link.dataset.paper = id
    document.head.append(link)
  }
  const ready = link.sheet ? Promise.resolve() : new Promise<void>((r) => { link.addEventListener('load', () => r(), { once: true }); link.addEventListener('error', () => r(), { once: true }) })
  const all = ready.then(() => Promise.all(specs.map((s) => document.fonts.load(s, text))))
  await Promise.race([all.catch(() => {}), new Promise((r) => setTimeout(r, 2500))])
}

/** Random numbers that repeat for the same text, so a paper keeps its creases every time it is opened. */
export function seeded(text: string) {
  let s = 7
  for (const ch of text) s = (s * 31 + ch.codePointAt(0)!) >>> 0
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296 }
}

/** The middle square of a photo, readable pixel by pixel. */
export async function squarePhoto(url: string, size: number) {
  const img = new Image()
  img.crossOrigin = 'anonymous'
  img.src = url
  await img.decode()
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = size
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!
  const w = img.naturalWidth || size, h = img.naturalHeight || size, k = size / Math.min(w, h)
  ctx.fillStyle = '#fff'
  ctx.fillRect(0, 0, size, size)
  ctx.drawImage(img, (size - w * k) / 2, (size - h * k) / 2, w * k, h * k)
  const data = ctx.getImageData(0, 0, size, size)
  const grey = new Float32Array(size * size)
  let lo = 255, hi = 0
  for (let i = 0; i < grey.length; i++) { grey[i] = data.data[i * 4] * 0.3 + data.data[i * 4 + 1] * 0.59 + data.data[i * 4 + 2] * 0.11; lo = Math.min(lo, grey[i]); hi = Math.max(hi, grey[i]) }
  // stretch the contrast and lift the middle so dark phone photos keep their faces
  for (let i = 0; i < grey.length; i++) grey[i] = Math.pow((grey[i] - lo) / Math.max(1, hi - lo), 0.8) * 255
  return { canvas, ctx, data, grey }
}

/** The same shuffle for the same seed. */
export function shuffled<T>(list: T[], seed: string): T[] {
  const rnd = seeded(seed)
  const out = [...list]
  for (let i = out.length - 1; i > 0; i--) { const k = Math.floor(rnd() * (i + 1)); [out[i], out[k]] = [out[k], out[i]] }
  return out
}
