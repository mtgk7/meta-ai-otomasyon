'use client';

import { useState, useEffect } from 'react';
import { getMetaConnection, updateAdAccountId } from '../../services/api';

/**
 * Entegrasyonlar sayfası.
 * Instagram Profesyonel Hesabı bağlama akışı.
 *
 * OAuth Akışı:
 *   1. Kullanıcı butona tıklar → CSRF state sessionStorage'a kaydedilir.
 *   2. Tarayıcı Meta OAuth sayfasına yönlendirilir.
 *   3. Meta kullanıcı onayından sonra /auth/callback?code=...&state=... adresine yönlendirir.
 *   4. Backend code → token takasını yapar, frontend'e ?connected=true ile döner.
 *   5. Bu sayfa URL parametrelerini okur ve başarı/hata durumunu gösterir.
 *
 * İstenen izinler (scope):
 *   pages_show_list, ads_management, business_management
 */

// ─── OAuth sabitleri ──────────────────────────────────────────────────────────

const OAUTH_SCOPES = [
  'pages_show_list',
  'ads_management',
  'business_management',
].join(',');

const META_OAUTH_BASE = 'https://www.facebook.com/v19.0/dialog/oauth';
const STATE_KEY       = 'meta_oauth_state';

// ─────────────────────────────────────────────────────────────────────────────

export default function IntegrationsPage() {
  const [hovered,        setHovered]        = useState(false);
  const [connected,      setConnected]      = useState(false);
  const [igAccountId,    setIgAccountId]    = useState('');
  const [adAccountId,    setAdAccountId]    = useState('');
  const [pageName,       setPageName]       = useState('');
  const [authError,      setAuthError]      = useState('');
  const [checkingConn,   setCheckingConn]   = useState(true);
  // Ad Account ID manuel giriş
  const [adInput,        setAdInput]        = useState('');
  const [adSaving,       setAdSaving]       = useState(false);
  const [adSaveMsg,      setAdSaveMsg]      = useState('');

  // ── 1) Sayfa açılışında Supabase'deki bağlantıyı kontrol et ────────────────
  useEffect(() => {
    async function checkConnection() {
      try {
        const conn = await getMetaConnection();
        if (conn.connected) {
          setConnected(true);
          if (conn.instagram_account_id) setIgAccountId(conn.instagram_account_id);
          if (conn.ad_account_id)        setAdAccountId(conn.ad_account_id);
          if (conn.page_name)            setPageName(conn.page_name);
        }
      } catch (_) {
        // Bağlantı yoksa veya hata varsa sessizce geç
      } finally {
        setCheckingConn(false);
      }
    }
    checkConnection();
  }, []);

  // ── 2) OAuth callback parametrelerini oku ───────────────────────────────────
  useEffect(() => {
    const params     = new URLSearchParams(window.location.search);
    const connParam  = params.get('connected');
    const errParam   = params.get('error');
    const stateParam = params.get('state');
    const igParam    = params.get('ig_account_id');

    if (connParam === 'true') {
      const savedState = sessionStorage.getItem(STATE_KEY);
      // State doğrulaması: hem state varsa hem eşleşiyorsa geçerli
      if (!savedState || savedState === stateParam) {
        setConnected(true);
        if (igParam) setIgAccountId(decodeURIComponent(igParam));
        sessionStorage.removeItem(STATE_KEY);
        // URL'yi temizle (geçmiş kirliliği olmadan)
        window.history.replaceState({}, '', '/integrations');
      } else {
        setAuthError('Güvenlik doğrulaması başarısız (state uyuşmuyor). Lütfen tekrar deneyin.');
        window.history.replaceState({}, '', '/integrations');
      }
    } else if (errParam) {
      setAuthError(decodeURIComponent(errParam));
      window.history.replaceState({}, '', '/integrations');
    }
  }, []);

  // ── Kontrol sürüyor ─────────────────────────────────────────────────────────
  if (checkingConn) {
    return (
      <div className="flex items-center justify-center py-32">
        <div className="w-6 h-6 rounded-full border-2 border-zinc-600 border-t-transparent animate-spin" />
      </div>
    );
  }

  // ── Ad Account ID manuel kaydet ────────────────────────────────────────────
  const handleSaveAdAccount = async (e) => {
    e.preventDefault();
    if (!adInput.trim()) return;
    setAdSaving(true);
    setAdSaveMsg('');
    try {
      await updateAdAccountId(adInput.trim());
      const normalized = adInput.trim().startsWith('act_') ? adInput.trim() : `act_${adInput.trim()}`;
      setAdAccountId(normalized);
      setAdInput('');
      setAdSaveMsg('✓ Reklam hesabı kaydedildi.');
    } catch {
      setAdSaveMsg('Kayıt başarısız, lütfen tekrar deneyin.');
    } finally {
      setAdSaving(false);
    }
  };

  // ── Meta OAuth URL oluştur ve yönlendir ──────────────────────────────────────
  const handleConnect = () => {
    const appId       = process.env.NEXT_PUBLIC_META_APP_ID;
    // Tam token akışı: /auth/facebook/callback (code → kısa → uzun ömürlü + IG Business ID)
    const redirectUri = process.env.NEXT_PUBLIC_META_REDIRECT_URI || 'http://localhost:3000/auth/facebook/callback';

    if (!appId || appId === 'your_meta_app_id_here') {
      setAuthError(
        'NEXT_PUBLIC_META_APP_ID henüz ayarlanmamış. ' +
        'frontend/.env.local dosyasına Meta App ID\'nizi ekleyin.'
      );
      return;
    }

    // CSRF koruması için rastgele state üret ve kaydet
    const state = (typeof crypto !== 'undefined' && crypto.randomUUID)
      ? crypto.randomUUID()
      : Math.random().toString(36).substring(2, 18);

    sessionStorage.setItem(STATE_KEY, state);

    const oauthUrl =
      `${META_OAUTH_BASE}` +
      `?client_id=${encodeURIComponent(appId)}` +
      `&redirect_uri=${encodeURIComponent(redirectUri)}` +
      `&scope=${encodeURIComponent(OAUTH_SCOPES)}` +
      `&state=${encodeURIComponent(state)}` +
      `&response_type=code`;

    window.location.href = oauthUrl;
  };

  // ── Bağlantı başarılı durumu ─────────────────────────────────────────────────
  if (connected) {
    return (
      <div className="space-y-8">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">Entegrasyonlar</h1>
          <p className="text-slate-500 dark:text-slate-400 mt-1 text-sm">
            Platformlarınızı bağlayın, reklam performansınızı tek ekrandan yönetin.
          </p>
        </div>

        <div className="card flex flex-col items-center text-center py-14 px-8 max-w-lg mx-auto">
          {/* Başarı ikonu */}
          <div
            className="w-20 h-20 rounded-2xl flex items-center justify-center mb-6 shadow-2xl"
            style={{ background: 'linear-gradient(135deg, #f9ce34 0%, #ee2a7b 50%, #6228d7 100%)' }}
          >
            <svg width="40" height="40" viewBox="0 0 24 24" fill="none">
              <rect x="2" y="2" width="20" height="20" rx="5.5" stroke="white" strokeWidth="1.8" />
              <circle cx="12" cy="12" r="4" stroke="white" strokeWidth="1.8" />
              <circle cx="17.5" cy="6.5" r="1.1" fill="white" />
            </svg>
          </div>

          <div className="w-8 h-8 rounded-full bg-emerald-500/20 border-2 border-emerald-500 flex items-center justify-center mb-4 -mt-10 ml-10 self-center">
            <svg width="14" height="14" viewBox="0 0 20 20" fill="none">
              <path d="M4 10l4.5 4.5L16 6" stroke="#10b981" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"/>
            </svg>
          </div>

          <p className="section-label">Platform Entegrasyonu</p>
          <h2 className="text-xl font-bold text-slate-900 dark:text-white mt-1 mb-2">Instagram</h2>
          <p className="text-emerald-600 dark:text-emerald-400 text-sm font-semibold mb-3">✓ Hesap Bağlandı</p>

          {/* Bağlantı detayları */}
          <div className="w-full text-left bg-slate-50 dark:bg-slate-800/50 rounded-xl px-4 py-3 space-y-1.5 mb-4">
            {pageName    && <p className="text-xs text-slate-500 dark:text-zinc-400">Sayfa: <span className="font-semibold text-slate-700 dark:text-zinc-200">{pageName}</span></p>}
            {igAccountId && <p className="text-xs text-slate-500 dark:text-zinc-400">IG Business ID: <span className="font-mono font-semibold text-slate-700 dark:text-zinc-200">{igAccountId}</span></p>}
            {adAccountId
              ? <p className="text-xs text-slate-500 dark:text-zinc-400">Reklam Hesabı: <span className="font-mono font-semibold text-emerald-600 dark:text-emerald-400">{adAccountId}</span> ✓</p>
              : <p className="text-xs text-amber-600 dark:text-amber-400 font-medium">⚠ Reklam hesabı henüz girilmedi</p>
            }
          </div>

          {/* Ad Account ID manuel giriş */}
          <div className="w-full">
            <p className="text-xs text-slate-500 dark:text-zinc-500 mb-2 text-left">
              {adAccountId ? 'Reklam hesabını güncelle:' : 'Meta Business Manager\'dan reklam hesabı ID\'nizi girin:'}
            </p>
            <form onSubmit={handleSaveAdAccount} className="flex gap-2">
              <input
                className="input-base flex-1 text-sm"
                placeholder="act_XXXXXXXXXX veya sadece sayı"
                value={adInput}
                onChange={(e) => setAdInput(e.target.value)}
              />
              <button
                type="submit"
                disabled={adSaving || !adInput.trim()}
                className="btn-primary shrink-0 text-sm px-4"
              >
                {adSaving ? '...' : 'Kaydet'}
              </button>
            </form>
            {adSaveMsg && (
              <p className={`text-xs mt-1.5 ${adSaveMsg.startsWith('✓') ? 'text-emerald-500' : 'text-red-400'}`}>
                {adSaveMsg}
              </p>
            )}
            <p className="text-xs text-slate-400 dark:text-zinc-600 mt-2 leading-relaxed text-left">
              Meta Business Manager → Reklam Hesapları → Hesap ID'si (act_ ile başlar)
            </p>
          </div>

          <button
            onClick={() => setConnected(false)}
            className="mt-6 text-xs text-slate-400 dark:text-zinc-600 hover:text-red-400 dark:hover:text-red-400 underline underline-offset-2 transition-colors"
          >
            Bağlantıyı Kaldır
          </button>
        </div>

        {/* Yakında gelecek entegrasyonlar */}
        <div>
          <p className="section-label px-1 mb-4">Yakında</p>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            {[
              { name: 'Facebook Ads', icon: '𝓯', color: '#1877F2' },
              { name: 'TikTok Ads',   icon: '♪', color: '#010101' },
              { name: 'Google Ads',   icon: 'G', color: '#4285F4' },
            ].map(({ name, icon, color }) => (
              <div key={name} className="card flex items-center gap-3 py-4 opacity-50 cursor-not-allowed select-none">
                <span className="w-9 h-9 rounded-lg flex items-center justify-center text-slate-900 dark:text-white font-bold text-sm shrink-0" style={{ backgroundColor: color }}>
                  {icon}
                </span>
                <div>
                  <p className="text-slate-700 dark:text-zinc-300 text-sm font-medium">{name}</p>
                  <p className="text-slate-400 dark:text-slate-500 dark:text-zinc-600 text-xs mt-0.5">Yakında</p>
                </div>
                <span className="ml-auto badge bg-slate-800 text-slate-400 dark:text-zinc-500">Beta</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  // ── Ana sayfa ─────────────────────────────────────────────────────────────────
  return (
    <div className="space-y-8">

      {/* ── Sayfa başlığı ─────────────────────────────────────────────────── */}
      <div>
        <h1 className="text-2xl font-bold text-slate-900 dark:text-white">Entegrasyonlar</h1>
        <p className="text-slate-500 dark:text-slate-400 mt-1 text-sm">
          Platformlarınızı bağlayın, reklam performansınızı tek ekrandan yönetin.
        </p>
      </div>

      {/* ── Hata mesajı (OAuth başarısız olursa) ─────────────────────────── */}
      {authError && (
        <div className="flex items-start gap-3 bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-800/40 rounded-xl px-5 py-4">
          <span className="text-lg shrink-0 mt-0.5">⚠️</span>
          <div>
            <p className="text-red-700 dark:text-red-400 font-semibold text-sm">Bağlantı Başarısız</p>
            <p className="text-red-600/80 dark:text-red-300/70 text-xs mt-1 leading-relaxed">{authError}</p>
          </div>
          <button
            onClick={() => setAuthError('')}
            className="ml-auto text-red-400 hover:text-red-600 dark:hover:text-red-300 text-lg leading-none shrink-0"
          >
            ×
          </button>
        </div>
      )}

      {/* ── Entegrasyon kartı ──────────────────────────────────────────────── */}
      <div className="card flex flex-col items-center text-center py-14 px-8 max-w-lg mx-auto">

        {/* Instagram logo halkası */}
        <div
          className="w-20 h-20 rounded-2xl flex items-center justify-center mb-6 shadow-2xl"
          style={{ background: 'linear-gradient(135deg, #f9ce34 0%, #ee2a7b 50%, #6228d7 100%)' }}
        >
          <svg width="40" height="40" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
            <rect x="2" y="2" width="20" height="20" rx="5.5" stroke="white" strokeWidth="1.8" />
            <circle cx="12" cy="12" r="4" stroke="white" strokeWidth="1.8" />
            <circle cx="17.5" cy="6.5" r="1.1" fill="white" />
          </svg>
        </div>

        {/* Platform adı */}
        <p className="section-label">Platform Entegrasyonu</p>
        <h2 className="text-xl font-bold text-slate-900 dark:text-white mt-1 mb-2">Instagram</h2>
        <p className="text-slate-400 dark:text-zinc-500 text-xs mb-8">Profesyonel Hesap Bağlantısı</p>

        {/* Bağla butonu — Meta OAuth yönlendirmesi */}
        <button
          onClick={handleConnect}
          onMouseEnter={() => setHovered(true)}
          onMouseLeave={() => setHovered(false)}
          className="relative w-full max-w-xs rounded-xl px-6 py-4 font-semibold text-slate-900 dark:text-white text-sm
                     shadow-xl transition-all duration-300 overflow-hidden
                     focus:outline-none focus:ring-2 focus:ring-pink-500 focus:ring-offset-2 focus:ring-offset-slate-900"
          style={{
            background: hovered
              ? 'linear-gradient(135deg, #e8b820 0%, #d91a6b 50%, #5420c8 100%)'
              : 'linear-gradient(135deg, #f9ce34 0%, #ee2a7b 50%, #6228d7 100%)',
            transform:  hovered ? 'translateY(-2px)' : 'translateY(0)',
            boxShadow:  hovered
              ? '0 20px 40px -12px rgba(238, 42, 123, 0.45)'
              : '0 8px 24px -8px rgba(238, 42, 123, 0.30)',
          }}
        >
          <span className="flex items-center justify-center gap-2.5">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
              <rect x="2" y="2" width="20" height="20" rx="5.5" stroke="white" strokeWidth="2" />
              <circle cx="12" cy="12" r="4" stroke="white" strokeWidth="2" />
              <circle cx="17.5" cy="6.5" r="1.1" fill="white" />
            </svg>
            Instagram Profesyonel Hesabını Bağla
          </span>
        </button>

        {/* Açıklama metni */}
        <p className="text-slate-400 dark:text-zinc-500 text-xs leading-relaxed mt-6 max-w-sm">
          Hesabınızı bağlayarak reklam performansınızı, bütçe optimizasyonlarınızı
          ve AI raporlarınızı tek ekrandan yönetebilirsiniz.
        </p>

        {/* Güven rozetleri */}
        <div className="flex items-center gap-4 mt-8 pt-6 border-t border-slate-200 dark:border-slate-800 w-full justify-center">
          <span className="flex items-center gap-1.5 text-slate-400 dark:text-slate-500 dark:text-zinc-600 text-xs">
            <svg width="13" height="13" viewBox="0 0 20 20" fill="none">
              <path d="M10 2L12.4 7.6L18 8.3L14 12.2L15.1 18L10 15.3L4.9 18L6 12.2L2 8.3L7.6 7.6L10 2Z"
                stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round"/>
            </svg>
            Güvenli Bağlantı
          </span>
          <span className="w-px h-3 bg-slate-800" />
          <span className="flex items-center gap-1.5 text-slate-400 dark:text-slate-500 dark:text-zinc-600 text-xs">
            <svg width="13" height="13" viewBox="0 0 20 20" fill="none">
              <path d="M10 1C5 1 1 5 1 10s4 9 9 9 9-4 9-9-4-9-9-9zm0 4v5l3 3"
                stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"/>
            </svg>
            Anlık Senkronizasyon
          </span>
          <span className="w-px h-3 bg-slate-800" />
          <span className="flex items-center gap-1.5 text-slate-400 dark:text-slate-500 dark:text-zinc-600 text-xs">
            <svg width="13" height="13" viewBox="0 0 20 20" fill="none">
              <path d="M10 2a8 8 0 100 16A8 8 0 0010 2zm-1 11.5L5.5 10l1.4-1.4L9 10.7l4.1-4.2 1.4 1.4L9 13.5z"
                fill="currentColor"/>
            </svg>
            Meta Onaylı
          </span>
        </div>
      </div>

      {/* ── Yakında gelecek entegrasyonlar ────────────────────────────────── */}
      <div>
        <p className="section-label px-1 mb-4">Yakında</p>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {[
            { name: 'Facebook Ads', icon: '𝓯', color: '#1877F2' },
            { name: 'TikTok Ads',   icon: '♪', color: '#010101' },
            { name: 'Google Ads',   icon: 'G', color: '#4285F4' },
          ].map(({ name, icon, color }) => (
            <div
              key={name}
              className="card flex items-center gap-3 py-4 opacity-50 cursor-not-allowed select-none"
            >
              <span
                className="w-9 h-9 rounded-lg flex items-center justify-center text-slate-900 dark:text-white font-bold text-sm shrink-0"
                style={{ backgroundColor: color }}
              >
                {icon}
              </span>
              <div>
                <p className="text-slate-700 dark:text-zinc-300 text-sm font-medium">{name}</p>
                <p className="text-slate-400 dark:text-slate-500 dark:text-zinc-600 text-xs mt-0.5">Yakında</p>
              </div>
              <span className="ml-auto badge bg-slate-800 text-slate-400 dark:text-zinc-500">Beta</span>
            </div>
          ))}
        </div>
      </div>

    </div>
  );
}
