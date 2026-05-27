'use client';

import { useState, useEffect } from 'react';
import CampaignToggle from '../../components/CampaignToggle';
import { listCampaigns, updateCampaignStatus, getMetaConnection } from '../../services/api';

/**
 * Meta Reklamları sayfası.
 * Ad Account ID ile kampanyaları listeler; toggle ile ACTIVE/PAUSED değiştirir.
 * Bağlı hesaptan otomatik doldurur.
 */
export default function CampaignsPage() {
  const [accountId, setAccountId]   = useState('');
  const [campaigns, setCampaigns]   = useState([]);
  const [loading, setLoading]       = useState(false);
  const [error, setError]           = useState('');

  // Bağlı hesaptan otomatik doldur
  useEffect(() => {
    getMetaConnection()
      .then(conn => { if (conn?.ad_account_id) setAccountId(conn.ad_account_id); })
      .catch(() => {});
  }, []);

  const handleLoad = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const data = await listCampaigns(accountId);
      setCampaigns(data.data ?? []);
    } catch (err) {
      setError(err.response?.data?.user_message || err.message || 'Kampanyalar yüklenemedi.');
    } finally {
      setLoading(false);
    }
  };

  const handleToggle = async (campaignId, currentStatus) => {
    const newStatus = currentStatus === 'ACTIVE' ? 'PAUSED' : 'ACTIVE';
    try {
      await updateCampaignStatus(campaignId, newStatus);
      setCampaigns((prev) =>
        prev.map((c) => (c.id === campaignId ? { ...c, status: newStatus } : c))
      );
    } catch (err) {
      alert(err.response?.data?.user_message || 'Durum güncellenemedi.');
    }
  };

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 dark:text-white">Meta Reklamları</h1>
        <p className="text-slate-500 dark:text-slate-400 mt-1 text-sm">
          Reklam hesabının kampanyalarını görüntüle ve durumlarını değiştir.
        </p>
      </div>

      {/* ── Hesap ID formu ──────────────────────────────────────────────── */}
      <form onSubmit={handleLoad} className="flex gap-3">
        <input
          className="input-base flex-1"
          placeholder="Ad Account ID (act_xxxxxxxx veya sadece sayısal)"
          value={accountId}
          onChange={(e) => setAccountId(e.target.value)}
          required
        />
        <button type="submit" disabled={loading} className="btn-primary shrink-0">
          {loading ? 'Yükleniyor...' : 'Yükle'}
        </button>
      </form>

      {error && (
        <p className="text-rose-400 text-sm bg-rose-950/40 border border-rose-800 rounded-lg px-3 py-2">
          {error}
        </p>
      )}

      {/* ── Kampanya listesi ────────────────────────────────────────────── */}
      {campaigns.length > 0 && (
        <div className="space-y-3">
          {campaigns.map((campaign) => (
            <CampaignToggle
              key={campaign.id}
              campaignId={campaign.id}
              campaignName={campaign.name}
              status={campaign.status}
              onToggle={handleToggle}
            />
          ))}
        </div>
      )}

      {campaigns.length === 0 && !loading && accountId && (
        <p className="text-slate-500 text-sm text-center py-8">
          Gösterilecek kampanya bulunamadı.
        </p>
      )}
    </div>
  );
}

