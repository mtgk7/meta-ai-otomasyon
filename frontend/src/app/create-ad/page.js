/**
 * /create-ad  — Reklam Oluştur
 *
 * Meta Marketing API v21.0 üzerinden yeni reklam oluşturma sayfası.
 * Campaign → Ad Set → Ad Creative → Ad akışı tek tıkla başlar; tümü PAUSED.
 */

import CreateAdForm from '../../components/CreateAdForm';

export const metadata = {
  title: 'Reklam Oluştur — Meta Campaign',
  description: 'Meta Marketing API ile yeni kampanya ve reklam oluştur',
};

export default function CreateAdPage() {
  return (
    <main className="flex-1 min-h-screen bg-slate-50 dark:bg-slate-950 py-8 px-6">
      <div className="max-w-2xl mx-auto space-y-6">

        {/* ── Başlık ──────────────────────────────────────────────────── */}
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-zinc-100">
            Reklam Oluştur
          </h1>
          <p className="mt-1 text-slate-500 dark:text-zinc-400 text-sm">
            Meta Marketing API v21.0 — Campaign → Ad Set → Creative → Ad akışı otomatik çalışır.
            Oluşturulan reklamlar <strong>PAUSED</strong> durumda başlar; Meta Ads Manager'dan aktif edebilirsiniz.
          </p>
        </div>

        {/* ── Bilgilendirme bandı ─────────────────────────────────────── */}
        <div className="flex items-start gap-3 rounded-xl border border-blue-200 bg-blue-50 dark:bg-blue-900/10 dark:border-blue-800/40 px-4 py-3 text-sm text-blue-700 dark:text-blue-400">
          <span className="mt-0.5 shrink-0">ℹ️</span>
          <span>
            Reklam oluşturmak için <strong>Facebook Sayfası</strong> ve <strong>Reklam Hesabı</strong> bağlı olmalı.
            Bağlı değilse{' '}
            <a href="/integrations" className="underline font-medium">Entegrasyonlar</a> sayfasına gidin.
          </span>
        </div>

        {/* ── Form ────────────────────────────────────────────────────── */}
        <div className="rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-6 shadow-sm">
          <CreateAdForm />
        </div>

      </div>
    </main>
  );
}
