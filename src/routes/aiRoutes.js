/**
 * aiRoutes.js  (src/routes/aiRoutes.js)
 *
 * Claude AI destekli reklam stratejisi üretme endpoint'leri.
 *
 * Hata Akışı:
 *
 *   POST /ai/generate-strategy
 *         │
 *         ▼
 *   assertValidStrategyParams()   ← validators.js §B
 *     ├─ Eksik / boş alan        → ValidationError → HTTP 400
 *     └─ Uzunluk ihlali          → ValidationError → HTTP 400
 *         │ (geçti)
 *         ▼
 *   aiService.generateAdStrategy()
 *     ├─ Anthropic Auth hatası   → Error → HTTP 500
 *     ├─ Anthropic RateLimit     → Error → HTTP 500
 *     ├─ Geçersiz JSON dönüşü    → Error → HTTP 500
 *     └─ Başarı                  → { success: true, strategy: {...} } → HTTP 200
 *         │
 *         ▼ (herhangi bir throw)
 *   asyncHandler → next(err) → globalErrorHandler (middlewares/errorHandler.js)
 */

const { Router } = require('express');
const { generateAdStrategy, analyzeCampaigns } = require('../services/aiService');
const { assertValidStrategyParams }            = require('../utils/validators');

const router = Router();

// ─── asyncHandler ─────────────────────────────────────────────────────────────

/**
 * Async route sarmalayıcısı.
 * Fırlatılan her hatayı try/catch olmadan next(err) ile yakalar;
 * globalErrorHandler devralır.
 *
 * @param {Function} fn
 * @returns {Function}
 */
const asyncHandler = (fn) => (req, res, next) =>
  Promise.resolve(fn(req, res, next)).catch(next);

// ─────────────────────────────────────────────────────────────────────────────
// POST /ai/generate-strategy
//
// Body (application/json):
//   {
//     "industry":       "e-ticaret",
//     "targetAudience": "25-40 yaş arası kadınlar, orta-üst gelir",
//     "productDetails": "El yapımı organik cilt bakım serisi..."
//   }
//
// 200 OK:
//   {
//     "success": true,
//     "strategy": {
//       "visualConcept":        "...",
//       "adCopy":               "...",
//       "hashtags":             ["#organik", ...],
//       "suggestedDailyBudget": 250
//     }
//   }
//
// 400 Bad Request  — Eksik veya kısa alan (ValidationError)
// 500 Server Error — Anthropic API hatası veya beklenmeyen durum
// ─────────────────────────────────────────────────────────────────────────────
router.post(
  '/generate-strategy',
  asyncHandler(async (req, res) => {

    const raw = req.body ?? {};

    // ── §1 Önce trim — validators boş-string sınırını trimlenmiş değer üzerinden kontrol eder
    const industry       = (raw.industry       ?? '').trim();
    const targetAudience = (raw.targetAudience ?? '').trim();
    const productDetails = (raw.productDetails ?? '').trim();

    // ── §2 validators.js süzgeci — trimlenmiş değerler üzerinde çalışır ─────
    // ValidationError fırlatılırsa asyncHandler → next(err) → globalErrorHandler
    // HTTP 400 + { error, field, message } döner — API'ye hiç istek atılmaz.
    assertValidStrategyParams(industry, targetAudience, productDetails);

    // ── §3 AI servis çağrısı — girdiler zaten temiz ve doğrulanmış ──────────
    const strategy = await generateAdStrategy(
      industry,
      targetAudience,
      productDetails
    );

    // ── §3 Başarılı yanıt ────────────────────────────────────────────────────
    res.status(200).json({
      success: true,
      strategy,
    });
  })
);

// ─────────────────────────────────────────────────────────────────────────────
// POST /ai/analyze-campaigns
//
// Body (application/json):
//   { "campaigns": [ { id, name, status, daily_budget, amount_spent,
//                      impressions, clicks, ctr, cpc, objective }, ... ] }
//
// 200 OK:
//   {
//     "success": true,
//     "analysis": {
//       "summary": "...",
//       "topPerformer": "Kampanya Adı",
//       "totalSpentTL": 8421.40,
//       "recommendations": [ { campaignId, campaignName, priority, action,
//                               title, insight, suggestedBudgetChange }, ... ],
//       "generatedAt": "2026-05-25T...",
//       "campaignCount": 5
//     }
//   }
//
// 400 Bad Request  — campaigns dizisi eksik veya boş
// 500 Server Error — Anthropic API hatası
// ─────────────────────────────────────────────────────────────────────────────
router.post(
  '/analyze-campaigns',
  asyncHandler(async (req, res) => {

    const { campaigns } = req.body ?? {};

    if (!Array.isArray(campaigns) || campaigns.length === 0) {
      return res.status(400).json({
        error:   'ValidationError',
        field:   'campaigns',
        message: 'campaigns dizisi zorunludur ve en az bir kampanya içermelidir.',
      });
    }

    const analysis = await analyzeCampaigns(campaigns);

    res.status(200).json({
      success: true,
      analysis,
    });
  })
);

module.exports = router;
