/**
 * metaRoutes.js  (src/routes/metaRoutes.js)
 *
 * Meta Marketing API kampanya durumu yönetimi endpoint'leri.
 * server.js'de /campaigns prefix'iyle mount edilir.
 *
 * Hata Akışı:
 *
 *   PATCH /campaigns/:campaignId/status
 *           │
 *           ▼
 *   status format kontrolü (.trim().toUpperCase())
 *     └─ ACTIVE | PAUSED dışında bir değer  → ValidationError → HTTP 400
 *           │ (geçti)
 *           ▼
 *   assertValidCampaignId(campaignId)        ← validators.js §A
 *     ├─ act_ prefix içeriyor               → ValidationError → HTTP 400
 *     ├─ Sayısal olmayan karakter içeriyor  → ValidationError → HTTP 400
 *     └─ Uzunluk 5–25 dışında              → ValidationError → HTTP 400
 *           │ (geçti)
 *           ▼
 *   metaService.updateCampaignStatus(campaignId, status)
 *     ├─ Meta OAuthException (190)          → MetaApiError  → HTTP 401
 *     ├─ İzin hatası (200–299)              → MetaApiError  → HTTP 403
 *     ├─ Rate limit (4/17/613)              → MetaApiError  → HTTP 429
 *     ├─ Meta geçici hata (1/2)             → MetaApiError  → HTTP 400
 *     └─ Başarı                             → HTTP 200
 *           │
 *           ▼ (herhangi bir throw)
 *   asyncHandler → next(err) → globalErrorHandler (middlewares/errorHandler.js)
 */

const { Router }              = require('express');
const { config }              = require('../config');
const { updateCampaignStatus} = config.meta.mockMode
  ? require('../services/mockMetaService')
  : require('../services/metaService');
const { assertValidCampaignId } = require('../utils/validators');
const { ValidationError }     = require('../errors/ValidationError');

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

// ─── İzin verilen durum değerleri ────────────────────────────────────────────

const ALLOWED_STATUSES = new Set(['ACTIVE', 'PAUSED']);

// ─────────────────────────────────────────────────────────────────────────────
// PATCH /campaigns/:campaignId/status
//
// Body (application/json):
//   { "status": "ACTIVE" }   veya   { "status": "PAUSED" }
//
// 200 OK:
//   {
//     "success":    true,
//     "campaignId": "23843000001",
//     "status":     "PAUSED",
//     "message":    "Kampanya 23843000001 durumu PAUSED olarak güncellendi."
//   }
//
// 400 Bad Request  — Geçersiz status değeri veya campaign ID formatı
// 401 Unauthorized — Meta token süresi dolmuş
// 403 Forbidden    — Yetersiz izin
// 429 Too Many Req — Rate limit aşıldı
// 500 Server Error — Beklenmeyen hata
// ─────────────────────────────────────────────────────────────────────────────
router.patch(
  '/:campaignId/status',
  asyncHandler(async (req, res) => {

    // ── §1 campaignId — trim ─────────────────────────────────────────────────
    const campaignId = (req.params.campaignId ?? '').trim();

    // ── §2 status — trim + uppercase + izin listesi kontrolü ────────────────
    const status = (req.body?.status ?? '').trim().toUpperCase();

    if (!ALLOWED_STATUSES.has(status)) {
      throw new ValidationError(
        `Geçersiz durum değeri: "${status}". Yalnızca ACTIVE veya PAUSED kabul edilir.`,
        'status'
      );
    }

    // ── §3 validators.js §A süzgeci — sayısal ID ve act_ kontrolü ───────────
    // ValidationError fırlatılırsa asyncHandler → next(err) → globalErrorHandler
    // HTTP 400 + { error, field, message } döner — Meta API'ye hiç istek atılmaz.
    assertValidCampaignId(campaignId);

    // ── §4 Meta API çağrısı ──────────────────────────────────────────────────
    // MetaApiError fırlatılırsa asyncHandler → next(err) → globalErrorHandler
    const result = await updateCampaignStatus(campaignId, status);

    // ── §5 Başarılı yanıt — HTTP 200 ─────────────────────────────────────────
    res.status(200).json({
      ...result,
      message: `Kampanya ${campaignId} durumu ${status} olarak güncellendi.`,
    });
  })
);

module.exports = router;
