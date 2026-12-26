import { QUIZ_MAX, quizProblem } from './quizData'
import type { GameId, GiftContent, Layout, PaperId, PlayContent, PlayRow, PlayValue, TemplateConfig } from '../lib/types'

export type PlayId = GameId | PaperId

interface Base { key: string; label: string }
/** One form field of a game or paper. Every text has a max length; the form and the renderer both apply it. */
export type PlayField =
  | Base & { kind: 'text'; max: number; long?: boolean }
  /** fixed = always exactly `items` boxes */
  | Base & { kind: 'list'; max: number; items: number; fixed?: boolean }
  | Base & { kind: 'rows'; min?: number; items: number; cols: { key: string; label: string; max: number }[] }
  | Base & { kind: 'choice'; options: { id: string; label: string }[] }
  /** rows with their own form in PlayExtras.tsx */
  | Base & { kind: 'quiz'; items: number; cols: { key: string; max: number }[] }
  | Base & { kind: 'photos'; items: number; cols: { key: string; max: number }[] }

export interface PlayInfo { label: string; invite: string; button: string; ready: boolean; /** nothing to lose in this one, so the ticket shows no punch holes */ safe?: boolean; fields: PlayField[] }

/** ready: false = still a stand-in, so the admin page refuses to publish it. */
export const PLAY: Record<PlayId, PlayInfo> = {
  runaway: { label: 'ปุ่ม "ไม่" วิ่งหนี', invite: 'มีเรื่องจะถาม ตอบดีๆ นะ', button: 'ถามมาเลย', ready: true, safe: true, fields: [
    { key: 'question', label: 'คำถาม', kind: 'text', max: 60 },
    { key: 'yes', label: 'ข้อความปุ่มตกลง', kind: 'text', max: 20 },
    { key: 'no', label: 'คำบนปุ่ม "ไม่" (เรียงตามครั้งที่หนี)', kind: 'list', max: 24, items: 6 },
    { key: 'reply', label: 'ข้อความหลังตอบตกลง', kind: 'text', max: 80 },
    { key: 'photo', label: 'รูปเหนือคำถาม', kind: 'choice', options: [{ id: 'show', label: 'ใช้รูปแรก' }, { id: 'hide', label: 'ไม่ใส่' }] },
  ] },
  quiz: { label: 'ควิซรู้จักเราแค่ไหน', invite: 'รู้จักกันดีแค่ไหน มาพิสูจน์', button: 'เริ่มทำข้อสอบ', ready: true, fields: [
    { key: 'pass', label: 'ผ่านเมื่อตอบถูก', kind: 'choice', options: [{ id: 'half', label: 'ครึ่งหนึ่ง' }, { id: 'most', label: '3 ใน 4' }, { id: 'all', label: 'ทุกข้อ' }] },
    { key: 'questions', label: 'คำถาม', kind: 'quiz', items: QUIZ_MAX, cols: [{ key: 'q', max: 80 }, { key: 'n', max: 1 }, { key: 'a', max: 30 }, { key: 'b', max: 30 }, { key: 'c', max: 30 }, { key: 'd', max: 30 }, { key: 'right', max: 1 }, { key: 'tease', max: 60 }, { key: 'img', max: 300 }] },
  ] },
  match: { label: 'จับคู่รูป', invite: 'จำเรื่องของเราได้ไหม', button: 'เปิดการ์ด', ready: true, safe: true, fields: [
    { key: 'level', label: 'ระดับ', kind: 'choice', options: [{ id: 'easy', label: 'ง่าย 3 คู่' }, { id: 'normal', label: 'ปกติ 6 คู่' }, { id: 'hard', label: 'ยาก 8 คู่' }] },
    { key: 'photos', label: 'รูปบนการ์ด', kind: 'photos', items: 8, cols: [{ key: 'img', max: 300 }, { key: 'cap', max: 40 }] },
    { key: 'win', label: 'ข้อความตอนชนะ', kind: 'text', max: 80 },
  ] },
  scratch: { label: 'ขูดลุ้นรางวัล', invite: 'ขูดดูสิ ได้อะไรกลับบ้าน', button: 'รับบัตรขูด', ready: true, safe: true, fields: [
    { key: 'prizes', label: 'รางวัลทั้ง 3 ช่อง', kind: 'list', max: 40, items: 3, fixed: true },
  ] },
  receipt: { label: 'ใบเสร็จค่าความรัก', invite: 'มียอดค้างชำระ 1 รายการ', button: 'พิมพ์ใบเสร็จ', ready: true, fields: [
    { key: 'shop', label: 'ชื่อร้าน', kind: 'text', max: 30 },
    { key: 'items', label: 'รายการ', kind: 'rows', min: 3, items: 8, cols: [{ key: 'name', label: 'รายการ', max: 30 }, { key: 'qty', label: 'จำนวน', max: 8 }, { key: 'price', label: 'ราคา', max: 12 }] },
    { key: 'due', label: 'ยอดค้างชำระ', kind: 'text', max: 30 },
    { key: 'footer', label: 'ข้อความท้ายใบ', kind: 'text', max: 80, long: true },
    { key: 'pay', label: 'ข้อความปุ่มจ่าย', kind: 'text', max: 20 },
    { key: 'photo', label: 'รูปขาวดำบนใบเสร็จ', kind: 'choice', options: [{ id: 'show', label: 'ใช้รูปแรก' }, { id: 'hide', label: 'ไม่ใส่' }] },
  ] },
  wanted: { label: 'หมายจับคนน่ารัก', invite: 'มีคนกำลังตามตัวเธออยู่', button: 'ดูประกาศ', ready: true, fields: [
    { key: 'name', label: 'ชื่อผู้ต้องหา', kind: 'text', max: 30 },
    { key: 'charges', label: 'ข้อหา', kind: 'list', max: 50, items: 4 },
    { key: 'reward', label: 'รางวัลนำจับ', kind: 'text', max: 40 },
    { key: 'seen', label: 'จุดที่พบล่าสุด', kind: 'text', max: 40 },
    { key: 'photo', label: 'รูปบนประกาศ', kind: 'choice', options: [{ id: 'show', label: 'ใช้รูปแรก' }, { id: 'hide', label: 'ไม่ใส่' }] },
  ] },
}

export const GAME_IDS: GameId[] = ['runaway', 'quiz', 'match', 'scratch']
export const PAPER_IDS: PaperId[] = ['receipt', 'wanted']

/** Which game or paper a template shows; null for envelope / story. */
export function playId(layout: Layout, config: TemplateConfig): PlayId | null {
  if (layout === 'game') return config.game && GAME_IDS.includes(config.game) ? config.game : 'runaway'
  if (layout === 'paper') return config.paper && PAPER_IDS.includes(config.paper) ? config.paper : 'receipt'
  return null
}

const cut = (v: unknown, max: number) => (typeof v === 'string' ? Array.from(v).slice(0, max).join('') : '')

/** Keep only this game's own fields, each within its limits. Run before saving and again before drawing. */
export function cleanPlay(id: PlayId, play: PlayContent | undefined): PlayContent {
  const out: PlayContent = {}
  for (const f of PLAY[id].fields) {
    const v: PlayValue | undefined = play?.[f.key]
    if (f.kind === 'text') { if (typeof v === 'string') out[f.key] = cut(v, f.max) }
    else if (f.kind === 'choice') { if (f.options.some((o) => o.id === v)) out[f.key] = v as string }
    else if (Array.isArray(v)) {
      out[f.key] = f.kind === 'list'
        ? (v as unknown[]).slice(0, f.items).map((x) => cut(x, f.max))
        : (v as unknown[]).slice(0, f.items).map((r) => Object.fromEntries(f.cols.map((c) => [c.key, cut((r as PlayRow)?.[c.key], c.max)])))
    }
  }
  return out
}

/** Why this cannot be saved yet, in words for the person filling in the form. */
export function playProblem(id: PlayId, play: PlayContent | undefined): string | null {
  return id === 'quiz' ? quizProblem((Array.isArray(play?.questions) ? play.questions : []) as PlayRow[]) : null
}

/** The customer's values on top of the template's defaults; anything left empty falls back to the default. */
export function mergePlay(id: PlayId, config: TemplateConfig, content: GiftContent): PlayContent {
  const own = Object.entries(cleanPlay(id, content.play)).filter(([, v]) => (typeof v === 'string' ? v.trim() : v.length))
  return { ...cleanPlay(id, config.defaults?.play), ...Object.fromEntries(own) }
}
