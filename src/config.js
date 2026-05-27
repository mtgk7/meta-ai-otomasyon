require('dotenv').config();

const config = {
  meta: {
    accessToken: process.env.META_ACCESS_TOKEN,
    apiVersion: process.env.META_API_VERSION || 'v21.0',
    mockMode: process.env.META_MOCK_MODE === 'true',
    get baseUrl() {
      return `https://graph.facebook.com/${this.apiVersion}`;
    },
  },
  // ── Meta OAuth App (Instagram bağlama akışı) ────────────────────────────────
  metaApp: {
    appId:              process.env.META_APP_ID,
    appSecret:          process.env.META_APP_SECRET,
    redirectUri:        process.env.META_REDIRECT_URI          || 'http://localhost:3000/auth/callback',
    facebookRedirectUri:process.env.META_FACEBOOK_REDIRECT_URI || 'http://localhost:3000/auth/facebook/callback',
    frontendUrl:        process.env.FRONTEND_URL               || 'http://localhost:3001',
    oauthVersion:       'v19.0',
  },
  anthropic: {
    apiKey: process.env.ANTHROPIC_API_KEY,
  },
  supabase: {
    url: process.env.SUPABASE_URL,
    key: process.env.SUPABASE_KEY,
  },
  server: {
    port: parseInt(process.env.PORT, 10) || 3000,
  },
};

// Zorunlu env değişkenlerini başlangıçta doğrula
function validateConfig() {
  if (!config.meta.mockMode && !config.meta.accessToken) {
    throw new Error(
      'META_ACCESS_TOKEN tanımlı değil. Lütfen .env dosyasını kontrol edin.'
    );
  }

  if (!config.anthropic.apiKey) {
    throw new Error(
      'ANTHROPIC_API_KEY tanımlı değil. Lütfen .env dosyasını kontrol edin.'
    );
  }

  if (!config.supabase.url) {
    throw new Error(
      'SUPABASE_URL tanımlı değil. Lütfen .env dosyasını kontrol edin.'
    );
  }

  if (!config.supabase.key) {
    throw new Error(
      'SUPABASE_KEY tanımlı değil. Lütfen .env dosyasını kontrol edin.'
    );
  }
}

module.exports = { config, validateConfig };
