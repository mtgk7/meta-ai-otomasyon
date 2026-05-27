/**
 * campaigns.js — Route tanımları
 *
 * Try/catch blokları yok: tüm async hatalar next(err) ile
 * globalErrorHandler'a iletilir (asyncHandler wrapper).
 */

const { Router } = require('express');
const { config } = require('../config');

const {
  resumeCampaign,
  pauseCampaign,
  getCampaign,
  listCampaigns,
} = config.meta.mockMode
  ? require('../services/mockMetaService')
  : require('../services/metaService');

const router = Router();

/**
 * Async route sarmalayıcısı — fırlatılan hataları Express'e iletir.
 * @param {Function} fn
 * @returns {Function}
 */
const asyncHandler = (fn) => (req, res, next) =>
  Promise.resolve(fn(req, res, next)).catch(next);

// ──────────────────────────────────────────────────────────────────────────────
// GET /campaigns/:campaignId
// Kampanya bilgilerini getir
// ──────────────────────────────────────────────────────────────────────────────
router.get(
  '/:campaignId',
  asyncHandler(async (req, res) => {
    const { campaignId } = req.params;
    // assertValidCampaignId → metaService içinde çalışır, ValidationError fırlatabilir
    const data = await getCampaign(campaignId);
    res.json(data);
  })
);

// ──────────────────────────────────────────────────────────────────────────────
// POST /campaigns/:campaignId/resume
// Kampanyayı başlat (ACTIVE)
// ──────────────────────────────────────────────────────────────────────────────
router.post(
  '/:campaignId/resume',
  asyncHandler(async (req, res) => {
    const { campaignId } = req.params;
    const result = await resumeCampaign(campaignId);
    res.json({
      message: `Kampanya ${campaignId} başarıyla başlatıldı.`,
      ...result,
    });
  })
);

// ──────────────────────────────────────────────────────────────────────────────
// POST /campaigns/:campaignId/pause
// Kampanyayı durdur (PAUSED)
// ──────────────────────────────────────────────────────────────────────────────
router.post(
  '/:campaignId/pause',
  asyncHandler(async (req, res) => {
    const { campaignId } = req.params;
    const result = await pauseCampaign(campaignId);
    res.json({
      message: `Kampanya ${campaignId} başarıyla durduruldu.`,
      ...result,
    });
  })
);

// ──────────────────────────────────────────────────────────────────────────────
// GET /campaigns/account/:adAccountId
// Hesabın tüm kampanyalarını listele
// Örn: GET /campaigns/account/act_123456789?status=ACTIVE
// ──────────────────────────────────────────────────────────────────────────────
router.get(
  '/account/:adAccountId',
  asyncHandler(async (req, res) => {
    const { adAccountId } = req.params;
    const { status = 'ALL' } = req.query;
    const data = await listCampaigns(adAccountId, status.toUpperCase());
    res.json(data);
  })
);

module.exports = router;
