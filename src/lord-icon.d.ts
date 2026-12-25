import 'react'

declare module 'react' {
  namespace JSX {
    interface IntrinsicElements {
      'lord-icon': React.DetailedHTMLProps<React.HTMLAttributes<HTMLElement>, HTMLElement> & {
        src?: string
        trigger?: string
        target?: string
        colors?: string
        delay?: number | string
        state?: string
        stroke?: string | number
      }
    }
  }
}
