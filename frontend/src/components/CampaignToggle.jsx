'use client';

import { useState } from 'react';

export default function CampaignToggle({ campaignId, campaignName, status, onToggle }) {
  const [pending, setPending] = useState(false);
  const isActive = status === 'ACTIVE';

  const handleToggle = async () => {
    if (pending) return;
    setPending(true);
    try { await onToggle(campaignId, status); }
    finally { setPending(false); }
  };

  return (
    <div className="card flex items-center justify-between gap-4">

      <div className="flex items-center gap-3 min-w-0">
        <span className={[
          'w-2.5 h-2.5 rounded-full shrink-0 transition-colors duration-300',
          isActive ? 'bg-emerald-500' : 'bg-slate-300 dark:bg-slate-600',
        ].join(' ')} />
        <div className="min-w-0">
          <p className="text-sm font-medium text-slate-900 dark:text-zinc-100 truncate">
            {campaignName || `Kampanya ${campaignId}`}
          </p>
          <p className="text-xs text-slate-400 dark:text-zinc-400 mt-0.5">ID: {campaignId}</p>
        </div>
      </div>

      <div className="flex items-center gap-3 shrink-0">
        <span className={[
          'badge',
          isActive
            ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-600/20 dark:text-emerald-400'
            : 'bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-zinc-400',
        ].join(' ')}>
          {status}
        </span>

        <button
          onClick={handleToggle}
          disabled={pending}
          aria-label={isActive ? 'Kampanyayı durdur' : 'Kampanyayı başlat'}
          className={[
            'relative w-11 h-6 rounded-full transition-colors duration-200',
            'focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500',
            'focus-visible:ring-offset-2 focus-visible:ring-offset-white dark:focus-visible:ring-offset-slate-900',
            pending ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer',
            isActive ? 'bg-emerald-600' : 'bg-slate-300 dark:bg-slate-700',
          ].join(' ')}
        >
          <span className={[
            'absolute top-0.5 left-0.5 w-5 h-5 rounded-full bg-white shadow-sm',
            'transition-transform duration-200',
            isActive ? 'translate-x-5' : 'translate-x-0',
          ].join(' ')} />
        </button>
      </div>

    </div>
  );
}
