import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import Carousel from '../components/Carousel'
import TemplateCard from '../components/TemplateCard'
import { CatIcon, LIcon, type IconName } from '../components/Icon'
import { fetchCategories, fetchPlans, fetchSetting, fetchTemplates } from '../lib/data'
import type { Category, Plan, Template } from '../lib/types'

const FAQ = [
  ['ผู้รับต้องสมัครสมาชิกไหม?', 'ไม่ต้องเลย แค่สแกน QR หรือกดลิงก์ก็เปิดของขวัญได้ทันที'],
  ['จ่ายเงินยังไง?', 'สแกน QR พร้อมเพย์ผ่านแอปธนาคารได้ทุกธนาคาร แล้วแนบสลิป ร้านตรวจแล้วระบบจะปลดล็อกลิงก์ให้ทันที'],
  ['แก้ไขหลังจ่ายเงินได้ไหม?', 'ก่อนจ่ายเงินแก้ได้ไม่จำกัด และกดดูตัวอย่างได้ตลอด หลังชำระเงินผลงานจะถูกล็อกเพื่อให้ลิงก์ที่ส่งไปแล้วไม่เปลี่ยน'],
  ['ลิงก์อยู่ได้นานแค่ไหน?', 'ตามแพ็กเกจที่เลือก ปกติ 1 ปีนับจากวันที่ชำระเงิน'],
  ['รูปของฉันปลอดภัยไหม?', 'รูปเก็บแบบส่วนตัว คนที่มีลิงก์ของขวัญเท่านั้นที่เห็นได้ และลิงก์เป็นรหัสสุ่มที่เดายาก'],
]

const STEPS: [IconName, string, string][] = [
  ['searchHeart', 'เลือกการ์ด', 'ดูข้างในการ์ดได้ก่อนซื้อ'],
  ['pencil', 'ปรับแต่ง', 'ใส่รูป ข้อความ สีที่ชอบ'],
  ['coins', 'ชำระเงิน', 'สแกน QR พร้อมเพย์'],
  ['qr', 'รับลิงก์ + QR', 'ส่งให้คนพิเศษได้เลย'],
]

/** Accent per price tier so each price section looks different. */
export const TIER_ICON: IconName[] = ['mail', 'album', 'medal', 'star']

export default function Home() {
  const [templates, setTemplates] = useState<Template[]>([])
  const [plans, setPlans] = useState<Plan[]>([])
  const [cats, setCats] = useState<Category[]>([])
  const [shop, setShop] = useState<Record<string, string> | null>(null)

  useEffect(() => {
    fetchTemplates().then(setTemplates).catch(() => {})
    fetchPlans().then((p) => setPlans(p.filter((x) => x.is_active)))
    fetchCategories().then((c) => setCats(c.filter((x) => x.is_active)))
    fetchSetting('shop').then(setShop)
  }, [])

  const minPrice = plans.length ? Math.min(...plans.map((p) => p.price_thb)) : 29

  return (
    <>
      <section className="hero">
        <div className="container">
          <div className="hero-card">
            <div>
              <span className="pill" style={{ marginBottom: 12 }}><LIcon name="wings" size={22} trigger="loop" delay={2000} />ของขวัญดิจิทัลแสนน่ารัก</span>
              <h1>ส่งความรู้สึกดี ๆ<span>ถึงคนพิเศษของคุณ</span></h1>
              <p className="lead">การ์ดออนไลน์ที่เปิดแล้วยิ้มได้ ใส่รูป ข้อความ เพลง แล้วส่งเป็นลิงก์หรือ QR ได้ทันที เริ่มต้นเพียง <b>{minPrice} บาท</b></p>
              <div className="row hero-actions">
                <Link to="/templates" className="hero-cta">
                  <span className="hero-cta-ic"><LIcon name="gift" size={30} trigger="loop" delay={1800} colors="primary:#e0607b,secondary:#ffc6d3" /></span>
                  <span className="hero-cta-txt">เลือกการ์ดเลย<small>เริ่มต้น {minPrice} บาท</small></span>
                  <span className="hero-cta-go" aria-hidden="true"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="#fff" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12h13M13 6l6 6-6 6" /></svg></span>
                </Link>
                <a href="#how" className="hero-how">ดูวิธีใช้</a>
              </div>
              <div className="trust">
                <div><LIcon name="clock" size={36} /><span><b>ได้ทันที</b>หลังร้านตรวจสลิป</span></div>
                <div><LIcon name="shield" size={36} /><span><b>รูปปลอดภัย</b>เห็นเฉพาะคนมีลิงก์</span></div>
                <div><LIcon name="smile" size={36} /><span><b>ผู้รับไม่ต้องสมัคร</b>สแกนแล้วเปิดเลย</span></div>
              </div>
            </div>
            <div className="hero-art" aria-hidden>
              <span className="float f1"><LIcon name="love" size={64} trigger="loop" delay={1200} /></span>
              <span className="float f2"><LIcon name="balloons" size={70} trigger="loop" delay={1600} /></span>
              <span className="float f3"><LIcon name="gift" size={72} trigger="loop" delay={2000} /></span>
              <span className="float f4"><LIcon name="rose" size={58} trigger="loop" delay={2400} /></span>
              <img className="hero-logo" src="/logo.png" alt="" />
            </div>
          </div>

          {cats.length > 0 && (
            <div className="cat-strip">
              <Link to="/templates" className="cat-tile"><span className="bubble"><LIcon name="grid" size={40} target=".cat-tile" /></span>ทั้งหมด</Link>
              {cats.map((c) => (
                <Link key={c.id} to={`/templates?c=${c.slug}`} className="cat-tile">
                  <span className="bubble"><CatIcon icon={c.icon} size={42} target=".cat-tile" /></span>{c.name_th}
                </Link>
              ))}
            </div>
          )}
        </div>
      </section>

      <section className="section" id="pricing" style={{ paddingTop: 20 }}>
        <div className="container">
          {plans.map((p, i) => <PriceSection key={p.id} plan={p} tier={i} templates={templates.filter((t) => t.plan_id === p.id)} />)}
        </div>
      </section>

      <section className="section" style={{ paddingTop: 0 }}>
        <div className="container promos">
          <div className="promo p1"><div><h3>เริ่มต้น {minPrice} บาท</h3><p>จ่ายครั้งเดียว ไม่มีรายเดือน</p><Link to="/templates" className="btn sm">เลือกการ์ด</Link></div><LIcon name="piggy" size={92} trigger="loop" delay={2500} /></div>
          <div className="promo p2"><div><h3>ดูข้างในก่อนซื้อ</h3><p>กดดูตัวอย่างได้ทุกการ์ด</p><Link to="/templates" className="btn sm" style={{ background: '#e6a51f', boxShadow: 'none' }}>ดูตัวอย่าง</Link></div><LIcon name="eye" size={92} trigger="loop" delay={2500} /></div>
          <div className="promo p3"><div><h3>ส่งเป็น QR น่ารัก</h3><p>ลายหัวใจ ดอกไม้ ดาว เลือกได้</p><a href="#how" className="btn sm" style={{ background: 'var(--mint-600)', boxShadow: 'none' }}>วิธีใช้</a></div><LIcon name="qr" size={92} trigger="loop" delay={2500} /></div>
        </div>
      </section>

      <section className="section" id="how" style={{ paddingTop: 10 }}>
        <div className="container stack" style={{ gap: 22 }}>
          <h2 className="section-title"><LIcon name="magic" size={40} trigger="loop" delay={2000} />ง่าย ๆ แค่ 4 ขั้นตอน</h2>
          <div className="steps">
            {STEPS.map(([ic, b, s], i) => (
              <div className="step" key={b}><span className="num">{i + 1}</span><div className="ic"><LIcon name={ic} size={48} target=".step" /></div><b>{b}</b><span>{s}</span></div>
            ))}
          </div>
          <div className="service-row">
            <div><LIcon name="clock" size={36} /><span><b>ส่งได้ทันที</b>ลิงก์พร้อมหลังอนุมัติ</span></div>
            <div><LIcon name="lockDollar" size={36} /><span><b>จ่ายปลอดภัย</b>พร้อมเพย์ทุกธนาคาร</span></div>
            <div><LIcon name="lifebuoy" size={36} /><span><b>มีคนช่วย</b>ทักร้านได้ตลอด</span></div>
            <div><LIcon name="ribbon" size={36} /><span><b>อยู่ได้ 1 ปี</b>เปิดดูซ้ำได้เรื่อย ๆ</span></div>
          </div>
        </div>
      </section>

      <section className="section" style={{ paddingTop: 10 }}>
        <div className="container stack" style={{ maxWidth: 760 }}>
          <h2 className="section-title"><LIcon name="lifebuoy" size={38} />คำถามที่พบบ่อย</h2>
          {FAQ.map(([q, a]) => <details className="faq" key={q}><summary>{q}</summary><p>{a}</p></details>)}
          {shop && (shop.line || shop.facebook || shop.tiktok || shop.email) && (
            <div className="card center stack" style={{ justifyItems: 'center' }}>
              <h3>มีคำถาม ทักร้านได้เลย</h3>
              <div className="row" style={{ justifyContent: 'center' }}>
                {shop.line && <a className="btn btn-soft sm" href={shop.line} target="_blank" rel="noreferrer"><LIcon name="line" size={22} target="a" />LINE</a>}
                {shop.facebook && <a className="btn btn-soft sm" href={shop.facebook} target="_blank" rel="noreferrer"><LIcon name="facebook" size={22} target="a" />Facebook</a>}
                {shop.tiktok && <a className="btn btn-soft sm" href={shop.tiktok} target="_blank" rel="noreferrer"><LIcon name="tiktok" size={22} target="a" />TikTok</a>}
                {shop.email && <a className="btn btn-soft sm" href={`mailto:${shop.email}`}><LIcon name="email" size={22} target="a" />อีเมล</a>}
              </div>
            </div>
          )}
        </div>
      </section>
    </>
  )
}

/** One price only: its own header, perks and a swipeable row of the cards at that price. */
export function PriceSection({ plan, tier, templates }: { plan: Plan; tier: number; templates: Template[] }) {
  return (
    <div className="price-sec">
      <div className="price-head">
        <h2><LIcon name={TIER_ICON[tier % TIER_ICON.length]} size={40} trigger="loop" delay={3000} />การ์ด {plan.name}</h2>
        <span className={`price-badge ${tier % 3 ? `t${tier % 3}` : ''}`}>{plan.price_thb}<small>บาท</small></span>
        <span className="spacer" />
        <Link to={`/templates?p=${plan.code}`} className="btn btn-ghost sm">ดูการ์ด {plan.price_thb} บาททั้งหมด<LIcon name="right" size={20} target="a" /></Link>
      </div>
      <div className="feat-chips" style={{ marginBottom: 12 }}>{plan.features.map((f) => <span key={f}>{f}</span>)}</div>
      {templates.length
        ? <Carousel count={templates.length}>{templates.map((t) => <TemplateCard key={t.id} t={t} />)}</Carousel>
        : <div className="soon"><LIcon name="gift" size={56} trigger="loop" />การ์ดราคานี้กำลังมาเร็ว ๆ นี้ ♡</div>}
    </div>
  )
}
