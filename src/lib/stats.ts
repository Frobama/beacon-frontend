import type { IncidentSummary } from '@/graphql/operations';

const ACTIVE_STATUSES = new Set(['TRIGGERED', 'ACKNOWLEDGED', 'MITIGATING']);
const RESOLVED_STATUSES = new Set(['RESOLVED', 'POSTMORTEM']);
const DAY_MS = 86_400_000;

export interface Trend {
  pct: number;
  direction: 'up' | 'down' | 'flat';
  good: boolean;
}

export interface DashboardStats {
  total: number;
  active: number;
  critical: number;
  resolved: number;
  mttrMs: number | null;
  createdTrend: Trend | null;
  resolvedTrend: Trend | null;
  mttrTrend: Trend | null;
}

function pctChange(current: number, previous: number): number | null {
  if (previous <= 0) return null;
  return ((current - previous) / previous) * 100;
}

function buildTrend(pct: number | null, upIsGood: boolean): Trend | null {
  if (pct === null || !Number.isFinite(pct)) return null;
  const direction = Math.abs(pct) < 0.5 ? 'flat' : pct > 0 ? 'up' : 'down';
  const good = direction === 'flat' ? true : (direction === 'up') === upIsGood;
  return { pct, direction, good };
}

export function computeStats(incidents: IncidentSummary[]): DashboardStats {
  const now = Date.now();
  const last7Start = now - 7 * DAY_MS;
  const prev7Start = now - 14 * DAY_MS;

  let active = 0;
  let critical = 0;
  let resolved = 0;
  let durationSum = 0;
  let durationCount = 0;
  let createdLast = 0;
  let createdPrev = 0;
  let resolvedLast = 0;
  let resolvedPrev = 0;
  let durationLastSum = 0;
  let durationLastCount = 0;
  let durationPrevSum = 0;
  let durationPrevCount = 0;

  for (const incident of incidents) {
    if (ACTIVE_STATUSES.has(incident.status)) active += 1;
    if (incident.severity === 'CRITICAL') critical += 1;
    if (RESOLVED_STATUSES.has(incident.status)) resolved += 1;

    const created = new Date(incident.createdAt).getTime();
    if (created >= last7Start) createdLast += 1;
    else if (created >= prev7Start) createdPrev += 1;

    if (incident.resolvedAt) {
      const resolvedAt = new Date(incident.resolvedAt).getTime();
      const duration = resolvedAt - created;
      if (Number.isFinite(duration) && duration >= 0) {
        durationSum += duration;
        durationCount += 1;
      }

      if (resolvedAt >= last7Start) {
        resolvedLast += 1;
        if (duration >= 0) {
          durationLastSum += duration;
          durationLastCount += 1;
        }
      } else if (resolvedAt >= prev7Start) {
        resolvedPrev += 1;
        if (duration >= 0) {
          durationPrevSum += duration;
          durationPrevCount += 1;
        }
      }
    }
  }

  const mttrMs = durationCount ? durationSum / durationCount : null;
  const mttrLast = durationLastCount ? durationLastSum / durationLastCount : null;
  const mttrPrev = durationPrevCount ? durationPrevSum / durationPrevCount : null;

  return {
    total: incidents.length,
    active,
    critical,
    resolved,
    mttrMs,
    createdTrend: buildTrend(pctChange(createdLast, createdPrev), false),
    resolvedTrend: buildTrend(pctChange(resolvedLast, resolvedPrev), true),
    mttrTrend: buildTrend(
      mttrLast === null || mttrPrev === null ? null : pctChange(mttrLast, mttrPrev),
      false,
    ),
  };
}

export function formatDuration(ms: number | null): string {
  if (ms === null || !Number.isFinite(ms)) return '—';
  const minutes = Math.max(0, Math.round(ms / 60_000));
  if (minutes < 60) return `${minutes} min`;
  const hours = Math.floor(minutes / 60);
  const remainingMinutes = minutes % 60;
  if (hours < 24) {
    return remainingMinutes ? `${hours} h ${remainingMinutes} min` : `${hours} h`;
  }
  const days = Math.floor(hours / 24);
  const remainingHours = hours % 24;
  return remainingHours ? `${days} d ${remainingHours} h` : `${days} d`;
}
