'use client';

import { useLazyQuery, useMutation } from '@apollo/client';
import Link from 'next/link';
import { useState } from 'react';
import { SeverityBadge } from '@/components/Badges';
import { ChevronDown, Sparkles } from '@/components/icons';
import { useToast } from '@/components/ui/ToastProvider';
import {
  APPLY_SUGGESTED_SEVERITY,
  GET_INCIDENT_AI_ANALYSIS,
  type AiAnalysis,
  type Severity,
} from '@/graphql/operations';
import { formatDate } from '@/lib/format';

function confidenceLabel(value: number): string {
  if (value >= 0.85) return 'Alta';
  if (value >= 0.65) return 'Media';
  return 'Baja';
}

function confidenceClass(value: number): string {
  if (value >= 0.85) return 'confidence-high';
  if (value >= 0.65) return 'confidence-medium';
  return 'confidence-low';
}

interface Props {
  incidentId: string;
  currentSeverity: Severity;
}

export function AiAnalysisPanel({ incidentId, currentSeverity }: Props) {
  const [open, setOpen] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const { toast } = useToast();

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
    setOpen((value) => !value);
  }

  async function handleApply(severity: Severity) {
    try {
      await applySeverity({ variables: { id: incidentId, severity } });
      toast({ variant: 'success', title: 'Severidad actualizada' });
    } catch (err) {
      toast({
        variant: 'error',
        title: 'No se pudo aplicar la severidad',
        description: err instanceof Error ? err.message : undefined,
      });
    }
  }

  const analysis = data?.incident?.aiAnalysis ?? null;

  return (
    <section className="card">
      <button type="button" className="ai-toggle" onClick={toggle} aria-expanded={open}>
        <span className="ai-title">
          <Sparkles /> Análisis IA
        </span>
        <span className="ai-toggle-hint">
          {open ? 'Ocultar' : 'Mostrar'}
          <span className={`ai-chevron${open ? ' open' : ''}`}>
            <ChevronDown />
          </span>
        </span>
      </button>

      {open && (
        <div className="ai-body">
          {loading && <p className="muted">Analizando… esto puede tardar unos segundos.</p>}
          {error && <p className="muted">Análisis no disponible (el servicio MCP no responde).</p>}
          {!loading && !error && analysis === null && (
            <p className="muted">Análisis no disponible en este momento.</p>
          )}

          {analysis && (
            <>
              <div>
                <h3 className="ai-section-title">Resumen</h3>
                <p className="ai-summary">{analysis.summary}</p>
              </div>

              <div>
                <h3 className="ai-section-title">Severidad sugerida</h3>
                <div className="ai-suggestion">
                  <SeverityBadge severity={analysis.severitySuggestion.severity} />
                  <span
                    className={`ai-confidence ${confidenceClass(
                      analysis.severitySuggestion.confidence,
                    )}`}
                  >
                    Confianza {confidenceLabel(analysis.severitySuggestion.confidence)} (
                    {Math.round(analysis.severitySuggestion.confidence * 100)}%)
                  </span>
                  {analysis.severitySuggestion.severity !== currentSeverity && (
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      disabled={applyState.loading}
                      onClick={() => handleApply(analysis.severitySuggestion.severity)}
                    >
                      {applyState.loading ? 'Aplicando…' : 'Aplicar severidad sugerida'}
                    </button>
                  )}
                </div>
                <p className="ai-suggestion-note">
                  {analysis.severitySuggestion.justification}
                </p>
              </div>

              {analysis.alertGroups.length > 0 && (
                <div>
                  <h3 className="ai-section-title">Correlación de alertas</h3>
                  <div className="ai-groups">
                    {analysis.alertGroups.map((group) => (
                      <div key={group.key} className="ai-group">
                        <strong>{group.service ?? group.key}</strong> — {group.reason}
                        <span className="ai-group-count">
                          ({group.alertIds.length} alerta
                          {group.alertIds.length !== 1 ? 's' : ''})
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {analysis.similarIncidents.length > 0 && (
                <div>
                  <h3 className="ai-section-title">Incidentes similares</h3>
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
                        {analysis.similarIncidents.map((similar) => (
                          <tr key={similar.incidentId}>
                            <td>
                              <Link
                                href={`/incidents/${similar.incidentId}`}
                                className="cell-link"
                              >
                                {similar.title}
                              </Link>
                            </td>
                            <td className="cell-muted">{similar.service}</td>
                            <td>
                              <SeverityBadge severity={similar.severity} />
                            </td>
                            <td className="cell-muted">
                              {Math.round(similar.similarity * 100)}%
                            </td>
                            <td className="cell-muted">{formatDate(similar.resolvedAt)}</td>
                            <td style={{ whiteSpace: 'normal', maxWidth: 240 }}>
                              {similar.resolutionSummary ?? '-'}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {analysis.similarIncidents.length === 0 && (
                <p className="hint">No se encontraron incidentes similares anteriores.</p>
              )}
            </>
          )}
        </div>
      )}
    </section>
  );
}
