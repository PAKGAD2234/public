import { useMemo } from 'react'
import type { EffectName } from '../lib/types'

const GLYPHS: Record<Exclude<EffectName, 'none'>, string[]> = {
  hearts: ['💗', '💖', '💕', '♡', '💞'],
  stars: ['✨', '⭐', '✦', '🌟'],
  confetti: ['🎉', '🎊', '●', '■', '▲'],
}
const CONFETTI_COLORS = ['#ff4d8d', '#b65cff', '#60a5fa', '#f59e0b', '#10b981']

export default function Effects({ effect = 'hearts', count = 18, active = true }: { effect?: EffectName; count?: number; active?: boolean }) {
  const items = useMemo(() => {
    if (effect === 'none') return []
    const glyphs = GLYPHS[effect] ?? GLYPHS.hearts
    return Array.from({ length: count }, (_, i) => ({
      key: i,
      glyph: glyphs[i % glyphs.length],
      left: Math.random() * 100,
      delay: Math.random() * 6,
      duration: 6 + Math.random() * 6,
      size: 14 + Math.random() * 22,
      color: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
      drift: (Math.random() - 0.5) * 80,
    }))
  }, [effect, count])

  if (!active || effect === 'none') return null
  const falling = effect === 'confetti'
  return (
    <div className="fx-layer" aria-hidden>
      {items.map((p) => (
        <span
          key={p.key}
          className={falling ? 'fx fx-fall' : 'fx fx-rise'}
          style={{
            left: `${p.left}%`,
            animationDelay: `${p.delay}s`,
            animationDuration: `${p.duration}s`,
            fontSize: p.size,
            color: falling ? p.color : undefined,
            ['--drift' as string]: `${p.drift}px`,
          }}
        >
          {p.glyph}
        </span>
      ))}
    </div>
  )
}
