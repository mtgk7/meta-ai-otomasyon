'use client';

import { useState } from 'react';

const RECORD_TYPES = ['GELIR', 'GIDER', 'AVANS', 'REKLAM'];

const TYPE_BADGE = {
  GELIR:  'bg-emerald-100 text-emerald-700 dark:bg-emerald-600/20 dark:text-emerald-400',
  REKLAM: 'bg-blue-100   text-blue-700    dark:bg-blue-600/20   dark:text-blue-400',
  AVANS:  'bg-amber-100  text-amber-700   dark:bg-amber-600/20  dark:text-amber-400',
  GIDER:  'bg-rose-100   text-rose-700    dark:bg-rose-600/20   dark:text-rose-400',
};

export default function FinanceTable({ records = [], loading, onAdd }) {
  const [form, setForm]             = useState({ type: '', amount: '', description: '' });
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError]   = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setFormError('');
    const type        = form.type.trim().toUpperCase();
    const amount      = parseFloat(form.amount);
    const description = form.description.trim() || undefined;
    if (!type)                        { setFormError('Kayıt türü seçiniz.'); return; }
    if (isNaN(amount) || amount <= 0) { setFormError('Geçerli ve pozitif bir tutar giriniz.'); return; }
    setSubmitting(true);
    try {
      await onAdd({ type, amount, description });
      setForm({ type: '', amount: '', description: '' });
    } catch (err) {
      setFormError(err.response?.data?.message || err.message || 'Kayıt eklenemedi.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">

      {/* ── Form ─────────────────────────────────────────────────────────── */}
      <form onSubmit={handleSubmit} className="card space-y-5">
        <h3 className="text-sm font-semibold text-slate-900 dark:text-zinc-100">Yeni Kayıt Ekle</h3>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-slate-500 dark:text-zinc-400">Tür</label>
            <select className="input-base" value={form.type}
              onChange={(e) => setForm({ ...form, type: e.target.value })} required>
              <option value="">Seçin...</option>
              {RECORD_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
            </select>
          </div>
          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-slate-500 dark:text-zinc-400">Tutar (₺)</label>
            <input type="number" min="0.01" step="0.01" className="input-base"
              placeholder="0.00" value={form.amount}
              onChange={(e) => setForm({ ...form, amount: e.target.value })} required />
          </div>
          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-slate-500 dark:text-zinc-400">
              Açıklama <span className="text-slate-300 dark:text-zinc-600">(opsiyonel)</span>
            </label>
            <input className="input-base" placeholder="örn. Mayıs reklam ödemesi"
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })} />
          </div>
        </div>

        {formError && (
          <p className="text-rose-600 dark:text-rose-400 text-xs
                        bg-rose-50 dark:bg-rose-950/30
                        border border-rose-200 dark:border-rose-800/50
                        rounded-lg px-3 py-2">
            {formError}
          </p>
        )}

        <button type="submit" disabled={submitting} className="btn-primary">
          {submitting ? (
            <><span className="w-3.5 h-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin" />Ekleniyor...</>
          ) : (
            <><span className="text-base leading-none">+</span>Kayıt Ekle</>
          )}
        </button>
      </form>

      {/* ── Tablo ────────────────────────────────────────────────────────── */}
      <div className="card overflow-hidden p-0">
        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-zinc-100">Tüm Kayıtlar</h3>
          <span className="badge bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-zinc-400">
            {records.length}
          </span>
        </div>

        {loading ? (
          <div className="px-6 py-10 text-center text-slate-400 dark:text-zinc-500 text-sm">Yükleniyor...</div>
        ) : records.length === 0 ? (
          <div className="px-6 py-10 text-center text-slate-300 dark:text-zinc-600 text-sm">Henüz kayıt yok.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800">
                  {['Tür', 'Tutar', 'Açıklama', 'Tarih'].map((h) => (
                    <th key={h} className="text-left text-xs font-semibold
                                           text-slate-400 dark:text-zinc-500
                                           uppercase tracking-wider px-6 py-3">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/50">
                {records.map((rec) => (
                  <tr key={rec.id}
                    className="hover:bg-slate-50 dark:hover:bg-slate-800/30 transition-colors duration-150">
                    <td className="px-6 py-3.5">
                      <span className={`badge ${TYPE_BADGE[rec.type] ?? 'bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-zinc-400'}`}>
                        {rec.type}
                      </span>
                    </td>
                    <td className={['px-6 py-3.5 font-medium tabular-nums text-sm',
                      rec.type === 'GELIR' ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400',
                    ].join(' ')}>
                      {rec.type === 'GELIR' ? '+' : '−'}
                      ₺{Number(rec.amount).toLocaleString('tr-TR', { minimumFractionDigits: 2 })}
                    </td>
                    <td className="px-6 py-3.5 text-slate-500 dark:text-zinc-400 max-w-xs truncate">
                      {rec.description ?? <span className="text-slate-300 dark:text-zinc-700">—</span>}
                    </td>
                    <td className="px-6 py-3.5 text-slate-400 dark:text-zinc-500 whitespace-nowrap">
                      {rec.created_at
                        ? new Date(rec.created_at).toLocaleDateString('tr-TR', { day:'2-digit', month:'short', year:'numeric' })
                        : '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
