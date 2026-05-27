'use client';

import { useTheme } from './ThemeProvider';

/**
 * FinanceDashboard.jsx
 *
 * Reklam harcamaları, ROAS ve bütçe dağılımı görselleştirmesi.
 * Dış kütüphane kullanmadan sıfırdan yazılmış SVG + CSS grafikler:
 *  - KPI kartları  (trend okları ile)
 *  - Aylık bar grafik  (SVG, animasyonlu)
 *  - Haftalık alan grafik  (SVG path)
 *  - Kampanya bütçe dağılımı  (CSS yüzde çubuklar)
 *  - Hedef bazlı ROAS  (CSS çubuklar, max 6×)
 */

import { useState, useEffect, useRef } from 'react';
import { getFinanceDashboard } from '../services/api';

// ─── Yardımcı ─────────────────────────────────────────────────────────────────

const fmt = (n, dec = 0) =>
  Number(n).toLocaleString('tr-TR', {
    minimumFractionDigits: dec,
    maximumFractionDigits: dec,
  });

// ─── KPI Kartı ────────────────────────────────────────────────────────────────

function KpiCard({ label, value, sub, trend, icon, accent, isDark }) {
  const up      = trend > 0;
  const neutral = trend === 0 || trend == null;
  return (
    <div className="card flex flex-col gap-3">
      <div className="flex items-center justify-between">
        <span className="text-slate-500 dark:text-zinc-500 text-xs font-medium">{label}</span>
        <span className="w-8 h-8 rounded-lg flex items-center justify-center text-sm"
          style={{ background: accent ?? 'rgba(99,102,241,0.15)', color: isDark ? '#c4b5fd' : '#6d28d9' }}>
          {icon}
        </span>
      </div>
      <div>
        <p className="text-2xl font-bold text-slate-900 dark:text-zinc-100 tabular-nums leading-none">{value}</p>
        {sub && <p className="text-slate-400 dark:text-zinc-500 text-xs mt-1">{sub}</p>}
      </div>
      {!neutral && (
        <span className={['self-start text-xs font-semibold px-2 py-0.5 rounded-md',
          up ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-400'
             : 'bg-red-100    text-red-700    dark:bg-red-500/15    dark:text-red-400',
        ].join(' ')}>
          {up ? '▲' : '▼'}&nbsp;{Math.abs(trend)}{typeof trend==='number'&&trend<2?'x':''}&nbsp;önceki aya göre
        </span>
      )}
    </div>
  );
}

// ─── Aylık Bar Grafik (SVG) ───────────────────────────────────────────────────

function MonthlyBarChart({ data, isDark }) {
  const [mounted, setMounted] = useState(false);
  useEffect(() => { const t = setTimeout(() => setMounted(true), 80); return () => clearTimeout(t); }, []);

  const gridColor = isDark ? '#1e293b' : '#e2e8f0';
  const textColor = isDark ? '#475569' : '#64748b';

  const W = 520, H = 160, PAD = { top: 12, right: 8, bottom: 32, left: 42 };
  const innerW = W - PAD.left - PAD.right;
  const innerH = H - PAD.top  - PAD.bottom;
  const maxVal = Math.max(...data.map(d => d.budget)) * 1.08;
  const barW   = Math.floor(innerW / data.length * 0.45);
  const gap    = innerW / data.length;

  // Y gridlines
  const ticks = [0, 0.25, 0.5, 0.75, 1].map(t => ({ v: t, y: PAD.top + innerH * (1 - t) }));

  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      className="w-full h-auto"
      style={{ overflow: 'visible' }}
    >
      {/* Grid yatay çizgiler */}
      {ticks.map(({ v, y }) => (
        <g key={v}>
          <line x1={PAD.left} x2={W - PAD.right} y1={y} y2={y}
            stroke={gridColor} strokeWidth="1" />
          <text x={PAD.left - 6} y={y + 4} textAnchor="end"
            fontSize="9" fill={textColor}>
            {fmt(maxVal * v / 1000)}k
          </text>
        </g>
      ))}

      {data.map((d, i) => {
        const cx        = PAD.left + gap * i + gap / 2;
        const budgetH   = (d.budget / maxVal) * innerH;
        const spendH    = (d.spend  / maxVal) * innerH;
        const budgetY   = PAD.top + innerH - budgetH;
        const spendY    = PAD.top + innerH - spendH;
        const animated  = mounted ? spendH   : 0;
        const animatedB = mounted ? budgetH  : 0;

        return (
          <g key={d.month}>
            {/* Bütçe çubuğu (arka plan, soluk) */}
            <rect
              x={cx - barW - 2} y={budgetY} width={barW} height={animatedB}
              rx="3" fill="rgba(99,102,241,0.18)"
              style={{ transition: `height 0.7s cubic-bezier(0.34,1.2,0.64,1) ${i*0.07}s, y 0.7s cubic-bezier(0.34,1.2,0.64,1) ${i*0.07}s` }}
            />
            {/* Harcama çubuğu (ön plan) */}
            <rect
              x={cx + 2} y={spendY} width={barW} height={animated}
              rx="3"
              fill={d.spend > d.budget * 0.9 ? '#6366f1' : '#818cf8'}
              style={{ transition: `height 0.7s cubic-bezier(0.34,1.2,0.64,1) ${i*0.07+0.05}s, y 0.7s cubic-bezier(0.34,1.2,0.64,1) ${i*0.07+0.05}s` }}
            />
            {/* ROAS etiket */}
            <text x={cx} y={Math.min(spendY, budgetY) - 4}
              textAnchor="middle" fontSize="8" fill="#818cf8" fontWeight="600">
              {d.roas}×
            </text>
            {/* X ekseni etiketi */}
            <text x={cx} y={H - 6} textAnchor="middle" fontSize="9" fill={textColor}>
              {d.month}
            </text>
          </g>
        );
      })}

      {/* Legend */}
      <g transform={`translate(${PAD.left}, ${H - 2})`}>
        <rect width="8" height="8" rx="2" fill="rgba(99,102,241,0.3)" y="-8"/>
        <text x="11" y="0" fontSize="8" fill={textColor}>Bütçe</text>
        <rect x="45" width="8" height="8" rx="2" fill="#818cf8" y="-8"/>
        <text x="56" y="0" fontSize="8" fill={textColor}>Harcama</text>
      </g>
    </svg>
  );
}

// ─── Haftalık Alan Grafik (SVG) ───────────────────────────────────────────────

function WeeklyAreaChart({ data, isDark }) {
  const [mounted, setMounted] = useState(false);
  useEffect(() => { const t = setTimeout(() => setMounted(true), 120); return () => clearTimeout(t); }, []);

  const gridColor = isDark ? '#1e293b' : '#e2e8f0';
  const textColor = isDark ? '#475569' : '#64748b';
  const W = 360, H = 120, PAD = { top: 16, right: 16, bottom: 28, left: 40 };
  const innerW = W - PAD.left - PAD.right;
  const innerH = H - PAD.top  - PAD.bottom;
  const maxSpend = Math.max(...data.map(d => d.spend)) * 1.12;

  const pts = data.map((d, i) => ({
    x: PAD.left + (i / (data.length - 1)) * innerW,
    y: PAD.top  + innerH * (1 - d.spend / maxSpend),
    ...d,
  }));

  // SVG smooth polyline
  const linePath = pts.map((p, i) => `${i === 0 ? 'M' : 'L'}${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
  const areaPath = `${linePath} L${pts[pts.length-1].x},${PAD.top+innerH} L${pts[0].x},${PAD.top+innerH} Z`;

  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-auto" style={{ overflow: 'visible' }}>
      <defs>
        <linearGradient id="areaGrad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%"   stopColor="#8b5cf6" stopOpacity="0.35" />
          <stop offset="100%" stopColor="#8b5cf6" stopOpacity="0.02" />
        </linearGradient>
        <clipPath id="areaClip">
          <rect x={PAD.left} y={PAD.top} width={innerW} height={innerH}
            style={{ transition: mounted ? 'none' : undefined }}
          />
        </clipPath>
      </defs>

      {/* Grid */}
      {[0, 0.5, 1].map(t => (
        <line key={t}
          x1={PAD.left} x2={W - PAD.right}
          y1={PAD.top + innerH * (1 - t)} y2={PAD.top + innerH * (1 - t)}
          stroke={gridColor} strokeWidth="1" />
      ))}

      {/* Alan */}
      <path d={areaPath} fill="url(#areaGrad)" clipPath="url(#areaClip)"
        style={{ opacity: mounted ? 1 : 0, transition: 'opacity 0.6s' }} />

      {/* Çizgi */}
      <path d={linePath} fill="none" stroke="#8b5cf6" strokeWidth="2"
        strokeLinecap="round" strokeLinejoin="round"
        style={{ opacity: mounted ? 1 : 0, transition: 'opacity 0.5s 0.1s' }} />

      {/* Noktalar + etiketler */}
      {pts.map((p, i) => (
        <g key={i} style={{ opacity: mounted ? 1 : 0, transition: `opacity 0.4s ${0.2 + i*0.06}s` }}>
          <circle cx={p.x} cy={p.y} r="4" fill="#8b5cf6" stroke="#0f172a" strokeWidth="2" />
          <text x={p.x} y={p.y - 8} textAnchor="middle" fontSize="8" fill="#a78bfa" fontWeight="600">
            {fmt(p.spend / 1000, 1)}k
          </text>
          <text x={p.x} y={H - 6} textAnchor="middle" fontSize="9" fill={textColor}>
            {p.week}
          </text>
        </g>
      ))}

      {/* Y ekseni etiketleri */}
      {[0, 0.5, 1].map(t => (
        <text key={t} x={PAD.left - 4} y={PAD.top + innerH*(1-t) + 4}
          textAnchor="end" fontSize="8" fill={textColor}>
          {fmt(maxSpend * t / 1000, 1)}k
        </text>
      ))}
    </svg>
  );
}

// ─── Yatay Bar (ROAS + Kampanya dağılım) ──────────────────────────────────────

function HorizontalBar({ label, value, maxValue, color, suffix = '', sub }) {
  const [mounted, setMounted] = useState(false);
  const ref = useRef();
  useEffect(() => {
    const obs = new IntersectionObserver(([e]) => { if (e.isIntersecting) setMounted(true); });
    if (ref.current) obs.observe(ref.current);
    return () => obs.disconnect();
  }, []);

  const pct = Math.min((value / maxValue) * 100, 100);

  return (
    <div ref={ref} className="space-y-1">
      <div className="flex justify-between items-baseline">
        <span className="text-slate-600 dark:text-zinc-300 text-xs truncate max-w-[60%]">{label}</span>
        <span className="text-slate-900 dark:text-zinc-100 text-xs font-bold tabular-nums shrink-0">
          {typeof value === 'number' && !suffix ? fmt(value, value < 10 ? 2 : 0) : value}{suffix}
        </span>
      </div>
      <div className="h-1.5 bg-slate-200 dark:bg-slate-800 rounded-full overflow-hidden">
        <div className="h-full rounded-full transition-all duration-700 ease-out"
          style={{ width: mounted ? `${pct}%` : '0%', backgroundColor: color }} />
      </div>
      {sub && <p className="text-slate-400 dark:text-zinc-600 text-[10px]">{sub}</p>}
    </div>
  );
}

// ─── Ana bileşen ──────────────────────────────────────────────────────────────

export default function FinanceDashboard() {
  const { isDark }            = useTheme();
  const [data,    setData]    = useState(null);
  const [loading, setLoading] = useState(true);
  const [error,   setError]   = useState('');

  useEffect(() => {
    getFinanceDashboard()
      .then(({ data: d }) => setData(d))
      .catch((e) => setError(e.response?.data?.message || e.message))
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="flex items-center justify-center py-24 gap-3 text-slate-400 dark:text-zinc-500 text-sm">
        <span className="w-5 h-5 border-2 border-violet-500 border-t-transparent rounded-full animate-spin" />
        Finansal veriler yükleniyor…
      </div>
    );
  }

  if (error) {
    return (
      <div className="card border-red-800/40 bg-red-950/20 text-center py-10">
        <p className="text-red-400 text-sm">{error}</p>
      </div>
    );
  }

  if (!data) return null;

  const { kpis, monthlySpend, weeklySpend, campaignBudgets, roasByObjective } = data;
  const maxRoas = Math.max(...roasByObjective.map(r => r.roas)) * 1.1;

  return (
    <div className="space-y-6">

      {/* ── KPI kartları ─────────────────────────────────────────────────────── */}
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        <KpiCard isDark={isDark} label="Toplam Harcama" value={`${fmt(kpis.totalSpendTL)} TL`} sub="Son 6 ay" icon="₺" accent="rgba(99,102,241,0.18)" />
        <KpiCard isDark={isDark} label="Tahmini Gelir" value={`${fmt(kpis.totalRevenueTL)} TL`} sub={`ROAS × ${kpis.avgRoas}`} icon="↗" accent="rgba(16,185,129,0.18)" />
        <KpiCard isDark={isDark} label="Ortalama ROAS" value={`${kpis.avgRoas}×`} trend={kpis.roasTrend} sub="Harcama başına getiri" icon="⟳" accent="rgba(245,158,11,0.18)" />
        <KpiCard isDark={isDark} label="Toplam Tıklama" value={fmt(kpis.totalClicks)} sub={`CTR: %${kpis.avgCtr} · ${fmt(kpis.totalImpressions)} gösterim`} icon="↙" accent="rgba(139,92,246,0.18)" />
      </div>

      {/* ── Grafikler satırı ──────────────────────────────────────────────────── */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-5">

        {/* Aylık bar grafik — geniş */}
        <div className="card lg:col-span-3 space-y-4">
          <div>
            <p className="text-slate-900 dark:text-zinc-100 font-semibold text-sm">Aylık Harcama vs Bütçe</p>
            <p className="text-slate-400 dark:text-zinc-500 text-xs mt-0.5">Son 6 ay · TL · Sağdaki sayı ROAS</p>
          </div>
          <MonthlyBarChart data={monthlySpend} isDark={isDark} />
        </div>

        <div className="card lg:col-span-2 space-y-4">
          <div>
            <p className="text-slate-900 dark:text-zinc-100 font-semibold text-sm">Haftalık Harcama Trendi</p>
            <p className="text-slate-400 dark:text-zinc-500 text-xs mt-0.5">Son 4 hafta · TL</p>
          </div>
          <WeeklyAreaChart data={weeklySpend} isDark={isDark} />
          <div className="grid grid-cols-3 gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
            {[
              { l: 'Toplam',  v: `${fmt(weeklySpend.reduce((s,w)=>s+w.spend,0))} TL` },
              { l: 'Tıklama', v: fmt(weeklySpend.reduce((s,w)=>s+w.clicks,0)) },
              { l: 'Dönüşüm',v: fmt(weeklySpend.reduce((s,w)=>s+w.conversions,0)) },
            ].map(({ l, v }) => (
              <div key={l} className="text-center">
                <p className="text-slate-400 dark:text-zinc-600 text-[10px]">{l}</p>
                <p className="text-slate-800 dark:text-zinc-200 text-xs font-bold tabular-nums">{v}</p>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* ── Alt satır: dağılım + ROAS ──────────────────────────────────────────── */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">

        {/* Kampanya bütçe dağılımı */}
        <div className="card space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-slate-900 dark:text-zinc-100 font-semibold text-sm">Kampanya Bütçe Dağılımı</p>
              <p className="text-slate-400 dark:text-zinc-500 text-xs mt-0.5">
                Toplam: <span className="text-slate-700 dark:text-zinc-300 font-medium">{fmt(kpis.totalSpendTL)} TL</span>
              </p>
            </div>
          </div>
          <div className="space-y-3.5">
            {campaignBudgets.map((c) => (
              <HorizontalBar
                key={c.name}
                label={c.name}
                value={c.spend}
                maxValue={campaignBudgets[0].spend * 1.05}
                color={c.color}
                suffix=" TL"
                sub={`%${c.percentage} · ROAS ${c.roas}×`}
              />
            ))}
          </div>
        </div>

        {/* Hedef bazlı ROAS */}
        <div className="card space-y-4">
          <div>
            <p className="text-slate-900 dark:text-zinc-100 font-semibold text-sm">Hedef Türüne Göre ROAS</p>
            <p className="text-slate-400 dark:text-zinc-500 text-xs mt-0.5">
              Genel ortalama:&nbsp;
              <span className="text-amber-600 dark:text-amber-400 font-bold">{kpis.avgRoas}×</span>
              &nbsp;· İdeal: 4×+
            </p>
          </div>
          <div className="space-y-3.5">
            {roasByObjective.map((r) => (
              <HorizontalBar
                key={r.label}
                label={r.label}
                value={r.roas}
                maxValue={maxRoas}
                color={r.color}
                suffix="×"
                sub={r.roas >= 4 ? '✓ Hedef üstü performans' : r.roas >= 2.5 ? '— Orta performans' : '↓ İyileştirme gerekli'}
              />
            ))}
          </div>

          {/* ROAS eşik açıklaması */}
          <div className="flex gap-3 pt-2 border-t border-slate-200 dark:border-slate-800">
            {[
              { color: '#34d399', label: '4×+ Mükemmel' },
              { color: '#f59e0b', label: '2.5–4× Orta'  },
              { color: '#f87171', label: '<2.5 Düşük'    },
            ].map(({ color, label }) => (
              <div key={label} className="flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: color }} />
                <span className="text-slate-400 dark:text-zinc-600 text-[10px]">{label}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

    </div>
  );
}
