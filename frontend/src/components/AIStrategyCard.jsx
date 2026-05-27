export default function AIStrategyCard({ visualConcept, adCopy, hashtags, suggestedDailyBudget }) {
  const canvaUrl = process.env.NEXT_PUBLIC_CANVA_TEMPLATE_URL || 'https://www.canva.com/create/ads/';

  return (
    <div className="card space-y-5">

      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse shrink-0" />
          <h2 className="text-base font-semibold text-slate-900 dark:text-zinc-100">Üretilen Reklam Stratejisi</h2>
        </div>
        <a href={canvaUrl} target="_blank" rel="noopener noreferrer"
           className="btn-ghost text-xs shrink-0">
          <span className="text-[#7D2AE8] text-base leading-none">⬡</span>
          Canva Şablonunu Aç
        </a>
      </div>

      <hr className="border-slate-200 dark:border-slate-800" />

      <section>
        <p className="section-label">Görsel Konsept</p>
        <p className="text-slate-800 dark:text-zinc-100 text-sm leading-relaxed">{visualConcept}</p>
      </section>

      <section>
        <p className="section-label">Reklam Metni</p>
        <div className="bg-slate-50 border border-slate-200 rounded-xl p-4
                        dark:bg-slate-950 dark:border-slate-800">
          <p className="text-slate-800 dark:text-zinc-100 text-sm leading-relaxed whitespace-pre-wrap">{adCopy}</p>
        </div>
      </section>

      <section>
        <p className="section-label">Önerilen Hashtagler</p>
        <div className="flex flex-wrap gap-2">
          {(hashtags ?? []).map((tag) => (
            <span key={tag}
              className="badge bg-slate-100 text-emerald-600 border border-slate-200
                         dark:bg-slate-950 dark:text-emerald-400 dark:border-slate-800">
              {tag.startsWith('#') ? tag : `#${tag}`}
            </span>
          ))}
        </div>
      </section>

      <section className="flex items-center justify-between
                          bg-slate-50 border border-slate-200 rounded-xl px-4 py-3
                          dark:bg-slate-950 dark:border-slate-800">
        <p className="text-sm text-slate-500 dark:text-zinc-400">Önerilen Günlük Bütçe</p>
        <p className="text-lg font-bold text-emerald-600 dark:text-emerald-400">
          {typeof suggestedDailyBudget === 'number'
            ? `₺${suggestedDailyBudget.toLocaleString('tr-TR')}`
            : '—'}
        </p>
      </section>
    </div>
  );
}
