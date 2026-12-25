import { useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import TemplateCard from '../components/TemplateCard'
import { Loading } from '../components/Layout'
import { CatIcon, LIcon } from '../components/Icon'
import { TIER_ICON } from './Home'
import { fetchCategories, fetchPlans, fetchTemplates } from '../lib/data'
import type { Category, Plan, Template } from '../lib/types'

export default function Gallery() {
  const [templates, setTemplates] = useState<Template[] | null>(null)
  const [cats, setCats] = useState<Category[]>([])
  const [plans, setPlans] = useState<Plan[]>([])
  const [params, setParams] = useSearchParams()
  const cat = params.get('c') ?? 'all'
  const price = params.get('p') ?? 'all'

  useEffect(() => {
    fetchTemplates().then(setTemplates).catch(() => setTemplates([]))
    fetchCategories().then((c) => setCats(c.filter((x) => x.is_active)))
    fetchPlans().then((p) => setPlans(p.filter((x) => x.is_active)))
  }, [])

  const setFilter = (k: 'c' | 'p', v: string) => {
    const next = new URLSearchParams(params)
    if (v === 'all') next.delete(k); else next.set(k, v)
    setParams(next, { replace: true })
  }

  const inCat = useMemo(() => (templates ?? []).filter((t) => cat === 'all' || t.category?.slug === cat), [templates, cat])
  // each price is listed on its own; "ทั้งหมด" shows every price, still grouped per price
  const groups = plans.filter((p) => price === 'all' || p.code === price)
    .map((p) => ({ plan: p, tier: plans.indexOf(p), items: inCat.filter((t) => t.plan_id === p.id) }))
    .filter((g) => g.items.length || price !== 'all')

  return (
    <section className="section" style={{ paddingTop: 26 }}>
      <div className="container">
        <h1 className="section-title"><LIcon name="mailImage" size={44} trigger="loop" delay={2500} />เลือกการ์ดที่ใช่</h1>
        <p className="section-sub">แยกตามราคาให้เลือกง่าย กดที่การ์ดเพื่อดูข้างในก่อนตัดสินใจ</p>

        <div className="tabs price-tabs" style={{ justifyContent: 'center' }}>
          <button className={`tab ${price === 'all' ? 'on' : ''}`} onClick={() => setFilter('p', 'all')}>ทุกราคา</button>
          {plans.map((p) => (
            <button key={p.id} className={`tab ${price === p.code ? 'on' : ''}`} onClick={() => setFilter('p', p.code)}>{p.price_thb} บาท</button>
          ))}
        </div>

        <div className="cat-strip" style={{ marginTop: 8 }}>
          <button className={`cat-tile ${cat === 'all' ? 'on' : ''}`} onClick={() => setFilter('c', 'all')}><span className="bubble"><LIcon name="grid" size={38} target=".cat-tile" /></span>ทุกโอกาส</button>
          {cats.map((c) => (
            <button key={c.id} className={`cat-tile ${cat === c.slug ? 'on' : ''}`} onClick={() => setFilter('c', c.slug)}>
              <span className="bubble"><CatIcon icon={c.icon} size={40} target=".cat-tile" /></span>{c.name_th}
            </button>
          ))}
        </div>

        {templates === null ? <Loading /> : groups.length === 0
          ? <div className="soon" style={{ marginTop: 26 }}><LIcon name="searchHeart" size={64} trigger="loop" />ยังไม่มีการ์ดในหมวดนี้ เร็ว ๆ นี้แน่นอน ♡</div>
          : groups.map(({ plan, tier, items }) => (
            <div className="price-sec" key={plan.id}>
              <div className="price-head">
                <h2><LIcon name={TIER_ICON[tier % TIER_ICON.length]} size={38} trigger="loop" delay={3000} />การ์ด {plan.name}</h2>
                <span className={`price-badge ${tier % 3 ? `t${tier % 3}` : ''}`}>{plan.price_thb}<small>บาท</small></span>
                <span className="small muted">{items.length} แบบ</span>
              </div>
              <div className="feat-chips" style={{ marginBottom: 14 }}>{plan.features.map((f) => <span key={f}>{f}</span>)}</div>
              {items.length
                ? <div className="grid grid-3">{items.map((t) => <TemplateCard key={t.id} t={t} />)}</div>
                : <div className="soon"><LIcon name="gift" size={56} trigger="loop" />ยังไม่มีการ์ดราคานี้ในหมวดที่เลือก</div>}
            </div>
          ))}
      </div>
    </section>
  )
}
