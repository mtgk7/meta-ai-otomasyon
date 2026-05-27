/**
 * financeRoutes.js  (src/routes/financeRoutes.js)
 *
 * Finans kaydı yönetimi endpoint'leri.
 * server.js'de /finance prefix'iyle mount edilir.
 *
 * Hata Akışı:
 *
 *   POST /finance
 *         │
 *         ▼
 *   trim + toUpperCase (type, description)
 *         │
 *         ▼
 *   assertValidFinanceParams(type, amount)   ← validators.js §C
 *     ├─ type boş          → ValidationError → HTTP 400
 *     ├─ amount eksik      → ValidationError → HTTP 400
 *     ├─ amount sayı değil → ValidationError → HTTP 400
 *     └─ amount ≤ 0        → ValidationError → HTTP 400
 *         │ (geçti)
 *         ▼
 *   financeService.addFinanceRecord(type, amount, description)
 *     └─ Başarı            → HTTP 201
 *
 *   GET /finance
 *         │
 *         ▼
 *   financeService.getFinanceRecords()
 *     └─ Başarı            → HTTP 200
 *
 *         │ (herhangi bir throw)
 *         ▼
 *   asyncHandler → next(err) → globalErrorHandler (middlewares/errorHandler.js)
 */

const { Router }                  = require('express');
const { addFinanceRecord,
        getFinanceRecords,
        getFinanceDashboard }     = require('../services/financeService');
const { assertValidFinanceParams} = require('../utils/validators');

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
// POST /finance
//
// Yeni finans kaydı ekler.
//
// Body (application/json):
//   {
//     "type":        "gelir",
//     "amount":      1500,
//     "description": "Reklam geliri"   ← isteğe bağlı
//   }
//
// 201 Created:
//   {
//     "success": true,
//     "record":  { "id": 1, "type": "GELIR", "amount": 1500, ... }
//   }
//
// 400 Bad Request  — Eksik / geçersiz type veya amount (ValidationError)
// 500 Server Error — Supabase hatası veya beklenmeyen durum
// ─────────────────────────────────────────────────────────────────────────────
router.post(
  '/',
  asyncHandler(async (req, res) => {
    const raw = req.body ?? {};

    // ── §1 Normalleştir: trim + toUpperCase ──────────────────────────────────
    const type        = (raw.type        ?? '').trim().toUpperCase();
    const description = (raw.description ?? '').trim() || undefined;
    const { amount }  = raw; // Sayısal alan — trim uygulanmaz

    // ── §2 validators.js §C süzgeci ──────────────────────────────────────────
    assertValidFinanceParams(type, amount);

    // ── §3 Servis çağrısı ────────────────────────────────────────────────────
    const record = await addFinanceRecord(type, amount, description);

    // ── §4 Başarılı yanıt — HTTP 201 ─────────────────────────────────────────
    res.status(201).json({
      success: true,
      record,
    });
  })
);

// ─────────────────────────────────────────────────────────────────────────────
// GET /finance
//
// Tüm finans kayıtlarını en yeni önce sıralı döndürür.
//
// 200 OK:
//   {
//     "success": true,
//     "records": [ { "id": 3, ... }, { "id": 2, ... }, { "id": 1, ... } ]
//   }
//
// 500 Server Error — Supabase hatası veya beklenmeyen durum
// ─────────────────────────────────────────────────────────────────────────────
router.get(
  '/',
  asyncHandler(async (_req, res) => {
    // ── §1 Servis çağrısı ────────────────────────────────────────────────────
    const records = await getFinanceRecords();

    // ── §2 Başarılı yanıt — HTTP 200 ─────────────────────────────────────────
    res.status(200).json({
      success: true,
      records,
    });
  })
);

// ─────────────────────────────────────────────────────────────────────────────
// GET /finance/dashboard
//
// Simüle edilmiş finansal analitik verilerini döndürür.
// KPI'lar, aylık/haftalık harcama, kampanya dağılımı ve ROAS metrikleri içerir.
//
// 200 OK:
//   {
//     "success": true,
//     "data": {
//       "kpis":             { totalSpendTL, totalRevenueTL, avgRoas, ... },
//       "monthlySpend":     [ { month, spend, budget, roas, revenue }, ... ],
//       "weeklySpend":      [ { week, spend, clicks, conversions, ctr }, ... ],
//       "campaignBudgets":  [ { name, spend, percentage, roas, color }, ... ],
//       "roasByObjective":  [ { label, roas, color }, ... ],
//       "generatedAt":      "ISO timestamp"
//     }
//   }
// ─────────────────────────────────────────────────────────────────────────────
router.get(
  '/dashboard',
  asyncHandler(async (_req, res) => {
    const data = getFinanceDashboard();
    res.status(200).json({ success: true, data });
  })
);

module.exports = router;
