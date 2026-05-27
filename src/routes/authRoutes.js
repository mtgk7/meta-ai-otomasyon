/**
 * authRoutes.js  (src/routes/authRoutes.js)
 *
 * Meta OAuth 2.0 akışını yöneten route'lar.
 * server.js'de /auth prefix'iyle mount edilir.
 *
 * ─── Endpoint'ler ──────────────────────────────────────────────────────────────
 *
 *   GET /auth/callback                  ← basit tek adım (eski, geriye dönük uyumluluk)
 *     code → kısa ömürlü token alır, frontend'e yönlendirir
 *
 *   GET /auth/facebook/callback         ← TAM AKIŞ (önerilen)
 *     §1  code → kısa ömürlü User Access Token
 *     §2  kısa ömürlü → uzun ömürlü token (~60 gün)
 *     §3  /me/accounts ile Facebook Sayfaları + Instagram Business Account ID'si
 *     §4  konsola log + Supabase meta_connections tablosuna upsert
 *     §5  302 → {frontendUrl}/integrations?connected=true&ig_account_id=...
 */

const { Router } = require('express');
const axios      = require('axios');
const { config } = require('../config');
const supabase   = require('../utils/supabaseClient');

const router = Router();

// ─── Ortak yardımcılar ────────────────────────────────────────────────────────

const GRAPH = (version = config.metaApp.oauthVersion) =>
  `https://graph.facebook.com/${version}`;

// ─────────────────────────────────────────────────────────────────────────────
// GET /auth/callback  (eski basit akış — geriye dönük uyumluluk)
// ─────────────────────────────────────────────────────────────────────────────
router.get('/callback', async (req, res) => {
  const { code, state, error, error_description } = req.query;
  const returnBase = `${config.metaApp.frontendUrl}/integrations`;

  if (error) {
    console.warn('[Auth/callback] Meta reddetti:', error, error_description);
    return res.redirect(
      `${returnBase}?error=${encodeURIComponent(error_description || error)}&state=${state ?? ''}`
    );
  }
  if (!code) {
    return res.redirect(`${returnBase}?error=no_code&state=${state ?? ''}`);
  }
  if (!config.metaApp.appId || !config.metaApp.appSecret) {
    return res.redirect(
      `${returnBase}?error=${encodeURIComponent('META_APP_ID veya META_APP_SECRET tanımlı değil.')}&state=${state ?? ''}`
    );
  }

  try {
    const { data } = await axios.get(`${GRAPH()}/oauth/access_token`, {
      params: {
        client_id:     config.metaApp.appId,
        redirect_uri:  config.metaApp.redirectUri,
        client_secret: config.metaApp.appSecret,
        code,
      },
    });
    console.log(`[Auth/callback] Token alındı — tür: ${data.token_type}, uzunluk: ${data.access_token?.length ?? 0}`);
    return res.redirect(
      `${returnBase}?connected=true&token_type=${encodeURIComponent(data.token_type ?? 'bearer')}&state=${state ?? ''}`
    );
  } catch (err) {
    const msg = err.response?.data?.error?.message || err.message || 'token_exchange_failed';
    console.error('[Auth/callback] Hata:', msg);
    return res.redirect(`${returnBase}?error=${encodeURIComponent(msg)}&state=${state ?? ''}`);
  }
});

// ─────────────────────────────────────────────────────────────────────────────
// GET /auth/facebook/callback  (TAM AKIŞ)
//
// Meta, kullanıcı izinleri onayladıktan sonra bu endpoint'e yönlendirir.
//   ?code=XXXX  &state=YYYY
//
// Başarı → 302 {frontendUrl}/integrations?connected=true&ig_account_id=IG_ID&state=STATE
// Hata   → 302 {frontendUrl}/integrations?error=<mesaj>&state=STATE
// ─────────────────────────────────────────────────────────────────────────────
router.get('/facebook/callback', async (req, res) => {
  const { code, state, error, error_description } = req.query;
  const returnBase = `${config.metaApp.frontendUrl}/integrations`;

  // ── §0 Meta hata / kod yok ────────────────────────────────────────────────
  if (error) {
    console.warn('[Auth/FB] Meta erişimi reddetti:', error, error_description);
    return res.redirect(
      `${returnBase}?error=${encodeURIComponent(error_description || error)}&state=${state ?? ''}`
    );
  }
  if (!code) {
    console.warn('[Auth/FB] code parametresi eksik.');
    return res.redirect(`${returnBase}?error=no_code&state=${state ?? ''}`);
  }

  // ── §0b Yapılandırma doğrulama ────────────────────────────────────────────
  if (!config.metaApp.appId || !config.metaApp.appSecret) {
    console.error('[Auth/FB] META_APP_ID veya META_APP_SECRET tanımlı değil.');
    return res.redirect(
      `${returnBase}?error=${encodeURIComponent('Sunucu yapılandırması eksik: META_APP_ID veya META_APP_SECRET.')}&state=${state ?? ''}`
    );
  }

  try {

    // ── §1 Code → Kısa Ömürlü User Access Token ──────────────────────────────
    console.log('[Auth/FB] §1 Code → Kısa ömürlü token alınıyor...');
    const shortRes = await axios.get(`${GRAPH()}/oauth/access_token`, {
      params: {
        client_id:     config.metaApp.appId,
        redirect_uri:  config.metaApp.facebookRedirectUri,
        client_secret: config.metaApp.appSecret,
        code,
      },
    });
    const shortLivedToken = shortRes.data.access_token;
    console.log(`[Auth/FB] §1 Kısa ömürlü token alındı (uzunluk: ${shortLivedToken.length})`);

    // ── §2 Kısa Ömürlü → Uzun Ömürlü Token (~60 gün) ─────────────────────────
    console.log('[Auth/FB] §2 Uzun ömürlü token alınıyor...');
    const longRes = await axios.get(`${GRAPH()}/oauth/access_token`, {
      params: {
        grant_type:        'fb_exchange_token',
        client_id:         config.metaApp.appId,
        client_secret:     config.metaApp.appSecret,
        fb_exchange_token: shortLivedToken,
      },
    });
    const {
      access_token: longLivedToken,
      token_type:   tokenType   = 'bearer',
      expires_in:   expiresIn   = 5_184_000,  // ~60 gün (saniye)
    } = longRes.data;

    const expiresAt = new Date(Date.now() + expiresIn * 1000).toISOString();

    console.log('─────────────────────────────────────────────────────');
    console.log('[Auth/FB] §2 ✅ UZUN ÖMÜRLİ TOKEN ALINDI');
    console.log(`  Token (ilk 30 karakter): ${longLivedToken.substring(0, 30)}...`);
    console.log(`  Tür         : ${tokenType}`);
    console.log(`  Süre        : ${expiresIn}s (~${Math.round(expiresIn / 86400)} gün)`);
    console.log(`  Son kullanma: ${expiresAt}`);
    console.log('─────────────────────────────────────────────────────');

    // ── §3 Facebook Sayfaları + IG Business + Reklam Hesapları ──────────────────
    // Strateji:
    //   a) /me/accounts     → FB sayfaları + IG Business Account
    //   b) /me/adaccounts   → Kişisel reklam hesapları (doğrudan FB profiline bağlı)
    //   c) /me/businesses   → Business Manager hesapları
    //      → /{bizId}/owned_ad_accounts  (BM'e ait reklam hesapları)
    console.log('[Auth/FB] §3 FB sayfaları, IG Business, reklam hesapları alınıyor...');

    const [pagesRes, adAccountsRes, bizRes] = await Promise.allSettled([
      axios.get(`${GRAPH()}/me/accounts`, {
        params: { fields: 'id,name,access_token,instagram_business_account', access_token: longLivedToken },
      }),
      axios.get(`${GRAPH()}/me/adaccounts`, {
        params: { fields: 'id,name,account_status', access_token: longLivedToken },
      }),
      axios.get(`${GRAPH()}/me/businesses`, {
        params: { fields: 'id,name', access_token: longLivedToken },
      }),
    ]);

    // FB sayfaları + IG Business
    const pages = pagesRes.status === 'fulfilled' ? (pagesRes.value.data?.data ?? []) : [];
    const igAccounts = pages
      .filter(p => p.instagram_business_account?.id)
      .map(p => ({
        pageId:      p.id,
        pageName:    p.name,
        igAccountId: p.instagram_business_account.id,
        pageToken:   p.access_token,
      }));

    // Kişisel reklam hesapları
    let adAccounts = adAccountsRes.status === 'fulfilled'
      ? (adAccountsRes.value.data?.data ?? [])
      : [];

    // Business Manager reklam hesapları (kişisel bulunamazsa)
    if (adAccounts.length === 0 && bizRes.status === 'fulfilled') {
      const businesses = bizRes.value.data?.data ?? [];
      console.log(`[Auth/FB] §3 ${businesses.length} Business Manager hesabı bulundu, reklam hesapları aranıyor...`);

      const bizAdResults = await Promise.allSettled(
        businesses.map(biz =>
          axios.get(`${GRAPH()}/${biz.id}/owned_ad_accounts`, {
            params: { fields: 'id,name,account_status', access_token: longLivedToken },
          })
        )
      );

      bizAdResults.forEach((r, i) => {
        if (r.status === 'fulfilled') {
          const accounts = r.value.data?.data ?? [];
          console.log(`  Business "${businesses[i].name}": ${accounts.length} reklam hesabı`);
          adAccounts = adAccounts.concat(accounts);
        }
      });
    }

    console.log(`[Auth/FB] §3 Sonuç: ${pages.length} FB sayfası, ${igAccounts.length} IG Business, ${adAccounts.length} reklam hesabı`);
    igAccounts.forEach((a, i) =>
      console.log(`  IG [${i + 1}] "${a.pageName}" (${a.pageId}) → IG: ${a.igAccountId}`)
    );
    adAccounts.forEach((a, i) =>
      console.log(`  Ad [${i + 1}] "${a.name}" (${a.id}) — Durum: ${a.account_status}`)
    );

    const primary   = igAccounts[0] ?? {};
    const primaryAd = adAccounts[0] ?? {};

    // ── §4 Supabase meta_connections tablosuna kaydet ────────────────────────
    // Strateji: Eski tüm kayıtları sil → yeni tek kayıt ekle.
    // onConflict: instagram_account_id NULL olduğunda upsert yeni satır açar,
    // bu yüzden DELETE + INSERT ile tek kayıt garantisi sağlanır.
    console.log('[Auth/FB] §4 Supabase meta_connections tablosuna yazılıyor...');
    try {
      // Eski kayıtları temizle
      await supabase.from('meta_connections').delete().neq('id', '00000000-0000-0000-0000-000000000000');

      const { error: dbErr } = await supabase
        .from('meta_connections')
        .insert({
          instagram_account_id: primary.igAccountId   ?? null,
          page_id:              primary.pageId        ?? null,
          page_name:            primary.pageName      ?? null,
          ad_account_id:        primaryAd.id          ?? null,
          long_lived_token:     longLivedToken,
          token_type:           tokenType,
          expires_at:           expiresAt,
        });

      if (dbErr) {
        console.warn('[Auth/FB] §4 Supabase yazma uyarısı:', dbErr.message);
      } else {
        console.log('[Auth/FB] §4 ✅ Supabase kaydı başarılı.');
        console.log(`  IG Account ID : ${primary.igAccountId ?? '—'}`);
        console.log(`  Ad Account ID : ${primaryAd.id        ?? '—'}`);
        console.log(`  Sayfa         : ${primary.pageName    ?? '—'}`);
      }
    } catch (dbEx) {
      console.warn('[Auth/FB] §4 Supabase istisna:', dbEx.message);
    }

    // ── §5 Frontend'e başarı yönlendirmesi ───────────────────────────────────
    const igParam = primary.igAccountId
      ? `&ig_account_id=${encodeURIComponent(primary.igAccountId)}`
      : '';

    return res.redirect(
      `${returnBase}?connected=true${igParam}&state=${state ?? ''}`
    );

  } catch (err) {
    const metaMsg =
      err.response?.data?.error?.message ||
      err.message ||
      'token_exchange_failed';

    console.error('[Auth/FB] ❌ Hata:', metaMsg);
    return res.redirect(
      `${returnBase}?error=${encodeURIComponent(metaMsg)}&state=${state ?? ''}`
    );
  }
});

// ─────────────────────────────────────────────────────────────────────────────
// PATCH /auth/connection  — Ad Account ID'yi manuel güncelle
// Body: { ad_account_id: "act_XXXXXXXXX" }
// ─────────────────────────────────────────────────────────────────────────────
router.patch('/connection', async (req, res) => {
  const { ad_account_id } = req.body ?? {};

  if (!ad_account_id || typeof ad_account_id !== 'string') {
    return res.status(400).json({ error: 'ad_account_id zorunludur.' });
  }

  // act_ prefix yoksa ekle
  const normalized = ad_account_id.trim().startsWith('act_')
    ? ad_account_id.trim()
    : `act_${ad_account_id.trim()}`;

  try {
    // En son kaydın id'sini bul, sonra onu güncelle
    const { data: latest } = await supabase
      .from('meta_connections')
      .select('id')
      .order('updated_at', { ascending: false })
      .limit(1)
      .maybeSingle();

    if (!latest) {
      return res.status(404).json({ error: 'Kayıtlı bağlantı bulunamadı. Önce Meta hesabınızı bağlayın.' });
    }

    const { error } = await supabase
      .from('meta_connections')
      .update({ ad_account_id: normalized })
      .eq('id', latest.id);

    if (error) {
      console.warn('[Auth/connection PATCH] Supabase hatası:', error.message);
      return res.status(500).json({ error: 'Güncelleme başarısız.' });
    }

    console.log(`[Auth/connection PATCH] ✅ ad_account_id güncellendi: ${normalized}`);
    return res.json({ success: true, ad_account_id: normalized });
  } catch (err) {
    console.error('[Auth/connection PATCH] İstisna:', err.message);
    return res.status(500).json({ error: err.message });
  }
});

// ─────────────────────────────────────────────────────────────────────────────
// GET /auth/connection  — Supabase'deki kayıtlı Meta bağlantı bilgisi
// ─────────────────────────────────────────────────────────────────────────────
router.get('/connection', async (req, res) => {
  try {
    const { data, error } = await supabase
      .from('meta_connections')
      .select('instagram_account_id, page_id, page_name, ad_account_id, expires_at, updated_at')
      .order('updated_at', { ascending: false })
      .limit(1)
      .maybeSingle();

    if (error || !data) {
      return res.json({ connected: false });
    }

    return res.json({ connected: true, ...data });
  } catch (err) {
    console.error('[Auth/connection] Hata:', err.message);
    return res.json({ connected: false });
  }
});

module.exports = router;
