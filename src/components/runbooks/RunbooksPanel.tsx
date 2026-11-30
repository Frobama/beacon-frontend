'use client';

import { useMutation, useQuery, useSubscription } from '@apollo/client';
import { useMemo, useState } from 'react';
import { Bolt, ChevronDown, ShieldCheck } from '@/components/icons';
import { EmptyState } from '@/components/ui/EmptyState';
import { useToast } from '@/components/ui/ToastProvider';
import {
  REQUEST_RUNBOOK,
  RUNBOOKS,
  RUNBOOK_EXECUTIONS,
  RUNBOOK_EXECUTION_UPDATED,
  type RunbookDefinition,
  type RunbookExecution,
  type RunbookParameterSpec,
  type RunbookResult,
} from '@/graphql/operations';
import { useAuth } from '@/lib/auth-context';
import { formatDate } from '@/lib/format';
import {
  RISK_LABEL,
  RUNBOOK_STATUS_LABEL,
  kubectlPreview,
  riskBadgeClass,
  statusBadgeClass,
} from '@/lib/runbook-labels';

/** A runbook recommendation promoted from the diagnosis panel. */
export interface RunbookPrefill {
  runbookId: string;
  params: { key: string; value: string }[];
  nonce: number;
}

interface Props {
  incidentId: string;
  prefill?: RunbookPrefill | null;
}

type Values = Record<string, string>;
type Errors = Record<string, string>;

/**
 * Client-side mirror of the backend/MCP validation so an obvious mistake is
 * caught before the request. The backend always re-validates.
 */
function validateParams(specs: RunbookParameterSpec[], values: Values): Errors {
  const errors: Errors = {};
  for (const spec of specs) {
    const raw = (values[spec.name] ?? '').trim();
    if (!raw) {
      if (spec.required) errors[spec.name] = 'Este parámetro es obligatorio';
      continue;
    }
    if (spec.type === 'integer') {
      if (!/^-?[0-9]+$/.test(raw)) {
        errors[spec.name] = 'Debe ser un número entero';
        continue;
      }
      const value = Number.parseInt(raw, 10);
      if (spec.minimum != null && value < spec.minimum) {
        errors[spec.name] = `Debe ser ≥ ${spec.minimum}`;
        continue;
      }
      if (spec.maximum != null && value > spec.maximum) {
        errors[spec.name] = `Debe ser ≤ ${spec.maximum}`;
        continue;
      }
    }
    if (spec.pattern) {
      try {
        if (!new RegExp(spec.pattern).test(raw)) {
          errors[spec.name] = 'El formato no es válido';
        }
      } catch {
        /* Un patrón inválido no debe bloquear al usuario. */
      }
    }
  }
  return errors;
}

function ResultBlock({ result }: { result: RunbookResult }) {
  return (
    <div className="result-card">
      <div className="result-grid">
        <div className="result-stat">
          <span className="result-label">Antes</span>
          <span className="result-value">{result.statusBefore || '-'}</span>
        </div>
        <div className="result-stat">
          <span className="result-label">Después</span>
          <span className="result-value">{result.statusAfter || '-'}</span>
        </div>
        <div className="result-stat">
          <span className="result-label">Verificación</span>
          <span className={result.verification.passed ? 'result-pass' : 'result-fail'}>
            {result.verification.passed ? 'Pasó' : 'Falló'}
          </span>
        </div>
        <div className="result-stat">
          <span className="result-label">Duración</span>
          <span className="result-value">{result.durationMs} ms</span>
        </div>
      </div>
      {result.summary && <p className="result-summary">{result.summary}</p>}
      {result.verification.details && (
        <p className="hint result-details">{result.verification.details}</p>
      )}
    </div>
  );
}

function ExecutionCard({ execution }: { execution: RunbookExecution }) {
  return (
    <article className="runbook-exec">
      <div className="runbook-exec-head">
        <span className="chip chip-mono">{execution.runbookId}</span>
        <span className={riskBadgeClass(execution.risk)}>{RISK_LABEL[execution.risk]}</span>
        <span className={statusBadgeClass(execution.status)}>
          {RUNBOOK_STATUS_LABEL[execution.status]}
        </span>
        <span className="muted runbook-exec-time">{formatDate(execution.requestedAt)}</span>
      </div>

      <div className="runbook-exec-meta">
        <span>
          Solicitado por <strong>{execution.requestedBy}</strong>
        </span>
        {execution.approvedBy && (
          <span>
            Aprobado por <strong>{execution.approvedBy}</strong>
          </span>
        )}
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

      {execution.reason && (
        <p className="runbook-exec-reason">Motivo del rechazo: {execution.reason}</p>
      )}

      {execution.result ? (
        <ResultBlock result={execution.result} />
      ) : (
        execution.resultSummary && (
          <p className="runbook-exec-summary">{execution.resultSummary}</p>
        )
      )}
    </article>
  );
}

export function RunbooksPanel({ incidentId, prefill }: Props) {
  const { hasRole } = useAuth();
  const { toast } = useToast();
  const canRequest = hasRole('operator');

  const { data: catalogData } = useQuery<{ runbooks: RunbookDefinition[] }>(RUNBOOKS);
  const { data, loading, refetch } = useQuery<{
    runbookExecutions: RunbookExecution[];
  }>(RUNBOOK_EXECUTIONS, {
    variables: { incidentId },
    fetchPolicy: 'cache-and-network',
    errorPolicy: 'all',
  });

  useSubscription(RUNBOOK_EXECUTION_UPDATED, {
    variables: { incidentId },
    onData: ({ client }) => {
      void client.refetchQueries({ include: ['RunbookExecutions'] });
    },
  });

  const [request, { loading: submitting }] = useMutation(REQUEST_RUNBOOK);

  // The parent remounts this panel (via `key`) whenever a recommendation is
  // promoted, so the initial state below reflects the latest prefill.
  const [selected, setSelected] = useState(() => prefill?.runbookId ?? '');
  const [values, setValues] = useState<Values>(() => {
    const initial: Values = {};
    for (const param of prefill?.params ?? []) {
      initial[param.key] = param.value;
    }
    return initial;
  });
  const [errors, setErrors] = useState<Errors>({});
  const [submitError, setSubmitError] = useState<string | null>(null);

  const catalog = useMemo(() => catalogData?.runbooks ?? [], [catalogData?.runbooks]);
  const definition = useMemo(
    () => catalog.find((item) => item.id === selected) ?? null,
    [catalog, selected],
  );
  const executions = data?.runbookExecutions ?? [];

  const previewParams = useMemo(
    () =>
      definition
        ? definition.params
            .map((spec) => ({ key: spec.name, value: values[spec.name] ?? '' }))
            .filter((param) => param.value !== '')
        : [],
    [definition, values],
  );

  function selectRunbook(id: string) {
    setSelected(id);
    setValues({});
    setErrors({});
    setSubmitError(null);
  }

  async function handleRequest() {
    if (!definition) return;
    const nextErrors = validateParams(definition.params, values);
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    // The backend rejects unknown/empty keys, so only send filled values.
    const params = definition.params
      .map((spec) => ({ key: spec.name, value: (values[spec.name] ?? '').trim() }))
      .filter((param) => param.value !== '');

    setSubmitError(null);
    try {
      await request({
        variables: { input: { incidentId, runbookId: definition.id, params } },
      });
      toast({
        variant: 'success',
        title: 'Runbook solicitado',
        description: 'Quedó pendiente de aprobación por otra persona.',
      });
      setValues({});
      setErrors({});
      await refetch();
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'No se pudo solicitar el runbook';
      setSubmitError(message);
      toast({ variant: 'error', title: 'No se pudo solicitar', description: message });
    }
  }

  return (
    <section className="card">
      <div className="card-head">
        <span className="ai-title">
          <ShieldCheck /> Runbooks
        </span>
        <span className="muted runbook-count">
          {executions.length} ejecución(es)
        </span>
      </div>

      {canRequest ? (
        <div className="runbook-request">
          <div className="runbook-form-grid">
            <div className="field">
              <label className="field-label" htmlFor="runbook-select">
                Runbook
              </label>
              <div className="select-wrap">
                <select
                  id="runbook-select"
                  className="select"
                  value={selected}
                  onChange={(event) => selectRunbook(event.target.value)}
                >
                  <option value="">Selecciona un runbook…</option>
                  {catalog.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.id} · {RISK_LABEL[item.risk]}
                    </option>
                  ))}
                </select>
                <span className="select-chevron">
                  <ChevronDown />
                </span>
              </div>
            </div>

            {definition?.params.map((spec) => (
              <div className="field" key={spec.name}>
                <label className="field-label" htmlFor={`rb-${spec.name}`}>
                  {spec.name}
                  {spec.required ? <span className="req-mark"> *</span> : null}
                </label>
                <input
                  id={`rb-${spec.name}`}
                  className="input"
                  type={spec.type === 'integer' ? 'number' : 'text'}
                  min={spec.minimum ?? undefined}
                  max={spec.maximum ?? undefined}
                  step={spec.type === 'integer' ? 1 : undefined}
                  value={values[spec.name] ?? ''}
                  onChange={(event) =>
                    setValues((current) => ({
                      ...current,
                      [spec.name]: event.target.value,
                    }))
                  }
                  placeholder={spec.type === 'integer' ? 'número' : spec.name}
                  aria-invalid={errors[spec.name] ? true : undefined}
                />
                {errors[spec.name] ? (
                  <span className="field-error">{errors[spec.name]}</span>
                ) : (
                  <span className="field-hint">{spec.description}</span>
                )}
              </div>
            ))}

            <div className="field field-action">
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => void handleRequest()}
                disabled={!definition || submitting}
              >
                {submitting ? (
                  <>
                    <span className="spinner" /> Solicitando…
                  </>
                ) : (
                  <>
                    <Bolt /> Solicitar
                  </>
                )}
              </button>
            </div>
          </div>

          {definition && (
            <div className="runbook-preview">
              <p className="hint">{definition.description}</p>
              <pre className="kubectl-snippet">
                {kubectlPreview(definition.kubectlEquivalent, previewParams)}
              </pre>
              {definition.requiresPreviousRevision && (
                <p className="hint">
                  Requiere que exista una revisión anterior del deployment.
                </p>
              )}
            </div>
          )}

          {submitError && <p className="error inline-error">{submitError}</p>}
        </div>
      ) : (
        <p className="hint section-gap">
          Necesitas el rol <code>operator</code> para solicitar runbooks. Puedes seguir
          las ejecuciones existentes más abajo.
        </p>
      )}

      {loading && !data ? (
        <p className="muted section-gap">Cargando ejecuciones…</p>
      ) : executions.length === 0 ? (
        <EmptyState
          icon={<ShieldCheck />}
          title="Sin ejecuciones"
          description="Todavía no se ha solicitado ningún runbook para este incidente."
        />
      ) : (
        <div className="runbook-executions">
          {executions.map((execution) => (
            <ExecutionCard key={execution.id} execution={execution} />
          ))}
        </div>
      )}
    </section>
  );
}
