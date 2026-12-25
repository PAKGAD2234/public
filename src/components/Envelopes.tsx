import { useId, type CSSProperties, type ReactNode } from 'react'

/**
 * Cute animated envelope designs. Each design is data + a few SVG decorations;
 * the same component draws the big envelope in the gift, the editor picker and card covers.
 */

export type Paper = 'lined' | 'grid' | 'dots' | 'kraft' | 'night' | 'leafy' | 'confetti' | 'paws' | 'polka'
type Seal = 'heart' | 'wax' | 'star' | 'moon' | 'clover' | 'paw'
type Pattern = 'airmail' | 'kraft' | 'stars' | 'twinkle' | 'confetti' | 'polka'
type Deco =
  | 'hearts' | 'cat-peek' | 'stamp' | 'bow' | 'note-peek' | 'sparkle' | 'daisies' | 'tag' | 'astronaut'
  | 'planet' | 'cat-ears' | 'paw-wave' | 'clouds' | 'gold-stars' | 'leaves' | 'balloons' | 'confetti' | 'strawberry' | 'fireworks'

export interface EnvStyle {
  id: string
  name: string
  body: string
  flap: string
  inside: string
  edge: string
  seal: Seal
  sealFill: string
  paper: Paper
  /** suggested page background behind the envelope */
  bg: string
  /** suggested accent colour for text / hearts */
  accent: string
  pattern?: Pattern
  flapFace?: 'cat'
  deco: Deco[]
}

export const ENVELOPES: EnvStyle[] = [
  { id: 'classic', name: 'ซองชมพูหวาน', body: 'var(--gift-env, #ffd0e2)', flap: 'var(--gift-env, #ffc2d9)', inside: '#ffb3cb', edge: '#f3a7bf', seal: 'heart', sealFill: 'var(--gift-seal, #f0577c)', paper: 'lined', accent: '#e0607b',
    bg: 'linear-gradient(160deg,#ffe4ec 0%,#ffeef3 55%,#fff4ea 100%)', deco: ['hearts'] },
  { id: 'kitty-mail', name: 'เหมียวโผล่', body: '#fff8ee', flap: '#fff2e2', inside: '#f3dcc0', edge: '#e6c9a6', seal: 'heart', sealFill: '#ff6b81', paper: 'lined', accent: '#e0607b',
    bg: 'linear-gradient(160deg,#fff3e6 0%,#ffe9ef 60%,#fff7f0 100%)', pattern: 'airmail', deco: ['cat-peek', 'stamp', 'sparkle'] },
  { id: 'ribbon', name: 'โบว์ลาเวนเดอร์', body: '#dcd0ff', flap: '#cdbcff', inside: '#b7a2f2', edge: '#a88cec', seal: 'heart', sealFill: '#8a63e6', paper: 'dots', accent: '#8a63e6',
    bg: 'linear-gradient(160deg,#f1ebff 0%,#ffeef6 60%,#eef3ff 100%)', deco: ['note-peek', 'bow', 'sparkle'] },
  { id: 'kraft', name: 'คราฟต์ดอกเดซี่', body: '#e9c79c', flap: '#dfb987', inside: '#c99c66', edge: '#bb8c58', seal: 'wax', sealFill: '#d64a4a', paper: 'kraft', accent: '#b8573f',
    bg: 'linear-gradient(160deg,#fff6e8 0%,#f7ecdc 55%,#eef6e8 100%)', pattern: 'kraft', deco: ['daisies', 'tag'] },
  { id: 'space', name: 'จดหมายจากอวกาศ', body: '#a7cdff', flap: '#93bff9', inside: '#2d336f', edge: '#74a5e8', seal: 'star', sealFill: '#ffd25e', paper: 'grid', accent: '#4a7fd6',
    bg: 'linear-gradient(160deg,#e7f1ff 0%,#efe9ff 55%,#fff0f6 100%)', pattern: 'stars', deco: ['astronaut', 'planet', 'gold-stars'] },
  { id: 'kitty-face', name: 'ซองหน้าแมว', body: '#fff3e4', flap: '#ffecd8', inside: '#f2d6b4', edge: '#e4c29b', seal: 'heart', sealFill: '#ff6b81', paper: 'paws', accent: '#d9706b',
    bg: 'linear-gradient(160deg,#fff4e6 0%,#ffeaea 60%,#fff8ef 100%)', flapFace: 'cat', deco: ['cat-ears', 'paw-wave'] },
  { id: 'night', name: 'ราตรีแสนหวาน', body: '#34407e', flap: '#2b356f', inside: '#1e2554', edge: '#4f5ba6', seal: 'moon', sealFill: '#ffd86b', paper: 'night', accent: '#6b5bd6',
    bg: 'linear-gradient(170deg,#dfe2ff 0%,#efe6ff 55%,#ffe9f2 100%)', pattern: 'twinkle', deco: ['clouds', 'gold-stars'] },
  { id: 'mint', name: 'มิ้นต์ใบไม้', body: '#d6f2e3', flap: '#c4ead5', inside: '#a6dbbf', edge: '#8ccfae', seal: 'clover', sealFill: '#56b886', paper: 'leafy', accent: '#3f9e74',
    bg: 'linear-gradient(160deg,#e6f7ee 0%,#f3fbf4 55%,#fff6ea 100%)', deco: ['leaves', 'sparkle'] },
  { id: 'party', name: 'ปาร์ตี้วันเกิด', body: '#fff0c4', flap: '#ffe6a3', inside: '#ffd57a', edge: '#f0c35b', seal: 'star', sealFill: '#ff8fab', paper: 'confetti', accent: '#e57a3c',
    bg: 'linear-gradient(160deg,#fff7dc 0%,#ffeef2 60%,#eef8ff 100%)', pattern: 'confetti', deco: ['balloons', 'confetti'] },
  { id: 'newyear', name: 'ปีใหม่สดใส', body: '#ffe9c9', flap: '#ffdcae', inside: '#ffbf80', edge: '#f4ad66', seal: 'star', sealFill: '#ff7a9c', paper: 'confetti', accent: '#ef6a3f',
    bg: 'linear-gradient(160deg,#fff3c4 0%,#ffe3ec 50%,#dff1ff 100%)', pattern: 'confetti', deco: ['fireworks', 'sparkle'] },
  { id: 'strawberry', name: 'สตรอว์เบอร์รี่นม', body: '#ffd7de', flap: '#ffc6d1', inside: '#ff9fb2', edge: '#f5a0b2', seal: 'heart', sealFill: '#ef4f6d', paper: 'polka', accent: '#e04a68',
    bg: 'linear-gradient(160deg,#ffe8ee 0%,#fff3f5 55%,#fff0f0 100%)', pattern: 'polka', deco: ['strawberry', 'hearts'] },
]

export const envStyle = (id?: string | null) => ENVELOPES.find((e) => e.id === id) ?? ENVELOPES[0]

// ---------- small shape helpers ----------
const HEART60 = 'M30 52 C 10 38 4 28 4 19 C 4 10 11 5 18 5 C 23 5 27 8 30 12 C 33 8 37 5 42 5 C 49 5 56 10 56 19 C 56 28 50 38 30 52 Z'
function starPts(cx: number, cy: number, R: number, r: number) {
  return Array.from({ length: 10 }, (_, i) => {
    const a = (Math.PI / 5) * i - Math.PI / 2
    const rad = i % 2 ? r : R
    return `${(cx + rad * Math.cos(a)).toFixed(1)},${(cy + rad * Math.sin(a)).toFixed(1)}`
  }).join(' ')
}
// deterministic scatter so server/client and every render agree
const scatter = (n: number, seed: number) => Array.from({ length: n }, (_, i) => {
  const s = Math.sin(seed * 97.13 + i * 12.9898) * 43758.5453
  const t = Math.sin(seed * 31.7 + i * 78.233) * 12345.678
  return [Math.abs(s % 1), Math.abs(t % 1)] as const
})

const FRONT = 'M0 14 Q0 2 10 4 L150 110 L290 4 Q300 2 300 14 V188 Q300 200 288 200 H12 Q0 200 0 188 Z'
const FLAP = 'M8 0 H292 Q302 1 294 9 L160 113 Q150 121 140 113 L6 9 Q-2 1 8 0 Z'

function Pat({ kind, uid, onFlap }: { kind?: Pattern; uid: string; onFlap?: boolean }) {
  if (!kind) return null
  const clip = `url(#${uid}${onFlap ? 'fl' : 'fr'})`
  if (kind === 'airmail') {
    if (onFlap) return null
    return (
      <g clipPath={clip}>
        <rect x="4" y="4" width="292" height="192" rx="10" fill="none" stroke="#ff8a9e" strokeWidth="9" strokeDasharray="16 16" />
        <rect x="4" y="4" width="292" height="192" rx="10" fill="none" stroke="#8fb4ff" strokeWidth="9" strokeDasharray="16 16" strokeDashoffset="16" />
      </g>
    )
  }
  if (kind === 'kraft') {
    return (
      <g clipPath={clip}>
        {scatter(70, onFlap ? 3 : 7).map(([x, y], i) => <circle key={i} cx={x * 300} cy={y * 200} r={0.8 + (i % 3) * 0.5} fill="#9a6b3a" opacity=".22" />)}
        {onFlap
          ? <path d="M150 0 V116" stroke="#b07a48" strokeWidth="3.5" strokeDasharray="1 0" />
          : <path d="M150 110 V200 M0 150 H300" stroke="#b07a48" strokeWidth="3.5" />}
      </g>
    )
  }
  if (kind === 'stars' || kind === 'twinkle') {
    const pts = scatter(onFlap ? 10 : 16, onFlap ? 11 : 5)
    return (
      <g clipPath={clip}>
        {pts.map(([x, y], i) => (
          <circle key={i} className={kind === 'twinkle' ? 'envx-tw' : undefined} style={{ animationDelay: `${(i % 7) * 0.35}s` }}
            cx={x * 300} cy={y * 200} r={i % 4 ? 1.6 : 2.6} fill={kind === 'twinkle' ? '#fff3c4' : '#ffffff'} opacity={kind === 'twinkle' ? 0.9 : 0.75} />
        ))}
      </g>
    )
  }
  if (kind === 'confetti') {
    const cols = ['#ff8fab', '#8fd3b6', '#b9a1f5', '#7fc4ff', '#ffb36b']
    return (
      <g clipPath={clip}>
        {scatter(onFlap ? 12 : 20, onFlap ? 4 : 9).map(([x, y], i) => i % 2
          ? <rect key={i} x={x * 300} y={y * 200} width="6" height="3" rx="1.5" fill={cols[i % 5]} transform={`rotate(${i * 37} ${x * 300} ${y * 200})`} />
          : <circle key={i} cx={x * 300} cy={y * 200} r="2.4" fill={cols[i % 5]} />)}
      </g>
    )
  }
  if (kind === 'polka') {
    return (
      <g clipPath={clip}>
        {Array.from({ length: 9 }, (_, r) => Array.from({ length: 13 }, (_, c) => (
          <circle key={`${r}-${c}`} cx={c * 25 + (r % 2 ? 12 : 0)} cy={r * 25} r="4" fill="#fff" opacity=".7" />
        )))}
      </g>
    )
  }
  return null
}

function SealArt({ kind, fill }: { kind: Seal; fill: string }) {
  switch (kind) {
    case 'wax': {
      const pts = Array.from({ length: 18 }, (_, i) => {
        const a = (Math.PI * 2 * i) / 18; const r = i % 2 ? 26 : 29
        return `${(30 + r * Math.cos(a)).toFixed(1)},${(30 + r * Math.sin(a)).toFixed(1)}`
      }).join(' ')
      return <svg viewBox="0 0 60 60"><polygon points={pts} fill={fill} /><circle cx="30" cy="30" r="20" fill="#b83838" /><path d={HEART60} transform="translate(15 15) scale(.5)" fill="#e86a6a" /><ellipse cx="22" cy="20" rx="6" ry="3" fill="#fff" opacity=".35" /></svg>
    }
    case 'star':
      return <svg viewBox="0 0 60 60"><polygon points={starPts(30, 31, 28, 13)} fill={fill} stroke="#fff" strokeWidth="3" strokeLinejoin="round" /><ellipse cx="24" cy="22" rx="5" ry="3" fill="#fff" opacity=".6" /></svg>
    case 'moon':
      return <svg viewBox="0 0 60 60"><circle cx="30" cy="30" r="27" fill="#fff6d6" opacity=".35" /><path d="M38 8 A22 22 0 1 0 52 40 A18 18 0 1 1 38 8 Z" fill={fill} /><circle cx="24" cy="34" r="2.5" fill="#f2c24f" /><circle cx="30" cy="44" r="1.8" fill="#f2c24f" /></svg>
    case 'clover':
      return <svg viewBox="0 0 60 60">{[0, 90, 180, 270].map((r) => <path key={r} d={HEART60} fill={fill} transform={`rotate(${r} 30 30) translate(18 1) scale(.4)`} />)}<circle cx="30" cy="30" r="4" fill="#3e9a6c" /></svg>
    case 'paw':
      return <svg viewBox="0 0 60 60"><ellipse cx="30" cy="38" rx="14" ry="12" fill={fill} /><circle cx="15" cy="24" r="6" fill={fill} /><circle cx="25" cy="15" r="6" fill={fill} /><circle cx="36" cy="15" r="6" fill={fill} /><circle cx="46" cy="24" r="6" fill={fill} /></svg>
    default:
      return <svg viewBox="0 0 60 60"><path d={HEART60} fill={fill} stroke="#fff" strokeWidth="3" /><ellipse cx="18" cy="17" rx="6" ry="3.5" fill="#fff" opacity=".55" transform="rotate(-25 18 17)" /></svg>
  }
}

const D = ({ c, style, children, vb = '0 0 100 100' }: { c: string; style: CSSProperties; children: ReactNode; vb?: string }) => (
  <div className={`envx-deco ${c}`} style={style}><svg viewBox={vb} overflow="visible">{children}</svg></div>
)

function Decos({ s }: { s: EnvStyle }) {
  return (
    <>
      {s.deco.map((d) => {
        switch (d) {
          case 'hearts':
            return [0, 1, 2].map((i) => (
              <D key={`h${i}`} c="envx-rise" style={{ left: `${[2, 84, 70][i]}%`, top: `${[-6, -14, 70][i]}%`, width: `${[11, 9, 7][i]}%`, animationDelay: `${i * 1.1}s` }} vb="0 0 60 60">
                <path d={HEART60} fill={i === 1 ? '#ffb3c6' : s.sealFill} opacity=".9" />
              </D>
            ))
          case 'sparkle':
            return [0, 1, 2].map((i) => (
              <D key={`s${i}`} c="envx-twinkle" style={{ left: `${[-8, 96, 88][i]}%`, top: `${[60, 30, -20][i]}%`, width: '7%', animationDelay: `${i * 0.6}s` }}>
                <path d="M50 0 L60 40 L100 50 L60 60 L50 100 L40 60 L0 50 L40 40 Z" fill={i === 1 ? '#ffd25e' : '#ffb3c6'} />
              </D>
            ))
          case 'gold-stars':
            return [0, 1, 2, 3].map((i) => (
              <D key={`g${i}`} c="envx-twinkle" style={{ left: `${[-10, 98, 6, 90][i]}%`, top: `${[10, 64, -22, -24][i]}%`, width: `${[9, 8, 6, 7][i]}%`, animationDelay: `${i * 0.5}s` }}>
                <polygon points={starPts(50, 52, 48, 21)} fill="#ffd25e" stroke="#fff" strokeWidth="5" strokeLinejoin="round" />
              </D>
            ))
          case 'cat-peek':
            return (
              <D key={d} c="envx-peek" style={{ left: '7%', top: '-37%', width: '36%', zIndex: 6 }} vb="0 0 120 90">
                <g className="envx-ear-l"><path d="M24 40 L22 6 L52 26 Z" fill="#fffdf8" stroke="#e6c9a6" strokeWidth="3" strokeLinejoin="round" /><path d="M28 32 L27 14 L43 26 Z" fill="#ffc6d3" /></g>
                <g className="envx-ear-r"><path d="M96 40 L98 6 L68 26 Z" fill="#fffdf8" stroke="#e6c9a6" strokeWidth="3" strokeLinejoin="round" /><path d="M92 32 L93 14 L77 26 Z" fill="#ffc6d3" /></g>
                <ellipse cx="60" cy="52" rx="44" ry="34" fill="#fffdf8" stroke="#e6c9a6" strokeWidth="3" />
                <g className="envx-blink"><ellipse cx="44" cy="52" rx="4.5" ry="6" fill="#4a2f35" /><ellipse cx="76" cy="52" rx="4.5" ry="6" fill="#4a2f35" /><circle cx="45.5" cy="49.5" r="1.6" fill="#fff" /><circle cx="77.5" cy="49.5" r="1.6" fill="#fff" /></g>
                <ellipse cx="33" cy="63" rx="7" ry="4" fill="#ffb3c6" opacity=".7" /><ellipse cx="87" cy="63" rx="7" ry="4" fill="#ffb3c6" opacity=".7" />
                <path d="M54 62 Q57 66 60 62 Q63 66 66 62" fill="none" stroke="#4a2f35" strokeWidth="2.4" strokeLinecap="round" />
                <ellipse cx="34" cy="86" rx="11" ry="8" fill="#fffdf8" stroke="#e6c9a6" strokeWidth="3" /><ellipse cx="86" cy="86" rx="11" ry="8" fill="#fffdf8" stroke="#e6c9a6" strokeWidth="3" />
              </D>
            )
          case 'stamp':
            return (
              <D key={d} c="envx-wobble" style={{ right: '8%', bottom: '10%', width: '17%', zIndex: 5 }} vb="0 0 60 70">
                <rect x="2" y="2" width="56" height="66" rx="4" fill="#fff" stroke="#f3c9a8" strokeWidth="3" strokeDasharray="4 3" />
                <rect x="9" y="9" width="42" height="52" rx="3" fill="#ffeef2" />
                <path d={HEART60} transform="translate(13 18) scale(.57)" fill="#ff6b81" />
              </D>
            )
          case 'note-peek':
            return (
              <D key={d} c="envx-note envx-float" style={{ left: '30%', top: '-26%', width: '52%', zIndex: 0 }} vb="0 0 160 100">
                <rect x="2" y="2" width="156" height="96" rx="8" fill="#fff" stroke="#e5dcff" strokeWidth="3" />
                <path d="M24 30 H110 M24 48 H130 M24 66 H90" stroke="#d9ccff" strokeWidth="6" strokeLinecap="round" />
                <path d={HEART60} transform="translate(120 52) scale(.45)" fill="#a98bef" />
              </D>
            )
          case 'bow':
            return (
              <D key={d} c="envx-sway" style={{ left: '-9%', top: '-17%', width: '36%', zIndex: 6 }} vb="0 0 120 110">
                <path d="M58 40 C 36 10 6 14 10 40 C 14 62 40 56 58 44 Z" fill="#c2a8ff" stroke="#9b7be8" strokeWidth="3" strokeLinejoin="round" />
                <path d="M62 40 C 84 10 114 14 110 40 C 106 62 80 56 62 44 Z" fill="#c2a8ff" stroke="#9b7be8" strokeWidth="3" strokeLinejoin="round" />
                <path d="M54 46 L38 92 L50 86 L56 98 L60 50 Z M66 46 L82 90 L70 86 L64 98 L60 50 Z" fill="#b39af8" stroke="#9b7be8" strokeWidth="3" strokeLinejoin="round" />
                <rect x="50" y="33" width="20" height="18" rx="7" fill="#a98bef" stroke="#9b7be8" strokeWidth="3" />
                <g className="envx-swing"><path d="M60 50 V76" stroke="#c9a640" strokeWidth="2" /><polygon points={starPts(60, 84, 11, 5)} fill="#ffd25e" stroke="#e6b33f" strokeWidth="1.5" /></g>
              </D>
            )
          case 'daisies':
            return (
              <D key={d} c="envx-sway" style={{ left: '33%', top: '-31%', width: '34%', zIndex: 2 }} vb="0 0 120 80">
                <path d="M30 80 C 34 60 40 50 44 40 M60 80 V 30 M90 80 C 86 60 80 50 76 44" stroke="#6fae6a" strokeWidth="4" fill="none" strokeLinecap="round" />
                <path d="M60 60 C 40 52 34 60 30 66 C 42 70 52 66 60 60 Z M60 58 C 80 50 88 56 92 62 C 80 68 70 64 60 58 Z" fill="#86c47f" />
                {[[44, 34, 1], [60, 22, 1.2], [78, 38, 0.9]].map(([x, y, k], i) => (
                  <g key={i} transform={`translate(${x} ${y}) scale(${k})`}>
                    {Array.from({ length: 8 }, (_, p) => <ellipse key={p} cx="0" cy="-9" rx="4.5" ry="8" fill="#fff" stroke="#efe6d8" strokeWidth="1" transform={`rotate(${p * 45})`} />)}
                    <circle r="5" fill="#ffcf4d" />
                  </g>
                ))}
              </D>
            )
          case 'tag':
            return (
              <D key={d} c="envx-swing-tag" style={{ right: '4%', bottom: '-14%', width: '19%', zIndex: 6 }} vb="0 0 60 80">
                <path d="M30 0 C 26 10 22 14 18 20" stroke="#b07a48" strokeWidth="2.5" fill="none" />
                <path d="M8 22 L30 14 L52 22 V74 Q52 78 48 78 H12 Q8 78 8 74 Z" fill="#fff8ef" stroke="#e3c9a3" strokeWidth="2.5" strokeLinejoin="round" />
                <circle cx="30" cy="24" r="3" fill="#e3c9a3" /><path d={HEART60} transform="translate(17 38) scale(.44)" fill="#e05a5a" />
              </D>
            )
          case 'astronaut':
            return (
              <D key={d} c="envx-bob" style={{ right: '2%', top: '-38%', width: '30%', zIndex: 6 }} vb="0 0 100 90">
                <circle cx="50" cy="44" r="36" fill="#fff" stroke="#c9d7f2" strokeWidth="4" />
                <rect x="20" y="28" width="60" height="38" rx="19" fill="#2d336f" />
                <ellipse cx="38" cy="38" rx="9" ry="5" fill="#fff" opacity=".5" />
                <circle cx="62" cy="52" r="2" fill="#fff" opacity=".7" />
                <rect x="8" y="36" width="9" height="20" rx="4" fill="#dfe8fb" /><rect x="83" y="36" width="9" height="20" rx="4" fill="#dfe8fb" />
                <ellipse cx="74" cy="84" rx="10" ry="7" fill="#fff" stroke="#c9d7f2" strokeWidth="3" />
              </D>
            )
          case 'planet':
            return (
              <D key={d} c="envx-float" style={{ left: '-12%', bottom: '-14%', width: '26%', zIndex: 6 }} vb="0 0 100 80">
                <circle cx="50" cy="40" r="24" fill="#8fb4ff" /><circle cx="42" cy="32" r="5" fill="#b8d0ff" />
                <ellipse cx="50" cy="42" rx="46" ry="11" fill="none" stroke="#c7b5ff" strokeWidth="5" transform="rotate(-14 50 42)" />
              </D>
            )
          case 'cat-ears':
            return [0, 1].map((i) => (
              <D key={`e${i}`} c={i ? 'envx-ear-r' : 'envx-ear-l'} style={{ [i ? 'right' : 'left']: '6%', top: '-19%', width: '20%', zIndex: 0 } as CSSProperties} vb="0 0 60 50">
                <path d={i ? 'M8 50 L44 2 L56 50 Z' : 'M52 50 L16 2 L4 50 Z'} fill="#fff3e4" stroke="#e4c29b" strokeWidth="3" strokeLinejoin="round" />
                <path d={i ? 'M18 48 L42 14 L50 48 Z' : 'M42 48 L18 14 L10 48 Z'} fill="#ffc6d3" />
              </D>
            ))
          case 'paw-wave':
            return (
              <D key={d} c="envx-wave" style={{ right: '-9%', top: '30%', width: '18%', zIndex: 6 }} vb="0 0 60 70">
                <path d="M18 70 V40" stroke="#fff3e4" strokeWidth="20" strokeLinecap="round" />
                <circle cx="30" cy="26" r="22" fill="#fff3e4" stroke="#e4c29b" strokeWidth="3" />
                <ellipse cx="30" cy="32" rx="9" ry="7" fill="#ffb3c6" /><circle cx="18" cy="20" r="4" fill="#ffb3c6" /><circle cx="27" cy="13" r="4" fill="#ffb3c6" /><circle cx="37" cy="13" r="4" fill="#ffb3c6" /><circle cx="44" cy="21" r="4" fill="#ffb3c6" />
              </D>
            )
          case 'clouds':
            return (
              <D key={d} c="envx-drift" style={{ left: '-10%', bottom: '-16%', width: '120%', zIndex: 6 }} vb="0 0 360 60">
                <path d="M0 60 C 0 40 20 30 40 38 C 46 18 80 14 92 34 C 104 22 130 26 134 44 C 150 34 176 40 178 60 Z" fill="#fff" opacity=".95" />
                <path d="M190 60 C 192 42 214 34 230 42 C 240 20 276 18 286 38 C 300 28 330 32 334 48 C 346 46 360 52 360 60 Z" fill="#ece6ff" />
              </D>
            )
          case 'leaves':
            return [0, 1].map((i) => (
              <D key={`l${i}`} c="envx-sway" style={{ [i ? 'right' : 'left']: '-8%', [i ? 'bottom' : 'top']: '-14%', width: '26%', zIndex: 6, animationDelay: `${i * 0.8}s` } as CSSProperties} vb="0 0 100 100">
                <g transform={i ? 'rotate(180 50 50)' : undefined}>
                  <path d="M10 90 C 30 60 50 40 90 20" stroke="#5fae84" strokeWidth="4" fill="none" strokeLinecap="round" />
                  {[[30, 66, -30], [50, 48, -40], [70, 32, -50], [40, 74, 40], [62, 56, 30]].map(([x, y, r], k) => (
                    <ellipse key={k} cx={x} cy={y} rx="12" ry="6" fill={k % 2 ? '#a6dbbf' : '#7fc9a1'} transform={`rotate(${r} ${x} ${y})`} />
                  ))}
                </g>
              </D>
            ))
          case 'balloons':
            return (
              <D key={d} c="envx-bob" style={{ right: '-7%', top: '-50%', width: '27%', zIndex: 6 }} vb="0 0 80 120">
                <path d="M26 54 Q22 80 40 118 M56 50 Q60 80 40 118" stroke="#c9a98a" strokeWidth="2" fill="none" />
                <ellipse cx="26" cy="32" rx="20" ry="24" fill="#ff9fb8" /><path d="M23 56 L29 56 L26 50 Z" fill="#ff9fb8" /><ellipse cx="19" cy="22" rx="5" ry="8" fill="#fff" opacity=".5" />
                <ellipse cx="56" cy="30" rx="18" ry="22" fill="#a6dbbf" /><path d="M53 52 L59 52 L56 46 Z" fill="#a6dbbf" /><ellipse cx="50" cy="21" rx="4" ry="7" fill="#fff" opacity=".5" />
              </D>
            )
          case 'confetti': {
            const cols = ['#ff8fab', '#8fd3b6', '#b9a1f5', '#7fc4ff', '#ffc75e']
            return [0, 1, 2, 3, 4].map((i) => (
              <D key={`c${i}`} c="envx-fall" style={{ left: `${[-6, 20, 50, 78, 98][i]}%`, top: '-30%', width: '4%', animationDelay: `${i * 0.7}s` }} vb="0 0 10 10">
                {i % 2 ? <rect width="10" height="5" rx="2" fill={cols[i]} /> : <circle cx="5" cy="5" r="5" fill={cols[i]} />}
              </D>
            ))
          }
          case 'strawberry':
            return (
              <D key={d} c="envx-bob" style={{ left: '-8%', top: '-24%', width: '24%', zIndex: 6 }} vb="0 0 80 90">
                <path d="M40 22 C 10 16 2 40 14 60 C 24 76 34 86 40 88 C 46 86 56 76 66 60 C 78 40 70 16 40 22 Z" fill="#ff6f86" stroke="#e04a68" strokeWidth="2.5" />
                {scatter(12, 2).map(([x, y], i) => <ellipse key={i} cx={20 + x * 40} cy={34 + y * 40} rx="1.8" ry="2.6" fill="#ffe28a" />)}
                <path d="M40 24 L28 12 L38 16 L40 4 L44 16 L54 12 Z" fill="#6fc28d" stroke="#4fa36f" strokeWidth="2" strokeLinejoin="round" />
              </D>
            )
          case 'fireworks': {
            const bursts = [
              { left: '-14%', top: '-58%', w: '34%', c: '#ff7a9c', c2: '#ffcf3d', delay: 0 },
              { left: '78%', top: '-66%', w: '32%', c: '#5fb8ff', c2: '#ff9fb8', delay: 0.9 },
              { left: '34%', top: '-82%', w: '26%', c: '#ffb340', c2: '#7fd8b0', delay: 1.7 },
              { left: '96%', top: '18%', w: '20%', c: '#b28cff', c2: '#ffcf3d', delay: 2.4 },
              { left: '-18%', top: '30%', w: '18%', c: '#6fd3a6', c2: '#ff7a9c', delay: 1.3 },
            ]
            return bursts.map((b, i) => (
              <D key={`fw${i}`} c="envx-burst" style={{ left: b.left, top: b.top, width: b.w, animationDelay: `${b.delay}s`, zIndex: 0 }} vb="-50 -50 100 100">
                {Array.from({ length: 12 }, (_, k) => {
                  const a = (Math.PI * 2 * k) / 12; const cs = Math.cos(a); const sn = Math.sin(a)
                  return <g key={k}>
                    <line x1={cs * 12} y1={sn * 12} x2={cs * 36} y2={sn * 36} stroke={k % 2 ? b.c2 : b.c} strokeWidth="4.5" strokeLinecap="round" />
                    <circle cx={cs * 45} cy={sn * 45} r={k % 2 ? 2.6 : 3.6} fill={k % 2 ? b.c : b.c2} />
                  </g>
                })}
                <circle r="6" fill="#fff" opacity=".9" />
              </D>
            ))
          }
          default:
            return null
        }
      })}
    </>
  )
}

/** The envelope. `open` plays the opening (flap up, letter rises). Sized by its parent's width. */
export function EnvelopeArt({ id, open = false, still = false }: { id?: string | null; open?: boolean; still?: boolean }) {
  const s = envStyle(id)
  const uid = useId().replace(/:/g, '')
  return (
    <div className={`envx ${open ? 'envx-open' : ''} ${still ? 'envx-still' : ''}`} data-env={s.id}>
      <svg className="envx-back" viewBox="0 0 300 200" preserveAspectRatio="none">
        <rect x="0" y="2" width="300" height="198" rx="12" fill={s.inside} />
        {s.id === 'space' && scatter(14, 8).map(([x, y], i) => <circle key={i} cx={x * 300} cy={y * 110} r="1.6" fill="#fff" opacity=".8" />)}
      </svg>
      <div className={`envx-letter paper paper-${s.paper}`}><i /><i /><i /></div>
      <svg className="envx-front" viewBox="0 0 300 200" preserveAspectRatio="none">
        <defs><clipPath id={`${uid}fr`}><path d={FRONT} /></clipPath></defs>
        <path d={FRONT} fill={s.body} stroke={s.edge} strokeWidth="2.5" />
        <Pat kind={s.pattern} uid={uid} />
        <path d="M2 196 L128 104 M298 196 L172 104" stroke={s.edge} strokeWidth="2" opacity=".55" />
      </svg>
      <svg className="envx-flap" viewBox="0 0 300 200" preserveAspectRatio="none">
        <defs><clipPath id={`${uid}fl`}><path d={FLAP} /></clipPath></defs>
        <path d={FLAP} fill={s.flap} stroke={s.edge} strokeWidth="2.5" strokeLinejoin="round" />
        <Pat kind={s.pattern} uid={uid} onFlap />
        {s.flapFace === 'cat' && (
          <g>
            <g className="envx-blink"><ellipse cx="110" cy="44" rx="7" ry="9" fill="#4a2f35" /><ellipse cx="190" cy="44" rx="7" ry="9" fill="#4a2f35" /><circle cx="112" cy="40" r="2.4" fill="#fff" /><circle cx="192" cy="40" r="2.4" fill="#fff" /></g>
            <ellipse cx="88" cy="62" rx="12" ry="6" fill="#ffb3c6" opacity=".75" /><ellipse cx="212" cy="62" rx="12" ry="6" fill="#ffb3c6" opacity=".75" />
            <path d="M146 58 L154 58 L150 63 Z" fill="#e07b86" /><path d="M140 66 Q145 72 150 66 Q155 72 160 66" fill="none" stroke="#4a2f35" strokeWidth="2.6" strokeLinecap="round" />
            <path d="M58 52 L84 56 M58 64 L84 62 M242 52 L216 56 M242 64 L216 62" stroke="#c9a88a" strokeWidth="2.2" strokeLinecap="round" />
          </g>
        )}
      </svg>
      <div className="envx-seal"><SealArt kind={s.seal} fill={s.sealFill} /></div>
      <Decos s={s} />
    </div>
  )
}

/** Button grid for choosing an envelope. */
export function EnvelopePicker({ value, onChange, ids }: { value?: string | null; onChange: (id: string) => void; ids?: string[] }) {
  const list = ids?.length ? ENVELOPES.filter((e) => ids.includes(e.id)) : ENVELOPES
  const current = envStyle(value).id
  return (
    <div className="env-pick">
      {list.map((e) => (
        <button type="button" key={e.id} className={current === e.id ? 'on' : ''} onClick={() => onChange(e.id)} style={{ background: e.bg }}>
          <span className="env-pick-art"><EnvelopeArt id={e.id} /></span>
          <span className="env-pick-name">{e.name}</span>
        </button>
      ))}
    </div>
  )
}
