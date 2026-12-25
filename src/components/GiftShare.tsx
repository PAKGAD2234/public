import { useEffect, useMemo, useState } from 'react'
import { giftUrl } from '../lib/media'
import { LIcon } from './Icon'
import { buildCuteQrSvg, QR_PATTERNS, QR_THEMES, svgDataUrl, svgToPng, type QrFrame, type QrPattern } from '../lib/cuteQr'

const PREF_KEY = 'thuengthoe.qrStyle'
interface Pref { pattern: QrPattern; theme: string; frame: QrFrame }
const DEFAULT_PREF: Pref = { pattern: 'heart', theme: 'pink', frame: 'heart' }

function loadPref(): Pref {
  try { return { ...DEFAULT_PREF, ...JSON.parse(localStorage.getItem(PREF_KEY) ?? '{}') } } catch { return DEFAULT_PREF }
}

/** Gift QR (for the recipient) — never confuse with the payment QR. */
export default function GiftShare({ token, name = 'gift' }: { token: string; name?: string }) {
  const url = giftUrl(token)
  const [pref, setPref] = useState<Pref>(loadPref)
  const [png, setPng] = useState('')
  const [copied, setCopied] = useState(false)

  const theme = QR_THEMES.find((t) => t.id === pref.theme) ?? QR_THEMES[0]
  const svg = useMemo(() => buildCuteQrSvg({ text: url, pattern: pref.pattern, theme, frame: pref.frame }), [url, pref.pattern, pref.frame, theme])

  useEffect(() => {
    localStorage.setItem(PREF_KEY, JSON.stringify(pref))
    let alive = true
    svgToPng(svg).then((p) => { if (alive) setPng(p) }).catch(() => setPng(''))
    return () => { alive = false }
  }, [svg, pref])

  const set = (p: Partial<Pref>) => setPref((old) => ({ ...old, ...p }))

  const copy = async () => {
    await navigator.clipboard.writeText(url)
    setCopied(true)
    setTimeout(() => setCopied(false), 1800)
  }

  return (
    <div className="qr-box">
      <span className="pill green"><LIcon name="gift" size={22} />Gift QR — ให้ผู้รับสแกน</span>
      <img className="qr-cute" src={svgDataUrl(svg)} alt="QR เปิดของขวัญ" />

      <div className="qr-options">
        <div className="qr-chips">
          {QR_PATTERNS.map((p) => (
            <button key={p.id} type="button" className={`qr-chip ${pref.pattern === p.id ? 'on' : ''}`} onClick={() => set({ pattern: p.id })}>{p.label}</button>
          ))}
        </div>
        <div className="qr-chips">
          {QR_THEMES.map((t) => (
            <button key={t.id} type="button" title={t.label} aria-label={`สี${t.label}`}
              className={`qr-swatch ${pref.theme === t.id ? 'on' : ''}`} style={{ background: t.dark }} onClick={() => set({ theme: t.id })} />
          ))}
          <label className="check small" style={{ marginLeft: 8 }}>
            <input type="checkbox" checked={pref.frame === 'heart'} onChange={(e) => set({ frame: e.target.checked ? 'heart' : 'none' })} /> กรอบหัวใจ
          </label>
        </div>
      </div>

      <code className="small" style={{ wordBreak: 'break-all', textAlign: 'center' }}>{url}</code>
      <div className="row" style={{ justifyContent: 'center' }}>
        <button className="btn sm" onClick={copy}><LIcon name={copied ? 'check' : 'link'} size={20} target="button" colors="primary:#ffffff,secondary:#ffd0dc" />{copied ? 'คัดลอกแล้ว' : 'คัดลอกลิงก์'}</button>
        {png && <a className="btn btn-ghost sm" href={png} download={`thuengthoe-${name}.png`}>ดาวน์โหลด QR</a>}
        <a className="btn btn-soft sm" target="_blank" rel="noreferrer" href={`https://social-plugins.line.me/lineit/share?url=${encodeURIComponent(url)}`}>แชร์ผ่าน LINE</a>
        <a className="btn btn-ghost sm" href={url} target="_blank" rel="noreferrer">เปิดดู</a>
      </div>
    </div>
  )
}
