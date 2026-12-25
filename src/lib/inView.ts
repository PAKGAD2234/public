/** One shared observer: tells each watched element when it enters or leaves the screen. */
const callbacks = new WeakMap<Element, (visible: boolean) => void>()
let io: IntersectionObserver | undefined

export function watchVisible(el: Element, cb: (visible: boolean) => void) {
  io ??= new IntersectionObserver((entries) => {
    for (const e of entries) callbacks.get(e.target)?.(e.isIntersecting)
  })
  callbacks.set(el, cb)
  io.observe(el)
  return () => { io?.unobserve(el); callbacks.delete(el) }
}

/** ref callback: pauses every CSS animation inside the element while it is off screen (see [data-offscreen] in styles.css) */
export function pauseOffscreen(el: HTMLElement | null) {
  if (!el) return
  return watchVisible(el, (visible) => el.toggleAttribute('data-offscreen', !visible))
}
