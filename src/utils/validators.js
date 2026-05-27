/**
 * validators.js  (src/utils/validators.js)
 *
 * Tüm servisler için merkezi girdi doğrulama katmanı.
 * API istekleri atılmadan önce çalışır — geçersiz girdi hiçbir zaman
 * downstream servislere (Meta API, Anthropic API) ulaşmaz.
 *
 * Bölümler:
 *  §A — Meta API doğrulayıcıları (access token, campaign ID)
 *  §B — AI strateji doğrulayıcıları (industry, targetAudience, productDetails)
 */

const { ValidationError } = require('../errors/ValidationError');

// ════════════════════════════════════════════════════════════════════════════════
// §A — Meta API Doğrulayıcıları
// ════════════════════════════════════════════════════════════════════════════════

// ─── Sabitler ────────────────────────────────────────────────────────────────

/** Meta sistem kullanıcı token'ları "EAA" ile başlar ve 100+ karakterdir. */
const META_TOKEN_PREFIX_REGEX = /^EAA[0-9A-Za-z]+$/;
const MIN_TOKEN_LENGTH = 50;

/** Sayısal kampanya ID — harf veya özel karakter içeremez. */
const NUMERIC_ID_REGEX = /^\d+$/;
const ACT_PREFIX_REGEX = /^act_/i;

// ─── assertValidAccessToken ──────────────────────────────────────────────────

/**
 * Access token'ın biçimsel geçerliliğini doğrular.
 *
 * @param {string} token
 * @throws {ValidationError}
 */
function assertValidAccessToken(token) {
  if (!token || typeof token !== 'string' || token.trim() === '') {
    throw new ValidationError(
      "META_ACCESS_TOKEN tanımlı değil. Lütfen .env dosyanızı kontrol edin.",
      'access_token'
    );
  }

  const trimmed = token.trim();

  if (trimmed.length < MIN_TOKEN_LENGTH) {
    throw new ValidationError(
      "Sistem Kullanıcıları bölümünden uzun ömürlü token alın.",
      'access_token'
    );
  }

  if (!META_TOKEN_PREFIX_REGEX.test(trimmed)) {
    throw new ValidationError(
      "Kısa ömürlü token yerine sistem token'ı kullanın.",
      'access_token'
    );
  }
}

// ─── assertValidCampaignId ───────────────────────────────────────────────────

/**
 * Kampanya ID'sinin geçerli bir sayısal Meta campaign_id olduğunu doğrular.
 *
 * @param {string} campaignId
 * @throws {ValidationError}
 */
function assertValidCampaignId(campaignId) {
  if (!campaignId || typeof campaignId !== 'string') {
    throw new ValidationError(
      'campaignId zorunludur ve string olmalıdır.',
      'campaignId'
    );
  }

  const trimmed = campaignId.trim();

  if (ACT_PREFIX_REGEX.test(trimmed)) {
    throw new ValidationError(
      "Bu bir Ad Account ID'sidir, Kampanya ID değil. Lütfen sadece sayısal kampanya ID'sini girin.",
      'campaignId'
    );
  }

  if (!NUMERIC_ID_REGEX.test(trimmed)) {
    throw new ValidationError(
      'Kampanya ID yalnızca rakamlardan oluşmalıdır.',
      'campaignId'
    );
  }

  if (trimmed.length < 5 || trimmed.length > 25) {
    throw new ValidationError(
      `"${trimmed}" beklenmeyen uzunlukta (${trimmed.length} karakter). Meta kampanya ID'leri genellikle 10-20 basamaklıdır.`,
      'campaignId'
    );
  }
}

// ════════════════════════════════════════════════════════════════════════════════
// §B — AI Strateji Doğrulayıcıları
// ════════════════════════════════════════════════════════════════════════════════

// ─── Sabitler ────────────────────────────────────────────────────────────────

const MIN_FIELD_LENGTH = 3;   // Anlamsız tek-karakter girişleri engelle
const MAX_FIELD_LENGTH = 500; // Prompt injection saldırılarını sınırla

// ─── assertValidStrategyParams ───────────────────────────────────────────────

/**
 * AI reklam stratejisi üretimi için zorunlu üç parametreyi doğrular.
 *
 * Her alan sırasıyla kontrol edilir; ilk geçersiz alanda ValidationError
 * fırlatılır (erken çıkış) — API'ye hiç istek atılmaz.
 *
 * Kontrol matrisi:
 *  ┌───────────────────┬──────────┬──────────┬──────────────────────┐
 *  │ Alan              │ Zorunlu  │ Min      │ Max                  │
 *  ├───────────────────┼──────────┼──────────┼──────────────────────┤
 *  │ industry          │ ✓        │ 3 kar.   │ 500 kar.             │
 *  │ targetAudience    │ ✓        │ 3 kar.   │ 500 kar.             │
 *  │ productDetails    │ ✓        │ 3 kar.   │ 500 kar.             │
 *  └───────────────────┴──────────┴──────────┴──────────────────────┘
 *
 * @param {string} industry        - Reklam sektörü
 * @param {string} targetAudience  - Hedef kitle tanımı
 * @param {string} productDetails  - Ürün / hizmet detayları
 * @throws {ValidationError}
 */
function assertValidStrategyParams(industry, targetAudience, productDetails) {
  // ── industry ─────────────────────────────────────────────────────────────
  if (!industry || typeof industry !== 'string' || industry.trim() === '') {
    throw new ValidationError(
      'industry (sektör) zorunludur ve boş olamaz.',
      'industry'
    );
  }
  if (industry.trim().length < MIN_FIELD_LENGTH) {
    throw new ValidationError(
      `industry en az ${MIN_FIELD_LENGTH} karakter olmalıdır.`,
      'industry'
    );
  }
  if (industry.trim().length > MAX_FIELD_LENGTH) {
    throw new ValidationError(
      `industry en fazla ${MAX_FIELD_LENGTH} karakter olabilir.`,
      'industry'
    );
  }

  // ── targetAudience ───────────────────────────────────────────────────────
  if (
    !targetAudience ||
    typeof targetAudience !== 'string' ||
    targetAudience.trim() === ''
  ) {
    throw new ValidationError(
      'targetAudience (hedef kitle) zorunludur ve boş olamaz.',
      'targetAudience'
    );
  }
  if (targetAudience.trim().length < MIN_FIELD_LENGTH) {
    throw new ValidationError(
      `targetAudience en az ${MIN_FIELD_LENGTH} karakter olmalıdır.`,
      'targetAudience'
    );
  }
  if (targetAudience.trim().length > MAX_FIELD_LENGTH) {
    throw new ValidationError(
      `targetAudience en fazla ${MAX_FIELD_LENGTH} karakter olabilir.`,
      'targetAudience'
    );
  }

  // ── productDetails ───────────────────────────────────────────────────────
  if (
    !productDetails ||
    typeof productDetails !== 'string' ||
    productDetails.trim() === ''
  ) {
    throw new ValidationError(
      'productDetails (ürün detayları) zorunludur ve boş olamaz.',
      'productDetails'
    );
  }
  if (productDetails.trim().length < MIN_FIELD_LENGTH) {
    throw new ValidationError(
      `productDetails en az ${MIN_FIELD_LENGTH} karakter olmalıdır.`,
      'productDetails'
    );
  }
  if (productDetails.trim().length > MAX_FIELD_LENGTH) {
    throw new ValidationError(
      `productDetails en fazla ${MAX_FIELD_LENGTH} karakter olabilir.`,
      'productDetails'
    );
  }
}

// ════════════════════════════════════════════════════════════════════════════════
// §C — Finans Kaydı Doğrulayıcıları
// ════════════════════════════════════════════════════════════════════════════════

// ─── assertValidFinanceParams ────────────────────────────────────────────────

/**
 * Finans kaydı oluşturma için zorunlu parametreleri doğrular.
 *
 * Önemli: Bu fonksiyon trim/toUpperCase'den SONRA çağrılmalıdır;
 * yani gelen değerler zaten normalleştirilmiş olmalıdır.
 *
 * Kontrol matrisi:
 *  ┌─────────┬──────────┬──────────────────────────────────────────────┐
 *  │ Alan    │ Zorunlu  │ Kural                                        │
 *  ├─────────┼──────────┼──────────────────────────────────────────────┤
 *  │ type    │ ✓        │ string, boş olamaz                           │
 *  │ amount  │ ✓        │ sayısal, sıfırdan büyük, sonlu (finite)      │
 *  └─────────┴──────────┴──────────────────────────────────────────────┘
 *
 * @param {string} type    - Kayıt türü (normalleştirilmiş, örn. "GELIR")
 * @param {*}      amount  - Tutar
 * @throws {ValidationError}
 */
function assertValidFinanceParams(type, amount) {
  // ── type ─────────────────────────────────────────────────────────────────
  if (!type || typeof type !== 'string' || type.trim() === '') {
    throw new ValidationError(
      'type (kayıt türü) zorunludur ve boş olamaz.',
      'type'
    );
  }

  // ── amount ───────────────────────────────────────────────────────────────
  if (amount === undefined || amount === null || amount === '') {
    throw new ValidationError(
      'amount (tutar) zorunludur.',
      'amount'
    );
  }

  const parsed = Number(amount);

  if (isNaN(parsed) || !isFinite(parsed)) {
    throw new ValidationError(
      'amount geçerli bir sayı olmalıdır.',
      'amount'
    );
  }

  if (parsed <= 0) {
    throw new ValidationError(
      'amount sıfırdan büyük olmalıdır.',
      'amount'
    );
  }
}

module.exports = {
  assertValidAccessToken,
  assertValidCampaignId,
  assertValidStrategyParams,
  assertValidFinanceParams,
};
