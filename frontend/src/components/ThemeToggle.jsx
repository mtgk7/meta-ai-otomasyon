'use client';

/**
 * ThemeToggle.jsx
 *
 * Sağ üst köşeye sabitlenmiş, animasyonlu Güneş ↔ Ay butonu.
 *  - Açık modda → Ay gösterilir (koyu moda geç)
 *  - Koyu modda → Güneş gösterilir (açık moda geç)
 *  - İkonlar rotate + scale ile birbirinin içine kayar
 */

import { useTheme } from './ThemeProvider';

export default function ThemeToggle() {
  const { isDark, toggle } = useTheme();

  return (
    <button
      onClick={toggle}
      title={isDark ? 'Açık temaya geç' : 'Koyu temaya geç'}
      className="
        fixed top-4 right-4 z-50
        w-10 h-10 rounded-xl
        flex items-center justify-center
        bg-white/95 dark:bg-slate-800/95
        border border-slate-200 dark:border-slate-700
        shadow-md dark:shadow-slate-900/50
        backdrop-blur-sm
        transition-all duration-200
        hover:scale-110 active:scale-95
        hover:shadow-lg
      "
    >
      <div className="relative w-5 h-5">

        {/* ── Güneş (açık moda geç, yalnızca koyu modda görünür) ── */}
        <svg
          viewBox="0 0 24 24" fill="none"
          className="absolute inset-0 w-5 h-5 transition-all duration-300"
          style={{
            opacity:   isDark ? 1 : 0,
            transform: isDark ? 'rotate(0deg) scale(1)' : 'rotate(90deg) scale(0.4)',
          }}
        >
          <circle cx="12" cy="12" r="4" stroke="#f59e0b" strokeWidth="2"/>
          {[0,45,90,135,180,225,270,315].map((deg) => (
            <line key={deg}
              x1="12" y1="2.5" x2="12" y2="5"
              stroke="#f59e0b" strokeWidth="2" strokeLinecap="round"
              transform={`rotate(${deg} 12 12)`}
            />
          ))}
        </svg>

        {/* ── Ay (koyu moda geç, yalnızca açık modda görünür) ── */}
        <svg
          viewBox="0 0 24 24" fill="none"
          className="absolute inset-0 w-5 h-5 transition-all duration-300"
          style={{
            opacity:   isDark ? 0 : 1,
            transform: isDark ? '-rotate-90 scale-40' : 'rotate(0deg) scale(1)',
          }}
        >
          <path
            d="M21 12.79A9 9 0 1 1 11.21 3a7 7 0 0 0 9.79 9.79z"
            stroke="#6366f1" strokeWidth="2"
            strokeLinecap="round" strokeLinejoin="round"
          />
        </svg>

      </div>
    </button>
  );
}
