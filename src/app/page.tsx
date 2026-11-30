'use client';

import { useApolloClient, useQuery, useSubscription } from '@apollo/client';
import Link from 'next/link';
import { useCallback, useMemo, useState } from 'react';
import { SeverityBadge, SEVERITY_LABEL, STATUS_LABEL, StatusBadge } from '@/components/Badges';
import { CreateIncidentForm } from '@/components/CreateIncidentForm';
import { RowMenu } from '@/components/dashboard/RowMenu';
import { StatCards } from '@/components/dashboard/StatCards';
import { ChevronDown, Inbox, Search, Server, X } from '@/components/icons';
import { EmptyState } from '@/components/ui/EmptyState';
import { Skeleton } from '@/components/ui/Skeleton';
import {
  LIST_INCIDENTS,
  INCIDENT_OPENED,
  INCIDENT_UPDATED,
  SEVERITIES,
  STATUSES,
  type IncidentStatus,
  type IncidentSummary,
  type Severity,
} from '@/graphql/operations';
import { formatDate } from '@/lib/format';
import { initials } from '@/lib/names';
import { computeStats } from '@/lib/stats';
import { useLiveStatus } from './providers';

export default function IncidentsPage() {
  const [status, setStatus] = useState<IncidentStatus | ''>('');
  const [severity, setSeverity] = useState<Severity | ''>('');
  const [search, setSearch] = useState('');
  const client = useApolloClient();
  const liveStatus = useLiveStatus();
  const pollInterval = liveStatus === 'live' ? 0 : 60_000;

  const { data, loading, error } = useQuery<{ incidents: IncidentSummary[] }>(LIST_INCIDENTS, {
    variables: { status: status || null, severity: severity || null },
    pollInterval,
  });

  const statsQuery = useQuery<{ incidents: IncidentSummary[] }>(LIST_INCIDENTS, {
    variables: { status: null, severity: null },
    pollInterval,
  });

  const updateList = useCallback(
    (incident: IncidentSummary) => {
      const apply = (variables: { status: IncidentStatus | null; severity: Severity | null }) => {
        client.cache.updateQuery<{ incidents: IncidentSummary[] }>(
          { query: LIST_INCIDENTS, variables },
          (previous) => {
            const matches =
              (!variables.status || incident.status === variables.status) &&
              (!variables.severity || incident.severity === variables.severity);
            const incidents = (previous?.incidents ?? []).filter(
              (item) => item.id !== incident.id,
            );
            if (matches) incidents.unshift(incident);
            return { incidents };
          },
        );
      };

      apply({ status: status || null, severity: severity || null });
      // Mantiene sincronizadas las estadísticas globales cuando hay filtros activos.
      if (status || severity) apply({ status: null, severity: null });
    },
    [client, severity, status],
  );

  useSubscription(INCIDENT_OPENED, {
    onData: ({ data: result }) => {
      const incident = result.data?.incidentOpened as IncidentSummary | undefined;
      if (incident) updateList(incident);
    },
  });
  useSubscription(INCIDENT_UPDATED, {
    variables: { id: null },
    onData: ({ data: result }) => {
      const incident = result.data?.incidentUpdated as IncidentSummary | undefined;
      if (incident) updateList(incident);
    },
  });

  const stats = useMemo(
    () => computeStats(statsQuery.data?.incidents ?? []),
    [statsQuery.data],
  );

  const filtered = useMemo(() => {
    const incidents = data?.incidents ?? [];
    const query = search.trim().toLowerCase();
    if (!query) return incidents;
    return incidents.filter((incident) => {
      return (
        incident.title.toLowerCase().includes(query) ||
        incident.service.toLowerCase().includes(query) ||
        (incident.assigneeId ?? '').toLowerCase().includes(query)
      );
    });
  }, [data, search]);

  const hasFilters = Boolean(status || severity || search.trim());

  const resetFilters = () => {
    setStatus('');
    setSeverity('');
    setSearch('');
  };

  const showEmpty = data && filtered.length === 0;

  return (
    <>
      <div className="page-header">
        <div>
          <h1 className="page-title">Incidentes</h1>
          <p className="page-subtitle">
            Monitorea, reconoce y resuelve incidentes en tiempo real.
          </p>
        </div>
      </div>

      <StatCards stats={stats} loading={statsQuery.loading && !statsQuery.data} />

      <CreateIncidentForm />

      <section className="card">
        <div className="toolbar">
          <div className="toolbar-left">
            <h2 className="card-title">Todos los incidentes</h2>
            {!loading && <span className="result-count">{filtered.length} resultados</span>}
          </div>
          <div className="toolbar-right">
            <div className="search">
              <Search className="search-icon" />
              <input
                className="input search-input"
                placeholder="Buscar por título, servicio o responsable"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                aria-label="Buscar incidentes"
              />
              {search && (
                <button
                  type="button"
                  className="search-clear"
                  onClick={() => setSearch('')}
                  aria-label="Limpiar búsqueda"
                >
                  <X />
                </button>
              )}
            </div>

            <div className="input-wrap">
              <select
                className="select filter-select"
                aria-label="Filtrar por estado"
                value={status}
                onChange={(event) => setStatus(event.target.value as IncidentStatus | '')}
              >
                <option value="">Todos los estados</option>
                {STATUSES.map((option) => (
                  <option key={option} value={option}>
                    {STATUS_LABEL[option]}
                  </option>
                ))}
              </select>
              <ChevronDown className="select-chevron" />
            </div>

            <div className="input-wrap">
              <select
                className="select filter-select"
                aria-label="Filtrar por severidad"
                value={severity}
                onChange={(event) => setSeverity(event.target.value as Severity | '')}
              >
                <option value="">Todas las severidades</option>
                {SEVERITIES.map((option) => (
                  <option key={option} value={option}>
                    {SEVERITY_LABEL[option]}
                  </option>
                ))}
              </select>
              <ChevronDown className="select-chevron" />
            </div>

            {hasFilters && (
              <button type="button" className="btn btn-ghost btn-sm" onClick={resetFilters}>
                <X /> Limpiar
              </button>
            )}
          </div>
        </div>

        {error && <p className="error inline-error">No se pudo cargar: {error.message}</p>}

        {loading && !data && (
          <div className="table-wrap" aria-hidden="true">
            {Array.from({ length: 6 }).map((_, index) => (
              <div className="skeleton-row" key={index}>
                {Array.from({ length: 6 }).map((__, cell) => (
                  <Skeleton key={cell} />
                ))}
              </div>
            ))}
          </div>
        )}

        {showEmpty &&
          (hasFilters ? (
            <EmptyState
              icon={<Search />}
              title="No se encontraron incidentes"
              description="Ningún incidente coincide con la búsqueda o los filtros aplicados."
              action={
                <button type="button" className="btn btn-secondary btn-sm" onClick={resetFilters}>
                  Limpiar filtros
                </button>
              }
            />
          ) : (
            <EmptyState
              icon={<Inbox />}
              title="Aún no hay incidentes"
              description="Cuando se detecte un incidente aparecerá aquí. También puedes crear uno manualmente."
            />
          ))}

        {filtered.length > 0 && (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Título</th>
                  <th>Servicio</th>
                  <th>Severidad</th>
                  <th>Estado</th>
                  <th>Responsable</th>
                  <th>Creado</th>
                  <th aria-label="Acciones" />
                </tr>
              </thead>
              <tbody>
                {filtered.map((incident) => (
                  <tr
                    key={incident.id}
                    className={incident.severity === 'CRITICAL' ? 'row-critical' : undefined}
                  >
                    <td className="cell-title">
                      <Link href={`/incidents/${incident.id}`} className="cell-link">
                        {incident.title}
                      </Link>
                    </td>
                    <td>
                      <span className="service-name">
                        <Server />
                        {incident.service}
                      </span>
                    </td>
                    <td>
                      <SeverityBadge severity={incident.severity} />
                    </td>
                    <td>
                      <StatusBadge status={incident.status} />
                    </td>
                    <td>
                      {incident.assigneeId ? (
                        <span className="assignee">
                          <span className="avatar" aria-hidden="true">
                            {initials(incident.assigneeId)}
                          </span>
                          {incident.assigneeId}
                        </span>
                      ) : (
                        <span className="cell-muted">Sin asignar</span>
                      )}
                    </td>
                    <td className="cell-muted">
                      <time dateTime={incident.createdAt}>{formatDate(incident.createdAt)}</time>
                    </td>
                    <td className="cell-actions">
                      <RowMenu incident={incident} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </>
  );
}
