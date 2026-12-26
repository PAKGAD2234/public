import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import Carousel from '../components/Carousel'
import GiftRenderer from '../components/GiftRenderer'
import TemplateCard, { sampleContent } from '../components/TemplateCard'
import { CatIcon, LIcon, type IconName } from '../components/Icon'
import { Loading } from '../components/Layout'
import { PLAY, playId } from '../games/play'
import { fetchTemplate, fetchTemplates } from '../lib/data'
import type { Template } from '../lib/types'

const FEATURE_ICON: [RegExp, IconName][] = [
  [/รูป/, 'image'], [/เพลง/, 'music'], [/วิดีโอ/, 'film'], [/หน้า/, 'file'], [/เอฟเฟกต์/, 'magic'],
  [/ธีม|สี|ฟอนต์/, 'layers'], [/รหัส/, 'shield'], [/ลิงก์|QR/, 'link'], [/ทุกอย่าง/, 'star'],
]
const featureIcon = (f: string) => FEATURE_ICON.find(([re]) => re.test(f))?.[1] ?? 'heart'

interface Shot { key: string; label: string; node: (big: boolean) => ReactNode }

export default function TemplateDetail() {
  const { slug } = useParams()
  const nav = useNavigate()
  const [t, setT] = useState<Template | null | undefined>(undefined)
  const [same, setSame] = useState<Template[]>([])
  const [replay, setReplay] = useState(0)
  const [zoom, setZoom] = useState<Shot | null>(null)

  useEffect(() => {
    setT(undefined)
    fetchTemplate(slug!).then((x) => setT(x && x.status === 'published' ? x : null)).catch(() => setT(null))
  }, [slug])
  useEffect(() => {
    if (!t) return
    fetchTemplates().then((all) => setSame(all.filter((x) => x.plan_id === t.plan_id && x.id !== t.id))).catch(() => {})
  }, [t])
  useEffect(() => {
    if (!zoom) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setZoom(null)
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [zoom])

  const content = useMemo(() => (t ? sampleContent(t) : {}), [t])

  if (t === undefined) return <Loading />
  if (t === null) {
    return (
      <div className="container section center stack" style={{ justifyItems: 'center' }}>
        <LIcon name="searchHeart" size={80} trigger="loop" />
        <h2>ไม่พบการ์ดนี้</h2>
        <Link className="btn" to="/templates">ดูการ์ดทั้งหมด</Link>
      </div>
    )
  }

  const cfg = t.version?.config ?? {}
  const pages = content.pages?.length ? content.pages.length : 1
  const render = (startAt: number) => (big: boolean) => (
    <GiftRenderer key={`${startAt}-${big}`} layout={t.layout} config={cfg} content={content} variant="compact" startAt={startAt} />
  )
  // still mock-ups of each screen, drawn by the same renderer the recipient sees
  const play = playId(t.layout, cfg)
  const auto: Shot[] = play
    ? [
        { key: 'start', label: 'ก่อนเริ่ม', node: render(0) },
        { key: 'play', label: PLAY[play].label, node: render(1) },
        { key: 'letter', label: 'จดหมายข้างใน', node: render(2) },
      ]
    : t.layout === 'story'
    ? [
        { key: 'cover', label: 'หน้าปก', node: render(-1) },
        { key: 'p0', label: 'หน้าเรื่องราว', node: render(0) },
        ...(pages > 1 ? [{ key: 'p1', label: 'หน้าถัดไป', node: render(1) }] : []),
        { key: 'end', label: 'ข้อความสุดท้าย', node: render(pages) },
      ]
    : [
        { key: 'closed', label: 'ซองก่อนเปิด', node: render(0) },
        { key: 'letter', label: 'จดหมายข้างใน', node: render(2) },
      ]
  const uploaded: Shot[] = (t.preview_images ?? []).map((url, i) => ({
    key: url, label: `ภาพตัวอย่าง ${i + 1}`, node: () => <img src={url} alt="" />,
  }))
  const shots = [...uploaded, ...auto]

  return (
    <section className="section" style={{ paddingTop: 22 }}>
      <div className="container">
        <div className="crumbs">
          <Link to="/">หน้าแรก</Link>›<Link to="/templates">การ์ดทั้งหมด</Link>›
          {t.plan && <><Link to={`/templates?p=${t.plan.code}`}>{t.plan.price_thb} บาท</Link>›</>}
          <span>{t.name}</span>
        </div>

        {t.plan && (
          <div className="m-buybar">
            <span><b>{t.plan.price_thb}</b> บาท<small>จ่ายครั้งเดียว</small></span>
            <button className="btn" onClick={() => nav(`/create/${t.slug}`)}>
              <LIcon name="pencil" size={22} target="button" colors="primary:#ffffff,secondary:#ffd0dc" />เริ่มสร้างการ์ดนี้
            </button>
          </div>
        )}

        <div className="detail">
          <div>
            <div className="phone"><div className="phone-screen">
              <GiftRenderer key={replay} layout={t.layout} config={cfg} content={content} variant="compact" />
            </div></div>
            <div className="row" style={{ justifyContent: 'center', marginTop: 12 }}>
              <span className="small muted">ลองกดเล่นได้เลย นี่คือสิ่งที่ผู้รับจะเห็น</span>
              <button className="btn btn-ghost sm" onClick={() => setReplay((k) => k + 1)}><LIcon name="rotate" size={20} target="button" />เล่นใหม่</button>
            </div>
          </div>

          <div className="detail-info stack" style={{ gap: 16 }}>
            <div>
              <div className="row" style={{ gap: 8 }}>
                {t.category && <span className="pill"><CatIcon icon={t.category.icon} size={22} />{t.category.name_th}</span>}
                <span className="pill lav">{play ? PLAY[play].label : t.layout === 'story' ? 'เรื่องราวหลายหน้า' : 'ซองจดหมาย'}</span>
              </div>
              <h1>{t.name}</h1>
              <p className="muted" style={{ margin: 0 }}>{t.description}</p>
            </div>

            {t.plan && (
              <div className="detail-price">
                <span className="amount">{t.plan.price_thb}<small style={{ fontSize: '1rem' }}> บาท</small></span>
                <span className="small muted">แพ็กเกจ {t.plan.name}<br />จ่ายครั้งเดียว ไม่มีรายเดือน</span>
                <span className="spacer" />
                <button className="btn lg" onClick={() => nav(`/create/${t.slug}`)}>
                  <LIcon name="pencil" size={26} target="button" colors="primary:#ffffff,secondary:#ffd0dc" />เริ่มสร้างการ์ดนี้
                </button>
              </div>
            )}

            <div className="card stack">
              <h3><LIcon name="eye" size={30} />ภาพตัวอย่างข้างในการ์ด</h3>
              <p className="small muted" style={{ margin: 0 }}>รูปในตัวอย่างเป็นรูปจำลอง ของจริงจะเป็นรูปและข้อความของคุณเอง · กดที่ภาพเพื่อดูใหญ่</p>
              <div className="mock-track">
                {shots.map((s, i) => (
                  <div className="mock" key={s.key}>
                    <button className="mock-frame" onClick={() => setZoom(s)} aria-label={`ดู ${s.label}`}><div className="mock-screen">{s.node(false)}</div></button>
                    <span><b>{i + 1}</b>{s.label}</span>
                  </div>
                ))}
              </div>
              {t.preview_video_url && <video src={t.preview_video_url} controls playsInline muted style={{ width: '100%', maxHeight: 420, borderRadius: 18, background: '#fff4f6' }} />}
            </div>

            {t.plan && (
              <div className="card stack">
                <h3><LIcon name="gift" size={30} />ในการ์ดนี้มีอะไรบ้าง</h3>
                <ul className="feat-list">{t.plan.features.map((f) => <li key={f}><LIcon name={featureIcon(f)} size={28} />{f}</li>)}</ul>
              </div>
            )}

            <div className="service-row three">
              <div><LIcon name="smile" size={34} /><span><b>ผู้รับไม่ต้องสมัคร</b>สแกนแล้วเปิดเลย</span></div>
              <div><LIcon name="pencil" size={34} /><span><b>แก้ได้ไม่จำกัด</b>ก่อนชำระเงิน</span></div>
              <div><LIcon name="qr" size={34} /><span><b>ได้ลิงก์ + QR</b>เลือกลายน่ารักได้</span></div>
            </div>
          </div>
        </div>

        {same.length > 0 && t.plan && (
          <div className="price-sec" style={{ marginTop: 46 }}>
            <div className="price-head">
              <h2><LIcon name="heart" size={36} trigger="loop" delay={3000} />การ์ดอื่นในราคา {t.plan.price_thb} บาท</h2>
            </div>
            <Carousel count={same.length}>{same.map((x) => <TemplateCard key={x.id} t={x} />)}</Carousel>
          </div>
        )}
      </div>

      {zoom && (
        <div className="lightbox" onClick={() => setZoom(null)}>
          <button className="icon-btn" onClick={() => setZoom(null)} aria-label="ปิด"><span style={{ fontSize: 18, color: 'var(--pink-700)' }}>✕</span></button>
          <div className="stack" style={{ justifyItems: 'center' }} onClick={(e) => e.stopPropagation()}>
            <div className="mock-frame"><div>{zoom.node(true)}</div></div>
            <span className="pill">{zoom.label}</span>
          </div>
        </div>
      )}
    </section>
  )
}
