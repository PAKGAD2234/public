import { supabase } from './supabase'
import type { GiftContent } from './types'

/** crypto.randomUUID only exists on https; this also works when testing on a phone over the home Wi-Fi */
const randomId = () => Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, '0')).join('')

export type ImageType = 'image/webp' | 'image/jpeg'

/** Safari/iPhone cannot write WebP from a canvas and silently returns a huge PNG instead, so ask once and use JPEG there. */
let photoType: Promise<ImageType> | undefined
export function bestPhotoType(): Promise<ImageType> {
  return (photoType ??= new Promise((res) => {
    const c = document.createElement('canvas')
    c.width = c.height = 1
    c.toBlob((b) => res(b?.type === 'image/webp' ? 'image/webp' : 'image/jpeg'), 'image/webp')
  }))
}

async function decodeImage(file: File): Promise<ImageBitmap | HTMLImageElement> {
  try { return await createImageBitmap(file) } catch { /* fall through to <img>, which reads more formats on some phones */ }
  const url = URL.createObjectURL(file)
  try {
    const img = new Image()
    img.src = url
    await img.decode()
    return img
  } catch { throw new Error('เปิดรูปนี้ไม่ได้ ลองใช้รูป JPG หรือ PNG') } finally { URL.revokeObjectURL(url) }
}

/** Shrink an image in the browser so uploads stay small. Re-encoding also drops hidden data such as GPS location. */
export async function compressImage(file: File, maxSize = 1280, quality = 0.75, type?: ImageType): Promise<Blob> {
  if (file.type && !file.type.startsWith('image/')) throw new Error('รองรับเฉพาะไฟล์รูปภาพ')
  const out = type ?? await bestPhotoType()
  const src = await decodeImage(file)
  const sw = 'naturalWidth' in src ? src.naturalWidth : src.width
  const sh = 'naturalHeight' in src ? src.naturalHeight : src.height
  const scale = Math.min(1, maxSize / Math.max(sw, sh))
  const canvas = document.createElement('canvas')
  canvas.width = Math.max(1, Math.round(sw * scale))
  canvas.height = Math.max(1, Math.round(sh * scale))
  const ctx = canvas.getContext('2d')!
  ctx.imageSmoothingQuality = 'high'
  if (out === 'image/jpeg') { ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, canvas.width, canvas.height) }
  ctx.drawImage(src, 0, 0, canvas.width, canvas.height)
  if ('close' in src) src.close()
  const blob = await new Promise<Blob | null>((res) => canvas.toBlob(res, out, quality))
  canvas.width = canvas.height = 0 // phones run out of canvas memory quickly
  if (!blob || blob.type !== out) throw new Error('ย่อรูปไม่สำเร็จ')
  if (blob.size > 5 * 1024 * 1024) throw new Error('รูปใหญ่เกิน 5MB')
  return blob
}

/** Where a customer photo will live; known before the upload so the photo can be shown right away. */
export async function newImagePath(userId: string): Promise<string> {
  return `${userId}/${randomId()}.${(await bestPhotoType()) === 'image/webp' ? 'webp' : 'jpg'}`
}

// shrink one photo at a time (a phone photo needs ~50-200 MB while open); uploads still run side by side
let shrinking: Promise<unknown> = Promise.resolve()

/** Shrink, then upload to the private bucket. Tries again once if the connection drops. */
export async function uploadProjectImage(path: string, file: File, onReady?: (blob: Blob) => void): Promise<void> {
  const job = shrinking.then(() => compressImage(file))
  shrinking = job.catch(() => {})
  const blob = await job
  onReady?.(blob)
  const send = () => supabase.storage.from('project-media').upload(path, blob, { contentType: blob.type, cacheControl: '31536000', upsert: false })
  let { error } = await send()
  if (error) {
    await new Promise((r) => setTimeout(r, 1200))
    ;({ error } = await send())
    // the first try may have arrived even though its answer got lost
    if (error && /exist|duplicate/i.test(error.message)) error = null
  }
  if (error) throw error
}

const ROW_LIMIT = 1000
/** Every photo path the user's projects and sent gifts still need; null when that cannot be known for sure. */
async function usedImagePaths(userId: string): Promise<Set<string> | null> {
  const [p, g] = await Promise.all([
    supabase.from('projects').select('content').eq('user_id', userId).limit(ROW_LIMIT),
    supabase.from('gift_links').select('content_snapshot, project:projects!inner(user_id)').eq('project.user_id', userId).limit(ROW_LIMIT),
  ])
  if (p.error || g.error || p.data.length >= ROW_LIMIT || g.data.length >= ROW_LIMIT) return null
  const used = new Set<string>()
  const add = (c: GiftContent | undefined) => c?.images?.forEach((i) => { if (i.path) used.add(i.path) })
  p.data.forEach((r) => add(r.content as GiftContent))
  g.data.forEach((r) => add((r.content_snapshot as { content?: GiftContent })?.content))
  return used
}

/** Delete photo files, but never one that a saved project or a sent gift still shows. */
export async function deleteUnusedImages(userId: string, paths: string[]): Promise<void> {
  if (!paths.length) return
  const used = await usedImagePaths(userId)
  const gone = used ? paths.filter((p) => !used.has(p)) : []
  if (gone.length) await supabase.storage.from('project-media').remove(gone)
}

/** Clear the user's own leftovers: photos uploaded over 7 days ago that were never saved in any project. */
export async function sweepOldImages(userId: string): Promise<void> {
  const { data } = await supabase.storage.from('project-media').list(userId, { limit: 100, sortBy: { column: 'created_at', order: 'asc' } })
  const cutoff = Date.now() - 7 * 86400_000
  const old = (data ?? []).filter((f) => f.id && f.created_at && new Date(f.created_at).getTime() < cutoff)
  await deleteUnusedImages(userId, old.map((f) => `${userId}/${f.name}`))
}

export async function signPaths(paths: string[], bucket = 'project-media'): Promise<Record<string, string>> {
  if (!paths.length) return {}
  const { data } = await supabase.storage.from(bucket).createSignedUrls(paths, 60 * 60)
  const out: Record<string, string> = {}
  for (const s of data ?? []) if (s.path && s.signedUrl) out[s.path] = s.signedUrl
  return out
}

/** Admin-only: upload to the public template-assets bucket and return its public URL. */
export async function uploadTemplateAsset(folder: string, file: File): Promise<string> {
  // covers and previews are downloaded by every visitor, so shrink them; the payment QR must stay exact
  const shrink = folder !== 'payment' && /^image\/(jpeg|png)$/.test(file.type)
  const body: Blob = shrink ? await compressImage(file, 1280, 0.82) : file
  const ext = shrink ? (body.type === 'image/webp' ? 'webp' : 'jpg') : file.name.split('.').pop()?.toLowerCase() || 'bin'
  const path = `${folder}/${randomId()}.${ext}`
  const { error } = await supabase.storage.from('template-assets').upload(path, body, { contentType: body.type, cacheControl: '31536000' })
  if (error) throw error
  return supabase.storage.from('template-assets').getPublicUrl(path).data.publicUrl
}

export const baht = (n: number) => `${n.toLocaleString('th-TH')} บาท`
/** Public site address. QR codes made while testing on localhost / LAN must still open on a phone. */
export const SITE_URL = ((import.meta.env.VITE_SITE_URL as string | undefined) || 'https://thuengthoe-eight.vercel.app').replace(/\/+$/, '')
const isLocalHost = (h: string) => h === 'localhost' || h.endsWith('.local') || /^(127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|\[?::1)/.test(h)
export const siteOrigin = () => (isLocalHost(window.location.hostname) ? SITE_URL : window.location.origin)
export const giftUrl = (token: string) => `${siteOrigin()}/g/${token}`
