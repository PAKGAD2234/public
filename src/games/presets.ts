import type { GiftContent, PlayContent } from '../lib/types'
import { cleanPlay, type PlayId } from './play'

/** A ready-made set of words: the game's own texts plus a letter that matches them. */
export interface Preset { id: string; label: string; play: PlayContent; title: string; message: string }

export const PRESETS: Partial<Record<PlayId, Preset[]>> = {
  runaway: [
    {
      id: 'ask', label: 'ขอเป็นแฟน', title: 'งั้นเริ่มนับวันแรกเลยนะ',
      message: 'ซ้อมถามหน้ากระจกมาหลายรอบมาก\nตอนนี้นั่งยิ้มอยู่คนเดียวแล้วเนี่ย\nฝากตัวด้วยนะ แฟน',
      play: {
        question: 'เป็นแฟนกันนะ', yes: 'ตกลง',
        no: ['ไม่', 'แน่ใจนะ?', 'คิดดีๆ ก่อน', 'ใจร้ายอะ', 'จะร้องแล้วนะ', 'ปุ่มนี้เสียแล้ว'],
        reply: 'รู้อยู่แล้วว่าต้องตอบแบบนี้',
      },
    },
    {
      id: 'sorry', label: 'ง้อ', title: 'ขอโทษนะ',
      message: 'เราผิดเองที่ทำให้เสียใจ\nคราวหน้าจะฟังให้มากกว่านี้\nขอบคุณที่ยอมคุยกันนะ',
      play: {
        question: 'หายงอนกันได้ยัง', yes: 'หายแล้ว',
        no: ['ยัง', 'เลี้ยงชานมด้วยนะ', 'เพิ่มไข่มุกให้ด้วย', 'ล้างจานให้ทั้งอาทิตย์', 'นวดไหล่แถมให้เลย', 'ปุ่มนี้หายงอนแล้ว'],
        reply: 'เย้ คืนดีกันแล้วนะ',
      },
    },
    {
      id: 'date', label: 'ชวนไปเดต', title: 'เจอกันวันเสาร์นะ',
      message: 'ยังไม่รู้เลยว่าจะพาไปไหนดี\nแต่ไปที่ไหนก็อยากไปกับเธอ\nเลือกมาได้เลย วันนี้ตามใจ',
      play: {
        question: 'เสาร์นี้ไปเดตกันไหม', yes: 'ไปสิ',
        no: ['ไม่ว่าง', 'ไปรับถึงหน้าบ้านนะ', 'ให้เลือกร้านเลย', 'มีของหวานต่อด้วย', 'แต่งตัวรอแล้วเนี่ย', 'ปุ่มนี้ลาพักร้อน'],
        reply: 'จดลงปฏิทินแล้ว เจอกันนะ',
      },
    },
    {
      id: 'moo', label: 'ชวนไปกินหมูกระทะ', title: 'นัดหมูกระทะแล้วนะ',
      message: 'หน้าที่เธอคือกิน หน้าที่เราคือย่าง\nชิ้นที่สุกพอดีจะเป็นของเธอเสมอ\nหิวเมื่อไหร่ทักมาได้เลย',
      play: {
        question: 'ไปกินหมูกระทะกันไหม', yes: 'ไป หิวแล้ว',
        no: ['ไดเอตอยู่', 'หมูย่างไม่นับแคลนะ', 'มีกุ้งด้วยนะ', 'น้ำจิ้มเด็ดมาก', 'เตาร้อนแล้วเนี่ย', 'ปุ่มนี้ไหม้ไปแล้ว'],
        reply: 'ไปกัน เดี๋ยวย่างให้ทั้งโต๊ะเลย',
      },
    },
  ],
  receipt: [
    {
      id: 'lover', label: 'แฟน', title: 'จ่ายครบแล้ว ขอบคุณนะ',
      message: 'เปิดบิลมาตั้งยาว จริงๆ แค่อยากได้กอด\nขอบคุณที่ทำให้ยิ้มได้ทุกวันเลย\nรักนะ ไม่คิดเงินเพิ่ม',
      play: {
        shop: 'ร้านคิดถึงมาร์ต',
        items: [
          { name: 'ค่าคิดถึง', qty: 'x999', price: '9,990' },
          { name: 'ค่ารอแชต', qty: '3 ชม.', price: '350' },
          { name: 'ค่าทำให้ยิ้มคนเดียว', qty: 'x48', price: '480' },
          { name: 'ค่าแอบส่องสตอรี่', qty: 'x27', price: '270' },
          { name: 'ส่วนลดคนน่ารัก', qty: '', price: '-100%' },
        ],
        due: 'กอด 1 ที', footer: 'หัวใจซื้อแล้วไม่รับคืน', pay: 'จ่ายด้วยกอด',
      },
    },
    {
      id: 'friend', label: 'เพื่อนสนิท', title: 'ขอบใจนะเพื่อน',
      message: 'เป็นเพื่อนกันมานาน ค่าเสียหายเยอะพอดู\nแต่ถ้าให้เลือกใหม่ก็เลือกเป็นเพื่อนกันอยู่ดี\nไว้ไปกินชานมกัน',
      play: {
        shop: 'ร้านเพื่อนกันมาร์ต',
        items: [
          { name: 'ค่าฟังเรื่องเดิม', qty: 'x56', price: 'ชินแล้ว' },
          { name: 'ค่าไปเป็นเพื่อน', qty: 'x120', price: 'ฟรี' },
          { name: 'ค่ารอคนบอกว่าใกล้ถึงแล้ว', qty: '45 นาที', price: 'จำไว้เลย' },
          { name: 'ค่าเก็บความลับ', qty: 'ตลอดชีพ', price: 'ฟรี' },
          { name: 'ส่วนลดเพื่อนรัก', qty: '', price: '-100%' },
        ],
        due: 'ชานม 1 แก้ว', footer: 'ขอบคุณที่ทนกันมาได้ขนาดนี้', pay: 'จ่ายด้วยชานม',
      },
    },
    {
      id: 'parents', label: 'พ่อแม่', title: 'ขอบคุณสำหรับทุกอย่าง',
      message: 'บิลนี้ยาวเกินกว่าจะจ่ายไหว\nเลยขอผ่อนเป็นกอดทุกครั้งที่กลับบ้านนะ\nรักพ่อกับแม่ที่สุดเลย',
      play: {
        shop: 'ร้านบ้านเรา',
        items: [
          { name: 'ค่าข้าวทุกมื้อ', qty: 'x9,999', price: 'ไม่เคยเก็บ' },
          { name: 'ค่ารับส่งไปโรงเรียน', qty: '12 ปี', price: 'ไม่เคยเก็บ' },
          { name: 'ค่ารอจนลูกกลับถึงบ้าน', qty: 'ทุกคืน', price: 'ไม่เคยเก็บ' },
          { name: 'ค่ากำลังใจ', qty: 'ไม่จำกัด', price: 'ไม่เคยเก็บ' },
        ],
        due: 'กอดแน่นๆ 1 ที', footer: 'บิลนี้ลูกขอเป็นคนจ่ายบ้าง', pay: 'รับกอดจากลูก',
      },
    },
    {
      id: 'sorry', label: 'ง้อ', title: 'ขอโทษนะ',
      message: 'เราผิดเองที่ทำให้เสียใจ\nคราวหน้าจะฟังให้มากกว่านี้\nขอบคุณที่ยังเปิดอ่านนะ',
      play: {
        shop: 'ร้านขอโทษมาร์ต',
        items: [
          { name: 'ค่าทำให้งอน', qty: 'x1', price: 'เราผิดเอง' },
          { name: 'ค่าตอบแชตช้า', qty: '5 ชม.', price: 'เราผิดเอง' },
          { name: 'ค่าพูดไม่คิด', qty: 'x2', price: 'เราผิดเอง' },
          { name: 'ค่าชานมปลอบใจ', qty: '1 แก้ว', price: 'เราจ่าย' },
        ],
        due: 'ยิ้ม 1 ที', footer: 'ทางร้านจะปรับปรุงตัวให้ดีขึ้น', pay: 'จ่ายด้วยรอยยิ้ม',
      },
    },
  ],
  wanted: [
    {
      id: 'lover', label: 'แฟน', title: 'จับได้แล้ว ไม่ปล่อยนะ',
      message: 'ตามหาตัวมานาน ในที่สุดก็มอบตัวสักที\nโทษคือต้องอยู่ด้วยกันไปนานๆ\nรับสารภาพแล้วลดให้ครึ่งหนึ่ง เหลือตลอดไป',
      play: { name: 'แฟนฉันเอง', charges: ['น่ารักเกินกฎหมายกำหนด', 'ขโมยหัวใจแล้วไม่คืน', 'บุกรุกความฝันทุกคืน'], reward: 'ชานม 1 แก้ว', seen: 'ในใจเรา' },
    },
    {
      id: 'friend', label: 'เพื่อน', title: 'มอบตัวแล้วก็ไปกินข้าวกัน',
      message: 'คดีของแกยาวเป็นหางว่าว\nแต่ถ้าไม่มีแกวันธรรมดาคงน่าเบื่อมาก\nขอบใจที่เป็นเพื่อนกันนะ',
      play: { name: 'ตัวแสบประจำแก๊ง', charges: ['บอกว่าใกล้ถึงแต่ยังไม่ออกจากบ้าน', 'ยืมของแล้วลืมคืน', 'ทำให้หัวเราะตอนกินน้ำ'], reward: 'หมูกระทะ 1 มื้อ', seen: 'ร้านเดิม โต๊ะเดิม' },
    },
    {
      id: 'family', label: 'ครอบครัว', title: 'ขอบคุณที่ดูแลกันมาตลอด',
      message: 'ข้อหาทั้งหมดเป็นเรื่องจริง มีพยานทั้งบ้าน\nพักบ้างนะ เดี๋ยวพวกเราช่วยเอง\nรักมากเลย',
      play: { name: 'คนเก่งของบ้าน', charges: ['แอบเหนื่อยแล้วไม่ยอมบอก', 'ใจดีเกินอัตรา', 'ทำกับข้าวอร่อยจนต้องเติมข้าว'], reward: 'กอดใหญ่ๆ 1 ที', seen: 'หน้าเตาในครัว' },
    },
  ],
  scratch: [
    {
      id: 'lover', label: 'แฟน', title: 'เก็บคูปองไว้ให้ดีนะ',
      message: 'จะใช้เมื่อไหร่ก็บอกได้เลย\nอีก 2 อย่างที่ไม่ได้เลือก ถ้าอ้อนดีๆ ก็อาจจะได้\nรักนะ',
      play: { prizes: ['นวดไหล่ 10 นาที', 'เลี้ยงหมูกระทะ', 'ยอมให้ชนะ 1 เรื่อง'] },
    },
    {
      id: 'friend', label: 'เพื่อน', title: 'คูปองนี้ห้ามขายต่อ',
      message: 'ให้แกคนเดียวเลยนะ\nทวงได้ แต่ขอเวลาเก็บเงินก่อน\nไว้เจอกัน',
      play: { prizes: ['เลี้ยงชานม 1 แก้ว', 'ไปเป็นเพื่อน 1 ที่ ไม่บ่น', 'นั่งฟังบ่นได้ 1 ชั่วโมง'] },
    },
    {
      id: 'parents', label: 'พ่อแม่', title: 'ใช้คูปองได้ทุกวันเลย',
      message: 'ปกติมีแต่พ่อกับแม่ที่ทำให้\nรอบนี้ขอเป็นฝ่ายทำให้บ้างนะ\nรักที่สุดเลย',
      play: { prizes: ['ล้างจานให้ 7 วัน', 'พาไปกินข้าวนอกบ้าน', 'กลับบ้านไปหา 1 สัปดาห์'] },
    },
  ],
}

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b)

/** True when switching sets would throw away words the person typed. */
export function wouldLose(id: PlayId, now: PlayContent | undefined, defaults: PlayContent | undefined): boolean {
  if (!now) return false
  now = cleanPlay(id, now) // also puts keys in one order; the database does not keep it
  const known = [...(PRESETS[id] ?? []).map((p) => p.play), defaults ?? {}].map((p) => cleanPlay(id, p))
  const texts = Object.keys(PRESETS[id]?.[0].play ?? {}).filter((k) => now![k]?.length)
  return texts.length > 0 && !known.some((k) => texts.every((t) => same(now![t], k[t])))
}

/** True while the words are exactly this set. */
export const isPreset = (id: PlayId, p: Preset, now: PlayContent | undefined) => {
  const a = cleanPlay(id, now), b = cleanPlay(id, p.play)
  return Object.keys(b).every((k) => same(a[k], b[k]))
}

/** Fill in a set. The letter's title and message change too, but only while they are still ready-made words. */
export function applyPreset(id: PlayId, p: Preset, now: GiftContent, defaults: GiftContent | undefined): GiftContent {
  const swap = (k: 'title' | 'message') => {
    const ready = [undefined, '', defaults?.[k], ...(PRESETS[id] ?? []).map((x) => x[k])]
    return ready.includes(now[k]) ? p[k] : now[k]
  }
  return { ...now, play: { ...now.play, ...p.play }, title: swap('title'), message: swap('message') }
}
