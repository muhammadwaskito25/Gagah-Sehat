import type { Config } from 'tailwindcss'

export default {
  content: ['./app/**/*.{ts,tsx}', './components/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        ink: { DEFAULT: '#0A0A0A', 700: '#3B3936', 500: '#6F6B66', 300: '#BDBAB5', 200: '#DEDCD8', 100: '#F0EFED' },
        paper: '#FAF9F7',
        // `grape` = oranye logo (nama dipertahankan supaya semua kelas yang ada ikut berubah). 600 = oranye tua untuk teks di latar terang.
        grape: { DEFAULT: '#FF5100', 600: '#C23B00', 100: '#FFE3D6', 50: '#FFF1EA' },
        tangerine: { DEFAULT: '#FF5100', 100: '#FFE3D6' },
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
        sticker: '0 1px 2px rgba(10,10,10,.08), 0 12px 28px -14px rgba(10,10,10,.28)',
        'sticker-sm': '0 1px 2px rgba(10,10,10,.08), 0 6px 14px -8px rgba(10,10,10,.25)',
        soft: '0 1px 2px rgba(10,10,10,.06), 0 8px 24px -12px rgba(10,10,10,.18)',
      },
    },
  },
  plugins: [],
} satisfies Config
