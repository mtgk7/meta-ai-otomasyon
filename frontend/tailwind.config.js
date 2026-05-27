/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    './src/app/**/*.{js,jsx,ts,tsx}',
    './src/components/**/*.{js,jsx,ts,tsx}',
  ],
  // <html className="dark"> ile etkinleşir — layout.js'de sabit.
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        // ── Figma Design Tokens ─────────────────────────────────────────
        // Figma'da değişken adları bu object path'leriyle eşleşir.
        // Örn: Figma "surface/canvas" → Tailwind `bg-surface-canvas`

        surface: {
          canvas:  '#020617', // slate-950 — sayfa arka planı (canvas)
          card:    '#0f172a', // slate-900 — kartlar ve paneller
          border:  '#1e293b', // slate-800 — border / sınırlar
          input:   '#020617', // slate-950 — input arka planı (Figma spec)
        },

        brand: {
          DEFAULT: '#10b981', // emerald-500 — Ege Yeşili, birincil vurgu
          hover:   '#059669', // emerald-600 — hover / active durumu
        },

        // Figma yazı rengi token'ları
        content: {
          primary:   '#f4f4f5', // zinc-100 — birincil metin
          secondary: '#a1a1aa', // zinc-400 — ikincil / açıklama metni
        },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', 'sans-serif'],
      },
    },
  },
  plugins: [],
};
