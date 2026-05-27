/**
 * Meta Marketing API'den dönen hataları temsil eden özel hata sınıfı.
 *
 * Meta Graph API hata yapısı:
 * {
 *   "error": {
 *     "message": "...",
 *     "type": "OAuthException" | "GraphMethodException" | ...,
 *     "code": 190,
 *     "error_subcode": 463,
 *     "fbtrace_id": "..."
 *   }
 * }
 */
class MetaApiError extends Error {
  /**
   * @param {string} message       - İnsan okunabilir açıklama
   * @param {number} code          - Meta API hata kodu
   * @param {string} type          - Meta hata tipi (OAuthException vs.)
   * @param {number} [subcode]     - Alt hata kodu (opsiyonel)
   * @param {string} [fbtrace_id]  - Meta'nın trace ID'si (destek için)
   * @param {number} [httpStatus]  - HTTP durum kodu
   */
  constructor(message, code, type, subcode = null, fbtrace_id = null, httpStatus = 400) {
    super(message);
    this.name = 'MetaApiError';
    this.code = code;
    this.type = type;
    this.subcode = subcode;
    this.fbtrace_id = fbtrace_id;
    this.httpStatus = httpStatus;
  }

  /**
   * Eksiksiz hata nesnesini JSON'a dönüştürür (API yanıtı için).
   */
  toJSON() {
    return {
      error: 'Meta API Hatası',
      meta_code: this.code,
      meta_type: this.type,
      meta_subcode: this.subcode,
      message: this.message,
      fbtrace_id: this.fbtrace_id,
    };
  }
}

// ─── Hata tipi sınıflandırıcı yardımcı fonksiyonlar ──────────────────────────

/**
 * Meta hata koduna göre HTTP durum kodu belirler.
 * @param {number} code
 * @param {string} type
 * @returns {number}
 */
function resolveHttpStatus(code, type) {
  if (type === 'OAuthException') return 401;
  if (code === 100) return 400;           // Geçersiz parametre
  if (code >= 200 && code <= 299) return 403; // İzin hatası
  if (code === 4 || code === 17 || code === 32 || code === 613) return 429; // Rate limit
  return 400;
}

/**
 * Axios hata nesnesinden MetaApiError üretir.
 * @param {import('axios').AxiosError} axiosError
 * @returns {MetaApiError}
 */
function fromAxiosError(axiosError) {
  const responseData = axiosError.response?.data;
  const metaErr = responseData?.error;

  if (metaErr) {
    const httpStatus = resolveHttpStatus(metaErr.code, metaErr.type);
    return new MetaApiError(
      metaErr.message || 'Bilinmeyen Meta API hatası',
      metaErr.code,
      metaErr.type,
      metaErr.error_subcode ?? null,
      metaErr.fbtrace_id ?? null,
      httpStatus
    );
  }

  // Meta API yanıtı yoksa (ağ hatası, timeout vs.)
  return new MetaApiError(
    axiosError.message || 'Ağ hatası',
    -1,
    'NetworkError',
    null,
    null,
    503
  );
}

module.exports = { MetaApiError, fromAxiosError };
