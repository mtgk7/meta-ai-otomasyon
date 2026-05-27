/**
 * errorHandler.js  (src/middlewares/errorHandler.js)
 *
 * Express global hata yakalama middleware'i.
 * meta_ai_ads_agent.md §6-B kurallarına göre Meta API hatalarını HTTP durum
 * kodlarına ve kullanıcı dostu Türkçe mesajlara dönüştürür.
 *
 * ┌─────────────────────────────────────────────────────────────────────────┐
 * │  Meta Hata Kodu → HTTP Durum Kodu Eşlemesi (§6-B)                      │
 * │                                                                         │
 * │  OAuthException (190, subcode 463/467) → 401 Unauthorized              │
 * │  İzin Hataları (200–299)               → 403 Forbidden                 │
 * │  Rate Limit (4, 17, 613)               → 429 Too Many Requests         │
 * │  Meta Geçici Hata (1, 2)               → 400 Bad Request               │
 * │  Doğrulama Hatası (ValidationError)    → 400 Bad Request               │
 * └─────────────────────────────────────────────────────────────────────────┘
 */

const { MetaApiError } = require('../errors/MetaApiError');
const { ValidationError } = require('../errors/ValidationError');

// ─── Kullanıcı Mesajı Çözümleyici ────────────────────────────────────────────

/**
 * Meta hata koduna göre spec'te tanımlı kullanıcı dostu mesajı döndürür.
 *
 * @param {MetaApiError} err
 * @returns {{ message: string, httpStatus: number }}
 */
function resolveMetaError(err) {
  const { code, type, subcode } = err;

  // ── OAuthException (Token geçersiz / süresi dolmuş) ──────────────────────
  // Spec §6-B: Code 190, Subcode 463 → HTTP 401
  if (type === 'OAuthException') {
    return {
      httpStatus: 401,
      message:
        "Meta erişim token'ınızın süresi doldu. Lütfen Business Manager -> " +
        "Sistem Kullanıcıları bölümünden yeni bir uzun ömürlü token alarak " +
        ".env dosyanızı güncelleyin.",
    };
  }

  // ── İzin Hataları (Code 200–299) → HTTP 403 ──────────────────────────────
  // Spec §6-B: Sayfa veya reklam hesabı yetki sorunları
  if (code >= 200 && code <= 299) {
    return {
      httpStatus: 403,
      message:
        "Bu kampanyaya erişim için gerekli izin yok. " +
        "Token'ın 'ads_management' iznine sahip olduğunu kontrol edin.",
    };
  }

  // ── Rate Limit (Code 4, 17, 613) → HTTP 429 ──────────────────────────────
  // Spec §6-B: Meta'nın istek limiti aşılmış
  if (code === 4 || code === 17 || code === 613) {
    return {
      httpStatus: 429,
      message: "Çok fazla istek atıldı, lütfen biraz bekleyin.",
    };
  }

  // ── Meta Geçici Hata (Code 1, 2) → HTTP 400 ──────────────────────────────
  // Spec §6-B: Meta sunucu kaynaklı anlık kesinti
  if (code === 1 || code === 2) {
    return {
      httpStatus: 400,
      message:
        "Meta sunucularında geçici bir sorun var, lütfen birkaç dakika sonra tekrar deneyin.",
    };
  }

  // ── Genel parametreli hatalar → HTTP 400 ─────────────────────────────────
  if (code === 100) {
    return {
      httpStatus: 400,
      message:
        "Geçersiz API parametresi. Kampanya ID'nin yalnızca sayısal olduğunu kontrol edin.",
    };
  }

  // ── Diğer tüm Meta hataları ───────────────────────────────────────────────
  return {
    httpStatus: err.httpStatus || 400,
    message: err.message || 'Bilinmeyen Meta API hatası.',
  };
}

// ─── Global Error Handler ─────────────────────────────────────────────────────

/**
 * Express global hata yakalama middleware'i.
 * Dört parametre zorunlu — Express bu imzayı tanır.
 *
 * Hata Akış Diyagramı (§6-C):
 *
 *   Route (asyncHandler)
 *     └─► metaService
 *          ├─► assertValidAccessToken()  ─┐
 *          ├─► assertValidCampaignId()   ─┤─► ValidationError → HTTP 400
 *          └─► metaPost/metaGet()
 *                └─► Axios interceptor → fromAxiosError()
 *                      ├─► OAuthException (190/463) → HTTP 401 + Yenileme Talimatı
 *                      ├─► İzin hatası (200-299)    → HTTP 403
 *                      ├─► Rate limit (4/17/613)    → HTTP 429
 *                      └─► Meta geçici hata (1/2)   → HTTP 400 + "Tekrar dene"
 */
// eslint-disable-next-line no-unused-vars
function globalErrorHandler(err, req, res, next) {
  // ── 1. Doğrulama Hatası (ValidationError) ────────────────────────────────
  if (err.name === 'ValidationError') {
    return res.status(400).json(err.toJSON());
  }

  // ── 2. Meta API Hatası (MetaApiError) ─────────────────────────────────────
  if (err.name === 'MetaApiError') {
    const { httpStatus, message } = resolveMetaError(err);

    return res.status(httpStatus).json({
      error: 'Meta API Hatası',
      meta_code: err.code,
      meta_type: err.type,
      meta_subcode: err.subcode ?? null,
      fbtrace_id: err.fbtrace_id ?? null,
      user_message: message,
    });
  }

  // ── 3. Özel status'lu düz Error (err.status ile fırlatılan) ─────────────────
  if (err.status && err.status >= 400 && err.status < 500) {
    return res.status(err.status).json({ error: err.message });
  }

  // ── 4. Genel / Beklenmeyen Hata ───────────────────────────────────────────
  console.error('[Beklenmeyen Hata]', {
    message: err.message,
    stack: process.env.NODE_ENV !== 'production' ? err.stack : undefined,
    path: req.path,
    method: req.method,
  });

  return res.status(500).json({
    error: 'Dahili Sunucu Hatası',
    message:
      process.env.NODE_ENV === 'production'
        ? 'Beklenmeyen bir hata oluştu.'
        : err.message,
  });
}

module.exports = { globalErrorHandler };
