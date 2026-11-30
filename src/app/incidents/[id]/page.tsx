'use client';

import { useApolloClient, useMutation, useQuery, useSubscription } from '@apollo/client';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useRef, useState } from 'react';
import { AiAnalysisPanel } from '@/components/ai/AiAnalysisPanel';
import { SeverityBadge, StatusBadge } from '@/components/Badges';
import { DiagnosisPanel } from '@/components/diagnosis/DiagnosisPanel';
import {
  ArrowLeft,
  Bolt,
  Check,
  CheckCircle,
  Clock,
  FileText,
  Inbox,
  Server,
} from '@/components/icons';
import { GeneratePostmortemButton } from '@/components/postmortem/GeneratePostmortemButton';
import { RunbooksPanel, type RunbookPrefill } from '@/components/runbooks/RunbooksPanel';
import { EmptyState } from '@/components/ui/EmptyState';
import { Modal } from '@/components/ui/Modal';
import { useToast } from '@/components/ui/ToastProvider';
import {
  ACKNOWLEDGE_INCIDENT,
  ESCALATE_INCIDENT,
  GET_INCIDENT,
  INCIDENT_UPDATED,
  RESOLVE_INCIDENT,
  type DiagnosisRecommendation,
  type IncidentDetail,
} from '@/graphql/operations';
import { formatDate } from '@/lib/format';
import { initials } from '@/lib/names';
import { useLiveStatus } from '../../providers';

export default function IncidentDetailPage() {
  const { id } = useParams<{ id: string }>();
  const liveStatus = useLiveStatus();
  const client = useApolloClient();
  const { toast } = useToast();
  const [resolveOpen, setResolveOpen] = useState(false);
  const [runbookPrefill, setRunbookPrefill] = useState<RunbookPrefill | null>(null);
  const prefillCounter = useRef(0);

  const { data, loading, error } = useQuery<{ incident: IncidentDetail | null }>(GET_INCIDENT, {
    variables: { id },
    pollInterval: liveStatus === 'live' ? 0 : 60_000,
    errorPolicy: 'all',
  });

  useSubscription(INCIDENT_UPDATED, {
    variables: { id },
    onData: ({ client, data: result }) => {
      const incident = result.data?.incidentUpdated as IncidentDetail | undefined;
      if (incident) client.writeQuery({ query: GET_INCIDENT, variables: { id }, data: { incident } });
    },
  });

  const [acknowledge, acknowledgeState] = useMutation(ACKNOWLEDGE_INCIDENT, {
    variables: { id },
    refetchQueries: ['Incident'],
  });
  const [resolve, resolveState] = useMutation(RESOLVE_INCIDENT, {
    variables: { id },
    refetchQueries: ['Incident'],
  });
  const [escalate, escalateState] = useMutation(ESCALATE_INCIDENT, {
    variables: { id },
    refetchQueries: ['Incident'],
    onCompleted: () => {
      // El timeline lo escribe el servicio de incidentes al consumir los eventos de NATS,
      // que llegan un instante después de la mutación: refrescamos de nuevo con un pequeño retardo.
      setTimeout(() => {
        void client.refetchQueries({ include: ['Incident'] });
      }, 800);
    },
  });

  const incident = data?.incident;
  const actionError = acknowledgeState.error ?? resolveState.error ?? escalateState.error;

  function prefillRunbook(recommendation: DiagnosisRecommendation) {
    prefillCounter.current += 1;
    setRunbookPrefill({
      runbookId: recommendation.runbookId,
      params: recommendation.params,
      nonce: prefillCounter.current,
    });
  }

  async function handleAcknowledge() {
    try {
      await acknowledge();
      toast({ variant: 'success', title: 'Incidente reconocido' });
    } catch (err) {
      toast({
        variant: 'error',
        title: 'No se pudo reconocer',
        description: err instanceof Error ? err.message : undefined,
      });
    }
  }

  async function handleResolve() {
    try {
      await resolve();
      setResolveOpen(false);
      toast({ variant: 'success', title: 'Incidente resuelto' });
    } catch (err) {
      toast({
        variant: 'error',
        title: 'No se pudo resolver',
        description: err instanceof Error ? err.message : undefined,
      });
    }
  }

  async function handleEscalate() {
    try {
      await escalate();
      toast({
        variant: 'success',
        title: 'Incidente escalado',
        description: 'Se notificó al siguiente nivel de la política.',
      });
    } catch (err) {
      toast({
        variant: 'error',
        title: 'No se pudo escalar',
        description: err instanceof Error ? err.message : undefined,
      });
    }
  }

  if (loading && !data) {
    return <p className="muted">Cargando…</p>;
  }
  if (!incident) {
    if (error) {
      return <p className="error">No se pudo cargar: {error.message}</p>;
    }
    return (
      <section className="card">
        <EmptyState
          icon={<Inbox />}
          title="No se encontró el incidente"
          description="Puede que haya sido eliminado o el enlace sea incorrecto."
          action={
            <Link href="/" className="btn btn-secondary btn-sm">
              <ArrowLeft /> Volver a incidentes
            </Link>
          }
        />
      </section>
    );
  }

  const canAcknowledge = incident.status === 'TRIGGERED';
  const canResolve = incident.status !== 'RESOLVED' && incident.status !== 'POSTMORTEM';
  const canGeneratePostmortem = incident.status === 'RESOLVED';

  return (
    <>
      <Link href="/" className="back-link">
        <ArrowLeft /> Volver a incidentes
      </Link>

      <section className="card">
        <div className="detail-head">
          <div className="detail-head-main">
            <h1 className="detail-title">{incident.title}</h1>
            <div className="detail-badges">
              <StatusBadge status={incident.status} />
              <SeverityBadge severity={incident.severity} />
              <span className="detail-id">{incident.id}</span>
            </div>
          </div>
          <div className="toolbar-actions">
            {canAcknowledge && (
              <button
                type="button"
                className="btn btn-primary"
                onClick={handleAcknowledge}
                disabled={acknowledgeState.loading}
              >
                <Check /> {acknowledgeState.loading ? 'Reconociendo…' : 'Reconocer'}
              </button>
            )}
            {canResolve && (
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => setResolveOpen(true)}
                disabled={resolveState.loading}
              >
                <CheckCircle /> Resolver
              </button>
            )}
            {incident.postmortem ? (
              <Link href={`/postmortems/${incident.id}`} className="btn btn-secondary">
                <FileText />
                {incident.postmortem.status === 'PUBLISHED' ? 'Ver postmortem' : 'Editar postmortem'}
              </Link>
            ) : (
              <GeneratePostmortemButton
                incidentId={incident.id}
                disabled={!canGeneratePostmortem}
              />
            )}
          </div>
        </div>

        {actionError && <p className="error inline-error">{actionError.message}</p>}

        <div className="details-grid">
          <div className="detail">
            <span className="detail-label">Servicio</span>
            <span className="detail-value service-name">
              <Server /> {incident.service}
            </span>
          </div>
          <div className="detail">
            <span className="detail-label">Responsable</span>
            <span className="detail-value">
              {incident.assigneeId ? (
                <span className="assignee">
                  <span className="avatar" aria-hidden="true">
                    {initials(incident.assigneeId)}
                  </span>
                  {incident.assigneeId}
                </span>
              ) : (
                <span className="muted">Sin asignar</span>
              )}
            </span>
          </div>
          <div className="detail">
            <span className="detail-label">Creado</span>
            <span className="detail-value">{formatDate(incident.createdAt)}</span>
          </div>
          <div className="detail">
            <span className="detail-label">Actualizado</span>
            <span className="detail-value">{formatDate(incident.updatedAt)}</span>
          </div>
          <div className="detail">
            <span className="detail-label">Resuelto</span>
            <span className="detail-value">{formatDate(incident.resolvedAt)}</span>
          </div>
        </div>

        {canResolve && (
          <div className="detail-actions">
            <button
              type="button"
              className="btn btn-secondary"
              onClick={handleEscalate}
              disabled={escalateState.loading}
            >
              <Bolt /> {escalateState.loading ? 'Escalando…' : 'Escalar ahora'}
            </button>
            <span className="detail-actions-note">
              Notifica de inmediato al siguiente nivel de la política de escalamiento.
            </span>
          </div>
        )}
      </section>

      <AiAnalysisPanel incidentId={incident.id} currentSeverity={incident.severity} />

      <DiagnosisPanel
        incidentId={incident.id}
        onRequestRecommendation={prefillRunbook}
      />

      <RunbooksPanel
        key={runbookPrefill ? `runbooks-${runbookPrefill.nonce}` : 'runbooks'}
        incidentId={incident.id}
        prefill={runbookPrefill}
      />

      <section className="card">
        <div className="card-head">
          <h2 className="card-title">Alertas asociadas</h2>
        </div>
        {incident.alerts == null && (
          <p className="muted section-gap">
            No se pudieron cargar las alertas (servicio no disponible).
          </p>
        )}
        {incident.alerts != null && incident.alerts.length === 0 && (
          <EmptyState
            icon={<Inbox />}
            title="Sin alertas asociadas"
            description="Este incidente no tiene alertas vinculadas."
          />
        )}
        {incident.alerts != null && incident.alerts.length > 0 && (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Título</th>
                  <th>Severidad</th>
                  <th>Veces</th>
                  <th>Etiquetas</th>
                  <th>Última vez</th>
                </tr>
              </thead>
              <tbody>
                {incident.alerts.map((alert) => (
                  <tr key={alert.id}>
                    <td>{alert.title}</td>
                    <td>
                      <SeverityBadge severity={alert.severity} />
                    </td>
                    <td>{alert.occurrences}</td>
                    <td className="labels">
                      {alert.labels.map((label) => (
                        <span className="chip" key={`${label.key}-${label.value}`}>
                          {label.key}={label.value}
                        </span>
                      ))}
                    </td>
                    <td className="cell-muted">{formatDate(alert.lastReceivedAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="card">
        <div className="card-head">
          <h2 className="card-title">Timeline</h2>
          <span className="muted" style={{ fontSize: '0.78rem' }}>
            <Clock style={{ verticalAlign: '-2px', marginRight: 4 }} />
            {incident.timeline.length} eventos
          </span>
        </div>
        {incident.timeline.length === 0 ? (
          <EmptyState icon={<Clock />} title="Sin eventos" description="Aún no hay actividad registrada." />
        ) : (
          <ol className="timeline">
            {incident.timeline.map((event) => (
              <li key={event.id} className="timeline-item">
                <span className="timeline-marker" aria-hidden="true" />
                <div className="timeline-content">
                  <p className="timeline-msg">{event.message}</p>
                  <div className="timeline-meta">
                    <span className="timeline-actor">{event.actor}</span>
                    <span className="timeline-time">{formatDate(event.createdAt)}</span>
                  </div>
                </div>
              </li>
            ))}
          </ol>
        )}
      </section>

      <Modal
        open={resolveOpen}
        onClose={() => setResolveOpen(false)}
        title="Resolver incidente"
        description="El incidente pasará a estado Resuelto y se detendrá el escalamiento."
        footer={
          <>
            <button
              type="button"
              className="btn btn-ghost"
              onClick={() => setResolveOpen(false)}
              disabled={resolveState.loading}
            >
              Cancelar
            </button>
            <button
              type="button"
              className="btn btn-primary"
              onClick={handleResolve}
              disabled={resolveState.loading}
            >
              {resolveState.loading ? (
                <>
                  <span className="spinner" /> Resolviendo…
                </>
              ) : (
                <>
                  <CheckCircle /> Sí, resolver
                </>
              )}
            </button>
          </>
        }
      />
    </>
  );
}
