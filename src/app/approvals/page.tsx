'use client';

import { useMutation, useQuery, useSubscription } from '@apollo/client';
import Link from 'next/link';
import { useMemo, useState } from 'react';
import { ArrowUpRight, Check, Clock, ShieldCheck, X } from '@/components/icons';
import { EmptyState } from '@/components/ui/EmptyState';
import { Modal } from '@/components/ui/Modal';
import { useToast } from '@/components/ui/ToastProvider';
import {
  APPROVE_RUNBOOK,
  PENDING_APPROVALS,
  REJECT_RUNBOOK,
  RUNBOOKS,
  RUNBOOK_EXECUTION_UPDATED,
  type RunbookDefinition,
  type RunbookExecution,
} from '@/graphql/operations';
import { useAuth } from '@/lib/auth-context';
import { formatDate } from '@/lib/format';
import { RISK_LABEL, kubectlPreview, riskBadgeClass } from '@/lib/runbook-labels';

function deploymentOf(execution: RunbookExecution): string {
  return execution.params.find((param) => param.key === 'deployment')?.value ?? '';
}

export default function ApprovalsPage() {
  const { hasRole, user } = useAuth();
  const { toast } = useToast();

  const { data, loading, error, refetch } = useQuery<{
    pendingApprovals: RunbookExecution[];
  }>(PENDING_APPROVALS, {
    fetchPolicy: 'cache-and-network',
    errorPolicy: 'all',
    pollInterval: 30_000,
  });

  const { data: catalogData } = useQuery<{ runbooks: RunbookDefinition[] }>(RUNBOOKS);

  useSubscription(RUNBOOK_EXECUTION_UPDATED, {
    onData: ({ client }) => {
      void client.refetchQueries({ include: ['PendingApprovals'] });
    },
  });

  const [approveMutation] = useMutation(APPROVE_RUNBOOK);
  const [rejectMutation] = useMutation(REJECT_RUNBOOK);

  const [busyId, setBusyId] = useState<string | null>(null);
  const [confirming, setConfirming] = useState<RunbookExecution | null>(null);
  const [confirmText, setConfirmText] = useState('');
  const [rejecting, setRejecting] = useState<RunbookExecution | null>(null);
  const [rejectReason, setRejectReason] = useState('');

  const definitions = useMemo(() => {
    const map = new Map<string, RunbookDefinition>();
    for (const definition of catalogData?.runbooks ?? []) {
      map.set(definition.id, definition);
    }
    return map;
  }, [catalogData?.runbooks]);

  const pending = data?.pendingApprovals ?? [];

  // Four-eyes rule: an approver cannot approve their own request.
  function canAct(execution: RunbookExecution): boolean {
    if (!hasRole('approver')) return false;
    if (user && execution.requestedBy === user.username) return false;
    return true;
  }

  async function approve(execution: RunbookExecution) {
    setBusyId(execution.id);
    try {
      await approveMutation({ variables: { executionId: execution.id } });
      toast({
        variant: 'success',
        title: 'Runbook aprobado',
        description: 'La ejecución arrancó; sigue su resultado en el incidente.',
      });
      setConfirming(null);
      setConfirmText('');
      await refetch();
    } catch (err) {
      toast({
        variant: 'error',
        title: 'No se pudo aprobar',
        description: err instanceof Error ? err.message : undefined,
      });
    } finally {
      setBusyId(null);
    }
  }

  function handleApprove(execution: RunbookExecution) {
    // High-risk actions require an explicit confirmation (typing the deployment).
    if (execution.risk === 'HIGH') {
      setConfirming(execution);
      setConfirmText('');
      return;
    }
    void approve(execution);
  }

  async function handleReject() {
    if (!rejecting) return;
    const reason = rejectReason.trim();
    if (!reason) return;
    setBusyId(rejecting.id);
    try {
      await rejectMutation({ variables: { executionId: rejecting.id, reason } });
      toast({ variant: 'success', title: 'Runbook rechazado' });
      setRejecting(null);
      setRejectReason('');
      await refetch();
    } catch (err) {
      toast({
        variant: 'error',
        title: 'No se pudo rechazar',
        description: err instanceof Error ? err.message : undefined,
      });
    } finally {
      setBusyId(null);
    }
  }

  const highRiskTarget = confirming ? deploymentOf(confirming) : '';
  const highRiskConfirmed =
    !!confirming && highRiskTarget !== '' && confirmText.trim() === highRiskTarget;
  const confirmingDefinition = confirming ? definitions.get(confirming.runbookId) : undefined;

  return (
    <>
      <div className="page-header">
        <div>
          <h1 className="page-title">Aprobaciones</h1>
          <p className="page-subtitle">
            Cola de runbooks pendientes de aprobación humana. Ninguna acción se ejecuta
            sin una aprobación válida.
          </p>
        </div>
      </div>

      {error && !data && (
        <p className="error">No se pudo cargar la cola: {error.message}</p>
      )}

      {loading && !data ? (
        <p className="muted">Cargando…</p>
      ) : pending.length === 0 ? (
        <section className="card">
          <EmptyState
            icon={<ShieldCheck />}
            title="No hay aprobaciones pendientes"
            description="Cuando alguien solicite un runbook aparecerá aquí para su aprobación."
          />
        </section>
      ) : (
        <div className="approval-list">
          {pending.map((execution) => {
            const definition = definitions.get(execution.runbookId);
            const allowed = canAct(execution);
            const selfRequest = !!user && execution.requestedBy === user.username;
            const busy = busyId === execution.id;
            return (
              <article className="card approval-card" key={execution.id}>
                <div className="approval-head">
                  <div className="approval-head-main">
                    <h2 className="approval-runbook">{execution.runbookId}</h2>
                    {definition && (
                      <p className="approval-desc">{definition.description}</p>
                    )}
                  </div>
                  <div className="approval-badges">
                    <span className={riskBadgeClass(execution.risk)}>
                      {RISK_LABEL[execution.risk]}
                    </span>
                    <span className="badge exec-status exec-pending_approval">
                      Pendiente
                    </span>
                  </div>
                </div>

                <div className="approval-meta">
                  <span className="approval-meta-item">
                    <Clock /> {formatDate(execution.requestedAt)}
                  </span>
                  <span className="approval-meta-item">
                    Solicitado por <strong>{execution.requestedBy}</strong>
                  </span>
                  <Link
                    href={`/incidents/${execution.incidentId}`}
                    className="approval-link"
                  >
                    Ver incidente <ArrowUpRight />
                  </Link>
                </div>

                {execution.params.length > 0 && (
                  <div className="runbook-exec-params">
                    {execution.params.map((param) => (
                      <span className="chip chip-mono" key={param.key}>
                        {param.key}={param.value}
                      </span>
                    ))}
                  </div>
                )}

                {definition && (
                  <pre className="kubectl-snippet">
                    {kubectlPreview(definition.kubectlEquivalent, execution.params)}
                  </pre>
                )}

                {definition?.requiresPreviousRevision && (
                  <p className="hint">
                    Requiere que exista una revisión anterior del deployment.
                  </p>
                )}

                <div className="approval-actions">
                  <button
                    type="button"
                    className="btn btn-primary"
                    onClick={() => handleApprove(execution)}
                    disabled={!allowed || busy}
                  >
                    <Check /> {busy ? 'Procesando…' : 'Aprobar'}
                  </button>
                  <button
                    type="button"
                    className="btn btn-danger"
                    onClick={() => {
                      setRejecting(execution);
                      setRejectReason('');
                    }}
                    disabled={!allowed || busy}
                  >
                    <X /> Rechazar
                  </button>
                </div>

                {!allowed && (
                  <p className="hint approval-blocked">
                    {selfRequest
                      ? 'No puedes aprobar tu propia solicitud (regla de cuatro ojos).'
                      : 'Necesitas el rol approver para aprobar o rechazar.'}
                  </p>
                )}
              </article>
            );
          })}
        </div>
      )}

      <Modal
        open={!!confirming}
        onClose={() => {
          setConfirming(null);
          setConfirmText('');
        }}
        title="Confirmar acción de alto riesgo"
        description={
          confirming
            ? `Vas a ejecutar «${confirming.runbookId}». Para confirmar, escribe el nombre del deployment.`
            : undefined
        }
        footer={
          <>
            <button
              type="button"
              className="btn btn-ghost"
              onClick={() => {
                setConfirming(null);
                setConfirmText('');
              }}
            >
              Cancelar
            </button>
            <button
              type="button"
              className="btn btn-danger"
              onClick={() => confirming && void approve(confirming)}
              disabled={!highRiskConfirmed || busyId === confirming?.id}
            >
              <Check /> Ejecutar de todas formas
            </button>
          </>
        }
      >
        <div className="field">
          <label className="field-label" htmlFor="confirm-deployment">
            Deployment
          </label>
          <input
            id="confirm-deployment"
            className="input"
            value={confirmText}
            onChange={(event) => setConfirmText(event.target.value)}
            placeholder={highRiskTarget || 'nombre del deployment'}
            autoFocus
          />
          <span className="field-hint">
            Escribe exactamente <code>{highRiskTarget || '—'}</code> para confirmar.
          </span>
        </div>
        {confirmingDefinition && (
          <pre className="kubectl-snippet">
            {kubectlPreview(
              confirmingDefinition.kubectlEquivalent,
              confirming?.params ?? [],
            )}
          </pre>
        )}
      </Modal>

      <Modal
        open={!!rejecting}
        onClose={() => {
          setRejecting(null);
          setRejectReason('');
        }}
        title="Rechazar runbook"
        description={
          rejecting
            ? `Indica por qué no se ejecutará «${rejecting.runbookId}».`
            : undefined
        }
        footer={
          <>
            <button
              type="button"
              className="btn btn-ghost"
              onClick={() => {
                setRejecting(null);
                setRejectReason('');
              }}
            >
              Cancelar
            </button>
            <button
              type="button"
              className="btn btn-danger"
              onClick={() => void handleReject()}
              disabled={!rejectReason.trim() || busyId === rejecting?.id}
            >
              <X /> Rechazar
            </button>
          </>
        }
      >
        <div className="field">
          <label className="field-label" htmlFor="reject-reason">
            Motivo del rechazo
          </label>
          <textarea
            id="reject-reason"
            className="textarea textarea-sm"
            value={rejectReason}
            onChange={(event) => setRejectReason(event.target.value)}
            placeholder="Explica por qué esta acción no se debe ejecutar."
            autoFocus
          />
        </div>
      </Modal>
    </>
  );
}
