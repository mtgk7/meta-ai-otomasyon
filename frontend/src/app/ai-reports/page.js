'use client';

import CampaignAnalysis from '../../components/CampaignAnalysis';

/**
 * AI Raporları sayfası.
 * Claude'un kampanya verilerini analiz ettiği ve
 * bütçe optimizasyon tavsiyelerini listelediği ekran.
 */
export default function AIReportsPage() {
  return (
    <div className="space-y-6">

      {/* ── Sayfa başlığı ────────────────────────────────────────────────── */}
      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">AI Raporları</h1>
          <p className="text-slate-500 dark:text-slate-400 mt-1 text-sm">
            Claude yapay zekâsı kampanyalarınızı analiz eder, bütçe optimizasyon tavsiyeleri sunar.
          </p>
        </div>
        <span
          className="badge text-xs px-3 py-1.5 mt-1 shrink-0"
          style={{
            background: 'linear-gradient(135deg, rgba(99,102,241,0.15), rgba(168,85,247,0.15))',
            border: '1px solid rgba(139,92,246,0.3)',
            color: '#c4b5fd',
          }}
        >
          ✦ Powered by Claude
        </span>
      </div>

      {/* ── Analiz bileşeni ──────────────────────────────────────────────── */}
      <CampaignAnalysis />

    </div>
  );
}

