/**
 * api.js  (src/services/api.js)
 *
 * Backend rotalarına istek atan merkezi API istemcisi.
 *
 * Kurallar:
 *  - Tüm string girdiler servise gönderilmeden önce .trim() uygulanır.
 *  - Base URL, next.config.js rewrites üzerinden /api prefix'iyle proxy'lenir
 *    (geliştirme: http://localhost:3000, production: NEXT_PUBLIC_API_URL).
 *  - Hata yönetimi çağıran bileşene bırakılır; bu dosya hataları yakalamaz.
 */

import axios from 'axios';

// ─── Axios instance ───────────────────────────────────────────────────────────

const api = axios.create({
  // next.config.js rewrites → /api/* → http://localhost:3000/*
  baseURL: '/api',
  headers: { 'Content-Type': 'application/json' },
  timeout: 30_000, // Anthropic API uzun sürebilir
});

// ─── AI Strateji ─────────────────────────────────────────────────────────────

/**
 * Claude ile reklam stratejisi üretir.
 *
 * @param {{ industry: string, targetAudience: string, productDetails: string }} params
 * @returns {Promise<{ success: boolean, strategy: object }>}
 */
export async function generateStrategy({ industry, targetAudience, productDetails }) {
  const { data } = await api.post('/ai/generate-strategy', {
    industry:       industry.trim(),
    targetAudience: targetAudience.trim(),
    productDetails: productDetails.trim(),
  });
  return data;
}

// ─── AI Kampanya Analizi ──────────────────────────────────────────────────────

/**
 * Kampanya listesini Claude ile analiz eder; bütçe optimizasyon tavsiyeleri döner.
 *
 * @param {Array<object>} campaigns - listCampaigns()'den gelen kampanya dizisi
 * @returns {Promise<{
 *   success: boolean,
 *   analysis: {
 *     summary: string,
 *     topPerformer: string,
 *     totalSpentTL: number,
 *     recommendations: Array<{
 *       campaignId: string,
 *       campaignName: string,
 *       priority: 'high'|'medium'|'low',
 *       action: string,
 *       title: string,
 *       insight: string,
 *       suggestedBudgetChange: string|null
 *     }>,
 *     generatedAt: string,
 *     campaignCount: number
 *   }
 * }>}
 */
export async function analyzeCampaigns(campaigns) {
  const { data } = await api.post('/ai/analyze-campaigns', { campaigns });
  return data;
}

// ─── Meta Bağlantı Bilgisi ────────────────────────────────────────────────────

/**
 * Supabase'de kayıtlı Meta bağlantı bilgisini döner.
 *
 * @returns {Promise<{ connected: boolean, ad_account_id?: string, instagram_account_id?: string, page_name?: string, expires_at?: string }>}
 */
export async function getMetaConnection() {
  const { data } = await api.get('/auth/connection');
  return data;
}

/**
 * Ad Account ID'yi manuel olarak günceller.
 * @param {string} adAccountId  — "act_XXXXXXXX" veya sadece sayısal
 */
export async function updateAdAccountId(adAccountId) {
  const { data } = await api.patch('/auth/connection', { ad_account_id: adAccountId.trim() });
  return data;
}

// ─── Meta Kampanyaları ────────────────────────────────────────────────────────

/**
 * Bir reklam hesabının kampanyalarını listeler.
 *
 * @param {string} adAccountId  - "act_xxxxx" veya sayısal ID
 * @param {'ACTIVE'|'PAUSED'|'ALL'} [statusFilter='ALL']
 * @returns {Promise<{ data: object[] }>}
 */
export async function listCampaigns(adAccountId, statusFilter = 'ALL') {
  const { data } = await api.get(`/campaigns/account/${adAccountId.trim()}`, {
    params: { status: statusFilter },
  });
  return data;
}

/**
 * Tek bir kampanyanın bilgilerini getirir.
 *
 * @param {string} campaignId
 * @returns {Promise<object>}
 */
export async function getCampaign(campaignId) {
  const { data } = await api.get(`/campaigns/${campaignId.trim()}`);
  return data;
}

/**
 * Kampanya durumunu günceller (ACTIVE veya PAUSED).
 *
 * @param {string}            campaignId
 * @param {'ACTIVE'|'PAUSED'} status
 * @returns {Promise<{ success: boolean, campaignId: string, status: string, message: string }>}
 */
export async function updateCampaignStatus(campaignId, status) {
  const { data } = await api.patch(`/campaigns/${campaignId.trim()}/status`, {
    status: status.trim().toUpperCase(),
  });
  return data;
}

/**
 * Kampanyayı başlatır (ACTIVE).
 *
 * @param {string} campaignId
 */
export async function resumeCampaign(campaignId) {
  const { data } = await api.post(`/campaigns/${campaignId.trim()}/resume`);
  return data;
}

/**
 * Kampanyayı duraklatır (PAUSED).
 *
 * @param {string} campaignId
 */
export async function pauseCampaign(campaignId) {
  const { data } = await api.post(`/campaigns/${campaignId.trim()}/pause`);
  return data;
}

// ─── Finans Kayıtları ─────────────────────────────────────────────────────────

/**
 * Yeni bir finans kaydı ekler.
 *
 * @param {{ type: string, amount: number, description?: string }} params
 * @returns {Promise<{ success: boolean, record: object }>}
 */
export async function addFinanceRecord({ type, amount, description }) {
  const payload = {
    type:   type.trim().toUpperCase(),
    amount: Number(amount),
    ...(description && { description: description.trim() }),
  };
  const { data } = await api.post('/finance', payload);
  return data;
}

/**
 * Tüm finans kayıtlarını getirir (en yeni önce).
 *
 * @returns {Promise<{ success: boolean, records: object[] }>}
 */
export async function getFinanceRecords() {
  const { data } = await api.get('/finance');
  return data;
}

/**
 * Finansal dashboard verilerini getirir.
 * KPI'lar, aylık/haftalık harcama, kampanya dağılımı ve ROAS metrikleri içerir.
 *
 * @returns {Promise<{ success: boolean, data: object }>}
 */
export async function getFinanceDashboard() {
  const { data } = await api.get('/finance/dashboard');
  return data;
}

// ─── Reklam Oluşturma ─────────────────────────────────────────────────────────

/**
 * Bağlı Meta hesabının aktif reklam hesabını otomatik bulur ve Supabase'e kaydeder.
 *
 * @returns {Promise<{ success: boolean, adAccount: { id: string, name: string, status: number, currency: string }, allAccounts: object[] }>}
 */
export async function discoverAdAccount() {
  const { data } = await api.get('/ads/discover-account');
  return data;
}

/**
 * Meta Marketing API v21.0 üzerinden gerçek reklam oluşturur.
 * Campaign → Ad Set → (Ad Image) → Ad Creative → Ad akışını sırasıyla çalıştırır.
 * Tüm öğeler PAUSED durumda oluşturulur.
 *
 * @param {{
 *   campaignName:   string,
 *   dailyBudget:    number,
 *   adText:         string,
 *   headline?:      string,
 *   imageUrl?:      string,
 *   destinationUrl?: string,
 *   objective?:     'OUTCOME_TRAFFIC' | 'OUTCOME_AWARENESS' | 'OUTCOME_ENGAGEMENT',
 *   ageMin?:        number,
 *   ageMax?:        number,
 *   countries?:     string[]
 * }} params
 * @returns {Promise<{ success: boolean, campaignId: string, adSetId: string, creativeId: string, adId: string, message: string }>}
 */
export async function createAd(params) {
  const { data } = await api.post('/ads/create', {
    campaignName:  params.campaignName?.trim(),
    dailyBudget:   Number(params.dailyBudget),
    adText:        params.adText?.trim(),
    headline:      params.headline?.trim()      ?? '',
    imageUrl:      params.imageUrl?.trim()      ?? '',
    destinationUrl: params.destinationUrl?.trim() ?? '',
    objective:     params.objective             ?? 'OUTCOME_TRAFFIC',
    ageMin:        Number(params.ageMin ?? 18),
    ageMax:        Number(params.ageMax ?? 65),
    countries:     params.countries             ?? ['TR'],
  });
  return data;
}
