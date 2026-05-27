const express = require('express');
const cors    = require('cors');
const { config, validateConfig } = require('./config');
const { globalErrorHandler } = require('./middlewares/errorHandler');

// ── Başlangıç doğrulaması ─────────────────────────────────────────────────────
// Route require'ları ÖNCE değil, validateConfig'DEN SONRA yapılır.
// Aksi hâlde supabaseClient.js gibi modüller env kontrolünden önce yüklenip
// anlaşılması güç hatalar fırlatır.
try {
  validateConfig();
} catch (err) {
  console.error(`[HATA] ${err.message}`);
  process.exit(1);
}

// ── Route importları (env doğrulandıktan sonra) ───────────────────────────────
const campaignRoutes = require('./routes/campaigns');
const metaRoutes     = require('./routes/metaRoutes');
const aiRoutes       = require('./routes/aiRoutes');
const financeRoutes  = require('./routes/financeRoutes');
const authRoutes     = require('./routes/authRoutes');
const adRoutes       = require('./routes/adRoutes');

// ── Uygulama kurulumu ─────────────────────────────────────────────────────────
const app = express();

app.use(cors({
  origin: [
    config.metaApp.frontendUrl,
    /\.vercel\.app$/,
  ],
  credentials: true,
}));
app.use(express.json());

// ── Sağlık kontrolü ───────────────────────────────────────────────────────────
app.get('/health', (_req, res) => {
  res.json({ status: 'ok', apiVersion: config.meta.apiVersion });
});

// ── Rotalar ───────────────────────────────────────────────────────────────────
app.use('/campaigns', campaignRoutes);
app.use('/campaigns', metaRoutes);
app.use('/ai',        aiRoutes);
app.use('/finance',   financeRoutes);
app.use('/auth',      authRoutes);
app.use('/ads',       adRoutes);

// ── 404 handler ───────────────────────────────────────────────────────────────
app.use((_req, res) => {
  res.status(404).json({ error: 'Endpoint bulunamadı.' });
});

// ── Global hata handler (en son, 4 parametre zorunlu) ─────────────────────────
app.use(globalErrorHandler);

// ── Sunucuyu başlat ───────────────────────────────────────────────────────────
app.listen(config.server.port, () => {
  console.log(`✅ Sunucu http://localhost:${config.server.port} adresinde çalışıyor`);
  if (config.meta.mockMode) {
    console.log(`   Meta API v: ${config.meta.apiVersion} [🟡 MOCK MOD — Sahte veri]`);
  } else {
    console.log(`   Meta API v: ${config.meta.apiVersion}`);
  }
});

module.exports = app;
