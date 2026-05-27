/**
 * mockMetaService.js
 *
 * Geliştirme / demo modu için sahte Meta API servisi.
 * Gerçek metaService.js ile birebir aynı arayüzü uygular —
 * route'lar hiçbir değişiklik gerektirmez.
 *
 * Aktifleştirmek için .env dosyasına ekleyin:
 *   META_MOCK_MODE=true
 */

// ─── Sahte kampanya veri havuzu ───────────────────────────────────────────────

const MOCK_CAMPAIGNS = [
  {
    id: '23843100001',
    name: 'Yaz Sezonu İndirimleri',
    status: 'ACTIVE',
    effective_status: 'ACTIVE',
    objective: 'CONVERSIONS',
    daily_budget: '25000',    // kuruş cinsinden (250 TL)
    lifetime_budget: '0',
    amount_spent: '182340',   // 1.823,40 TL
    impressions: '48200',
    clicks: '1930',
    ctr: '4.00',              // %
    cpc: '94.48',             // kuruş
    start_time: '2026-06-01T00:00:00+0000',
    stop_time: '2026-08-31T23:59:59+0000',
  },
  {
    id: '23843100002',
    name: 'Marka Bilinirliği Q2',
    status: 'PAUSED',
    effective_status: 'PAUSED',
    objective: 'BRAND_AWARENESS',
    daily_budget: '15000',
    lifetime_budget: '0',
    amount_spent: '97500',
    impressions: '210000',
    clicks: '3150',
    ctr: '1.50',
    cpc: '30.95',
    start_time: '2026-04-01T00:00:00+0000',
    stop_time: '2026-06-30T23:59:59+0000',
  },
  {
    id: '23843100003',
    name: 'Dönüşüm Retargeting',
    status: 'ACTIVE',
    effective_status: 'ACTIVE',
    objective: 'CONVERSIONS',
    daily_budget: '50000',
    lifetime_budget: '0',
    amount_spent: '431200',
    impressions: '95300',
    clicks: '5718',
    ctr: '5.99',
    cpc: '75.41',
    start_time: '2026-05-01T00:00:00+0000',
    stop_time: null,
  },
  {
    id: '23843100004',
    name: 'Uygulama Yükleme Kampanyası',
    status: 'PAUSED',
    effective_status: 'PAUSED',
    objective: 'APP_INSTALLS',
    daily_budget: '20000',
    lifetime_budget: '0',
    amount_spent: '54300',
    impressions: '31000',
    clicks: '620',
    ctr: '2.00',
    cpc: '87.58',
    start_time: '2026-03-15T00:00:00+0000',
    stop_time: '2026-05-15T23:59:59+0000',
  },
  {
    id: '23843100005',
    name: 'Video Görüntüleme Kampanyası',
    status: 'ACTIVE',
    effective_status: 'ACTIVE',
    objective: 'VIDEO_VIEWS',
    daily_budget: '10000',
    lifetime_budget: '0',
    amount_spent: '76800',
    impressions: '320000',
    clicks: '9600',
    ctr: '3.00',
    cpc: '8.00',
    start_time: '2026-05-10T00:00:00+0000',
    stop_time: null,
  },
];

// Kolay erişim için ID → kampanya haritası
const campaignMap = new Map(MOCK_CAMPAIGNS.map((c) => [c.id, { ...c }]));

// ─── Yardımcı: gecikme simülasyonu (opsiyonel, gerçekçilik için) ──────────────

const delay = (ms = 120) => new Promise((res) => setTimeout(res, ms));

// ─── Public Servis Fonksiyonları (metaService.js ile aynı imza) ──────────────

/**
 * Kampanyanın durumunu sahte olarak günceller.
 * In-memory haritada güncellenir; sunucu yeniden başlatılana kadar kalıcıdır.
 */
async function updateCampaignStatus(campaignId, newStatus) {
  await delay();

  const campaign = campaignMap.get(campaignId);
  if (!campaign) {
    // Bilinmeyen ID için başarı dön (Meta davranışını taklit eder)
    campaignMap.set(campaignId, { id: campaignId, status: newStatus, effective_status: newStatus });
  } else {
    campaign.status = newStatus;
    campaign.effective_status = newStatus;
  }

  console.log(`[MOCK] Kampanya ${campaignId} → ${newStatus}`);
  return { success: true, campaignId, status: newStatus };
}

/**
 * Kampanyayı başlatır (ACTIVE).
 */
async function resumeCampaign(campaignId) {
  return updateCampaignStatus(campaignId, 'ACTIVE');
}

/**
 * Kampanyayı duraklatır (PAUSED).
 */
async function pauseCampaign(campaignId) {
  return updateCampaignStatus(campaignId, 'PAUSED');
}

/**
 * Kampanya detaylarını döner.
 */
async function getCampaign(campaignId) {
  await delay();

  const campaign = campaignMap.get(campaignId);
  if (!campaign) {
    const err = new Error(`Kampanya bulunamadı: ${campaignId}`);
    err.statusCode = 404;
    throw err;
  }

  console.log(`[MOCK] getCampaign → ${campaignId}`);
  return campaign;
}

/**
 * Bir reklam hesabının kampanyalarını listeler.
 * statusFilter: 'ACTIVE' | 'PAUSED' | 'ALL'
 */
async function listCampaigns(adAccountId, statusFilter = 'ALL') {
  await delay();

  let campaigns = [...campaignMap.values()];

  if (statusFilter !== 'ALL') {
    campaigns = campaigns.filter((c) => c.status === statusFilter);
  }

  console.log(`[MOCK] listCampaigns → hesap: ${adAccountId}, filtre: ${statusFilter}, sonuç: ${campaigns.length}`);
  return { data: campaigns };
}

module.exports = {
  resumeCampaign,
  pauseCampaign,
  getCampaign,
  listCampaigns,
  updateCampaignStatus,
};
