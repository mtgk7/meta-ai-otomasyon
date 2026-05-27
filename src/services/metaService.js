/**
 * metaService.js
 *
 * Meta Marketing API ile iletişimi yöneten servis katmanı.
 *
 * Uygulanan kurallar (meta_ai_ads_agent.md §Önemli Teknik Notlar + §6):
 *  1. Access Token : Uzun ömürlü sistem kullanıcı token'ı zorunludur.
 *  2. Kampanya ID  : Yalnızca sayısal campaign_id. "act_xxxxx" reddedilir.
 *  3. Hata yönetimi: Axios response interceptor tüm hataları MetaApiError'a
 *                    dönüştürür — servis fonksiyonlarında try/catch gerekmez.
 */

const axios = require('axios');
const { config } = require('../config');
const { MetaApiError, fromAxiosError } = require('../errors/MetaApiError');
const { ValidationError } = require('../errors/ValidationError');
const { assertValidCampaignId, assertValidAccessToken } = require('../utils/validators');
const supabase = require('../utils/supabaseClient');

/**
 * Supabase'den geçerli Meta token'ını döner.
 * Supabase'de kayıt varsa long_lived_token kullanılır (OAuth ile alınan güncel token).
 * Yoksa config.meta.accessToken'a (META_ACCESS_TOKEN .env) geri düşer.
 */
async function resolveToken() {
  try {
    const { data } = await supabase
      .from('meta_connections')
      .select('long_lived_token')
      .order('updated_at', { ascending: false })
      .limit(1)
      .maybeSingle();
    if (data?.long_lived_token) return data.long_lived_token;
  } catch (_) {
    // Supabase erişilemiyorsa sessizce geç
  }
  return config.meta.accessToken;
}

// ─── Axios instance + Response Interceptor ───────────────────────────────────
//
// Tüm Meta API istekleri bu tek instance'dan geçer.
// Response interceptor, başarısız istekleri otomatik olarak MetaApiError'a
// dönüştürür; böylece servis fonksiyonlarında tekrar eden try/catch blokları
// olmaz (spec §6-B: "fromAxiosError() veya özel bir interceptor ile").

const metaClient = axios.create({
  timeout: 15_000, // 15 sn — Meta API bazen yavaş yanıt verir
  headers: { 'Content-Type': 'application/json' },
});

/**
 * Response interceptor: HTTP 4xx/5xx → MetaApiError
 *
 * Başarılı yanıtlarda (2xx) response olduğu gibi geçer.
 * Hata yanıtlarında fromAxiosError() çağrılarak MetaApiError fırlatılır.
 */
metaClient.interceptors.response.use(
  (response) => response,             // 2xx → direkt geçir
  (axiosError) => {                   // 4xx / 5xx / ağ hatası → dönüştür
    throw fromAxiosError(axiosError);
  }
);

// ─── Temel HTTP yardımcıları ──────────────────────────────────────────────────
// Interceptor sayesinde bu fonksiyonlarda try/catch yoktur.

/**
 * @param {string} path  - API yolu (örn. "/23843xxxxxxxx")
 * @param {object} body  - POST gövdesi
 * @returns {Promise<object>}
 * @throws {MetaApiError}
 */
async function metaPost(path, body) {
  const token = await resolveToken();
  const response = await metaClient.post(
    `${config.meta.baseUrl}${path}`,
    body,
    { params: { access_token: token } }
  );
  return response.data;
}

/**
 * @param {string} path         - API yolu
 * @param {object} [extraParams] - Ek query parametreleri
 * @returns {Promise<object>}
 * @throws {MetaApiError}
 */
async function metaGet(path, extraParams = {}) {
  const token = await resolveToken();
  const response = await metaClient.get(
    `${config.meta.baseUrl}${path}`,
    {
      params: {
        access_token: token,
        ...extraParams,
      },
    }
  );
  return response.data;
}

// ─── Public Servis Fonksiyonları ─────────────────────────────────────────────

/**
 * Kampanyanın durumunu Meta API üzerinden günceller.
 *
 * Önce doğrulama fonksiyonları çalışır (§6-A), hata varsa ValidationError
 * fırlatılır ve API'ye hiç istek atılmaz. Ardından interceptor'lı metaClient
 * isteği atar; Meta hatası oluşursa MetaApiError fırlatılır.
 *
 * @param {string}            campaignId  - Sayısal Meta kampanya ID'si
 * @param {'ACTIVE'|'PAUSED'} newStatus   - Hedef durum
 * @returns {Promise<{ success: boolean, campaignId: string, status: string }>}
 * @throws {ValidationError}  — Geçersiz token veya campaign_id
 * @throws {MetaApiError}     — Meta API hatası
 */
async function updateCampaignStatus(campaignId, newStatus) {
  // ── §6-A: Girdi doğrulama (API'ye gitmeden önce) ─────────────────────────
  assertValidAccessToken(await resolveToken());
  assertValidCampaignId(campaignId);

  // ── Meta API isteği ───────────────────────────────────────────────────────
  const data = await metaPost(`/${campaignId}`, { status: newStatus });

  // ── Başarı kontrolü: Meta { success: true } döner ────────────────────────
  if (data.success !== true) {
    throw new MetaApiError(
      'Meta API beklenen "success: true" yanıtını döndürmedi.',
      -1,
      'UnexpectedResponse',
      null,
      null,
      502
    );
  }

  return { success: true, campaignId, status: newStatus };
}

/**
 * Kampanyayı başlatır (ACTIVE).
 *
 * @param {string} campaignId
 * @returns {Promise<{ success: boolean, campaignId: string, status: 'ACTIVE' }>}
 */
async function resumeCampaign(campaignId) {
  return updateCampaignStatus(campaignId, 'ACTIVE');
}

/**
 * Kampanyayı duraklatır (PAUSED).
 *
 * @param {string} campaignId
 * @returns {Promise<{ success: boolean, campaignId: string, status: 'PAUSED' }>}
 */
async function pauseCampaign(campaignId) {
  return updateCampaignStatus(campaignId, 'PAUSED');
}

/**
 * Kampanya detaylarını getirir.
 *
 * @param {string} campaignId
 * @returns {Promise<object>}
 * @throws {ValidationError | MetaApiError}
 */
async function getCampaign(campaignId) {
  assertValidAccessToken(await resolveToken());
  assertValidCampaignId(campaignId);

  return metaGet(`/${campaignId}`, {
    fields: 'id,name,status,effective_status,objective,daily_budget,lifetime_budget,start_time,stop_time',
  });
}

/**
 * Bir reklam hesabının kampanyalarını listeler.
 *
 * NOT: adAccountId burada "act_xxxxx" formatı KABUL EDİLİR — bu endpoint için
 * doğru kullanım budur. Kampanya yönetimi (pause/resume) ise sayısal ID ister.
 *
 * @param {string} adAccountId     - "act_xxxxx" formatında reklam hesabı ID'si
 * @param {'ACTIVE'|'PAUSED'|'ALL'} [statusFilter='ALL']
 * @returns {Promise<{ data: object[] }>}
 * @throws {ValidationError | MetaApiError}
 */
async function listCampaigns(adAccountId, statusFilter = 'ALL') {
  assertValidAccessToken(await resolveToken());

  if (!adAccountId || typeof adAccountId !== 'string') {
    throw new ValidationError('adAccountId zorunludur.', 'adAccountId');
  }

  const accountId = adAccountId.startsWith('act_')
    ? adAccountId
    : `act_${adAccountId}`;

  const params = {
    fields: 'id,name,status,effective_status,objective,daily_budget',
  };

  if (statusFilter !== 'ALL') {
    params.effective_status = JSON.stringify([statusFilter]);
  }

  return metaGet(`/${accountId}/campaigns`, params);
}

module.exports = {
  resumeCampaign,
  pauseCampaign,
  getCampaign,
  listCampaigns,
  updateCampaignStatus,
};
