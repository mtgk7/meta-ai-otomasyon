/**
 * financeService.js  (src/services/financeService.js)
 *
 * Supabase üzerindeki `finances` tablosuyla iletişimi yöneten servis katmanı.
 *
 * Tasarım kararları:
 *  - Girdi doğrulama  : Tam doğrulama rota katmanında yapılır (validators.js veya inline).
 *                       Servis yalnızca son savunma hattı olarak temel varlık kontrolü yapar.
 *  - Hata yönetimi    : Supabase hataları doğrudan fırlatılır (throw); yakalama rota
 *                       katmanının asyncHandler → globalErrorHandler sorumluluğundadır.
 *  - Sıralama         : created_at DESC — en yeni kayıt listenin başında gelir.
 */

const supabase = require('../utils/supabaseClient');

// ─── Tablo adı sabiti ─────────────────────────────────────────────────────────

const TABLE = 'finances';

// ─────────────────────────────────────────────────────────────────────────────
// addFinanceRecord
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Yeni bir finans kaydı ekler.
 *
 * Tam format ve uzunluk doğrulaması rota katmanında yapılır.
 * Servis yalnızca zorunlu alanların varlığını kontrol eder.
 *
 * @param {string}      type        - Kayıt türü (örn. "gelir", "gider")
 * @param {number}      amount      - Tutar
 * @param {string}      [description] - İsteğe bağlı açıklama
 * @returns {Promise<object>}       - Eklenen satır
 * @throws {Error}                  - Eksik alan veya Supabase hatası
 */
async function addFinanceRecord(type, amount, description) {
  // ── Son savunma hattı: temel varlık kontrolü ─────────────────────────────
  if (!type || !amount) {
    throw new Error('type ve amount zorunludur.');
  }

  const { data, error } = await supabase
    .from(TABLE)
    .insert({
      type,
      amount,
      ...(description !== undefined && { description }),
    })
    .select()
    .single();

  if (error) throw error;

  return data;
}

// ─────────────────────────────────────────────────────────────────────────────
// getFinanceRecords
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Tüm finans kayıtlarını created_at alanına göre azalan sırada döndürür.
 *
 * @returns {Promise<object[]>}  - Kayıt dizisi (en yeni önce)
 * @throws {Error}               - Supabase hatası
 */
async function getFinanceRecords() {
  const { data, error } = await supabase
    .from(TABLE)
    .select('*')
    .order('created_at', { ascending: false });

  if (error) throw error;

  return data;
}

// ─────────────────────────────────────────────────────────────────────────────
// getFinanceDashboard   (Simüle edilmiş finansal analitik verisi)
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Reklam harcamaları, haftalık/aylık bütçe dağılımı ve ROAS verilerini
 * simüle ederek döndürür.
 *
 * Gerçek uygulamada bu veriler Meta Insights API + Supabase aggregation
 * sorgularından elde edilir. Mock modda sabitleri kullanır.
 *
 * @returns {object} Finansal dashboard verisi
 */
function getFinanceDashboard() {

  // ── Aylık harcama ve bütçe (son 6 ay, TL) ───────────────────────────────────
  const monthlySpend = [
    { month: 'Ara\'25', spend: 12480, budget: 15000, roas: 3.2,  revenue: 39936  },
    { month: 'Oca\'26', spend: 18750, budget: 20000, roas: 2.85, revenue: 53438  },
    { month: 'Şub\'26', spend: 14200, budget: 18000, roas: 3.55, revenue: 50410  },
    { month: 'Mar\'26', spend: 22100, budget: 25000, roas: 4.10, revenue: 90610  },
    { month: 'Nis\'26', spend: 19840, budget: 22000, roas: 3.75, revenue: 74400  },
    { month: 'May\'26', spend: 8421,  budget: 25000, roas: 3.90, revenue: 32842  },
  ];

  // ── Haftalık harcama ve performans (son 4 hafta) ─────────────────────────────
  const weeklySpend = [
    { week: 'H1',  spend: 2105, clicks: 845,  impressions: 28200,  conversions: 32, ctr: 3.00 },
    { week: 'H2',  spend: 2840, clicks: 1120, impressions: 35800,  conversions: 47, ctr: 3.13 },
    { week: 'H3',  spend: 1986, clicks: 792,  impressions: 26100,  conversions: 29, ctr: 3.03 },
    { week: 'H4',  spend: 1490, clicks: 612,  impressions: 21400,  conversions: 22, ctr: 2.86 },
  ];

  // ── Kampanya bütçe dağılımı (TL) ────────────────────────────────────────────
  const campaignBudgets = [
    { name: 'Dönüşüm Retargeting',    spend: 4312, objective: 'CONVERSIONS',     roas: 5.21, color: '#6366f1' },
    { name: 'Yaz Sezonu İndirimleri', spend: 1823, objective: 'CONVERSIONS',     roas: 4.10, color: '#8b5cf6' },
    { name: 'Video Görüntüleme',       spend: 768,  objective: 'VIDEO_VIEWS',     roas: 2.40, color: '#a78bfa' },
    { name: 'Marka Bilinirliği Q2',    spend: 975,  objective: 'BRAND_AWARENESS', roas: 1.85, color: '#c4b5fd' },
    { name: 'App Install Kampanyası',  spend: 543,  objective: 'APP_INSTALLS',    roas: 2.15, color: '#ddd6fe' },
  ];

  const totalSpend = campaignBudgets.reduce((s, c) => s + c.spend, 0);

  // Yüzde hesapla
  campaignBudgets.forEach((c) => {
    c.percentage = Math.round((c.spend / totalSpend) * 1000) / 10;
  });

  // ── Hedef türüne göre ROAS ───────────────────────────────────────────────────
  const roasByObjective = [
    { label: 'Dönüşüm (CONVERSIONS)',     roas: 4.21, color: '#34d399' },
    { label: 'Video Görüntüleme',          roas: 2.40, color: '#60a5fa' },
    { label: 'Uygulama Yükleme',           roas: 2.15, color: '#f59e0b' },
    { label: 'Marka Bilinirliği',          roas: 1.85, color: '#f87171' },
  ];

  // ── Genel KPI özeti ──────────────────────────────────────────────────────────
  const kpis = {
    totalSpendTL:      totalSpend,
    totalRevenueTL:    Math.round(totalSpend * 3.62),
    avgRoas:           3.62,
    roasTrend:         +0.18,   // önceki aya göre fark
    totalClicks:       21018,
    totalImpressions:  600200,
    avgCtr:            3.50,
    ctrTrend:          +0.23,
    totalConversions:  130,
    conversionRate:    0.62,    // %
  };

  return {
    kpis,
    monthlySpend,
    weeklySpend,
    campaignBudgets,
    roasByObjective,
    generatedAt: new Date().toISOString(),
  };
}

module.exports = { addFinanceRecord, getFinanceRecords, getFinanceDashboard };
