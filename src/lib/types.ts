export type Layout = 'envelope' | 'story' | 'game' | 'paper'
export type GameId = 'runaway' | 'quiz' | 'match' | 'scratch'
export type PaperId = 'receipt' | 'wanted'
export type EffectName = 'hearts' | 'stars' | 'confetti' | 'none'

export interface Plan {
  id: string
  code: string
  name: string
  price_thb: number
  max_images: number
  max_pages: number
  allow_music: boolean
  allow_video: boolean
  allow_secret_code: boolean
  link_days: number
  features: string[]
  sort_order: number
  is_active: boolean
}

export interface Category {
  id: string
  slug: string
  name_th: string
  name_en: string | null
  icon: string | null
  sort_order: number
  is_active: boolean
}

export type PhotoLayout = 'classic' | 'row' | 'column' | 'grid' | 'circle' | 'pile'
/** x / y: centre of the photo in % of the photo area, only set once the customer drags it; z: drag order */
export interface GiftImage { path?: string; url?: string | null; x?: number; y?: number; z?: number }
export interface GiftPage { text: string; image?: number | null }

export type PlayRow = Record<string, string>
export type PlayValue = string | string[] | PlayRow[]
/** texts of the one game / paper this template uses; fields and limits are in src/games/play.ts */
export type PlayContent = Record<string, PlayValue>

export interface GiftContent {
  to?: string
  title?: string
  message?: string
  from?: string
  /** word shown before the sender name; '-' = none (see FROM_LABELS) */
  from_label?: string
  button?: string
  color?: string
  font?: string
  effect?: EffectName
  /** envelope design id (components/Envelopes.tsx) */
  envelope?: string
  images?: GiftImage[]
  /** how the photos sit in the letter (components/PhotoBoard.tsx); missing = classic */
  photo_layout?: PhotoLayout
  pages?: GiftPage[]
  music?: { id: string; title?: string; artist?: string; file_url?: string } | null
  secret_code?: string
  play?: PlayContent
}

export interface TemplateConfig {
  theme?: { bg?: string; envelope?: string; seal?: string }
  colors?: string[]
  fonts?: string[]
  effects?: EffectName[]
  /** envelope designs the customer may pick; empty/missing = all */
  envelopes?: string[]
  /** layout 'game' / 'paper': which one */
  game?: GameId
  paper?: PaperId
  defaults?: GiftContent
  editable?: string[]
}

export interface Template {
  id: string
  slug: string
  name: string
  description: string | null
  category_id: string | null
  plan_id: string
  layout: Layout
  cover_url: string | null
  preview_video_url: string | null
  preview_images?: string[]
  status: 'draft' | 'published' | 'archived'
  sort_order: number
  current_version_id: string | null
  created_at: string
  plan?: Plan
  category?: Category | null
  version?: { id: string; version: number; config: TemplateConfig } | null
}

export interface Project {
  id: string
  user_id: string
  template_id: string
  template_version_id: string | null
  plan_id: string | null
  title: string | null
  content: GiftContent
  status: 'draft' | 'pending_payment' | 'paid'
  created_at: string
  updated_at: string
}

export interface Order {
  id: string
  user_id: string
  project_id: string
  plan_id: string
  amount_thb: number
  status: 'pending' | 'awaiting_review' | 'paid' | 'rejected' | 'refunded'
  provider?: 'slip' | 'omise'
  charge_id?: string | null
  slip_path: string | null
  reference: string | null
  note: string | null
  created_at: string
  paid_at: string | null
}

export interface GiftLink {
  id: string
  project_id: string
  token: string
  views: number
  is_active: boolean
  expires_at: string | null
  created_at: string
}

export interface Music {
  id: string
  title: string
  artist: string | null
  file_url: string
  cover_url: string | null
  license_note: string | null
  is_active: boolean
  sort_order: number
}

export const FROM_LABELS = ['จาก', 'ทำโดย', 'ของขวัญจาก', 'ด้วยรักจาก', 'ด้วยความขอบคุณจาก', 'เขียนโดย', 'รักนะ จาก', 'คิดถึงเสมอ จาก']
export const NO_FROM_LABEL = '-'

/** text shown before the sender name. Older gifts saved without from_label keep their own wording. */
export function fromLabel(c: { from?: string; from_label?: string }): string {
  if (c.from_label === NO_FROM_LABEL) return ''
  if (c.from_label) return c.from_label
  return /^(จาก|ด้วย|ทำโดย|เขียนโดย)/.test(c.from ?? '') ? '' : 'จาก'
}

export const FIELD_LABELS: Record<string, string> = {
  to: 'ถึงใคร',
  title: 'หัวข้อ',
  message: 'ข้อความ',
  from: 'จากใคร',
  button: 'ข้อความบนปุ่ม',
  color: 'สีหลัก',
  font: 'ฟอนต์',
  effect: 'เอฟเฟกต์',
  envelope: 'แบบซองจดหมาย',
  images: 'รูปภาพ',
  pages: 'หลายหน้า',
  music: 'เพลงประกอบ',
  secret_code: 'รหัสลับก่อนเปิด',
  play: 'ข้อความในเกม / กระดาษ',
}

export const EFFECT_LABELS: Record<EffectName, string> = {
  hearts: 'หัวใจลอย',
  stars: 'ดาวระยิบ',
  confetti: 'คอนเฟตติ',
  none: 'ไม่มี',
}

export const ORDER_STATUS: Record<Order['status'], string> = {
  pending: 'รอชำระเงิน',
  awaiting_review: 'รอตรวจสอบสลิป',
  paid: 'ชำระแล้ว',
  rejected: 'สลิปไม่ผ่าน',
  refunded: 'คืนเงินแล้ว',
}

export const PROJECT_STATUS: Record<Project['status'], string> = {
  draft: 'ฉบับร่าง',
  pending_payment: 'รอตรวจสอบการชำระเงิน',
  paid: 'พร้อมส่ง',
}
