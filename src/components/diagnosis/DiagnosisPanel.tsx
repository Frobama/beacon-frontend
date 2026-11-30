'use client';

import { useMutation } from '@apollo/client';
import { useState } from 'react';
import { SeverityBadge } from '@/components/Badges';
import {
  Activity,
  AlertTriangle,
  Bolt,
  ChevronDown,
  Info,
  Server,
} from '@/components/icons';
import { EmptyState } from '@/components/ui/EmptyState';
import { Skeleton } from '@/components/ui/Skeleton';
import { useToast } from '@/components/ui/ToastProvider';
import {
  DIAGNOSE_INCIDENT,
  type Diagnosis,
  type DiagnosisFinding,
  type DiagnosisRecommendation,
} from '@/graphql/operations';
import { useAuth } from '@/lib/auth-context';
import { formatDate } from '@/lib/format';
import { RISK_LABEL } from '@/lib/runbook-labels';

interface Props {
  incidentId: string;
  /** Called when the user asks to run a suggested runbook. */
  onRequestRecommendation?: (recommendation: DiagnosisRecommendation) => void;
}

function confidenceLabel(value: number): string {
  if (value >= 0.85) return 'Alta';
  if (value >= 0.65) return 'Media';
  return 'Baja';
}

function FindingCard({ finding }: { finding: DiagnosisFinding }) {
  return (
    <div className="diagnosis-finding">
      <div className="diagnosis-finding-head">
        <SeverityBadge severity={finding.severity} />
        <span className="diagnosis-finding-title">{finding.title}</span>
        <span className="diagnosis-confidence">
          Confianza {confidenceLabel(finding.confidence)} (
          {Math.round(finding.confidence * 100)}%)
        </span>
      </div>
      <p className="diagnosis-cause">{finding.probableCause}</p>
      {finding.evidenceRefs.length > 0 && (
        <div className="diagnosis-refs">
          {finding.evidenceRefs.map((ref) => (
            <span className="chip chip-mono" key={ref}>
              {ref}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}

function RecommendationCard({
  recommendation,
  onRequest,
}: {
  recommendation: DiagnosisRecommendation;
  onRequest?: () => void;
}) {
  return (
    <div className="diagnosis-recommendation">
      <div className="diagnosis-recommendation-head">
        <span className="diagnosis-runbook">{recommendation.runbookId}</span>
        <span className={`badge risk-${recommendation.risk.toLowerCase()}`}>
          {RISK_LABEL[recommendation.risk]}
        </span>
      </div>
      <p className="diagnosis-recommendation-reason">{recommendation.reason}</p>
      {recommendation.params.length > 0 && (
        <div className="diagnosis-refs">
          {recommendation.params.map((param) => (
            <span className="chip chip-mono" key={param.key}>
              {param.key}={param.value}
            </span>
          ))}
        </div>
      )}
      {onRequest && (
        <div className="diagnosis-recommendation-actions">
          <button type="button" className="btn btn-secondary btn-sm" onClick={onRequest}>
            <Bolt /> Solicitar este runbook
          </button>
        </div>
      )}
    </div>
  );
}

export function DiagnosisPanel({ incidentId, onRequestRecommendation }: Props) {
  const { toast } = useToast();
  const { hasRole } = useAuth();
  const canRequest = hasRole('operator');
  const [diagnosis, setDiagnosis] = useState<Diagnosis | null>(null);
  const [run, { loading }] = useMutation<{ diagnoseIncident: Diagnosis }>(
    DIAGNOSE_INCIDENT,
    {
      variables: { id: incidentId },
      onCompleted: (data) => {
        setDiagnosis(data.diagnoseIncident);
        toast({ variant: 'success', title: 'Diagnóstico completado' });
      },
      onError: (err) => {
        toast({
          variant: 'error',
          title: 'No se pudo diagnosticar',
          description: err.message,
        });
      },
    },
  );

  const evidence = diagnosis?.evidence;
  const deployment = evidence?.deployment;

  return (
    <section className="card">
      <div className="card-head">
        <span className="ai-title">
          <Activity /> Diagnóstico del cluster
        </span>
        <button
          type="button"
          className="btn btn-secondary btn-sm"
          onClick={() => run().catch(() => undefined)}
          disabled={loading}
        >
          {loading ? (
            <>
              <span className="spinner" /> Diagnosticando…
            </>
          ) : (
            <>
              <Activity /> {diagnosis ? 'Actualizar diagnóstico' : 'Diagnosticar'}
            </>
          )}
        </button>
      </div>

      {!diagnosis && !loading && (
        <EmptyState
          icon={<Info />}
          title="Sin diagnóstico todavía"
          description="Consulta el estado real del workload en el cluster (solo lectura). No modifica nada."
        />
      )}

      {loading && (
        <div className="diagnosis-loading">
          <Skeleton className="skeleton-line" />
          <Skeleton className="skeleton-line" />
          <Skeleton className="skeleton-line short" />
        </div>
      )}

      {diagnosis && !loading && (
        <div className="ai-body">
          <div className="diagnosis-meta">
            <span className="chip chip-mono">
              <Server /> {diagnosis.namespace}/{diagnosis.deployment}
            </span>
            <span
              className={`badge ${
                diagnosis.healthy ? 'status-resolved' : 'severity-high'
              }`}
            >
              <span className="badge-dot" aria-hidden="true" />
              {diagnosis.healthy ? 'Saludable' : 'Con problemas'}
            </span>
            <span className="muted diagnosis-timestamp">
              Generado {formatDate(diagnosis.generatedAt)}
            </span>
          </div>

          <div>
            <h3 className="ai-section-title">
              Hallazgos ({diagnosis.findings.length})
            </h3>
            {diagnosis.findings.length === 0 ? (
              <p className="hint">
                No se detectaron anomalías en el estado del workload.
              </p>
            ) : (
              <div className="diagnosis-findings">
                {diagnosis.findings.map((finding) => (
                  <FindingCard key={finding.id} finding={finding} />
                ))}
              </div>
            )}
          </div>

          {diagnosis.recommendations.length > 0 && (
            <div>
              <h3 className="ai-section-title">
                Acciones recomendadas ({diagnosis.recommendations.length})
              </h3>
              <p className="hint diagnosis-recommendations-note">
                Sugerencias basadas en la evidencia. Solicítalas para ejecutarlas con
                aprobación humana.
              </p>
              <div className="diagnosis-recommendations">
                {diagnosis.recommendations.map((recommendation) => (
                  <RecommendationCard
                    key={recommendation.runbookId}
                    recommendation={recommendation}
                    onRequest={
                      canRequest && onRequestRecommendation
                        ? () => onRequestRecommendation(recommendation)
                        : undefined
                    }
                  />
                ))}
              </div>
            </div>
          )}

          {evidence && deployment && (
            <details className="diagnosis-evidence">
              <summary className="diagnosis-evidence-summary">
                <AlertTriangle /> Evidencia recolectada
                <span className="diagnosis-evidence-hint">
                  {deployment.readyReplicas}/{deployment.desiredReplicas} réplicas
                  listas · {evidence.pods.length} pod(s) ·{' '}
                  {evidence.events.length} evento(s)
                  <span className="ai-chevron">
                    <ChevronDown />
                  </span>
                </span>
              </summary>

              <div className="diagnosis-evidence-body">
                <div className="diagnosis-deployment">
                  <span>
                    Réplicas deseadas: <strong>{deployment.desiredReplicas}</strong>
                  </span>
                  <span>
                    Listas: <strong>{deployment.readyReplicas}</strong>
                  </span>
                  <span>
                    Disponibles: <strong>{deployment.availableReplicas}</strong>
                  </span>
                  <span>
                    Revisión: <strong>{deployment.revision}</strong>
                    {deployment.previousRevision != null
                      ? ` (previa ${deployment.previousRevision})`
                      : ''}
                  </span>
                </div>

                {evidence.pods.length > 0 && (
                  <div className="table-wrap">
                    <table>
                      <thead>
                        <tr>
                          <th>Pod</th>
                          <th>Fase</th>
                          <th>Listo</th>
                          <th>Reinicios</th>
                          <th>Estado actual</th>
                          <th>Última terminación</th>
                        </tr>
                      </thead>
                      <tbody>
                        {evidence.pods.map((pod) => (
                          <tr key={pod.name}>
                            <td className="cell-mono">{pod.name}</td>
                            <td className="cell-muted">{pod.phase}</td>
                            <td>
                              <span
                                className={`badge ${
                                  pod.ready ? 'status-resolved' : 'severity-high'
                                }`}
                              >
                                {pod.ready ? 'Sí' : 'No'}
                              </span>
                            </td>
                            <td className={pod.restarts > 0 ? 'cell-warn' : 'cell-muted'}>
                              {pod.restarts}
                            </td>
                            <td className="cell-muted">{pod.currentState ?? '-'}</td>
                            <td className="cell-muted">
                              {pod.lastTerminationReason ?? '-'}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}

                {evidence.events.length > 0 && (
                  <div className="table-wrap">
                    <table>
                      <thead>
                        <tr>
                          <th>Tipo</th>
                          <th>Razón</th>
                          <th>Mensaje</th>
                          <th>Veces</th>
                          <th>Última vez</th>
                        </tr>
                      </thead>
                      <tbody>
                        {evidence.events.map((event, index) => (
                          <tr key={`${event.reason}-${index}`}>
                            <td className="cell-muted">{event.type}</td>
                            <td className="cell-mono">{event.reason}</td>
                            <td style={{ whiteSpace: 'normal', maxWidth: 340 }}>
                              {event.message}
                            </td>
                            <td className="cell-muted">{event.count}</td>
                            <td className="cell-muted">{formatDate(event.lastSeen)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}

                {evidence.logs.length > 0 && (
                  <div className="diagnosis-logs">
                    {evidence.logs.map((log) => (
                      <details key={`${log.pod}-${log.container}`} className="diagnosis-log">
                        <summary>
                          <span className="cell-mono">
                            {log.pod}/{log.container}
                          </span>
                          <span className="ai-chevron">
                            <ChevronDown />
                          </span>
                        </summary>
                        <div className="diagnosis-log-body">
                          <span className="diagnosis-log-label">Actual</span>
                          <pre className="diagnosis-log-pre">{log.current || '(vacío)'}</pre>
                          {log.previous ? (
                            <>
                              <span className="diagnosis-log-label">Anterior</span>
                              <pre className="diagnosis-log-pre">{log.previous}</pre>
                            </>
                          ) : null}
                        </div>
                      </details>
                    ))}
                  </div>
                )}
              </div>
            </details>
          )}
        </div>
      )}
    </section>
  );
}