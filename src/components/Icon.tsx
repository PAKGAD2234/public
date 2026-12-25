import { useCallback, useState, type CSSProperties } from 'react'
import { watchVisible } from '../lib/inView'

/**
 * Animated icons from Lordicon (free "wired flat" set, loaded by lordicon.js in index.html).
 * Each value is the icon's CDN key: https://cdn.lordicon.com/<key>.json
 */
export const IC = {
  // brand / gifts
  heart: 'ajzwsrcs', love: 'bgtwmaiu', gift: 'hwfggmas', giftFree: 'tmrnotoc', mail: 'dpggoewm', mailOpen: 'ipyszerf',
  mailImage: 'izmigeme', mailBell: 'vxzzdaaj', wings: 'boyimjcr', magic: 'tdbbbqzo', confetti: 'mhnfcfpf',
  balloons: 'sntzupms', birthday: 'hygrgdih', firework: 'zwhtczso', newyear: 'siqaggjd', champagne: 'gcpjssdi',
  rose: 'tvzhtfne', flower: 'etuixrny', sunflower: 'ccsmfmxn', lotus: 'hcghxuhk', clover: 'qnbrguva', star: 'edplgash',
  shootingStars: 'vtqihmgx', moon: 'lyxnguso', candle: 'mfgtmuty', bear: 'pggdibmr', cat: 'ygomuwes', paw: 'kqhavcsj',
  maneki: 'elqdmsds', christmas: 'jfphoois', santa: 'sukpkdnq', easter: 'mopbqkrv', ghost: 'ozfnndcu', medal: 'olaidovj',
  ribbon: 'howkgief', couple: 'abhwievu', woman: 'tcauouay', man: 'daeumrty', smile: 'xlayapaf', applause: 'hlpsxaub',
  // shop / UI
  home: 'dznelzdk', cart: 'pmawqxvu', basket: 'pulpyjje', coins: 'rhmhivzj', coin: 'ymgusxed', piggy: 'tzovitfd',
  coupon: 'jxynfsur', lockDollar: 'drdlomqk', box: 'ztxcsney', truck: 'pkyxcgiq', clock: 'sgtmgpft', alarm: 'wyihqwpi',
  calendar: 'xhgjylsr', search: 'yudxjmzy', searchHeart: 'gsrqivny', eye: 'ntfnmkcn', pencil: 'nwfpiryp', trash: 'egqwwrlq',
  check: 'imeqmosk', plus: 'sqmqtgjh', minus: 'espuqzga', link: 'wsbmifnf', qr: 'qikuvfgb', share: 'sbuaiykm',
  external: 'kbnmeiat', left: 'ryssecby', right: 'cemwhisi', updown: 'optmptga', rotate: 'qzorewvq', warning: 'azxkyjta',
  image: 'czcsywgo', camera: 'rhrmfnhf', portrait: 'arkywqxc', film: 'xyzxllpb', music: 'nnnotppf', album: 'jlhrsjqp',
  microphone: 'iamvsnir', file: 'hnqamtrw', filePen: 'tobsqthh', folder: 'yrtftktn', layers: 'xzvgfwwv', grid: 'dgmcsyah',
  chart: 'xowcggal', wrench: 'cgolfevh', list: 'ietuubpb', users: 'kvapezwg', user: 'hroklero', exit: 'rhyfwlig',
  shield: 'ilgzgiqi', book: 'yxsbonud', bookmark: 'yynwzrgh', globe: 'xmoniccu', lifebuoy: 'qvxszfof',
  signboard: 'ekbwfpuu',
  // social
  line: 'qgmvmaas', facebook: 'kwttodke', tiktok: 'olloccqm', instagram: 'wgtaryar', telegram: 'kpqwgobz', email: 'uufkkpxl',
} as const

export type IconName = keyof typeof IC

/** Shop palette, applied to every icon so the whole set reads as one pastel family. */
export const PASTEL = 'primary:#e9849c,secondary:#ffc6d3,tertiary:#ffd9a8,quaternary:#a8e0c8,quinary:#c7b5ff,senary:#fff0b3'
export const ON_DARK = 'primary:#ffffff,secondary:#ffc2d1,tertiary:#ffe0bd,quaternary:#c8f0de,quinary:#ddd2ff,senary:#fff0b3'

const REDUCED = window.matchMedia('(prefers-reduced-motion: reduce)').matches

const KEY_RE = /^[a-z]{8}$/

interface Props {
  /** a name from IC, or a raw Lordicon key */
  name: IconName | (string & {})
  size?: number
  trigger?: 'hover' | 'loop' | 'loop-on-hover' | 'morph' | 'in' | 'click' | 'boomerang' | 'sequence'
  /** CSS selector of the element whose hover plays the icon (e.g. ".btn") */
  target?: string
  colors?: string
  delay?: number
  className?: string
  style?: CSSProperties
}

export function LIcon({ name, size = 28, trigger = 'hover', target, colors = PASTEL, delay, className, style }: Props) {
  const key = (IC as Record<string, string>)[name] ?? name
  // looping icons only loop while on screen, and never for people who ask for less motion
  const loops = trigger === 'loop' && !REDUCED
  const [visible, setVisible] = useState(false)
  const ref = useCallback((el: HTMLElement | null) => (el && loops ? watchVisible(el, setVisible) : undefined), [loops])
  return (
    <lord-icon
      src={`https://cdn.lordicon.com/${key}.json`}
      ref={ref}
      trigger={trigger === 'loop' && !(loops && visible) ? 'hover' : trigger}
      target={target}
      colors={colors}
      delay={delay}
      className={`licon ${className ?? ''}`}
      style={{ width: size, height: size, ...style }}
    />
  )
}

/** A category's icon is stored as a Lordicon key; old rows may still hold an emoji. */
export function CatIcon({ icon, size = 28, trigger = 'hover', target, colors }: { icon: string | null | undefined; size?: number; trigger?: Props['trigger']; target?: string; colors?: string }) {
  if (icon && KEY_RE.test(icon)) return <LIcon name={icon} size={size} trigger={trigger} target={target} colors={colors} />
  return <span style={{ fontSize: size * 0.8, lineHeight: 1 }}>{icon || '♡'}</span>
}

/** Icons offered when the owner picks a category icon. */
export const CATEGORY_ICON_CHOICES: { key: string; label: string }[] = [
  { key: IC.love, label: 'หัวใจ' }, { key: IC.heart, label: 'หัวใจ 2' }, { key: IC.mail, label: 'จดหมาย' },
  { key: IC.champagne, label: 'แก้วแชมเปญ' }, { key: IC.birthday, label: 'หมวกวันเกิด' }, { key: IC.balloons, label: 'ลูกโป่ง' },
  { key: IC.firework, label: 'พลุ' }, { key: IC.newyear, label: 'ป้ายปีใหม่' }, { key: IC.rose, label: 'กุหลาบ' },
  { key: IC.flower, label: 'ดอกไม้' }, { key: IC.sunflower, label: 'ทานตะวัน' }, { key: IC.home, label: 'บ้าน' },
  { key: IC.gift, label: 'ของขวัญ' }, { key: IC.star, label: 'ดาว' }, { key: IC.medal, label: 'เหรียญ' },
  { key: IC.ribbon, label: 'ริบบิ้น' }, { key: IC.couple, label: 'คู่รัก' }, { key: IC.bear, label: 'หมี' },
  { key: IC.cat, label: 'แมว' }, { key: IC.maneki, label: 'แมวกวัก' }, { key: IC.christmas, label: 'คริสต์มาส' },
  { key: IC.santa, label: 'ซานต้า' }, { key: IC.moon, label: 'พระจันทร์' }, { key: IC.applause, label: 'ปรบมือ' },
  { key: IC.smile, label: 'ยิ้ม' }, { key: IC.confetti, label: 'คอนเฟตติ' }, { key: IC.candle, label: 'เทียน' },
  { key: IC.wings, label: 'ปีก' },
]
