/**
 * adRoutes.js  (src/routes/adRoutes.js)
 *
 * Meta Marketing API v21.0 — Otomatik Reklam Oluşturma Motoru
 * server.js'de /ads prefix'iyle mount edilir.
 *
 * ─── Endpoint'ler ──────────────────────────────────────────────────────────────
 *
 *   GET  /ads/discover-account
 *     Bağlı Meta hesabının aktif reklam hesabını (Ad Account) otomatik bulur,
 *     meta_connections tablosuna kaydeder.
 *
 *   POST /ads/create
 *     Meta Marketing API v21.0'a göre sırasıyla:
 *       §1  Campaign   oluştur
 *       §2  Ad Set     oluştur  (bütçe + hedef kitle)
 *       §3  Ad Image   yükle   (URL'den — opsiyonel)
 *       §4  Ad Creative oluştur (metin + görsel + sayfa)
 *       §5  Ad         oluştur
 */

const { Router } = require('express');
const axios      = require('axios');
const { config } = require('../config');
const supabase   = require('../utils/supabaseClient');

const router = Router();

const asyncHandler = (fn) => (req, res, next) =>
  Promise.resolve(fn(req, res, next)).catch(next);

const GRAPH = (v = config.meta.apiVersion) =>
  `https://graph.facebook.com/${v}`;

// ─── Yardımcılar ──────────────────────────────────────────────────────────────

/** Supabase'den en güncel Meta bağlantısını döner */
async function getConnection() {
  const { data, error } = await supabase
    .from('meta_connections')
    .select('*')
    .order('updated_at', { ascending: false })
    .limit(1)
    .maybeSingle();

  if (error || !data) {
    const err = new Error('Meta hesabı bağlı değil. Entegrasyonlar sayfasından bağlayın.');
    err.status = 401;
    throw err;
  }
  return data;
}

/** Supabase'deki bağlantıyı kısmen günceller */
async function updateConnection(id, patch) {
  const { error } = await supabase
    .from('meta_connections')
    .update(patch)
    .eq('id', id);
  if (error) console.warn('[adRoutes] Supabase güncelleme uyarısı:', error.message);
}

// ─────────────────────────────────────────────────────────────────────────────
// GET /ads/discover-account
// Aktif reklam hesabını (Ad Account) otomatik bul, Supabase'e kaydet
// ─────────────────────────────────────────────────────────────────────────────
router.get('/discover-account', asyncHandler(async (req, res) => {
  const conn  = await getConnection();
  const token = conn.long_lived_token;

  let adAccounts = [];

  // 1. Kişisel reklam hesapları
  try {
    const r = await axios.get(`${GRAPH()}/me/adaccounts`, {
      params: {
        fields:       'id,name,account_status,currency,amount_spent',
        access_token: token,
      },
    });
    adAccounts = r.data?.data ?? [];
    console.log(`[discover-account] /me/adaccounts → ${adAccounts.length} hesap`);
  } catch (e) {
    console.warn('[discover-account] /me/adaccounts hatası:', e.response?.data?.error?.message || e.message);
  }

  // 2. Business Manager reklam hesapları (kişisel bulunamazsa)
  if (adAccounts.length === 0) {
    try {
      const bizR = await axios.get(`${GRAPH()}/me/businesses`, {
        params: { fields: 'id,name', access_token: token },
      });
      const businesses = bizR.data?.data ?? [];
      console.log(`[discover-account] ${businesses.length} Business Manager bulundu`);

      for (const biz of businesses) {
        try {
          const r = await axios.get(`${GRAPH()}/${biz.id}/owned_ad_accounts`, {
            params: {
              fields:       'id,name,account_status,currency,amount_spent',
              access_token: token,
            },
          });
          const acc = r.data?.data ?? [];
          console.log(`[discover-account] Business "${biz.name}": ${acc.length} hesap`);
          adAccounts = adAccounts.concat(acc);
        } catch (e) {
          console.warn(`[discover-account] Business ${biz.id} hatası:`, e.message);
        }
      }
    } catch (e) {
      console.warn('[discover-account] /me/businesses hatası:', e.message);
    }
  }

  if (adAccounts.length === 0) {
    return res.status(404).json({
      error: 'Aktif reklam hesabı bulunamadı. Meta Business Manager\'da reklam hesabı oluşturulduğundan emin olun.',
    });
  }

  // Aktif hesabı seç (account_status === 1 → ACTIVE)
  const active = adAccounts.find(a => Number(a.account_status) === 1) ?? adAccounts[0];

  // Supabase'e kaydet
  await updateConnection(conn.id, { ad_account_id: active.id });
  console.log(`[discover-account] ✅ Aktif hesap kaydedildi: ${active.id} (${active.name})`);

  return res.json({
    success:     true,
    adAccount: {
      id:       active.id,
      name:     active.name,
      status:   active.account_status,
      currency: active.currency,
    },
    allAccounts: adAccounts.map(a => ({
      id:       a.id,
      name:     a.name,
      status:   a.account_status,
      currency: a.currency,
    })),
  });
}));

// ─────────────────────────────────────────────────────────────────────────────
// POST /ads/create
// Meta Marketing API v21.0 — 5 adımda gerçek reklam oluştur
//
// Body (application/json):
//   campaignName    string   Kampanya adı
//   dailyBudget     number   Günlük bütçe (TRY)
//   adText          string   Reklam ana metni
//   headline        string?  Başlık
//   imageUrl        string?  Görsel URL (harici)
//   destinationUrl  string?  Hedef link
//   objective       string?  OUTCOME_TRAFFIC | OUTCOME_AWARENESS | OUTCOME_ENGAGEMENT
//   ageMin          number?  Minimum yaş (varsayılan: 18)
//   ageMax          number?  Maksimum yaş (varsayılan: 65)
//   countries       string[] Ülke kodları (varsayılan: ['TR'])
// ─────────────────────────────────────────────────────────────────────────────
router.post('/create', asyncHandler(async (req, res) => {
  const {
    campaignName,
    dailyBudget,
    adText,
    headline        = '',
    imageUrl        = '',
    destinationUrl  = 'https://www.facebook.com',
    objective       = 'OUTCOME_TRAFFIC',
    ageMin          = 18,
    ageMax          = 65,
    countries       = ['TR'],
  } = req.body ?? {};

  // ── Girdi doğrulama ───────────────────────────────────────────────────────
  if (!campaignName?.trim()) return res.status(400).json({ error: 'campaignName zorunludur.' });
  if (!dailyBudget || isNaN(Number(dailyBudget)) || Number(dailyBudget) <= 0)
    return res.status(400).json({ error: 'dailyBudget pozitif bir sayı olmalıdır.' });
  if (!adText?.trim()) return res.status(400).json({ error: 'adText zorunludur.' });

  // ── Bağlantı bilgisi ──────────────────────────────────────────────────────
  const conn        = await getConnection();
  const token       = conn.long_lived_token;
  const adAccountId = conn.ad_account_id;
  const pageId      = conn.page_id;

  if (!adAccountId) {
    return res.status(400).json({
      error: 'Reklam hesabı (Ad Account) tanımlı değil. Önce "Hesabı Keşfet" butonuna basın.',
    });
  }
  if (!pageId) {
    return res.status(400).json({
      error: 'Facebook sayfası bağlı değil. Entegrasyonlar sayfasından Meta hesabınızı (sayfayla birlikte) yeniden bağlayın.',
    });
  }

  const result = { campaignId: null, adSetId: null, creativeId: null, adId: null };

  // Meta API kuruş cinsinden bütçe ister (TRY × 100)
  const dailyBudgetCents = Math.round(Number(dailyBudget) * 100);

  // ── §1 Campaign ───────────────────────────────────────────────────────────
  console.log('[AdCreate] §1 Kampanya oluşturuluyor...');
  const campaignRes = await axios.post(
    `${GRAPH()}/${adAccountId}/campaigns`,
    null,
    {
      params: {
        name:                   campaignName.trim(),
        objective,
        status:                 'PAUSED',
        special_ad_categories:  JSON.stringify([]),
        access_token:           token,
      },
    }
  );
  result.campaignId = campaignRes.data.id;
  console.log(`[AdCreate] §1 ✅ Campaign: ${result.campaignId}`);

  // ── §2 Ad Set ─────────────────────────────────────────────────────────────
  console.log('[AdCreate] §2 Ad Set oluşturuluyor...');
  const optimizationGoal = {
    OUTCOME_TRAFFIC:    'LINK_CLICKS',
    OUTCOME_AWARENESS:  'REACH',
    OUTCOME_ENGAGEMENT: 'POST_ENGAGEMENT',
  }[objective] ?? 'LINK_CLICKS';

  const targeting = {
    geo_locations: { countries: Array.isArray(countries) ? countries : [countries] },
    age_min: Number(ageMin),
    age_max: Number(ageMax),
  };

  const adSetRes = await axios.post(
    `${GRAPH()}/${adAccountId}/adsets`,
    null,
    {
      params: {
        name:              `${campaignName.trim()} — Ad Set`,
        campaign_id:       result.campaignId,
        daily_budget:      dailyBudgetCents,
        billing_event:     'IMPRESSIONS',
        optimization_goal: optimizationGoal,
        targeting:         JSON.stringify(targeting),
        status:            'PAUSED',
        access_token:      token,
      },
    }
  );
  result.adSetId = adSetRes.data.id;
  console.log(`[AdCreate] §2 ✅ Ad Set: ${result.adSetId}`);

  // ── §3 Görsel yükle (opsiyonel) ───────────────────────────────────────────
  let imageHash = null;
  if (imageUrl?.trim()) {
    console.log('[AdCreate] §3 Görsel yükleniyor...');
    try {
      const imgRes = await axios.post(
        `${GRAPH()}/${adAccountId}/adimages`,
        null,
        { params: { url: imageUrl.trim(), access_token: token } }
      );
      const images = imgRes.data?.images ?? {};
      const first  = Object.values(images)[0];
      imageHash    = first?.hash ?? null;
      console.log(`[AdCreate] §3 ✅ Görsel hash: ${imageHash}`);
    } catch (imgErr) {
      console.warn('[AdCreate] §3 ⚠ Görsel yükleme başarısız (atlanıyor):',
        imgErr.response?.data?.error?.message || imgErr.message);
    }
  }

  // ── §4 Ad Creative ────────────────────────────────────────────────────────
  console.log('[AdCreate] §4 Ad Creative oluşturuluyor...');
  const linkData = {
    message:         adText.trim(),
    link:            destinationUrl.trim() || 'https://www.facebook.com',
    call_to_action:  { type: 'LEARN_MORE' },
  };
  if (headline?.trim())  linkData.name        = headline.trim();
  if (imageHash)         linkData.image_hash  = imageHash;

  const objectStorySpec = { page_id: pageId, link_data: linkData };

  const creativeRes = await axios.post(
    `${GRAPH()}/${adAccountId}/adcreatives`,
    null,
    {
      params: {
        name:               `${campaignName.trim()} — Creative`,
        object_story_spec:  JSON.stringify(objectStorySpec),
        access_token:       token,
      },
    }
  );
  result.creativeId = creativeRes.data.id;
  console.log(`[AdCreate] §4 ✅ Creative: ${result.creativeId}`);

  // ── §5 Ad ─────────────────────────────────────────────────────────────────
  console.log('[AdCreate] §5 Reklam oluşturuluyor...');
  const adRes = await axios.post(
    `${GRAPH()}/${adAccountId}/ads`,
    null,
    {
      params: {
        name:         `${campaignName.trim()} — Ad`,
        adset_id:     result.adSetId,
        creative:     JSON.stringify({ creative_id: result.creativeId }),
        status:       'PAUSED',
        access_token: token,
      },
    }
  );
  result.adId = adRes.data.id;

  console.log('═══════════════════════════════════════════════════');
  console.log('[AdCreate] ✅ TÜM ADIMLAR TAMAMLANDI');
  console.log(`  Campaign ID  : ${result.campaignId}`);
  console.log(`  Ad Set ID    : ${result.adSetId}`);
  console.log(`  Creative ID  : ${result.creativeId}`);
  console.log(`  Ad ID        : ${result.adId}`);
  console.log('═══════════════════════════════════════════════════');

  return res.status(201).json({
    success: true,
    message: 'Reklam başarıyla oluşturuldu. Durum: PAUSED — Meta Ads Manager\'dan aktif edebilirsiniz.',
    ...result,
  });
}));

module.exports = router;
