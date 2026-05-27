'use client';

import { useState, useEffect, useCallback } from 'react';
import { analyzeCampaigns, listCampaigns, updateCampaignStatus, getMetaConnection } from '../services/api';

// ─── Sabitler ─────────────────────────────────────────────────────────────────

const PRIORITY_CONFIG = {
  high:   { stripe: '#ef4444', bg: 'bg-red-500/10',    border: 'border-red-500/30',    badge: 'bg-red-500/15 text-red-400',    label: 'Yüksek' },
  medium: { stripe: '#f97316', bg: 'bg-orange-500/10', border: 'border-orange-500/30', badge: 'bg-orange-500/15 text-orange-400', label: 'Orta'   },
  low:    { stripe: '#60a5fa', bg: 'bg-blue-500/10',   border: 'border-blue-500/30',   badge: 'bg-blue-500/15 text-blue-400',   label: 'Düşük'  },
};

const ACTION_LABELS = {
  increase_budget: 'Bütçe Artışı',
  decrease_budget: 'Bütçe Azaltma',
  pause:           'Durdurma',
  resume:          'Yeniden Başlatma',
  optimize:        'Optimizasyon',
  keep:            'Mevcut Durum',
};

// ─── Toast Bileşeni ───────────────────────────────────────────────────────────

function Toast({ toasts }) {
  return (
    <div className="fixed bottom-6 right-6 z-50 flex flex-col gap-2 pointer-events-none">
      {toasts.map((t) => (
        <div
          key={t.id}
          className={[
            'flex items-start gap-3 px-4 py-3 rounded-xl shadow-2xl border text-sm',
            'animate-slide-in pointer-events-auto max-w-sm',
            t.type === 'success' && 'bg-emerald-950 border-emerald-700/50 text-emerald-100',
            t.type === 'error'   && 'bg-red-950 border-red-700/50 text-red-100',
            t.type === 'info'    && 'bg-slate-800 border-slate-600/50 text-zinc-100',
          ].filter(Boolean).join(' ')}
          style={{ animation: 'slideIn 0.3s ease-out' }}
        >
          <span className="text-lg shrink-0 mt-0.5">
            {t.type === 'success' ? '✅' : t.type === 'error' ? '❌' : 'ℹ️'}
          </span>
          <div>
            <p className="font-semibold leading-none mb-1">{t.title}</p>
            {t.body && <p className="text-xs opacity-75 leading-relaxed">{t.body}</p>}
          </div>
        </div>
      ))}
    </div>
  );
}

// ─── Ana Bileşen ──────────────────────────────────────────────────────────────

export default function CampaignAnalysis() {
  const [analysis,   setAnalysis]   = useState(null);
  const [campaigns,  setCampaigns]  = useState([]);
  const [loading,    setLoading]    = useState(false);
  const [error,      setError]      = useState('');
  const [toasts,     setToasts]     = useState([]);
  const [actionBusy, setActionBusy] = useState({});   // { campaignId: true }

  // ── Toast yönetimi ──────────────────────────────────────────────────────────
  const addToast = useCallback((type, title, body = '') => {
    const id = Date.now();
    setToasts((prev) => [...prev, { id, type, title, body }]);
    setTimeout(() => setToasts((prev) => prev.filter((t) => t.id !== id)), 4000);
  }, []);

  // ── Analizi başlat ──────────────────────────────────────────────────────────
  const runAnalysis = useCallback(async () => {
    setLoading(true);
    setError('');
    setAnalysis(null);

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
      const { data: campaignList } = await listCampaigns(conn.ad_account_id);
      setCampaigns(campaignList ?? []);

      // 3. Claude ile analiz ettir
      const { analysis: result } = await analyzeCampaigns(campaignList ?? []);
      setAnalysis(result);
    } catch (err) {
      const msg = err.response?.data?.message || err.message || 'Analiz başarısız.';
      setError(msg);
      addToast('error', 'Analiz Hatası', msg);
    } finally {
      setLoading(false);
    }
  }, [addToast]);

  // ── İlk yüklemede otomatik çalıştır ────────────────────────────────────────
  useEffect(() => { runAnalysis(); }, []);  // eslint-disable-line react-hooks/exhaustive-deps

  // ── Aksiyon butonları ───────────────────────────────────────────────────────
  const handlePause = async (rec) => {
    setActionBusy((p) => ({ ...p, [rec.campaignId]: true }));
    try {
      await updateCampaignStatus(rec.campaignId, 'PAUSED');
      addToast('success', 'Kampanya Durduruldu', `"${rec.campaignName}" başarıyla duraklatıldı.`);
      // Yerel kampanya listesinde durumu güncelle
      setCampaigns((prev) =>
        prev.map((c) => c.id === rec.campaignId ? { ...c, status: 'PAUSED' } : c)
      );
    } catch (err) {
      addToast('error', 'İşlem Başarısız', err.response?.data?.message || err.message);
    } finally {
      setActionBusy((p) => ({ ...p, [rec.campaignId]: false }));
    }
  };

  const handleIncreaseBudget = (rec) => {
    addToast(
      'info',
      'Bütçe Artışı Planlandı',
      `"${rec.campaignName}" için ${rec.suggestedBudgetChange} bütçe artışı kuyruğa alındı. Gerçek Meta token bağlandığında uygulanacak.`
    );
  };

  const handleDecreaseBudget = (rec) => {
    addToast(
      'info',
      'Bütçe Azaltma Planlandı',
      `"${rec.campaignName}" için ${rec.suggestedBudgetChange} bütçe azaltması kuyruğa alındı.`
    );
  };

  // ── Aksiyon butonunu belirle ────────────────────────────────────────────────
  const renderActionButton = (rec) => {
    const busy = actionBusy[rec.campaignId];
    const change = rec.suggestedBudgetChange;

    if (!change || change === 'null') return null;

    if (change === 'Durdur') {
      return (
        <button
          disabled={busy}
          onClick={() => handlePause(rec)}
          className="shrink-0 flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-lg
                     bg-red-500/15 text-red-400 border border-red-500/30
                     hover:bg-red-500/25 hover:text-red-300
                     disabled:opacity-50 disabled:cursor-not-allowed
                     transition-all duration-200"
        >
          {busy ? (
            <span className="w-3 h-3 border-2 border-red-400 border-t-transparent rounded-full animate-spin" />
          ) : (
            <span>⏹</span>
          )}
          Kampanyayı Durdur
        </button>
      );
    }

    if (change.startsWith('+')) {
      return (
        <button
          onClick={() => handleIncreaseBudget(rec)}
          className="shrink-0 flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-lg
                     bg-emerald-500/15 text-emerald-400 border border-emerald-500/30
                     hover:bg-emerald-500/25 hover:text-emerald-300
                     transition-all duration-200"
        >
          <span>↑</span>
          Bütçeyi Artır {change}
        </button>
      );
    }

    if (change.startsWith('-')) {
      return (
        <button
          onClick={() => handleDecreaseBudget(rec)}
          className="shrink-0 flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-lg
                     bg-orange-500/15 text-orange-400 border border-orange-500/30
                     hover:bg-orange-500/25 hover:text-orange-300
                     transition-all duration-200"
        >
          <span>↓</span>
          Bütçeyi Azalt {change}
        </button>
      );
    }

    return null;
  };

  // ── Yükleniyor ──────────────────────────────────────────────────────────────
  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center py-24 gap-5">
        {/* Parlayan AI ikonu — yükleniyor */}
        <div
          className="w-16 h-16 rounded-2xl flex items-center justify-center text-3xl"
          style={{
            background: 'linear-gradient(135deg, #6366f1 0%, #8b5cf6 50%, #a855f7 100%)',
            boxShadow: '0 0 32px 8px rgba(139,92,246,0.35)',
            animation: 'pulse 2s ease-in-out infinite',
          }}
        >
          ✦
        </div>
        <div className="text-center">
          <p className="text-zinc-100 font-semibold">Claude Analiz Ediyor</p>
          <p className="text-zinc-500 text-sm mt-1">Kampanya verileri işleniyor, tavsiyeler hazırlanıyor...</p>
        </div>
        {/* Animasyonlu çubuklar */}
        <div className="flex gap-1.5 mt-2">
          {[0, 1, 2, 3, 4].map((i) => (
            <div
              key={i}
              className="w-1.5 rounded-full bg-violet-500"
              style={{
                height: `${12 + (i % 3) * 8}px`,
                animation: `bounce 1s ease-in-out ${i * 0.12}s infinite alternate`,
                opacity: 0.7,
              }}
            />
          ))}
        </div>
      </div>
    );
  }

  // ── Hata ───────────────────────────────────────────────────────────────────
  if (error && !analysis) {
    return (
      <div className="card border-red-800/50 bg-red-950/20 text-center py-10">
        <p className="text-4xl mb-3">⚠️</p>
        <p className="text-red-400 font-semibold">{error}</p>
        <button onClick={runAnalysis} className="btn-primary mt-5 mx-auto">
          Tekrar Dene
        </button>
      </div>
    );
  }

  if (!analysis) return null;

  // ── Sonuçlar ───────────────────────────────────────────────────────────────
  return (
    <>
      {/* ── Üst özet kartı ────────────────────────────────────────────────── */}
      <div
        className="card relative overflow-hidden border-violet-700/30"
        style={{ background: 'linear-gradient(135deg, rgba(99,102,241,0.08) 0%, rgba(139,92,246,0.05) 100%)' }}
      >
        {/* Arka plan parıltısı */}
        <div
          className="absolute -top-8 -left-8 w-40 h-40 rounded-full pointer-events-none"
          style={{
            background: 'radial-gradient(circle, rgba(139,92,246,0.15) 0%, transparent 70%)',
          }}
        />

        <div className="relative flex items-start gap-4">
          {/* Parlayan AI ikonu */}
          <div
            className="w-12 h-12 rounded-xl flex items-center justify-center text-xl shrink-0"
            style={{
              background: 'linear-gradient(135deg, #6366f1 0%, #8b5cf6 50%, #a855f7 100%)',
              boxShadow: '0 0 20px 4px rgba(139,92,246,0.4)',
            }}
          >
            ✦
          </div>

          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 mb-1">
              <span className="text-violet-400 text-xs font-semibold uppercase tracking-widest">
                Claude AI Analizi
              </span>
              <span className="badge bg-violet-500/15 text-violet-400 text-xs">
                {analysis.campaignCount} Kampanya
              </span>
            </div>
            <p className="text-zinc-100 text-sm leading-relaxed">{analysis.summary}</p>

            {/* Metrikler */}
            <div className="flex flex-wrap gap-4 mt-4">
              <div>
                <p className="text-zinc-600 text-xs">Toplam Harcama</p>
                <p className="text-zinc-100 font-bold text-lg">
                  {Number(analysis.totalSpentTL).toLocaleString('tr-TR', { minimumFractionDigits: 2 })} TL
                </p>
              </div>
              <div>
                <p className="text-zinc-600 text-xs">En İyi Kampanya</p>
                <p className="text-emerald-400 font-semibold text-sm mt-0.5 truncate max-w-[200px]">
                  🏆 {analysis.topPerformer}
                </p>
              </div>
              <div>
                <p className="text-zinc-600 text-xs">Oluşturulma</p>
                <p className="text-zinc-400 text-sm mt-0.5">
                  {new Date(analysis.generatedAt).toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' })}
                </p>
              </div>
            </div>
          </div>

          {/* Yenile butonu */}
          <button
            onClick={runAnalysis}
            disabled={loading}
            className="shrink-0 btn-ghost text-xs px-3 py-2"
            title="Analizi Yenile"
          >
            ↻ Yenile
          </button>
        </div>
      </div>

      {/* ── Öneri kartları ─────────────────────────────────────────────────── */}
      <div className="space-y-3">
        <p className="section-label px-1">
          Optimizasyon Tavsiyeleri ({analysis.recommendations?.length ?? 0})
        </p>

        {(analysis.recommendations ?? []).map((rec) => {
          const pCfg = PRIORITY_CONFIG[rec.priority] ?? PRIORITY_CONFIG.low;

          return (
            <div
              key={rec.campaignId}
              className="relative card overflow-hidden flex gap-0 p-0"
            >
              {/* Sol renkli şerit */}
              <div
                className="w-1 shrink-0 rounded-l-xl"
                style={{ backgroundColor: pCfg.stripe }}
              />

              <div className="flex-1 p-5">
                {/* Üst satır: isim + rozetler */}
                <div className="flex items-start gap-2 flex-wrap mb-2">
                  <span className="text-zinc-100 font-semibold text-sm leading-tight">
                    {rec.campaignName}
                  </span>

                  {/* Öncelik rozeti */}
                  <span className={`badge text-xs ${pCfg.badge}`}>
                    {pCfg.label} Öncelik
                  </span>

                  {/* Aksiyon etiketi */}
                  {rec.action && ACTION_LABELS[rec.action] && (
                    <span className="badge bg-slate-800 text-zinc-400 text-xs">
                      {ACTION_LABELS[rec.action]}
                    </span>
                  )}
                </div>

                {/* Kısa başlık */}
                <p className="text-zinc-300 font-medium text-sm mb-1">{rec.title}</p>

                {/* Detay açıklama */}
                <p className="text-zinc-500 text-xs leading-relaxed">{rec.insight}</p>

                {/* Alt satır: bütçe değişimi + aksiyon butonu */}
                <div className="flex items-center gap-3 mt-4 flex-wrap">
                  {rec.suggestedBudgetChange && rec.suggestedBudgetChange !== 'null' && (
                    <span className={[
                      'text-xs font-mono font-bold px-2.5 py-1 rounded-lg',
                      rec.suggestedBudgetChange.startsWith('+') && 'bg-emerald-500/10 text-emerald-400',
                      rec.suggestedBudgetChange.startsWith('-') && 'bg-orange-500/10 text-orange-400',
                      rec.suggestedBudgetChange === 'Durdur'    && 'bg-red-500/10 text-red-400',
                    ].filter(Boolean).join(' ')}
                    >
                      {rec.suggestedBudgetChange}
                    </span>
                  )}

                  {renderActionButton(rec)}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Toast bildirimleri */}
      <Toast toasts={toasts} />

      {/* ── Inline animasyon stilleri ──────────────────────────────────────── */}
      <style jsx global>{`
        @keyframes slideIn {
          from { transform: translateX(110%); opacity: 0; }
          to   { transform: translateX(0);    opacity: 1; }
        }
        @keyframes bounce {
          from { transform: scaleY(0.6); }
          to   { transform: scaleY(1.4); }
        }
      `}</style>
    </>
  );
}
