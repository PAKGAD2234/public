import { PLAY, type PlayId } from './play'
import { PAIRS } from './pairs'
import { PhotoFields, QuizFields } from './PlayExtras'
import { PRESETS, isPreset, wouldLose, type Preset } from './presets'
import type { GiftImage, PlayContent, PlayRow, PlayValue } from '../lib/types'

/** The form for one game or paper; the editor and the admin page share it. */
export default function PlayFields({ id, value, defaults, images = [], onChange, onPreset }: {
  id: PlayId; value: PlayContent | undefined; defaults?: PlayContent; images?: GiftImage[]; onChange: (v: PlayContent) => void; onPreset: (p: Preset) => void
}) {
  const v = value ?? {}
  const same = (p: Preset) => isPreset(id, p, value)
  const set = (k: string, x: PlayValue) => onChange({ ...v, [k]: x })
  return (
    <>
      {PRESETS[id] && (
        <div className="stack" style={{ gap: 6 }} role="group" aria-label="ชุดสำเร็จรูป">
          <span className="small muted">ชุดสำเร็จรูป เลือกแล้วแก้ต่อได้</span>
          <div className="chips play-chips">{PRESETS[id].map((p) => (
            <button type="button" key={p.id} className={`chip${same(p) ? ' on' : ''}`} aria-pressed={same(p)}
              onClick={() => { if (!wouldLose(id, value, defaults) || confirm(`ใช้ชุด "${p.label}" แทนข้อความในเกมที่แก้ไว้?`)) onPreset(p) }}>{p.label}</button>
          ))}</div>
        </div>
      )}
      {PLAY[id].fields.map((f) => {
        const cur = v[f.key]
        if (f.kind === 'text') {
          const text = typeof cur === 'string' ? cur : ''
          return <label className="field" key={f.key}><span className="row between">{f.label}<small>{text.length}/{f.max}</small></span>
            {f.long ? <textarea className="input" style={{ minHeight: 70 }} maxLength={f.max} value={text} onChange={(e) => set(f.key, e.target.value)} />
              : <input className="input" maxLength={f.max} value={text} onChange={(e) => set(f.key, e.target.value)} />}
          </label>
        }
        if (f.kind === 'choice') {
          const on = typeof cur === 'string' ? cur : f.options[0].id
          return <div className="stack" style={{ gap: 6 }} key={f.key} role="group" aria-label={f.label}><span className="small muted">{f.label}</span>
            <div className="chips play-chips">{f.options.map((o) => <button type="button" key={o.id} className={`chip ${on === o.id ? 'on' : ''}`} aria-pressed={on === o.id} onClick={() => set(f.key, o.id)}>{o.label}</button>)}</div>
          </div>
        }
        if (f.kind === 'quiz' || f.kind === 'photos') {
          const rows = (Array.isArray(cur) ? cur : []) as PlayRow[]
          return f.kind === 'quiz'
            ? <QuizFields key={f.key} list={rows} images={images} onChange={(x) => set(f.key, x)} />
            : <PhotoFields key={f.key} list={rows} images={images} pairs={PAIRS[v.level as string] ?? PAIRS.easy} onChange={(x) => set(f.key, x)} />
        }
        const fixed = f.kind === 'list' && f.fixed
        const typed = (Array.isArray(cur) ? cur : []) as (string | PlayRow)[]
        const list = fixed ? Array.from({ length: f.items }, (_, i) => typed[i] ?? '') : typed
        const change = (i: number, x: string | PlayRow) => set(f.key, list.map((y, k) => (k === i ? x : y)) as PlayValue)
        const blank = f.kind === 'list' ? '' : Object.fromEntries(f.cols.map((c) => [c.key, '']))
        return <div className="stack" style={{ gap: 8 }} key={f.key} role="group" aria-label={f.label}>
          <span className="small muted row between">{f.label}<small>{list.length}/{f.items}</small></span>
          {list.map((x, i) => (
            <div className="play-row" key={i}>
              {f.kind === 'list'
                ? <input className="input" aria-label={`${f.label} ${i + 1}`} maxLength={f.max} value={typeof x === 'string' ? x : ''} onChange={(e) => change(i, e.target.value)} />
                : f.cols.map((c, n) => <input key={c.key} className={`input${n ? ' narrow' : ''}`} aria-label={`${c.label} บรรทัด ${i + 1}`} placeholder={c.label} maxLength={c.max}
                    value={typeof x === 'object' ? x[c.key] ?? '' : ''} onChange={(e) => change(i, { ...(typeof x === 'object' ? x : {}), [c.key]: e.target.value })} />)}
              {!fixed && <button type="button" className="icon-btn" disabled={f.kind === 'rows' && list.length <= (f.min ?? 0)} aria-label={`ลบ${f.label} ${i + 1}`} onClick={() => set(f.key, list.filter((_, k) => k !== i) as PlayValue)}>✕</button>}
            </div>
          ))}
          {list.length < f.items && <button type="button" className="btn btn-soft sm" onClick={() => set(f.key, [...list, blank] as PlayValue)}>เพิ่ม{f.kind === 'rows' ? 'บรรทัด' : ''}</button>}
        </div>
      })}
    </>
  )
}
