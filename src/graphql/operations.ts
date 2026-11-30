import { gql } from '@apollo/client';

export type Severity = 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
export type IncidentStatus =
  | 'TRIGGERED'
  | 'ACKNOWLEDGED'
  | 'MITIGATING'
  | 'RESOLVED'
  | 'POSTMORTEM';
export type PostmortemStatus = 'DRAFT' | 'PUBLISHED';
export type PostmortemOrigin = 'MCP' | 'HUMAN';

export const SEVERITIES: Severity[] = ['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'];
export const STATUSES: IncidentStatus[] = [
  'TRIGGERED',
  'ACKNOWLEDGED',
  'MITIGATING',
  'RESOLVED',
  'POSTMORTEM',
];

export interface IncidentSummary {
  id: string;
  title: string;
  service: string;
  status: IncidentStatus;
  severity: Severity;
  assigneeId: string | null;
  createdAt: string;
  resolvedAt?: string | null;
}

export interface TimelineEvent {
  id: string;
  kind: string;
  message: string;
  actor: string;
  createdAt: string;
}

export interface IncidentDetail extends IncidentSummary {
  alertIds: string[];
  updatedAt: string;
  resolvedAt: string | null;
  timeline: TimelineEvent[];
  alerts: IncidentAlert[] | null;
  aiAnalysis?: AiAnalysis | null;
  postmortem?: PostmortemSummary | null;
}

export interface AlertLabel {
  key: string;
  value: string;
}

export interface IncidentAlert {
  id: string;
  source: string;
  title: string;
  severity: Severity;
  occurrences: number;
  labels: AlertLabel[];
  firstReceivedAt: string;
  lastReceivedAt: string;
}

export interface AlertGroup {
  key: string;
  reason: string;
  service?: string | null;
  alertIds: string[];
}

export interface SeveritySuggestion {
  severity: Severity;
  justification: string;
  confidence: number;
}

export interface SimilarIncident {
  incidentId: string;
  title: string;
  service: string;
  severity: Severity;
  resolvedAt?: string | null;
  similarity: number;
  resolutionSummary?: string | null;
}

export interface AiAnalysis {
  summary: string;
  alertGroups: AlertGroup[];
  severitySuggestion: SeveritySuggestion;
  similarIncidents: SimilarIncident[];
}

export interface PostmortemSummary {
  incidentId: string;
  status: PostmortemStatus;
  origin: PostmortemOrigin;
  updatedAt: string;
  incidentTitle?: string | null;
  service?: string | null;
}

export interface PostmortemDetail extends PostmortemSummary {
  contentMarkdown: string;
  createdAt: string;
  publishedAt?: string | null;
  updatedBy?: string | null;
}

export type RiskLevel = 'LOW' | 'MEDIUM' | 'HIGH';

export interface DiagnosisFinding {
  id: string;
  title: string;
  probableCause: string;
  confidence: number;
  severity: Severity;
  evidenceRefs: string[];
}

export interface DiagnosisParam {
  key: string;
  value: string;
}

export interface DiagnosisRecommendation {
  runbookId: string;
  reason: string;
  risk: RiskLevel;
  params: DiagnosisParam[];
}

export interface DiagnosisDeploymentEvidence {
  desiredReplicas: number;
  readyReplicas: number;
  availableReplicas: number;
  revision: number;
  previousRevision?: number | null;
}

export interface DiagnosisPodEvidence {
  name: string;
  phase: string;
  ready: boolean;
  restarts: number;
  currentState?: string | null;
  lastTerminationReason?: string | null;
}

export interface DiagnosisEventEvidence {
  type: string;
  reason: string;
  message: string;
  count: number;
  involvedObject?: string | null;
  lastSeen?: string | null;
}

export interface DiagnosisLogEvidence {
  pod: string;
  container: string;
  current: string;
  previous?: string | null;
}

export interface DiagnosisEvidence {
  deployment: DiagnosisDeploymentEvidence;
  pods: DiagnosisPodEvidence[];
  events: DiagnosisEventEvidence[];
  logs: DiagnosisLogEvidence[];
}

export interface Diagnosis {
  incidentId: string;
  namespace: string;
  deployment: string;
  generatedAt: string;
  healthy: boolean;
  findings: DiagnosisFinding[];
  recommendations: DiagnosisRecommendation[];
  evidence: DiagnosisEvidence;
}

export interface Team {
  id: string;
  name: string;
  services: string[];
}

export interface OnCallUser {
  userId: string;
  name: string;
  email: string;
  level: number;
}

export interface EscalationLevel {
  level: number;
  waitMinutes: number;
  userIds: string[];
}

export interface EscalationPolicy {
  id: string;
  teamId: string;
  name: string;
  levels: EscalationLevel[];
}

export interface ScheduleShift {
  userId: string;
  startsAt: string;
  endsAt: string;
}

export interface Schedule {
  id: string;
  teamId: string;
  name: string;
  shifts: ScheduleShift[];
}

export interface OnCallOverview {
  onCall: OnCallUser[];
  escalationPolicies: EscalationPolicy[];
  schedules: Schedule[];
}

export const LIST_INCIDENTS = gql`
  query Incidents($status: IncidentStatus, $severity: Severity) {
    incidents(status: $status, severity: $severity) {
      id
      title
      service
      status
      severity
      assigneeId
      createdAt
      resolvedAt
    }
  }
`;

export const GET_INCIDENT = gql`
  query Incident($id: ID!) {
    incident(id: $id) {
      id
      title
      service
      status
      severity
      assigneeId
      alertIds
      createdAt
      updatedAt
      resolvedAt
      timeline {
        id
        kind
        message
        actor
        createdAt
      }
      alerts {
        id
        source
        title
        severity
        occurrences
        labels {
          key
          value
        }
        firstReceivedAt
        lastReceivedAt
      }
      postmortem {
        incidentId
        status
        origin
        updatedAt
      }
    }
  }
`;

export const GET_INCIDENT_AI_ANALYSIS = gql`
  query IncidentAiAnalysis($id: ID!) {
    incident(id: $id) {
      id
      aiAnalysis {
        summary
        alertGroups {
          key
          reason
          service
          alertIds
        }
        severitySuggestion {
          severity
          justification
          confidence
        }
        similarIncidents {
          incidentId
          title
          service
          severity
          resolvedAt
          similarity
          resolutionSummary
        }
      }
    }
  }
`;

export const GET_POSTMORTEM = gql`
  query Postmortem($incidentId: ID!) {
    postmortem(incidentId: $incidentId) {
      incidentId
      contentMarkdown
      status
      origin
      createdAt
      updatedAt
      publishedAt
      updatedBy
    }
  }
`;

export const LIST_POSTMORTEMS = gql`
  query Postmortems {
    postmortems {
      incidentId
      incidentTitle
      service
      status
      origin
      updatedAt
    }
  }
`;

export const INCIDENT_OPENED = gql`
  subscription IncidentOpened {
    incidentOpened {
      id
      title
      service
      status
      severity
      assigneeId
      createdAt
      resolvedAt
    }
  }
`;

export const INCIDENT_UPDATED = gql`
  subscription IncidentUpdated($id: ID) {
    incidentUpdated(id: $id) {
      id
      title
      service
      status
      severity
      assigneeId
      alertIds
      createdAt
      updatedAt
      resolvedAt
      timeline {
        id
        kind
        message
        actor
        createdAt
      }
      alerts {
        id
        source
        title
        severity
        occurrences
        labels {
          key
          value
        }
        firstReceivedAt
        lastReceivedAt
      }
      postmortem {
        incidentId
        status
        origin
        updatedAt
      }
    }
  }
`;

export const LIST_TEAMS = gql`
  query Teams {
    teams {
      id
      name
      services
    }
  }
`;

export const ONCALL_OVERVIEW = gql`
  query OnCallOverview($teamId: ID!) {
    onCall(teamId: $teamId) {
      userId
      name
      email
      level
    }
    escalationPolicies(teamId: $teamId) {
      id
      teamId
      name
      levels {
        level
        waitMinutes
        userIds
      }
    }
    schedules(teamId: $teamId) {
      id
      teamId
      name
      shifts {
        userId
        startsAt
        endsAt
      }
    }
  }
`;

export const CREATE_INCIDENT = gql`
  mutation CreateIncident($input: CreateIncidentInput!) {
    createIncident(input: $input) {
      id
    }
  }
`;

export const ACKNOWLEDGE_INCIDENT = gql`
  mutation AcknowledgeIncident($id: ID!) {
    acknowledgeIncident(id: $id) {
      id
    }
  }
`;

export const RESOLVE_INCIDENT = gql`
  mutation ResolveIncident($id: ID!) {
    resolveIncident(id: $id) {
      id
    }
  }
`;

export const ESCALATE_INCIDENT = gql`
  mutation EscalateIncident($id: ID!) {
    escalateIncident(id: $id) {
      id
      status
    }
  }
`;

export const DIAGNOSE_INCIDENT = gql`
  mutation DiagnoseIncident($id: ID!) {
    diagnoseIncident(id: $id) {
      incidentId
      namespace
      deployment
      generatedAt
      healthy
      findings {
        id
        title
        probableCause
        confidence
        severity
        evidenceRefs
      }
      recommendations {
        runbookId
        reason
        risk
        params {
          key
          value
        }
      }
      evidence {
        deployment {
          desiredReplicas
          readyReplicas
          availableReplicas
          revision
          previousRevision
        }
        pods {
          name
          phase
          ready
          restarts
          currentState
          lastTerminationReason
        }
        events {
          type
          reason
          message
          count
          involvedObject
          lastSeen
        }
        logs {
          pod
          container
          current
          previous
        }
      }
    }
  }
`;

export const APPLY_SUGGESTED_SEVERITY = gql`
  mutation ApplySuggestedSeverity($id: ID!, $severity: Severity!) {
    applySuggestedSeverity(id: $id, severity: $severity) {
      id
      severity
    }
  }
`;

export const GENERATE_POSTMORTEM = gql`
  mutation GeneratePostmortem($incidentId: ID!) {
    generatePostmortem(incidentId: $incidentId) {
      incidentId
      status
      origin
      updatedAt
    }
  }
`;

export const UPDATE_POSTMORTEM = gql`
  mutation UpdatePostmortem($incidentId: ID!, $content: String!) {
    updatePostmortem(incidentId: $incidentId, content: $content) {
      incidentId
      contentMarkdown
      status
      origin
      updatedAt
    }
  }
`;

export const PUBLISH_POSTMORTEM = gql`
  mutation PublishPostmortem($incidentId: ID!) {
    publishPostmortem(incidentId: $incidentId) {
      incidentId
      status
      publishedAt
    }
  }
`;

/* ------------------------------------------------------------------ */
/* Fase 5B: autenticación mínima y runbooks (acciones sobre el cluster) */
/* ------------------------------------------------------------------ */

export type UserRole = 'viewer' | 'operator' | 'approver';

export const ALL_ROLES: UserRole[] = ['viewer', 'operator', 'approver'];

export interface AuthUser {
  username: string;
  displayName: string;
  roles: string[];
}

export interface AuthStatus {
  enabled: boolean;
  roles: string[];
}

export interface LoginResult {
  token: string;
  user: AuthUser;
}

export type RunbookExecutionStatus =
  | 'PENDING_APPROVAL'
  | 'APPROVED'
  | 'RUNNING'
  | 'SUCCEEDED'
  | 'FAILED'
  | 'REJECTED'
  | 'EXPIRED';

export interface RunbookParameterSpec {
  name: string;
  type: 'string' | 'integer';
  required: boolean;
  description: string;
  minimum?: number | null;
  maximum?: number | null;
  pattern?: string | null;
}

export interface RunbookDefinition {
  id: string;
  description: string;
  risk: RiskLevel;
  params: RunbookParameterSpec[];
  kubectlEquivalent: string;
  requiresPreviousRevision: boolean;
}

export interface RunbookParam {
  key: string;
  value: string;
}

export interface RunbookVerification {
  passed: boolean;
  details: string;
}

export interface RunbookResult {
  executionId: string;
  runbookId: string;
  success: boolean;
  statusBefore: string;
  statusAfter: string;
  summary: string;
  verification: RunbookVerification;
  dryRun: boolean;
  durationMs: number;
}

export interface RunbookExecution {
  id: string;
  incidentId: string;
  runbookId: string;
  params: RunbookParam[];
  risk: RiskLevel;
  status: RunbookExecutionStatus;
  requestedBy: string;
  approvedBy: string;
  reason: string;
  resultSummary: string;
  requestedAt?: string | null;
  approvedAt?: string | null;
  startedAt?: string | null;
  finishedAt?: string | null;
  result?: RunbookResult | null;
}

export const AUTH_STATUS = gql`
  query AuthStatus {
    authStatus {
      enabled
      roles
    }
  }
`;

export const ME = gql`
  query Me {
    me {
      username
      displayName
      roles
    }
  }
`;

export const LOGIN = gql`
  mutation Login($input: LoginInput!) {
    login(input: $input) {
      token
      user {
        username
        displayName
        roles
      }
    }
  }
`;

export const RUNBOOKS = gql`
  query Runbooks {
    runbooks {
      id
      description
      risk
      params {
        name
        type
        required
        description
        minimum
        maximum
        pattern
      }
      kubectlEquivalent
      requiresPreviousRevision
    }
  }
`;

const RUNBOOK_EXECUTION_FIELDS = gql`
  fragment RunbookExecutionFields on RunbookExecution {
    id
    incidentId
    runbookId
    params {
      key
      value
    }
    risk
    status
    requestedBy
    approvedBy
    reason
    resultSummary
    requestedAt
    approvedAt
    startedAt
    finishedAt
    result {
      executionId
      runbookId
      success
      statusBefore
      statusAfter
      summary
      verification {
        passed
        details
      }
      dryRun
      durationMs
    }
  }
`;

export const RUNBOOK_EXECUTIONS = gql`
  query RunbookExecutions($incidentId: ID!) {
    runbookExecutions(incidentId: $incidentId) {
      ...RunbookExecutionFields
    }
  }
  ${RUNBOOK_EXECUTION_FIELDS}
`;

export const PENDING_APPROVALS = gql`
  query PendingApprovals {
    pendingApprovals {
      ...RunbookExecutionFields
    }
  }
  ${RUNBOOK_EXECUTION_FIELDS}
`;

export const REQUEST_RUNBOOK = gql`
  mutation RequestRunbook($input: RequestRunbookInput!) {
    requestRunbook(input: $input) {
      ...RunbookExecutionFields
    }
  }
  ${RUNBOOK_EXECUTION_FIELDS}
`;

export const APPROVE_RUNBOOK = gql`
  mutation ApproveRunbook($executionId: ID!) {
    approveRunbook(executionId: $executionId) {
      ...RunbookExecutionFields
    }
  }
  ${RUNBOOK_EXECUTION_FIELDS}
`;

export const REJECT_RUNBOOK = gql`
  mutation RejectRunbook($executionId: ID!, $reason: String!) {
    rejectRunbook(executionId: $executionId, reason: $reason) {
      ...RunbookExecutionFields
    }
  }
  ${RUNBOOK_EXECUTION_FIELDS}
`;

export const RUNBOOK_EXECUTION_UPDATED = gql`
  subscription RunbookExecutionUpdated($incidentId: ID) {
    runbookExecutionUpdated(incidentId: $incidentId) {
      ...RunbookExecutionFields
    }
  }
  ${RUNBOOK_EXECUTION_FIELDS}
`;
