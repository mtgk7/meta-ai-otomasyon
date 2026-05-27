/**
 * aiService.js  (src/services/aiService.js)
 *
 * Anthropic Claude API ile iletişimi yöneten servis katmanı.
 *
 * Tasarım kararları:
 *  - Girdi doğrulama  : validators.js → assertValidStrategyParams (tek kaynak)
 *  - Model            : claude-sonnet-4-6
 *  - Temperature      : 0.3 — kararlı JSON yapısı ve tutarlı bütçe tahmini için
 *  - Prompt caching   : SYSTEM_PROMPT statik olduğu için cache_control: ephemeral
 *                       → tekrar eden isteklerde yaklaşık %80 token tasarrufu
 *  - Hata akışı       : Anthropic typed error → anlamlı Error → asyncHandler → globalErrorHandler
 */

const Anthropic = require('@anthropic-ai/sdk');
const { config } = require('../config');

// ─── Anthropic Client ─────────────────────────────────────────────────────────

const anthropic = new Anthropic.Anthropic({
  apiKey: config.anthropic.apiKey,
});

// ─── Sabitler ────────────────────────────────────────────────────────────────

const MODEL       = 'claude-sonnet-4-6';
const MAX_TOKENS  = 1500;
const TEMPERATURE = 0.3; // Yapısal kararlılık ve tutarlı format için düşük sıcaklık

/**
 * Sistem promptu — CTR odaklı Meta reklam stratejisti rolü.
 *
 * Few-shot JSON örneği içerir; bu sayede model istenen formatı
 * doğrudan örnekten öğrenir, ek açıklama gerektirmez.
 *
 * cache_control: ephemeral uygulanır → her request'te prompt yeniden
 * tokenize edilmez; Anthropic tarafı %80'e varan maliyet indirimi sağlar.
 */
const SYSTEM_PROMPT = `Sen bir yapay zekâ reklam ajansı uzmanısın. Kullanıcının verdiği bilgilere göre Instagram ve Facebook'ta en yüksek dönüşümü (CTR) alacak reklam stratejileri üretirsin.
Cevaplarını sadece ve sadece aşağıdaki JSON formatında vermeli, JSON dışında hiçbir açıklama metni veya markdown işareti eklememelisin:

{
  "visualConcept": "Görsel/video konsept açıklaması, çekim senaryosu ve dikkat çekmesi gereken estetik detaylar.",
  "adCopy": "Sosyal medyada kaydırmayı durduracak, kancası (hook) ve net harekete geçirici mesajı (CTA) olan reklam metni.",
  "hashtags": ["trendetiket1", "trendetiket2", "reklametiketi"],
  "suggestedDailyBudget": 250
}`;

// ─── Public Servis Fonksiyonu ─────────────────────────────────────────────────

/**
 * Verilen parametrelere göre Meta reklamı için AI destekli strateji üretir.
 *
 * Girdi doğrulaması validators.js → assertValidStrategyParams tarafından
 * yapılır; geçersiz parametreler API'ye ulaşmadan ValidationError fırlatır.
 *
 * @param {string} industry        - Sektör (örn. "e-ticaret", "restoran", "fitness")
 * @param {string} targetAudience  - Hedef kitle tanımı
 * @param {string} productDetails  - Ürün / hizmet detayları
 * @returns {Promise<{
 *   visualConcept:        string,
 *   adCopy:               string,
 *   hashtags:             string[],
 *   suggestedDailyBudget: number
 * }>}
 * @throws {ValidationError}  — Geçersiz girdi (validators.js)
 * @throws {Error}            — Anthropic API hatası veya geçersiz JSON
 */
const generateAdStrategy = async (industry, targetAudience, productDetails) => {

  // ── §1 Temel varlık kontrolü — tam doğrulama rota katmanında yapıldı ────
  if (!industry || !targetAudience || !productDetails) {
    throw new Error('industry, targetAudience ve productDetails zorunludur.');
  }

  // ── §2 Kullanıcı mesajını oluştur ────────────────────────────────────────
  const userContent = `Sektör: ${industry.trim()}
Hedef Kitle: ${targetAudience.trim()}
Ürün/Hizmet Detayları: ${productDetails.trim()}`;

  try {

    // ── §3 Claude API çağrısı ──────────────────────────────────────────────
    const response = await anthropic.messages.create({
      model:      MODEL,
      max_tokens: MAX_TOKENS,
      temperature: TEMPERATURE,
      system: [
        {
          type: 'text',
          text: SYSTEM_PROMPT,
          cache_control: { type: 'ephemeral' }, // ← prompt caching
        },
      ],
      messages: [
        {
          role:    'user',
          content: userContent,
        },
      ],
    });

    // ── §4 Yanıtı ayrıştır ────────────────────────────────────────────────
    // Model sistem promptuna uymayıp markdown eklediyse temizle
    const rawContent = response.content[0].text
      .trim()
      .replace(/^```json\s*/i, '')
      .replace(/```\s*$/,      '');

    return JSON.parse(rawContent);

  } catch (err) {

    // ── §5 Hata dönüşümü ──────────────────────────────────────────────────

    // JSON.parse başarısız → model talimatı ihlal etti
    if (err instanceof SyntaxError) {
      throw new Error(
        'AI servisinden geçersiz JSON formatı döndü: ' + err.message
      );
    }

    // Token / API key hataları → kullanıcı dostu mesaj
    if (err instanceof Anthropic.AuthenticationError) {
      throw new Error(
        'ANTHROPIC_API_KEY geçersiz veya tanımlı değil. ' +
        'Lütfen https://console.anthropic.com/settings/keys adresinden ' +
        'API anahtarınızı alarak .env dosyanızı güncelleyin.'
      );
    }

    if (err instanceof Anthropic.RateLimitError) {
      throw new Error(
        'Anthropic API istek limiti aşıldı. Lütfen birkaç dakika bekleyip tekrar deneyin.'
      );
    }

    if (err instanceof Anthropic.APIError) {
      throw new Error(
        `Anthropic API hatası (HTTP ${err.status}): ${err.message}`
      );
    }

    // ValidationError ve beklenmeyen hatalar — olduğu gibi ilet
    throw err;
  }
};

// ─── Kampanya Analiz Sistem Promptu ───────────────────────────────────────────

/**
 * Kampanya bütçe optimizasyonu için sistem promptu.
 * Sabit kaldığı için prompt caching ile tokenize maliyeti düşürülür.
 */
const ANALYSIS_SYSTEM_PROMPT = `Sen kıdemli bir Meta Ads performans analistisin. Sana verilen reklam kampanyası verilerini (CTR, CPC, harcama, gösterim, tıklama) inceleyerek bütçe optimizasyonu için Türkçe profesyonel tavsiyeler üretirsin.

Analiz kuralların:
- CTR > %4  → Yüksek performans, bütçe artışı önerilebilir
- CTR %2–4  → Orta performans, hedefleme iyileştirmesi önerilebilir
- CTR < %2  → Düşük performans, durdurma veya yeniden yapılandırma öner
- CPC düşük + CTR yüksek → En verimli kampanya (top performer)
- Harcama yüksek + CTR düşük → Bütçe israfı, dikkat çek
- PAUSED kampanya → Neden durdurulduğunu analiz et, yeniden başlatma öner ya da kapat

Cevabını sadece ve sadece aşağıdaki JSON formatında ver, JSON dışında hiçbir açıklama veya markdown ekleme:

{
  "summary": "Tüm kampanyaları değerlendiren 2-3 cümlelik genel özet.",
  "topPerformer": "En iyi performanslı kampanyanın adı",
  "totalSpentTL": 0,
  "recommendations": [
    {
      "campaignId": "kampanya_id",
      "campaignName": "Kampanya Adı",
      "priority": "high",
      "action": "increase_budget",
      "title": "Kısa başlık (max 8 kelime)",
      "insight": "Veri odaklı, profesyonel Türkçe açıklama. Somut metrik değerlerini kullan.",
      "suggestedBudgetChange": "+20%"
    }
  ]
}

priority değerleri: "high" | "medium" | "low"
action değerleri: "increase_budget" | "decrease_budget" | "pause" | "resume" | "optimize" | "keep"
suggestedBudgetChange: "+20%" | "-15%" | "Durdur" | null`;

// ─── Kampanya Analiz Fonksiyonu ───────────────────────────────────────────────

/**
 * Kampanya listesini Claude ile analiz eder; bütçe optimizasyonu tavsiyeleri üretir.
 *
 * @param {Array<{
 *   id: string,
 *   name: string,
 *   status: string,
 *   objective: string,
 *   daily_budget: string,
 *   amount_spent: string,
 *   impressions: string,
 *   clicks: string,
 *   ctr: string,
 *   cpc: string
 * }>} campaigns - Kampanya verisi dizisi (mockMetaService veya gerçek Meta API)
 *
 * @returns {Promise<{
 *   summary: string,
 *   topPerformer: string,
 *   totalSpentTL: number,
 *   recommendations: Array<{
 *     campaignId: string,
 *     campaignName: string,
 *     priority: 'high'|'medium'|'low',
 *     action: string,
 *     title: string,
 *     insight: string,
 *     suggestedBudgetChange: string|null
 *   }>
 * }>}
 * @throws {Error} — Anthropic API hatası veya geçersiz JSON
 */
const analyzeCampaigns = async (campaigns) => {

  if (!Array.isArray(campaigns) || campaigns.length === 0) {
    throw new Error('Analiz için en az bir kampanya verisi gereklidir.');
  }

  // ── §1 Kampanya verisini okunabilir metin tablosuna dönüştür ────────────────
  const campaignTable = campaigns.map((c, i) => {
    const dailyBudgetTL  = (Number(c.daily_budget)  / 100).toFixed(2);
    const amountSpentTL  = (Number(c.amount_spent)  / 100).toFixed(2);
    const cpcKurus       = Number(c.cpc || 0).toFixed(2);

    return `${i + 1}. Kampanya: "${c.name}"
   - ID: ${c.id}
   - Durum: ${c.status}
   - Hedef: ${c.objective || 'Belirtilmemiş'}
   - Günlük Bütçe: ${dailyBudgetTL} TL
   - Toplam Harcama: ${amountSpentTL} TL
   - Gösterim: ${Number(c.impressions || 0).toLocaleString('tr-TR')}
   - Tıklama: ${Number(c.clicks || 0).toLocaleString('tr-TR')}
   - CTR: %${c.ctr || '0'}
   - CPC: ${cpcKurus} kuruş`;
  }).join('\n\n');

  const userMessage = `Aşağıdaki ${campaigns.length} Meta reklam kampanyasını analiz et ve bütçe optimizasyonu tavsiyeleri üret:\n\n${campaignTable}`;

  try {

    // ── §2 Claude API çağrısı ─────────────────────────────────────────────────
    const response = await anthropic.messages.create({
      model:       MODEL,
      max_tokens:  2000,
      temperature: 0.3,
      system: [
        {
          type:          'text',
          text:          ANALYSIS_SYSTEM_PROMPT,
          cache_control: { type: 'ephemeral' }, // prompt caching
        },
      ],
      messages: [
        { role: 'user', content: userMessage },
      ],
    });

    // ── §3 Yanıtı ayrıştır ────────────────────────────────────────────────────
    const rawContent = response.content[0].text
      .trim()
      .replace(/^```json\s*/i, '')
      .replace(/```\s*$/, '');

    const result = JSON.parse(rawContent);

    // ── §4 Metadata ekle ──────────────────────────────────────────────────────
    result.generatedAt    = new Date().toISOString();
    result.campaignCount  = campaigns.length;

    return result;

  } catch (err) {

    if (err instanceof SyntaxError) {
      throw new Error('Kampanya analizi için AI geçersiz format döndürdü: ' + err.message);
    }
    if (err instanceof Anthropic.AuthenticationError) {
      throw new Error('ANTHROPIC_API_KEY geçersiz. Lütfen .env dosyasını kontrol edin.');
    }
    if (err instanceof Anthropic.RateLimitError) {
      throw new Error('Anthropic API istek limiti aşıldı. Lütfen birkaç dakika bekleyin.');
    }
    if (err instanceof Anthropic.APIError) {
      throw new Error(`Anthropic API hatası (HTTP ${err.status}): ${err.message}`);
    }

    throw err;
  }
};

module.exports = { generateAdStrategy, analyzeCampaigns };
