'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

const NAV_ITEMS = [
  { label: 'Dashboard',       href: '/dashboard',         icon: '⊞', description: 'AI özet & raporlar',       accent: true  },
  { label: 'AI Ajansı',       href: '/ai-strategy',       icon: '✦', description: 'Reklam stratejisi üret'              },
  { label: 'AI Raporları',    href: '/ai-reports',        icon: '◎', description: 'Bütçe optimizasyonu',       accent: true  },
  { label: 'Meta Reklamları', href: '/campaigns',         icon: '⬡', description: 'Kampanya yönetimi'                    },
  { label: 'Reklam Oluştur',  href: '/create-ad',         icon: '⊕', description: 'Yeni reklam yayınla'                    },
  { label: 'Avans / Gider',   href: '/finance',           icon: '◈', description: 'Finansal kayıtlar'                    },
  { label: 'Finans Analizi',  href: '/finance-dashboard', icon: '◱', description: 'Harcama & ROAS grafikleri'            },
  { label: 'Entegrasyonlar',  href: '/integrations',      icon: '⟡', description: 'Hesap bağlantıları'                  },
];

export default function Sidebar() {
  const pathname = usePathname();

  return (
    <aside
      className="fixed top-0 left-0 h-full flex flex-col z-30
                 bg-white border-r border-slate-200
                 dark:bg-slate-900 dark:border-slate-800"
      style={{ width: 'var(--sidebar-width)' }}
    >
      {/* ── Logo ──────────────────────────────────────────────────────────── */}
      <div className="px-5 py-6 border-b border-slate-200 dark:border-slate-800">
        <div className="flex items-center gap-2.5">
          <span className="w-8 h-8 rounded-lg bg-emerald-600 flex items-center justify-center text-white font-bold text-sm shrink-0">
            M
          </span>
          <div className="overflow-hidden">
            <p className="text-slate-900 dark:text-zinc-100 font-semibold text-sm leading-none truncate">
              Meta Campaign
            </p>
            <p className="text-slate-400 dark:text-zinc-400 text-xs mt-0.5">Admin Panel</p>
          </div>
        </div>
      </div>

      {/* ── Navigasyon ────────────────────────────────────────────────────── */}
      <nav className="flex-1 px-3 py-4 space-y-0.5 overflow-y-auto">
        {NAV_ITEMS.map(({ label, href, icon, description, accent }) => {
          const isActive = pathname.startsWith(href);

          /* Accent (violet) vs varsayılan (emerald) aktif renk */
          const activeLinkBg   = accent ? 'bg-violet-50   dark:bg-violet-600/15'     : 'bg-emerald-50   dark:bg-emerald-600/15';
          const activeLinkText = accent ? 'text-violet-600 dark:text-violet-400'      : 'text-emerald-600 dark:text-emerald-400';
          const activeIconBg   = accent ? 'bg-violet-100  dark:bg-violet-600/20 text-violet-600 dark:text-violet-400'
                                        : 'bg-emerald-100 dark:bg-emerald-600/20 text-emerald-600 dark:text-emerald-400';

          return (
            <Link
              key={href}
              href={href}
              className={[
                'flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm transition-all duration-200 group',
                isActive
                  ? `${activeLinkBg} ${activeLinkText}`
                  : 'text-slate-500 dark:text-zinc-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-zinc-100',
              ].join(' ')}
            >
              <span
                className={[
                  'w-7 h-7 rounded-lg flex items-center justify-center text-base shrink-0 transition-colors duration-200',
                  isActive
                    ? activeIconBg
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-400 dark:text-zinc-400 group-hover:bg-slate-200 dark:group-hover:bg-slate-700 group-hover:text-slate-700 dark:group-hover:text-zinc-100',
                ].join(' ')}
              >
                {icon}
              </span>
              <div className="overflow-hidden">
                <p className="font-medium leading-none">{label}</p>
                <p className="text-xs text-slate-400 dark:text-zinc-500 mt-0.5 truncate">{description}</p>
              </div>
            </Link>
          );
        })}
      </nav>

      {/* ── Alt alan ──────────────────────────────────────────────────────── */}
      <div className="px-5 py-4 border-t border-slate-200 dark:border-slate-800">
        <p className="text-slate-300 dark:text-zinc-600 text-xs">v1.0.0</p>
      </div>
    </aside>
  );
}
