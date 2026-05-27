'use client';

import { useState } from 'react';
import AIStrategyCard from '../../components/AIStrategyCard';
import { generateStrategy } from '../../services/api';

/**
 * AI Reklam Stratejisi sayfası.
 * Form gönderildiğinde backend /ai/generate-strategy'ye istek atar,
 * dönen JSON'u AIStrategyCard ile görselleştirir.
 */
export default function AIStrategyPage() {
  const [form, setForm]       = useState({ industry: '', targetAudience: '', productDetails: '' });
  const [strategy, setStrategy] = useState(null);
  const [loading, setLoading]   = useState(false);
  const [error, setError]       = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setStrategy(null);
    setLoading(true);
    try {
      const data = await generateStrategy(form);
      setStrategy(data.strategy);
    } catch (err) {
      setError(err.response?.data?.message || err.message || 'Bir hata oluştu.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-8">
      {/* ── Başlık ──────────────────────────────────────────────────────── */}
      <div>
        <h1 className="text-2xl font-bold text-slate-900 dark:text-white">AI Reklam Stratejisi</h1>
        <p className="text-slate-500 dark:text-slate-400 mt-1 text-sm">
          Sektör ve hedef kitle bilgilerini girerek Claude ile strateji üret.
        </p>
      </div>

      {/* ── Form ────────────────────────────────────────────────────────── */}
      <form onSubmit={handleSubmit} className="card space-y-4">
        <div>
          <label className="block text-sm font-medium text-slate-300 mb-1">Sektör</label>
          <input
            className="input-base"
            placeholder="örn. e-ticaret, restoran, fitness..."
            value={form.industry}
            onChange={(e) => setForm({ ...form, industry: e.target.value })}
            required
          />
        </div>
        <div>
          <label className="block text-sm font-medium text-slate-300 mb-1">Hedef Kitle</label>
          <input
            className="input-base"
            placeholder="örn. 25-40 yaş kadınlar, orta-üst gelir grubu..."
            value={form.targetAudience}
            onChange={(e) => setForm({ ...form, targetAudience: e.target.value })}
            required
          />
        </div>
        <div>
          <label className="block text-sm font-medium text-slate-300 mb-1">Ürün / Hizmet Detayları</label>
          <textarea
            className="input-base min-h-[96px] resize-y"
            placeholder="Ürün veya hizmetinizi kısaca tanımlayın..."
            value={form.productDetails}
            onChange={(e) => setForm({ ...form, productDetails: e.target.value })}
            required
          />
        </div>
        {error && (
          <p className="text-rose-400 text-sm bg-rose-950/40 border border-rose-800 rounded-lg px-3 py-2">
            {error}
          </p>
        )}
        <button type="submit" disabled={loading} className="btn-primary w-full">
          {loading ? 'Strateji üretiliyor...' : 'Strateji Üret'}
        </button>
      </form>

      {/* ── Sonuç kartı ─────────────────────────────────────────────────── */}
      {strategy && <AIStrategyCard {...strategy} />}
    </div>
  );
}

