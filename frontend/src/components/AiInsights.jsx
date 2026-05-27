'use client';

import { useState, useEffect, useRef, useCallback } from 'react';
import { analyzeCampaigns, listCampaigns, updateCampaignStatus, getMetaConnection } from '../services/api';
import { useTheme } from './ThemeProvider';

// ─── Öncelik konfigürasyonu (hem açık hem koyu tema için) ─────────────────────

const PRIORITY = {
  high: {
    stripe:      '#ef4444',
    badgeLight:  'bg-red-50   text-red-600   border-red-200',
    badgeDark:   'bg-red-500/15 text-red-400 border-red-500/25',
    glowLight:   'rgba(239,68,68,0.05)',
    glowDark:    'rgba(239,68,68,0.12)',
    label:       'Yüksek Öncelik',
    dot:         'bg-red-500',
  },
  medium: {
    stripe:      '#f97316',
    badgeLight:  'bg-orange-50   text-orange-600   border-orange-200',
    badgeDark:   'bg-orange-500/15 text-orange-400 border-orange-500/25',
    glowLight:   'rgba(249,115,22,0.04)',
    glowDark:    'rgba(249,115,22,0.10)',
    label:       'Orta Öncelik',
    dot:         'bg-orange-500',
  },
  low: {
    stripe:      '#60a5fa',
    badgeLight:  'bg-blue-50   text-blue-600   border-blue-200',
    badgeDark:   'bg-blue-500/15 text-blue-400 border-blue-500/25',
    glowLight:   'rgba(96,165,250,0.04)',
    glowDark:    'rgba(96,165,250,0.08)',
    label:       'Düşük Öncelik',
    dot:         'bg-blue-500',
  },
};

const ACTION_LABEL = {
  increase_budget: 'Bütçe Artışı',
  decrease_budget: 'Bütçe Azaltma',
  pause:           'Durdurma Önerisi',
  resume:          'Yeniden Başlatma',
  optimize:        'Optimizasyon',
  keep:            'Mevcut Durum',
};

// ─── Toast sistemi ────────────────────────────────────────────────────────────

function ToastItem({ toast, onRemove }) {
  const icons  = { success: '✅', error: '❌', info: 'ℹ️', warning: '⚠️' };
  const styles = {
    success: 'bg-emerald-50  border-emerald-200  text-emerald-900  dark:bg-emerald-950  dark:border-emerald-700/50  dark:text-emerald-50',
    error:   'bg-red-50      border-red-200      text-red-900      dark:bg-red-950      dark:border-red-700/50      dark:text-red-50',
    info:    'bg-white       border-slate-200    text-slate-800    dark:bg-slate-800    dark:border-slate-600/50    dark:text-zinc-100',
    warning: 'bg-amber-50    border-amber-200    text-amber-900    dark:bg-amber-950    dark:border-amber-700/50    dark:text-amber-50',
  };
  return (
    <div
      className={`flex items-start gap-3 px-4 py-3 rounded-xl shadow-lg border text-sm w-80 pointer-events-auto
                  ${styles[toast.type] ?? styles.info}`}
      style={{ animation: 'toastIn 0.32s cubic-bezier(0.34,1.56,0.64,1) both' }}
    >
      <span className="text-lg shrink-0 mt-0.5">{icons[toast.type] ?? icons.info}</span>
      <div className="flex-1 min-w-0">
        <p className="font-semibold text-sm leading-snug">{toast.title}</p>
        {toast.body && <p className="text-xs mt-1 opacity-75 leading-relaxed">{toast.body}</p>}
      </div>
      <button onClick={onRemove} className="shrink-0 text-lg opacity-40 hover:opacity-70 transition-opacity leading-none mt-0.5">×</button>
    </div>
  );
}

function ToastContainer({ toasts, onRemove }) {
  if (!toasts.length) return null;
  return (
    <div className="fixed bottom-6 right-6 z-[9999] flex flex-col gap-2.5 pointer-events-none">
      {toasts.map((t) => <ToastItem key={t.id} toast={t} onRemove={() => onRemove(t.id)} />)}
    </div>
  );
}

function useToast() {
  const [toasts, setToasts] = useState([]);
  const timers = useRef({});
  const remove = useCallback((id) => {
    clearTimeout(timers.current[id]);
    setToasts((p) => p.filter((t) => t.id !== id));
  }, []);
  const add = useCallback((type, title, body = '') => {
    const id = `${Date.now()}-${Math.random()}`;
    setToasts((p) => [...p, { id, type, title, body }]);
    timers.current[id] = setTimeout(() => remove(id), 4000);
  }, [remove]);
  useEffect(() => () => Object.values(timers.current).forEach(clearTimeout), []);
  return { toasts, add, remove };
}

// ─── Yükleniyor ───────────────────────────────────────────────────────────────

function LoadingState() {
  return (
    <div className="flex flex-col items-center justify-center py-24 gap-6">
      <div className="w-16 h-16 rounded-2xl flex items-center justify-center text-2xl select-none"
        style={{
          background: 'linear-gradient(135deg,#6366f1 0%,#8b5cf6 55%,#a855f7 100%)',
          animation:  'aiPulse 2s ease-in-out infinite',
        }}>
        ✦
      </div>
      <div className="text-center space-y-1">
        <p className="text-slate-900 dark:text-zinc-100 font-semibold text-sm">Claude Analiz Ediyor</p>
        <p className="text-slate-400 dark:text-zinc-500 text-xs">Kampanya verileri işleniyor…</p>
      </div>
      <div className="flex items-end gap-1.5 h-8">
        {[0,1,2,3,4].map((i) => (
          <div key={i} className="w-1.5 rounded-full bg-violet-500"
            style={{ height:`${10+(i===2?12:i===1||i===3?7:2)}px`, animation:`barBounce 1s ease-in-out ${i*0.12}s infinite alternate` }} />
        ))}
      </div>
    </div>
  );
}

// ─── Aksiyon butonu ───────────────────────────────────────────────────────────

function ActionButton({ rec, onPause, onIncrease, onDecrease, busy }) {
  const ch = rec.suggestedBudgetChange;
  if (!ch || ch === 'null' || ch === null) return null;

  if (ch === 'Durdur') return (
    <button disabled={busy} onClick={() => onPause(rec)}
      className="inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-lg bg-red-50 text-red-600 border border-red-200 hover:bg-red-100 disabled:opacity-40 disabled:cursor-not-allowed transition-all duration-200 shrink-0 dark:bg-red-500/15 dark:text-red-400 dark:border-red-500/30 dark:hover:bg-red-500/25">
      {busy ? <span className="w-3 h-3 border-2 border-red-400 border-t-transparent rounded-full animate-spin" /> : <span className="text-base leading-none">⏹</span>}
      Kampanyayı Durdur
    </button>
  );

  if (ch.startsWith('+')) return (
    <button onClick={() => onIncrease(rec)}
      className="inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-lg bg-emerald-50 text-emerald-700 border border-emerald-200 hover:bg-emerald-100 transition-all duration-200 shrink-0 dark:bg-emerald-500/15 dark:text-emerald-400 dark:border-emerald-500/30 dark:hover:bg-emerald-500/25">
      <span className="text-sm font-bold">↑</span>
      Bütçeyi Artır&nbsp;<span className="opacity-80">{ch}</span>
    </button>
  );

  if (ch.startsWith('-')) return (
    <button onClick={() => onDecrease(rec)}
      className="inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-lg bg-orange-50 text-orange-700 border border-orange-200 hover:bg-orange-100 transition-all duration-200 shrink-0 dark:bg-orange-500/15 dark:text-orange-400 dark:border-orange-500/30 dark:hover:bg-orange-500/25">
      <span className="text-sm font-bold">↓</span>
      Bütçeyi Azalt&nbsp;<span className="opacity-80">{ch}</span>
    </button>
  );

  return null;
}

// ─── Ana bileşen ──────────────────────────────────────────────────────────────

export default function AiInsights() {
  const { isDark }                = useTheme();
  const [analysis,  setAnalysis]  = useState(null);
  const [loading,   setLoading]   = useState(false);
  const [error,     setError]     = useState('');
  const [busyMap,   setBusyMap]   = useState({});
  const toast                     = useToast();

  const run = useCallback(async () => {
    setLoading(true); setError('');
    try {
      // 1. Bağlı Meta reklam hesabını Supabase'den çek
      const conn = await getMetaConnection();
      if (!conn.connected) {
        setError('Meta hesabı bağlı değil. Entegrasyonlar sayfasından bağlayın.');
        setLoading(false);
        return;
      }
      if (!conn.ad_account_id) {
        setError('Reklam hesabı ID\'si girilmemiş. Entegrasyonlar sayfasında "act_XXXXX" formatında ekleyin.');
        setLoading(false);
        return;
      }
      // 2. Gerçek reklam hesabı ID'siyle kampanyaları çek
      const { data: campaigns } = await listCampaigns(conn.ad_account_id);
      const { analysis: result } = await analyzeCampaigns(campaigns ?? []);
      setAnalysis(result);
    } catch (err) {
      const msg = err.response?.data?.message || err.message || 'Analiz başarısız.';
      setError(msg);
      toast.add('error', 'Analiz Hatası', msg);
    } finally { setLoading(false); }
  }, []); // eslint-disable-line

  useEffect(() => { run(); }, []); // eslint-disable-line

  const handlePause = async (rec) => {
    setBusyMap((p) => ({ ...p, [rec.campaignId]: true }));
    try {
      await updateCampaignStatus(rec.campaignId, 'PAUSED');
      toast.add('success', 'Kampanya Durduruldu', `"${rec.campaignName}" başarıyla duraklatıldı.`);
    } catch (err) {
      toast.add('error', 'İşlem Başarısız', err.response?.data?.message || err.message);
    } finally { setBusyMap((p) => ({ ...p, [rec.campaignId]: false })); }
  };

  const handleIncrease = (rec) => toast.add('info', 'Bütçe Artışı Planlandı',
    `"${rec.campaignName}" için ${rec.suggestedBudgetChange} artış kuyruğa alındı.`);

  const handleDecrease = (rec) => toast.add('warning', 'Bütçe Azaltma Planlandı',
    `"${rec.campaignName}" için ${rec.suggestedBudgetChange} azaltma kuyruğa alındı.`);

  if (loading) return <LoadingState />;

  if (error && !analysis) return (
    <div className="card text-center py-12 space-y-4">
      <p className="text-4xl">⚠️</p>
      <p className="text-red-500 dark:text-red-400 font-semibold text-sm">{error}</p>
      <button onClick={run} className="btn-primary mx-auto">Tekrar Dene</button>
    </div>
  );

  if (!analysis) return null;

  const recs = analysis.recommendations ?? [];

  // Tema bazlı inline stil değerleri
  const summaryCardBg  = isDark
    ? 'linear-gradient(135deg,rgba(99,102,241,0.07) 0%,rgba(139,92,246,0.04) 60%,transparent 100%)'
    : 'linear-gradient(135deg,rgba(99,102,241,0.04) 0%,rgba(139,92,246,0.02) 60%,transparent 100%)';
  const summaryBorder  = isDark ? 'rgba(109,40,217,0.25)' : 'rgba(109,40,217,0.15)';
  const glowBg         = isDark ? 'rgba(139,92,246,0.13)'  : 'rgba(139,92,246,0.06)';
  const iconShadow     = isDark ? '0 0 0 0 rgba(139,92,246,0.6)' : '0 0 0 0 rgba(139,92,246,0.35)';

  return (
    <>
      {/* ── Üst özet kartı ──────────────────────────────────────────────── */}
      <div className="card relative overflow-hidden"
        style={{ background: summaryCardBg, borderColor: summaryBorder }}>
        <div className="absolute -top-10 -left-10 w-52 h-52 rounded-full pointer-events-none"
          style={{ background: `radial-gradient(circle,${glowBg} 0%,transparent 70%)` }} />

        <div className="relative flex items-start gap-4">
          {/* Parlayan pulse ikon */}
          <div aria-hidden className="w-12 h-12 rounded-xl flex items-center justify-center text-xl shrink-0 select-none"
            style={{
              background: 'linear-gradient(135deg,#6366f1 0%,#8b5cf6 55%,#a855f7 100%)',
              boxShadow:  iconShadow,
              animation:  'aiPulse 2.4s ease-in-out infinite',
            }}>
            ✦
          </div>

          <div className="flex-1 min-w-0">
            <div className="flex flex-wrap items-center gap-2 mb-2">
              <span className="text-violet-600 dark:text-violet-400 text-xs font-semibold uppercase tracking-widest">
                Claude AI Analizi
              </span>
              <span className="badge bg-violet-100 text-violet-700 border border-violet-200 dark:bg-violet-500/15 dark:text-violet-400 dark:border-violet-500/25 text-xs">
                {analysis.campaignCount} Kampanya
              </span>
            </div>

            <p className="text-slate-700 dark:text-zinc-200 text-sm leading-relaxed">{analysis.summary}</p>

            <div className="flex flex-wrap gap-6 mt-5">
              <div>
                <p className="text-slate-400 dark:text-zinc-600 text-xs mb-0.5">Toplam Harcama</p>
                <p className="text-slate-900 dark:text-zinc-100 font-bold text-xl tabular-nums">
                  {Number(analysis.totalSpentTL ?? 0).toLocaleString('tr-TR', { minimumFractionDigits: 2 })}&nbsp;TL
                </p>
              </div>
              <div>
                <p className="text-slate-400 dark:text-zinc-600 text-xs mb-0.5">En İyi Kampanya</p>
                <p className="text-emerald-600 dark:text-emerald-400 font-semibold text-sm">
                  🏆&nbsp;{analysis.topPerformer}
                </p>
              </div>
              <div>
                <p className="text-slate-400 dark:text-zinc-600 text-xs mb-0.5">Analiz Saati</p>
                <p className="text-slate-500 dark:text-zinc-400 text-sm">
                  {new Date(analysis.generatedAt).toLocaleTimeString('tr-TR', { hour:'2-digit', minute:'2-digit' })}
                </p>
              </div>
            </div>
          </div>

          <button onClick={run} disabled={loading} className="btn-ghost text-xs px-3 py-2 shrink-0">
            ↻&nbsp;Yenile
          </button>
        </div>
      </div>

      {/* ── Öneri listesi ────────────────────────────────────────────────── */}
      {recs.length > 0 && (
        <div className="space-y-3">
          <p className="section-label px-1">
            Optimizasyon Tavsiyeleri&ensp;
            <span className="normal-case font-normal text-slate-300 dark:text-zinc-600 tracking-normal">({recs.length})</span>
          </p>

          {recs.map((rec) => {
            const p    = PRIORITY[rec.priority] ?? PRIORITY.low;
            const busy = !!busyMap[rec.campaignId];
            const cardGlow = isDark ? p.glowDark : p.glowLight;
            const badgeCls = isDark ? p.badgeDark : p.badgeLight;

            return (
              <div key={rec.campaignId} className="card p-0 overflow-hidden flex"
                style={{ background: `linear-gradient(to right,${cardGlow} 0%,transparent 40%)` }}>
                {/* Sol şerit */}
                <div className="w-[3px] shrink-0 rounded-l-xl" style={{ backgroundColor: p.stripe }} />

                <div className="flex-1 px-5 py-4 space-y-2.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className={`w-2 h-2 rounded-full shrink-0 ${p.dot}`} />
                    <span className="text-slate-900 dark:text-zinc-100 font-semibold text-sm leading-tight">
                      {rec.campaignName}
                    </span>
                    <span className={`badge border text-[11px] ${badgeCls}`}>{p.label}</span>
                    {ACTION_LABEL[rec.action] && (
                      <span className="badge bg-slate-100 text-slate-500 border border-slate-200 text-[11px] dark:bg-slate-800 dark:text-zinc-500 dark:border-slate-700">
                        {ACTION_LABEL[rec.action]}
                      </span>
                    )}
                  </div>

                  <p className="text-slate-700 dark:text-zinc-300 font-medium text-sm">{rec.title}</p>
                  <p className="text-slate-500 dark:text-zinc-500 text-xs leading-relaxed">{rec.insight}</p>

                  <div className="flex flex-wrap items-center gap-3 pt-1">
                    {rec.suggestedBudgetChange && rec.suggestedBudgetChange !== 'null' && (
                      <span className={[
                        'text-xs font-mono font-bold px-2.5 py-1 rounded-lg border',
                        rec.suggestedBudgetChange.startsWith('+') && 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-500/10 dark:text-emerald-400 dark:border-emerald-500/20',
                        rec.suggestedBudgetChange.startsWith('-') && 'bg-orange-50 text-orange-700 border-orange-200 dark:bg-orange-500/10 dark:text-orange-400 dark:border-orange-500/20',
                        rec.suggestedBudgetChange === 'Durdur'    && 'bg-red-50 text-red-700 border-red-200 dark:bg-red-500/10 dark:text-red-400 dark:border-red-500/20',
                      ].filter(Boolean).join(' ')}>
                        {rec.suggestedBudgetChange}
                      </span>
                    )}
                    <ActionButton rec={rec} busy={busy}
                      onPause={handlePause} onIncrease={handleIncrease} onDecrease={handleDecrease} />
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <ToastContainer toasts={toast.toasts} onRemove={toast.remove} />

      <style jsx global>{`
        @keyframes aiPulse {
          0%,100% { box-shadow: 0 0  8px 2px rgba(139,92,246,0.55); }
          50%      { box-shadow: 0 0 22px 6px rgba(139,92,246,0.20); }
        }
        @keyframes barBounce {
          from { transform: scaleY(0.55); opacity: 0.6; }
          to   { transform: scaleY(1.45); opacity: 1.0; }
        }
        @keyframes toastIn {
          from { transform: translateX(110%); opacity: 0; }
          to   { transform: translateX(0);    opacity: 1; }
        }
      `}</style>
    </>
  );
}
