'use client';

/**
 * CreateAdForm.jsx
 *
 * Meta Marketing API v21.0 üzerinden gerçek reklam oluşturan form bileşeni.
 * Campaign → Ad Set → Ad Creative → Ad akışını tek tıkla başlatır.
 * Tüm öğeler PAUSED durumunda oluşturulur; Meta Ads Manager'dan aktif edilebilir.
 */

import { useState, useEffect } from 'react';
import { createAd, discoverAdAccount, getMetaConnection } from '../services/api';

// ─── Sabitler ─────────────────────────────────────────────────────────────────

const OBJECTIVES = [
  { value: 'OUTCOME_TRAFFIC',    label: 'Trafik',       icon: '↗', desc: 'Web sitesi ziyaretçisi çek' },
  { value: 'OUTCOME_AWARENESS',  label: 'Farkındalık',  icon: '◎', desc: 'Marka bilinirliğini artır'  },
  { value: 'OUTCOME_ENGAGEMENT', label: 'Etkileşim',    icon: '♡', desc: 'Beğeni & yorum artır'        },
];

const COUNTRY_OPTIONS = [
  { code: 'TR', flag: '🇹🇷', name: 'Türkiye' },
  { code: 'US', flag: '🇺🇸', name: 'Amerika'  },
  { code: 'DE', flag: '🇩🇪', name: 'Almanya'  },
  { code: 'GB', flag: '🇬🇧', name: 'İngiltere' },
  { code: 'FR', flag: '🇫🇷', name: 'Fransa'   },
  { code: 'NL', flag: '🇳🇱', name: 'Hollanda'  },
];

// ─── Bileşen ──────────────────────────────────────────────────────────────────

export default function CreateAdForm() {
  // Form state
  const [form, setForm] = useState({
    campaignName:  '',
    dailyBudget:   '',
    adText:        '',
    headline:      '',
    imageUrl:      '',
    destinationUrl: '',
    objective:     'OUTCOME_TRAFFIC',
    ageMin:        18,
    ageMax:        65,
    countries:     ['TR'],
  });

  // UI state
  const [loading, setLoading]           = useState(false);
  const [discovering, setDiscovering]   = useState(false);
  const [result, setResult]             = useState(null);
  const [error, setError]               = useState('');
  const [connection, setConnection]     = useState(null);
  const [connLoading, setConnLoading]   = useState(true);

  // ── Bağlantı durumunu yükle ────────────────────────────────────────────────
  useEffect(() => {
    setConnLoading(true);
    getMetaConnection()
      .then(conn => setConnection(conn))
      .catch(() => setConnection({ connected: false }))
      .finally(() => setConnLoading(false));
  }, []);

  // ── Form değişikliği ──────────────────────────────────────────────────────
  const set = (field) => (e) => {
    const val = e.target.type === 'number' ? Number(e.target.value) : e.target.value;
    setForm(prev => ({ ...prev, [field]: val }));
  };

  const toggleCountry = (code) => {
    setForm(prev => {
      const has = prev.countries.includes(code);
      const updated = has
        ? prev.countries.filter(c => c !== code)
        : [...prev.countries, code];
      return { ...prev, countries: updated.length > 0 ? updated : [code] };
    });
  };

  // ── Otomatik hesap keşfi ──────────────────────────────────────────────────
  const handleDiscover = async () => {
    setDiscovering(true);
    setError('');
    try {
      const res = await discoverAdAccount();
      setConnection(prev => ({ ...prev, ad_account_id: res.adAccount.id }));
    } catch (err) {
      const msg = err.response?.data?.error || err.message || 'Hesap keşfi başarısız.';
      setError(msg);
    } finally {
      setDiscovering(false);
    }
  };

  // ── Reklam oluştur ────────────────────────────────────────────────────────
  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setResult(null);
    setLoading(true);

    try {
      const res = await createAd(form);
      setResult(res);
    } catch (err) {
      const msg = err.response?.data?.error || err.message || 'Reklam oluşturulamadı.';
      setError(msg);
    } finally {
      setLoading(false);
    }
  };

  // ── Bağlantı yükleniyor ───────────────────────────────────────────────────
  if (connLoading) {
    return (
      <div className="flex items-center justify-center py-20">
        <div className="flex items-center gap-3 text-slate-500 dark:text-zinc-400">
          <span className="w-5 h-5 border-2 border-emerald-500 border-t-transparent rounded-full animate-spin" />
          Bağlantı kontrol ediliyor…
        </div>
      </div>
    );
  }

  // ── Bağlantı yok ─────────────────────────────────────────────────────────
  if (!connection?.connected) {
    return (
      <div className="rounded-2xl border border-amber-200 bg-amber-50 dark:bg-amber-900/10 dark:border-amber-800/40 p-8 text-center">
        <div className="text-4xl mb-3">⚠️</div>
        <h3 className="text-amber-800 dark:text-amber-300 font-semibold text-lg mb-1">
          Meta Hesabı Bağlı Değil
        </h3>
        <p className="text-amber-700 dark:text-amber-400 text-sm mb-4">
          Reklam oluşturmak için önce Meta hesabınızı bağlamanız gerekiyor.
        </p>
        <a
          href="/integrations"
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-sm font-medium transition-colors"
        >
          Entegrasyonlar sayfasına git →
        </a>
      </div>
    );
  }

  // ── Reklam hesabı yok ─────────────────────────────────────────────────────
  if (!connection?.ad_account_id) {
    return (
      <div className="rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 p-8 text-center space-y-4">
        <div className="text-4xl">🔍</div>
        <h3 className="text-slate-900 dark:text-zinc-100 font-semibold text-lg">
          Reklam Hesabı Bulunamadı
        </h3>
        <p className="text-slate-500 dark:text-zinc-400 text-sm max-w-sm mx-auto">
          Meta Ads Manager hesabınız otomatik keşfedilmemiş. Aşağıdaki butona tıklayarak otomatik keşif başlatabilirsiniz.
        </p>
        {error && (
          <div className="rounded-xl border border-red-200 bg-red-50 dark:bg-red-900/10 dark:border-red-800/40 p-3 text-red-700 dark:text-red-400 text-sm">
            {error}
          </div>
        )}
        <button
          onClick={handleDiscover}
          disabled={discovering}
          className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white text-sm font-medium transition-colors"
        >
          {discovering ? (
            <>
              <span className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
              Keşfediliyor…
            </>
          ) : '🔍  Hesabı Otomatik Keşfet'}
        </button>
        <p className="text-slate-400 dark:text-zinc-500 text-xs">
          veya{' '}
          <a href="/integrations" className="underline text-emerald-600 hover:text-emerald-700">
            Entegrasyonlar sayfasından
          </a>{' '}
          manuel girin
        </p>
      </div>
    );
  }

  // ── Başarı ekranı ─────────────────────────────────────────────────────────
  if (result) {
    return (
      <div className="space-y-6 animate-fade-in">
        {/* Başlık */}
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50 dark:bg-emerald-900/10 dark:border-emerald-800/40 p-6 text-center">
          <div className="text-4xl mb-3">✅</div>
          <h3 className="text-emerald-800 dark:text-emerald-300 font-bold text-xl mb-1">
            Reklam Başarıyla Oluşturuldu!
          </h3>
          <p className="text-emerald-700 dark:text-emerald-400 text-sm">
            {result.message}
          </p>
        </div>

        {/* ID'ler */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {[
            { label: 'Campaign ID',  value: result.campaignId,  icon: '📋' },
            { label: 'Ad Set ID',    value: result.adSetId,     icon: '🎯' },
            { label: 'Creative ID',  value: result.creativeId,  icon: '🖼️' },
            { label: 'Ad ID',        value: result.adId,        icon: '⚡' },
          ].map(({ label, value, icon }) => (
            <div
              key={label}
              className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 p-4"
            >
              <p className="text-slate-400 dark:text-zinc-500 text-xs mb-1">{icon} {label}</p>
              <p className="text-slate-900 dark:text-zinc-100 font-mono text-sm font-medium break-all">
                {value}
              </p>
            </div>
          ))}
        </div>

        {/* Aksiyon butonları */}
        <div className="flex flex-wrap gap-3">
          <button
            onClick={() => { setResult(null); setForm({ campaignName: '', dailyBudget: '', adText: '', headline: '', imageUrl: '', destinationUrl: '', objective: 'OUTCOME_TRAFFIC', ageMin: 18, ageMax: 65, countries: ['TR'] }); }}
            className="flex-1 min-w-[140px] px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-medium transition-colors"
          >
            ＋  Yeni Reklam Oluştur
          </button>
          <a
            href="https://adsmanager.facebook.com"
            target="_blank"
            rel="noopener noreferrer"
            className="flex-1 min-w-[140px] px-5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-zinc-200 text-sm font-medium text-center hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors"
          >
            Meta Ads Manager →
          </a>
        </div>
      </div>
    );
  }

  // ── Form ──────────────────────────────────────────────────────────────────
  return (
    <form onSubmit={handleSubmit} className="space-y-8">

      {/* ── Bağlantı özeti ──────────────────────────────────────────────── */}
      <div className="flex items-center justify-between rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-4 py-3 text-sm">
        <div className="flex items-center gap-2 text-slate-600 dark:text-zinc-300">
          <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
          <span className="font-medium">{connection.page_name ?? 'Facebook Sayfası'}</span>
          <span className="text-slate-400 dark:text-zinc-500">·</span>
          <span className="text-slate-400 dark:text-zinc-500 font-mono text-xs">{connection.ad_account_id}</span>
        </div>
        <button
          type="button"
          onClick={handleDiscover}
          disabled={discovering}
          className="text-xs text-emerald-600 hover:text-emerald-700 dark:text-emerald-400 dark:hover:text-emerald-300 transition-colors disabled:opacity-50"
        >
          {discovering ? 'Keşfediliyor…' : '↺ Yenile'}
        </button>
      </div>

      {/* ── §1 Kampanya Bilgisi ──────────────────────────────────────────── */}
      <section className="space-y-4">
        <h2 className="text-slate-900 dark:text-zinc-100 font-semibold text-base flex items-center gap-2">
          <span className="w-6 h-6 rounded-lg bg-emerald-100 dark:bg-emerald-900/30 text-emerald-600 dark:text-emerald-400 flex items-center justify-center text-xs font-bold">1</span>
          Kampanya Bilgisi
        </h2>

        {/* Kampanya adı */}
        <div>
          <label className="block text-sm font-medium text-slate-700 dark:text-zinc-300 mb-1.5">
            Kampanya Adı <span className="text-red-500">*</span>
          </label>
          <input
            type="text"
            value={form.campaignName}
            onChange={set('campaignName')}
            placeholder="ör: Yaz Kampanyası 2025"
            required
            className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800
                       text-slate-900 dark:text-zinc-100 placeholder-slate-400 dark:placeholder-zinc-500
                       px-4 py-2.5 text-sm outline-none focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 transition"
          />
        </div>

        {/* Hedef */}
        <div>
          <label className="block text-sm font-medium text-slate-700 dark:text-zinc-300 mb-2">
            Kampanya Hedefi
          </label>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {OBJECTIVES.map(obj => (
              <button
                key={obj.value}
                type="button"
                onClick={() => setForm(prev => ({ ...prev, objective: obj.value }))}
                className={[
                  'flex flex-col items-start gap-1 rounded-xl border px-4 py-3 text-left text-sm transition-all',
                  form.objective === obj.value
                    ? 'border-emerald-500 bg-emerald-50 dark:bg-emerald-900/20 text-emerald-700 dark:text-emerald-300'
                    : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-600 dark:text-zinc-400 hover:border-slate-300 dark:hover:border-slate-600',
                ].join(' ')}
              >
                <span className="text-lg">{obj.icon}</span>
                <span className="font-semibold">{obj.label}</span>
                <span className="text-xs opacity-70">{obj.desc}</span>
              </button>
            ))}
          </div>
        </div>

        {/* Günlük bütçe */}
        <div>
          <label className="block text-sm font-medium text-slate-700 dark:text-zinc-300 mb-1.5">
            Günlük Bütçe (₺) <span className="text-red-500">*</span>
          </label>
          <div className="relative">
            <span className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 dark:text-zinc-500 text-sm select-none">₺</span>
            <input
              type="number"
              value={form.dailyBudget}
              onChange={set('dailyBudget')}
              placeholder="100"
              min={1}
              step={1}
              required
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800
                         text-slate-900 dark:text-zinc-100 placeholder-slate-400 dark:placeholder-zinc-500
                         pl-9 pr-4 py-2.5 text-sm outline-none focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 transition"
            />
          </div>
          <p className="mt-1 text-xs text-slate-400 dark:text-zinc-500">
            Meta API kuruş cinsinden gönderilir (₺{form.dailyBudget || 0} → {Math.round(Number(form.dailyBudget || 0) * 100)} kuruş)
          </p>
        </div>
      </section>

      {/* ── §2 Reklam Metni ─────────────────────────────────────────────── */}
      <section className="space-y-4">
        <h2 className="text-slate-900 dark:text-zinc-100 font-semibold text-base flex items-center gap-2">
          <span className="w-6 h-6 rounded-lg bg-emerald-100 dark:bg-emerald-900/30 text-emerald-600 dark:text-emerald-400 flex items-center justify-center text-xs font-bold">2</span>
          Reklam İçeriği
        </h2>

        {/* Ana metin */}
        <div>
          <label className="block text-sm font-medium text-slate-700 dark:text-zinc-300 mb-1.5">
            Reklam Metni <span className="text-red-500">*</span>
          </label>
          <textarea
            value={form.adText}
            onChange={set('adText')}
            placeholder="Ürününüzü veya hizmetinizi tanıtan ana reklam metni…"
            required
            rows={4}
            className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800
                       text-slate-900 dark:text-zinc-100 placeholder-slate-400 dark:placeholder-zinc-500
                       px-4 py-2.5 text-sm outline-none focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 transition resize-none"
          />
          <p className="mt-1 text-xs text-slate-400 dark:text-zinc-500">{form.adText.length} karakter</p>
        </div>

        {/* Başlık */}
        <div>
          <label className="block text-sm font-medium text-slate-700 dark:text-zinc-300 mb-1.5">
            Başlık <span className="text-slate-400 dark:text-zinc-500 text-xs font-normal">(opsiyonel)</span>
          </label>
          <input
            type="text"
            value={form.headline}
            onChange={set('headline')}
            placeholder="ör: Yaz İndirimi – %50'ye Varan Fırsatlar"
            className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800
                       text-slate-900 dark:text-zinc-100 placeholder-slate-400 dark:placeholder-zinc-500
                       px-4 py-2.5 text-sm outline-none focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 transition"
          />
        </div>

        {/* Görsel URL */}
        <div>
          <label className="block text-sm font-medium text-slate-700 dark:text-zinc-300 mb-1.5">
            Görsel URL <span className="text-slate-400 dark:text-zinc-500 text-xs font-normal">(opsiyonel)</span>
          </label>
          <input
            type="url"
            value={form.imageUrl}
            onChange={set('imageUrl')}
            placeholder="https://example.com/image.jpg"
            className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800
                       text-slate-900 dark:text-zinc-100 placeholder-slate-400 dark:placeholder-zinc-500
                       px-4 py-2.5 text-sm outline-none focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 transition"
          />
          <p className="mt-1 text-xs text-slate-400 dark:text-zinc-500">
            Herkese açık erişilebilir bir URL olmalı (JPG/PNG, min 600×315 px önerilir)
          </p>
        </div>

        {/* Hedef URL */}
        <div>
          <label className="block text-sm font-medium text-slate-700 dark:text-zinc-300 mb-1.5">
            Hedef URL <span className="text-slate-400 dark:text-zinc-500 text-xs font-normal">(opsiyonel)</span>
          </label>
          <input
            type="url"
            value={form.destinationUrl}
            onChange={set('destinationUrl')}
            placeholder="https://www.siteniz.com"
            className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800
                       text-slate-900 dark:text-zinc-100 placeholder-slate-400 dark:placeholder-zinc-500
                       px-4 py-2.5 text-sm outline-none focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 transition"
          />
        </div>
      </section>

      {/* ── §3 Hedef Kitle ──────────────────────────────────────────────── */}
      <section className="space-y-4">
        <h2 className="text-slate-900 dark:text-zinc-100 font-semibold text-base flex items-center gap-2">
          <span className="w-6 h-6 rounded-lg bg-emerald-100 dark:bg-emerald-900/30 text-emerald-600 dark:text-emerald-400 flex items-center justify-center text-xs font-bold">3</span>
          Hedef Kitle
        </h2>

        {/* Yaş aralığı */}
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-slate-700 dark:text-zinc-300 mb-1.5">
              Minimum Yaş
            </label>
            <input
              type="number"
              value={form.ageMin}
              onChange={set('ageMin')}
              min={18}
              max={64}
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800
                         text-slate-900 dark:text-zinc-100
                         px-4 py-2.5 text-sm outline-none focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 transition"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 dark:text-zinc-300 mb-1.5">
              Maksimum Yaş
            </label>
            <input
              type="number"
              value={form.ageMax}
              onChange={set('ageMax')}
              min={19}
              max={65}
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800
                         text-slate-900 dark:text-zinc-100
                         px-4 py-2.5 text-sm outline-none focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 transition"
            />
          </div>
        </div>

        {/* Ülkeler */}
        <div>
          <label className="block text-sm font-medium text-slate-700 dark:text-zinc-300 mb-2">
            Hedef Ülkeler
          </label>
          <div className="flex flex-wrap gap-2">
            {COUNTRY_OPTIONS.map(c => (
              <button
                key={c.code}
                type="button"
                onClick={() => toggleCountry(c.code)}
                className={[
                  'flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm border transition-all',
                  form.countries.includes(c.code)
                    ? 'border-emerald-500 bg-emerald-50 dark:bg-emerald-900/20 text-emerald-700 dark:text-emerald-300 font-medium'
                    : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-600 dark:text-zinc-400 hover:border-slate-300',
                ].join(' ')}
              >
                <span>{c.flag}</span>
                <span>{c.name}</span>
              </button>
            ))}
          </div>
          <p className="mt-1.5 text-xs text-slate-400 dark:text-zinc-500">
            Seçili: {form.countries.join(', ')}
          </p>
        </div>
      </section>

      {/* ── Hata ────────────────────────────────────────────────────────── */}
      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 dark:bg-red-900/10 dark:border-red-800/40 p-4 text-red-700 dark:text-red-400 text-sm">
          <strong>Hata:</strong> {error}
        </div>
      )}

      {/* ── Gönder ──────────────────────────────────────────────────────── */}
      <div className="flex items-center gap-4 pt-2">
        <button
          type="submit"
          disabled={loading}
          className="flex-1 flex items-center justify-center gap-2 rounded-xl bg-emerald-600 hover:bg-emerald-700
                     disabled:opacity-60 disabled:cursor-not-allowed text-white font-semibold text-sm
                     px-6 py-3 transition-colors"
        >
          {loading ? (
            <>
              <span className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
              Reklam Oluşturuluyor…
            </>
          ) : (
            <>⊕  Reklamı Oluştur</>
          )}
        </button>
      </div>

      {loading && (
        <p className="text-center text-xs text-slate-400 dark:text-zinc-500 animate-pulse">
          Campaign → Ad Set → Creative → Ad adımları sırayla işleniyor, lütfen bekleyin…
        </p>
      )}
    </form>
  );
}
