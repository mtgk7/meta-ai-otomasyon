import './globals.css';
import Sidebar from '../components/Sidebar';
import { ThemeProvider } from '../components/ThemeProvider';
import ThemeToggle from '../components/ThemeToggle';

export const metadata = {
  title: 'Meta Campaign Admin',
  description: 'AI destekli reklam yönetim paneli',
};

/**
 * Root layout.
 * - ThemeProvider: tema durumunu (dark/light) yönetir, localStorage'a yazar
 * - Anti-FOCT <script>: React mount'undan ÖNCE çalışır, doğru class'ı uygular
 * - ThemeToggle: fixed top-right, her sayfada görünür
 */
export default function RootLayout({ children }) {
  return (
    <html lang="tr">
      <head>
        {/*
          Anti-FOCT (Flash of Correct Theme) script.
          Sayfa HTML'i parse edilirken ÇALIŞIR — React'tan önce.
          localStorage'daki tercihi okuyup html element'e class ekler.
          Böylece kullanıcı seçimi sayfa yenilenince görünür olur, flash olmaz.
        */}
        <script dangerouslySetInnerHTML={{ __html: `
          try {
            var t = localStorage.getItem('theme') || 'dark';
            if (t === 'dark') {
              document.documentElement.classList.add('dark');
            } else {
              document.documentElement.classList.remove('dark');
            }
          } catch(e) {
            document.documentElement.classList.add('dark');
          }
        ` }} />
      </head>
      <body className="flex min-h-screen bg-slate-100 dark:bg-slate-950">
        <ThemeProvider>
          {/* ── Sabit Sidebar ─────────────────────────────────────────────── */}
          <Sidebar />

          {/* ── Ana içerik alanı ──────────────────────────────────────────── */}
          <main
            className="flex-1 overflow-y-auto"
            style={{ marginLeft: 'var(--sidebar-width)' }}
          >
            <div className="max-w-6xl mx-auto px-6 py-8">
              {children}
            </div>
          </main>

          {/* ── Tema toggle butonu — sağ üst köşe ────────────────────────── */}
          <ThemeToggle />
        </ThemeProvider>
      </body>
    </html>
  );
}
