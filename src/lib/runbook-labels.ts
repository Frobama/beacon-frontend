import type { RiskLevel, RunbookExecutionStatus } from '@/graphql/operations';

export const RISK_LABEL: Record<RiskLevel, string> = {
  LOW: 'Riesgo bajo',
  MEDIUM: 'Riesgo medio',
  HIGH: 'Riesgo alto',
};

export const RUNBOOK_STATUS_LABEL: Record<RunbookExecutionStatus, string> = {
  PENDING_APPROVAL: 'Pendiente de aprobación',
  APPROVED: 'Aprobada',
  RUNNING: 'En ejecución',
  SUCCEEDED: 'Exitosa',
  FAILED: 'Fallida',
  REJECTED: 'Rechazada',
  EXPIRED: 'Expirada',
};

export function riskBadgeClass(risk: RiskLevel): string {
  return `badge risk-${risk.toLowerCase()}`;
}

export function statusBadgeClass(status: RunbookExecutionStatus): string {
  return `badge exec-status exec-${status.toLowerCase()}`;
}

/** Renders the kubectl equivalent with the known params substituted. */
export function kubectlPreview(
  template: string,
  params: { key: string; value: string }[],
): string {
  return params.reduce(
    (text, param) => text.split(`{${param.key}}`).join(param.value || `{${param.key}}`),
    template,
  );
}
