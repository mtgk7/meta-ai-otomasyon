'use client';

import { useState, useEffect } from 'react';
import FinanceTable from '../../components/FinanceTable';
import { addFinanceRecord, getFinanceRecords } from '../../services/api';

/**
 * Avans/Gider sayfası.
 * Sayfa yüklendiğinde kayıtları çeker; form ile yeni kayıt ekler.
 */
export default function FinancePage() {
  const [records, setRecords] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError]     = useState('');

  const loadRecords = async () => {
    try {
      const data = await getFinanceRecords();
      setRecords(data.records ?? []);
    } catch (err) {
      setError('Kayıtlar yüklenemedi: ' + (err.message || 'bilinmeyen hata'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { loadRecords(); }, []);

  const handleAdd = async (formData) => {
    const result = await addFinanceRecord(formData);
    setRecords((prev) => [result.record, ...prev]);
  };

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 dark:text-white">Avans & Gider Takibi</h1>
        <p className="text-slate-500 dark:text-slate-400 mt-1 text-sm">
          Reklam ödemeleri, avanslar ve giderleri kayıt altına al.
        </p>
      </div>

      {error && (
        <p className="text-rose-400 text-sm bg-rose-950/40 border border-rose-800 rounded-lg px-3 py-2">
          {error}
        </p>
      )}

      <FinanceTable
        records={records}
        loading={loading}
        onAdd={handleAdd}
      />
    </div>
  );
}

