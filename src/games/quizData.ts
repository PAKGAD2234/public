import type { PlayRow } from '../lib/types'

/** One question: q, n = how many choices are shown, a-d = choices, right = id of the correct one, tease, img = photo path */
const Q = (q: string, choices: string[], right: string, tease: string): PlayRow =>
  ({ q, n: String(choices.length), a: choices[0], b: choices[1], c: choices[2] ?? '', d: choices[3] ?? '', right, tease, img: '' })

export const QUIZ_MIN = 3
export const QUIZ_MAX = 7
export const BLANK_QUESTION = Q('', ['', ''], '', '')

/** Ready-made questions. The right answer is left open on purpose: only the customer knows it. */
export const QUIZ_BANK: PlayRow[] = [
  Q('เราเจอกันครั้งแรกที่ไหน', ['ที่เรียน', 'ที่ทำงาน', 'ในแอป', 'เพื่อนแนะนำ'], '', 'ไม่ใช่นะ นั่นใครอีกคนหรือเปล่า'),
  Q('เมนูที่ฉันสั่งประจำคืออะไร', ['กะเพราไข่ดาว', 'ข้าวมันไก่', 'ก๋วยเตี๋ยว', 'ส้มตำ'], '', 'นั่นเมนูของเธอเองแล้ว'),
  Q('ใครงอนบ่อยกว่ากัน', ['ฉัน', 'เธอ', 'พอๆ กัน'], '', 'คิดใหม่ก่อนจะมีคนงอนจริง'),
  Q('ใครทักแชตก่อน', ['ฉัน', 'เธอ'], '', 'เลื่อนแชตขึ้นไปดูได้นะ'),
  Q('ฉันกลัวอะไรที่สุด', ['แมลงสาบ', 'ผี', 'ความสูง', 'เธองอน'], '', 'อันนั้นไม่กลัวเลย'),
  Q('เครื่องดื่มที่ฉันสั่งบ่อยสุด', ['ชานม', 'กาแฟ', 'ชาเขียว', 'น้ำเปล่า'], '', 'สั่งผิดแก้วแล้ว'),
  Q('วันหยุดฉันชอบทำอะไร', ['นอน', 'ดูซีรีส์', 'ออกไปเที่ยว', 'เล่นเกม'], '', 'ฟังดูขยันเกินไปนะ'),
  Q('สีที่ฉันชอบคือสีอะไร', ['ชมพู', 'ฟ้า', 'ดำ', 'เขียว'], '', 'ลองนึกถึงตู้เสื้อผ้าดูสิ'),
  Q('เราไปเที่ยวไหนด้วยกันครั้งแรก', ['ทะเล', 'ภูเขา', 'ห้าง', 'คาเฟ่'], '', 'อันนั้นไปกับใครมา'),
  Q('ใครมาสายบ่อยกว่า', ['ฉัน', 'เธอ', 'สายทั้งคู่'], '', 'คนที่ยืนรอจำได้นะ'),
  Q('ฉันชอบกินรสไหน', ['เผ็ด', 'หวาน', 'เปรี้ยว', 'เค็ม'], '', 'กินด้วยกันมากี่มื้อแล้วเนี่ย'),
  Q('ถ้าได้หยุดยาวฉันอยากไปไหน', ['ญี่ปุ่น', 'เกาหลี', 'ทะเลใต้', 'อยู่บ้าน'], '', 'เคยบอกไปแล้วนะ'),
  Q('ประโยคที่ฉันพูดบ่อยสุด', ['หิวแล้ว', 'ง่วงแล้ว', 'ถึงไหนแล้ว', 'อะไรก็ได้'], '', 'อันนั้นเธอพูดต่างหาก'),
  Q('ใครกินเก่งกว่า', ['ฉัน', 'เธอ', 'หารสองเท่ากัน'], '', 'ดูจานเมื่อวานก่อนตอบ'),
  Q('วันเกิดฉันอยู่เดือนอะไร', ['ม.ค. ถึง มี.ค.', 'เม.ย. ถึง มิ.ย.', 'ก.ค. ถึง ก.ย.', 'ต.ค. ถึง ธ.ค.'], '', 'ข้อนี้ห้ามพลาดเลยนะ'),
]

/** Shown until the customer writes their own, so the shop page can be played. */
export const QUIZ_SAMPLE: PlayRow[] = [{ ...QUIZ_BANK[2], right: 'c' }, { ...QUIZ_BANK[12], right: 'd' }, { ...QUIZ_BANK[13], right: 'a' }]

/** What is missing from a question, or null when it is complete. */
export function questionProblem(q: PlayRow): string | null {
  if (!q.q?.trim()) return 'ยังไม่ได้ใส่คำถาม'
  const ids = ['a', 'b', 'c', 'd'].slice(0, Number(q.n) || 2)
  if (ids.some((id) => !q[id]?.trim())) return 'มีตัวเลือกว่าง'
  if (!ids.includes(q.right)) return 'ยังไม่ได้เลือกข้อที่ถูก'
  return null
}

export function quizProblem(list: PlayRow[]): string | null {
  if (list.length < QUIZ_MIN) return `ควิซต้องมีอย่างน้อย ${QUIZ_MIN} ข้อ ตอนนี้มี ${list.length} ข้อ`
  const bad = list.map((q, i) => ({ i, why: questionProblem(q) })).filter((x) => x.why)
  return bad.length ? bad.map((x) => `ข้อ ${x.i + 1} ${x.why}`).join(' · ') : null
}
