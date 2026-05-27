/**
 * Girdi doğrulama hatalarını temsil eder.
 * Meta API'ye istek atmadan önce uygulama katmanında fırlatılır.
 */
class ValidationError extends Error {
  /**
   * @param {string} message  - Doğrulama hata mesajı
   * @param {string} field    - Hatalı alan adı
   */
  constructor(message, field = null) {
    super(message);
    this.name = 'ValidationError';
    this.field = field;
    this.httpStatus = 400;
  }

  toJSON() {
    return {
      error: 'Doğrulama Hatası',
      field: this.field,
      message: this.message,
    };
  }
}

module.exports = { ValidationError };
