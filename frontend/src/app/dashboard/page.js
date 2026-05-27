'use client';

import AiInsights from '../../components/AiInsights';

/**
 * Dashboard — Ana özet ekranı.
 * AiInsights bileşeni kampanyaları analiz eder ve bütçe tavsiyelerini sunar.
 */
export default function DashboardPage() {
  return (
    <div className="space-y-6">

      {/* ── Başlık ─────────────────────────────────────────────────────────── */}
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">Dashboard</h1>
          <p className="text-slate-500 dark:text-slate-400 mt-1 text-sm">
            Kampanyalarınızın yapay zekâ destekli anlık özeti ve optimizasyon tavsiyeleri.
          </p>
        </div>

        {/* "Powered by Claude" rozeti */}
        <span
          className="badge text-xs px-3 py-1.5 mt-1 shrink-0 font-medium"
          style={{
            background: 'linear-gradient(135deg,rgba(99,102,241,0.18),rgba(168,85,247,0.14))',
            border:     '1px solid rgba(139,92,246,0.35)',
            color:      '#c4b5fd',
          }}
        >
          ✦&nbsp;Powered by Claude
        </span>
      </div>

      {/* ── AI Insights bileşeni ────────────────────────────────────────────── */}
      <AiInsights />

    </div>
  );
}

