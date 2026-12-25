import { LIcon, type IconName } from './Icon'

export type Shop = Record<string, string>

/** The owner may paste a full link or just type the LINE ID (@shop). */
function lineHref(v: string) {
  const s = v.trim()
  if (/^https?:\/\//i.test(s)) return s
  if (/^(line\.me|lin\.ee|page\.line\.me)\//i.test(s)) return `https://${s}`
  return s.startsWith('@') ? `https://line.me/R/ti/p/${encodeURIComponent(s)}` : `https://line.me/ti/p/~${encodeURIComponent(s)}`
}
const webHref = (v: string) => (/^https?:\/\//i.test(v.trim()) ? v.trim() : `https://${v.trim()}`)

const CHANNELS: { key: string; label: string; icon: IconName; href: (v: string) => string }[] = [
  { key: 'line', label: 'ทักร้านทาง LINE', icon: 'line', href: lineHref },
  { key: 'facebook', label: 'Facebook', icon: 'facebook', href: webHref },
  { key: 'tiktok', label: 'TikTok', icon: 'tiktok', href: webHref },
  { key: 'email', label: 'อีเมล', icon: 'email', href: (v) => `mailto:${v.trim()}` },
]

export const hasContact = (shop: Shop | null | undefined) => CHANNELS.some((c) => shop?.[c.key]?.trim())

/** Buttons for every channel the owner filled in under Admin → Settings; nothing when all are empty. */
export function ContactButtons({ shop }: { shop: Shop | null | undefined }) {
  if (!shop || !hasContact(shop)) return null
  return (
    <div className="contact-btns">
      {CHANNELS.filter((c) => shop[c.key]?.trim()).map((c) => (
        <a key={c.key} className={`btn sm ${c.key === 'line' ? 'btn-line' : 'btn-ghost'}`} href={c.href(shop[c.key])}
          target={c.key === 'email' ? undefined : '_blank'} rel="noreferrer">
          <LIcon name={c.icon} size={22} target="a" colors={c.key === 'line' ? 'primary:#ffffff,secondary:#c8f0de' : undefined} />{c.label}
        </a>
      ))}
    </div>
  )
}
