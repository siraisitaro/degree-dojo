import type { Config } from 'tailwindcss'

const v = (name: string) => `rgb(var(--${name}) / <alpha-value>)`

export default {
  content: ['./app/**/*.{ts,tsx}', './components/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        ground: v('ground'),
        card: v('card'),
        ink: v('ink'),
        sub: v('sub'),
        line: v('line'),
        // 機能の色。T=落ち着く / S=ひらく / D=戻りたい / X=借りてきた
        fnT: v('fn-t'),
        fnS: v('fn-s'),
        fnD: v('fn-d'),
        fnX: v('fn-x'),
      },
      fontFamily: {
        num: ['var(--font-num)', 'system-ui', 'sans-serif'],
      },
    },
  },
} satisfies Config
