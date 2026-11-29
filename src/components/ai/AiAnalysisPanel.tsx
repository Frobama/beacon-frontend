'use client';

import { useLazyQuery, useMutation } from '@apollo/client';
import Link from 'next/link';
import { useState } from 'react';
import { SeverityBadge } from '@/components/Badges';
import {
  APPLY_SUGGESTED_SEVERITY,
  GET_INCIDENT_AI_ANALYSIS,
  type AiAnalysis,
  type Severity,
} from '@/graphql/operations';
import { formatDate } from '@/lib/format';

function confidenceLabel(c: number): string {
  if (c >= 0.85) return 'Alta';
  if (c >= 0.65) return 'Media';
  return 'Baja';
}

function confidenceColor(c: number): string {
  if (c >= 0.85) return '#067647';
  if (c >= 0.65) return '#854a0e';
  return '#b42318';
}

interface Props {
  incidentId: string;
  currentSeverity: Severity;
}

export function AiAnalysisPanel({ incidentId, currentSeverity }: Props) {
  const [open, setOpen] = useState(false);
  const [loaded, setLoaded] = useState(false);

  const [fetchAnalysis, { data, loading, error }] = useLazyQuery<{
    incident: { id: string; aiAnalysis: AiAnalysis | null } | null;
  }>(GET_INCIDENT_AI_ANALYSIS, {
    variables: { id: incidentId },
    fetchPolicy: 'cache-first',
  });

  const [applySeverity, applyState] = useMutation(APPLY_SUGGESTED_SEVERITY, {
    refetchQueries: ['Incident'],
  });

  function toggle() {
    if (!open && !loaded) {
      fetchAnalysis();
      setLoaded(true);
    }
    setOpen((v) => !v);
  }

  const analysis = data?.incident?.aiAnalysis ?? null;

  return (
    <section className="card">
      <div className="toolbar" style={{ cursor: 'pointer' }} onClick={toggle}>
        <h2 style={{ margin: 0 }}>
          Análisis{' '}
          <span style={{ fontSize: '0.8rem', color: 'var(--muted)', fontWeight: 400 }}>
            {open ? '▲ ocultar' : '▼ mostrar'}
          </span>
        </h2>
      </div>

      {open && (
        <div style={{ marginTop: 12 }}>
          {loading && <p className="muted">Analizando… esto puede tardar unos segundos.</p>}
          {error && (
            <p className="muted">
              Análisis no disponible (el servicio MCP no responde).
            </p>
          )}
          {!loading && !error && analysis === null && (
            <p className="muted">Análisis no disponible en este momento.</p>
          )}
          {analysis && (
            <div style={{ display: 'grid', gap: 16 }}>
              {/* Resumen */}
              <div>
                <h3 style={{ margin: '0 0 6px', fontSize: '0.95rem' }}>Resumen</h3>
                <p style={{ margin: 0, fontSize: '0.9rem' }}>{analysis.summary}</p>
              </div>

              {/* Severidad sugerida */}
              <div>
                <h3 style={{ margin: '0 0 8px', fontSize: '0.95rem' }}>Severidad sugerida</h3>
                <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
                  <span
                    style={{
                      display: 'inline-block',
                      padding: '2px 10px',
                      borderRadius: 999,
                      fontSize: '0.78rem',
                      fontWeight: 700,
                      border: '2px dashed currentColor',
                      color:
                        analysis.severitySuggestion.severity === 'CRITICAL'
                          ? '#b42318'
                          : analysis.severitySuggestion.severity === 'HIGH'
                            ? '#b54708'
                            : analysis.severitySuggestion.severity === 'MEDIUM'
                              ? '#854a0e'
                              : '#067647',
                    }}
                  >
                    {analysis.severitySuggestion.severity} (sugerida)
                  </span>
                  <span
                    style={{
                      fontSize: '0.8rem',
                      color: confidenceColor(analysis.severitySuggestion.confidence),
                    }}
                  >
                    Confianza: {confidenceLabel(analysis.severitySuggestion.confidence)} (
                    {Math.round(analysis.severitySuggestion.confidence * 100)}%)
                  </span>
                  {analysis.severitySuggestion.severity !== currentSeverity && (
                    <button
                      type="button"
                      className="secondary"
                      style={{ padding: '2px 10px', fontSize: '0.8rem' }}
                      disabled={applyState.loading}
                      onClick={() =>
                        applySeverity({
                          variables: {
                            id: incidentId,
                            severity: analysis.severitySuggestion.severity,
                          },
                        }).catch(() => undefined)
                      }
                    >
                      {applyState.loading ? 'Aplicando…' : 'Aplicar severidad sugerida'}
                    </button>
                  )}
                </div>
                <p
                  style={{
                    margin: '6px 0 0',
                    fontSize: '0.88rem',
                    color: 'var(--muted)',
                  }}
                >
                  {analysis.severitySuggestion.justification}
                </p>
              </div>

              {/* Grupos de alertas */}
              {analysis.alertGroups.length > 0 && (
                <div>
                  <h3 style={{ margin: '0 0 8px', fontSize: '0.95rem' }}>
                    Correlación de alertas
                  </h3>
                  <div style={{ display: 'grid', gap: 8 }}>
                    {analysis.alertGroups.map((g) => (
                      <div
                        key={g.key}
                        style={{
                          padding: '8px 12px',
                          borderRadius: 8,
                          background: 'var(--bg)',
                          border: '1px solid var(--border)',
                          fontSize: '0.88rem',
                        }}
                      >
                        <strong>{g.service ?? g.key}</strong> — {g.reason}
                        <span className="muted" style={{ marginLeft: 8 }}>
                          ({g.alertIds.length} alerta{g.alertIds.length !== 1 ? 's' : ''})
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Incidentes similares */}
              {analysis.similarIncidents.length > 0 && (
                <div>
                  <h3 style={{ margin: '0 0 8px', fontSize: '0.95rem' }}>
                    Incidentes similares
                  </h3>
                  <div className="table-wrap">
                    <table>
                      <thead>
                        <tr>
                          <th>Título</th>
                          <th>Servicio</th>
                          <th>Severidad</th>
                          <th>Similitud</th>
                          <th>Resuelto</th>
                          <th>Resolución</th>
                        </tr>
                      </thead>
                      <tbody>
                        {analysis.similarIncidents.map((s) => (
                          <tr key={s.incidentId}>
                            <td>
                              <Link href={`/incidents/${s.incidentId}`}>{s.title}</Link>
                            </td>
                            <td>{s.service}</td>
                            <td>
                              <SeverityBadge severity={s.severity} />
                            </td>
                            <td>{Math.round(s.similarity * 100)}%</td>
                            <td>{formatDate(s.resolvedAt)}</td>
                            <td style={{ whiteSpace: 'normal', maxWidth: 220 }}>
                              {s.resolutionSummary ?? '-'}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {analysis.similarIncidents.length === 0 && (
                <p className="muted" style={{ fontSize: '0.88rem' }}>
                  No se encontraron incidentes similares anteriores.
                </p>
              )}
            </div>
          )}
        </div>
      )}
    </section>
  );
}
