import { supabase } from './supabase'

/** Resize an image in the browser so uploads stay small (max 1600px, webp). */
export async function compressImage(file: File, maxSize = 1600, quality = 0.85, type: 'image/webp' | 'image/jpeg' = 'image/webp'): Promise<Blob> {
  if (!file.type.startsWith('image/')) throw new Error('รองรับเฉพาะไฟล์รูปภาพ')
  const bitmap = await createImageBitmap(file)
  const scale = Math.min(1, maxSize / Math.max(bitmap.width, bitmap.height))
  const w = Math.round(bitmap.width * scale)
  const h = Math.round(bitmap.height * scale)
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext('2d')!
  if (type === 'image/jpeg') { ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, w, h) }
  ctx.drawImage(bitmap, 0, 0, w, h)
  const blob = await new Promise<Blob | null>((res) => canvas.toBlob(res, type, quality))
  if (!blob) throw new Error('ย่อรูปไม่สำเร็จ')
  if (blob.size > 5 * 1024 * 1024) throw new Error('รูปใหญ่เกิน 5MB')
  return blob
}

/** Upload a customer image to the private bucket under the user's own folder. */
export async function uploadProjectImage(userId: string, file: File): Promise<string> {
  const blob = await compressImage(file)
  const path = `${userId}/${crypto.randomUUID()}.webp`
  const { error } = await supabase.storage.from('project-media').upload(path, blob, { contentType: 'image/webp' })
  if (error) throw error
  return path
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
  const ext = file.name.split('.').pop()?.toLowerCase() || 'bin'
  const path = `${folder}/${crypto.randomUUID()}.${ext}`
  const { error } = await supabase.storage.from('template-assets').upload(path, file, { contentType: file.type })
  if (error) throw error
  return supabase.storage.from('template-assets').getPublicUrl(path).data.publicUrl
}

export const baht = (n: number) => `${n.toLocaleString('th-TH')} บาท`
/** Public site address. QR codes made while testing on localhost / LAN must still open on a phone. */
export const SITE_URL = ((import.meta.env.VITE_SITE_URL as string | undefined) || 'https://thuengthoe-eight.vercel.app').replace(/\/+$/, '')
const isLocalHost = (h: string) => h === 'localhost' || h.endsWith('.local') || /^(127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|\[?::1)/.test(h)
export const siteOrigin = () => (isLocalHost(window.location.hostname) ? SITE_URL : window.location.origin)
export const giftUrl = (token: string) => `${siteOrigin()}/g/${token}`
