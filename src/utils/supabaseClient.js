/**
 * supabaseClient.js  (src/utils/supabaseClient.js)
 *
 * Singleton Supabase istemcisi.
 * Uygulama içinde tek bir createClient() çağrısı yapılır;
 * tüm servisler bu modülü import ederek aynı instance'ı kullanır.
 *
 * Gerekli ortam değişkenleri:
 *  SUPABASE_URL  — Proje URL'i  (örn. https://xxxx.supabase.co)
 *  SUPABASE_KEY  — Anon (public) API anahtarı
 *
 * Her ikisi de yoksa uygulama başlamadan anlamlı bir hata fırlatılır.
 */

const { createClient } = require('@supabase/supabase-js');

// ─── Ortam değişkeni doğrulama ────────────────────────────────────────────────

const SUPABASE_URL = process.env.SUPABASE_URL;
const SUPABASE_KEY = process.env.SUPABASE_KEY;

const missing = [];
if (!SUPABASE_URL || SUPABASE_URL.trim() === '') missing.push('SUPABASE_URL');
if (!SUPABASE_KEY || SUPABASE_KEY.trim() === '') missing.push('SUPABASE_KEY');

if (missing.length > 0) {
  throw new Error(
    `[supabaseClient] Eksik ortam değişkeni: ${missing.join(', ')}. ` +
    'Lütfen .env dosyanızı kontrol edin.'
  );
}

// ─── Supabase istemcisi ───────────────────────────────────────────────────────

const supabase = createClient(SUPABASE_URL.trim(), SUPABASE_KEY.trim());

module.exports = supabase;
