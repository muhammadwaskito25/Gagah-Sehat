import type { Config } from 'tailwindcss'

export default {
  content: ['./app/**/*.{ts,tsx}', './components/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        ink: { DEFAULT: '#16123A', 700: '#3A3563', 500: '#6B678F', 300: '#B7B4CF', 200: '#DAD8EA', 100: '#ECEBF5' },
        paper: '#FAF9FC',
        grape: { DEFAULT: '#5A3CF0', 600: '#4A2EDB', 100: '#E9E4FF', 50: '#F3F0FF' },
        tangerine: { DEFAULT: '#FF6B2C', 100: '#FFE6D9' },
        mint: { DEFAULT: '#12C39A', 100: '#D5F6EC' },
        bubblegum: { DEFAULT: '#FF86B8', 100: '#FFE3EF' },
        lemon: { DEFAULT: '#FFD43B', 100: '#FFF4C2' },
        danger: { DEFAULT: '#E5384F', 100: '#FDE4E8' },
      },
      fontFamily: {
        display: ['var(--font-display)', 'ui-sans-serif', 'system-ui', 'sans-serif'],
        sans: ['var(--font-body)', 'ui-sans-serif', 'system-ui', 'sans-serif'],
      },
      borderRadius: { chunk: '18px' },
      boxShadow: {
        sticker: '0 1px 2px rgba(22,18,58,.08), 0 12px 28px -14px rgba(22,18,58,.28)',
        'sticker-sm': '0 1px 2px rgba(22,18,58,.08), 0 6px 14px -8px rgba(22,18,58,.25)',
        soft: '0 1px 2px rgba(22,18,58,.06), 0 8px 24px -12px rgba(22,18,58,.18)',
      },
    },
  },
  plugins: [],
} satisfies Config
