'use client';

import type { ReactNode } from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowDownRight,
  ArrowUpRight,
  CheckCircle,
  Clock,
  Radio,
} from '@/components/icons';
import { Skeleton } from '@/components/ui/Skeleton';
import { formatDuration, type DashboardStats, type Trend } from '@/lib/stats';

function TrendPill({ trend }: { trend: Trend | null }) {
  if (!trend) return null;
  const icon =
    trend.direction === 'up' ? (
      <ArrowUpRight />
    ) : trend.direction === 'down' ? (
      <ArrowDownRight />
    ) : null;
  return (
    <span
      className={`stat-trend ${trend.good ? 'good' : 'bad'} ${trend.direction}`}
      title="Comparado con los 7 días previos"
    >
      {icon}
      {trend.pct > 0 ? '+' : ''}
      {Math.round(trend.pct)}%
      <span className="stat-trend-label">7d</span>
    </span>
  );
}

interface StatCardProps {
  icon: ReactNode;
  tone: 'primary' | 'success' | 'warning' | 'danger' | 'info';
  label: string;
  value: ReactNode;
  trend?: Trend | null;
  footnote?: string;
}

function StatCard({ icon, tone, label, value, trend, footnote }: StatCardProps) {
  return (
    <div className="stat-card">
      <div className="stat-top">
        <span className={`stat-icon tint-${tone}`}>{icon}</span>
        <span className="stat-label">{label}</span>
      </div>
      <div className="stat-value">{value}</div>
      <div className="stat-foot">
        {trend ? <TrendPill trend={trend} /> : <span className="stat-foot-muted">{footnote}</span>}
      </div>
    </div>
  );
}

export function StatCards({ stats, loading }: { stats: DashboardStats; loading: boolean }) {
  if (loading) {
    return (
      <div className="stats-grid" aria-hidden="true">
        {Array.from({ length: 5 }).map((_, index) => (
          <Skeleton key={index} className="skeleton-stat" />
        ))}
      </div>
    );
  }

  return (
    <div className="stats-grid">
      <StatCard
        icon={<Activity />}
        tone="primary"
        label="Total incidentes"
        value={stats.total}
        trend={stats.createdTrend}
        footnote="Sin incidentes registrados"
      />
      <StatCard
        icon={<Radio />}
        tone="warning"
        label="Activos"
        value={stats.active}
        footnote="Requieren atención"
      />
      <StatCard
        icon={<AlertTriangle />}
        tone="danger"
        label="Críticos"
        value={stats.critical}
        footnote="Severidad crítica"
      />
      <StatCard
        icon={<CheckCircle />}
        tone="success"
        label="Resueltos"
        value={stats.resolved}
        trend={stats.resolvedTrend}
        footnote="Sin resoluciones aún"
      />
      <StatCard
        icon={<Clock />}
        tone="info"
        label="MTTR"
        value={formatDuration(stats.mttrMs)}
        trend={stats.mttrTrend}
        footnote="Sin datos de resolución"
      />
    </div>
  );
}
