import { useEffect, useRef, useState, type ReactNode } from 'react'
import { LIcon } from './Icon'

/** Swipeable row (scroll-snap) with arrow buttons on desktop and progress dots. */
export default function Carousel({ children, count }: { children: ReactNode; count: number }) {
  const ref = useRef<HTMLDivElement>(null)
  const [pos, setPos] = useState({ start: true, end: false, page: 0, pages: 1 })

  useEffect(() => {
    const el = ref.current
    if (!el) return
    const update = () => {
      const pages = Math.max(1, Math.round(el.scrollWidth / el.clientWidth))
      setPos({
        start: el.scrollLeft < 4,
        end: el.scrollLeft + el.clientWidth >= el.scrollWidth - 4,
        page: Math.min(pages - 1, Math.round(el.scrollLeft / el.clientWidth)),
        pages,
      })
    }
    update()
    el.addEventListener('scroll', update, { passive: true })
    window.addEventListener('resize', update)
    return () => { el.removeEventListener('scroll', update); window.removeEventListener('resize', update) }
  }, [count])

  const go = (d: number) => ref.current?.scrollBy({ left: d * ref.current.clientWidth * 0.85 })

  return (
    <div className="carousel">
      {!pos.start && <button className="icon-btn nav-btn prev" onClick={() => go(-1)} aria-label="ก่อนหน้า"><LIcon name="left" size={24} /></button>}
      <div className="carousel-track" ref={ref}>{children}</div>
      {!pos.end && <button className="icon-btn nav-btn next" onClick={() => go(1)} aria-label="ถัดไป"><LIcon name="right" size={24} /></button>}
      {pos.pages > 1 && <div className="carousel-dots">{Array.from({ length: pos.pages }, (_, i) => <i key={i} className={i === pos.page ? 'on' : ''} />)}</div>}
    </div>
  )
}
