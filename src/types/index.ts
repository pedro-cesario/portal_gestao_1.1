/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * HEAL Ops — Portal de Gestão Operacional da TI do Instituto HEAL
 * Tipagem canônica e contratos de dados
 */

export type UserRole = 'GESTOR' | 'TECNICO' | 'ADMIN';

export interface CurrentUser {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  department: string;
  avatarUrl?: string;
}

export type TicketStatus = 'novo' | 'em_atendimento' | 'planejado' | 'pendente' | 'solucionado' | 'fechado';

export type GLPIPriority = 'muito_baixa' | 'baixa' | 'media' | 'alta' | 'muito_alta';

export type ManagerialPriority = 'P1_CRITICA' | 'P2_ALTA' | 'P3_MEDIA' | 'P4_PADRAO';

export type AuthorshipType = 'humana' | 'automacao' | 'indeterminada';

export type EvidenceLevel = 
  | 'Fato confirmado'
  | 'Indício de desconformidade'
  | 'Verificação necessária'
  | 'Desconformidade confirmada';

export type CanonicalPendingStatus = 
  | 'NEW'
  | 'PERSISTENT'
  | 'REOPENED'
  | 'WAITING_EXTERNAL'
  | 'INCONCLUSIVE'
  | 'RESOLVED_WITH_EVIDENCE';

export interface TicketFollowup {
  id: string;
  authorName: string;
  authorType: AuthorshipType;
  date: string; // ISO ou formatado BRT
  content: string;
  isPrivate: boolean;
}

export interface TicketTask {
  id: string;
  description: string;
  status: 'concluida' | 'em_andamento' | 'pendente';
  assignedTo?: string;
  date: string;
}

export interface Ticket {
  id: number;
  title: string;
  status: TicketStatus;
  priorityGLPI: GLPIPriority;
  suggestedPriority: ManagerialPriority;
  groupId: number;
  groupName: string;
  technicianId?: number;
  technicianName?: string;
  requesterName?: string;
  category: string;
  dateCreation: string; // ISO
  lastHumanActionDate: string; // última ação humana comprovada
  dateMod: string; // data de modificação técnica no GLPI (NUNCA interpretar isoladamente como ação humana!)
  solvedAt?: string; // ISO quando solucionado
  closedAt?: string; // ISO quando fechado
  isWithoutEvolution24h: boolean;
  hasNominalTech: boolean;
  isReopened?: boolean;
  isPendingExternal?: boolean;
  externalPendingReason?: string;
  isGmudOrProject?: boolean;
  gmudOrProjectCode?: string;
  hospitalLocation: string; // Bloco Cirúrgico, UTI Adulto, Farmácia Central, etc.
  clinicalImpactAssessed: boolean;
  evidenceGaps: string[];
  tasks: TicketTask[];
  followups: TicketFollowup[];
  description: string;
}

export interface Technician {
  id: number;
  name: string;
  role: string;
  groupId: number;
  groupName: string;
  isManagementGroup: boolean; // Identificador de vinculação ao Grupo 48 Gestão (mantém distinção de grupo sem excluir do ranking)
  activeTicketsCount: number;
  ticketsWithoutEvolution24hCount: number;
  resolvedInPeriodCount: number;
  avgObservedResolutionHours: number; // tempo médio observado (não é MTTR nem SLA!)
  avatarInitials: string;
  email: string;
}

export interface PendingItem {
  id: string;
  stableFingerprint: string; // Identificador estável
  ticketId: number;
  ticketTitle: string;
  status: CanonicalPendingStatus;
  evidenceLevel: EvidenceLevel;
  popRule: string; // ex: POP-TIN-017 v2.4
  daysOpen: number;
  assignedTechnicianName?: string;
  groupName: string;
  description: string;
  evidenceNotes: string;
  lastAuditDate: string;
  transitionHistory: {
    from: CanonicalPendingStatus;
    to: CanonicalPendingStatus;
    timestamp: string;
    reason: string;
  }[];
}

export interface AuditSnapshot {
  id: string;
  timestamp: string;
  type: 'SNAPSHOT_04H' | 'MANUAL';
  totalTicketsEvaluated: number;
  newPendingsCount: number;
  persistentPendingsCount: number;
  reopenedPendingsCount: number;
  resolvedWithEvidenceCount: number;
  rulesEvaluated: string[];
  limitations: string;
  auditor: string;
  status: 'CONCLUIDO' | 'ALERTA';
}

export type PanelTemplateType = 'TPL-01' | 'TPL-02' | 'TPL-03' | 'TPL-04';

export interface ArtifactMetric {
  label: string;
  value: string | number;
  trend?: 'up' | 'down' | 'stable' | { value: string; isPositive: boolean };
  target?: string;
  isAvailable?: boolean;
  evidenceRef?: string;
}

export interface ArtifactSectionItem {
  title: string;
  description: string;
  responsible?: string;
  deadline?: string;
  status?: string;
  evidenceLevel?: EvidenceLevel;
  relatedTicketId?: number;
  metrics?: { label: string; value: string | number }[];
}

export interface ArtifactSection {
  title: string;
  description?: string;
  items: ArtifactSectionItem[];
}

export interface ArtifactHumanReview {
  reviewedBy?: string;
  reviewDate?: string;
  reviewedAt?: string;
  notes?: string;
  status: 'RASCUNHO' | 'EM_REVISAO' | 'APROVADO' | 'ARQUIVADO';
}

export type TemplateSpecificationStatus = 'RASCUNHO' | 'EM_HOMOLOGACAO' | 'HOMOLOGADO';
export type DataOriginStatus = 'DEMONSTRATIVO' | 'SNAPSHOT' | 'REALTIME' | 'INDISPONIVEL';
export type DocumentRecordStatus = 'RASCUNHO' | 'EM_REVISAO' | 'FORMALIZADO' | 'ARQUIVADO' | 'APROVADO' | 'AGUARDANDO_REALIZACAO';

export interface ArtifactPanel {
  id: string;
  templateType: PanelTemplateType;
  templateName: string;
  title: string;
  ownerName: string;
  referenceDate: string; // Data de referência (America/Sao_Paulo)
  generationDate: string;
  source: 'REALTIME' | 'SNAPSHOT_04H' | 'DEMONSTRATIVO' | 'INDISPONIVEL';
  specificationStatus?: TemplateSpecificationStatus;
  dataOrigin?: DataOriginStatus;
  version: string;
  status: 'APROVADO' | 'RASCUNHO' | 'EM_REVISAO' | 'ARQUIVADO' | 'AGUARDANDO_REALIZACAO';
  parameters?: {
    period?: string;
    targetCollaboratorId?: number;
    targetCollaboratorName?: string;
    targetProjectId?: string;
    targetProjectName?: string;
    collaboratorName?: string;
    projectName?: string;
  };
  summary: {
    headline: string;
    criticalAlertsCount: number;
    topPriorities: string[];
    keyDecisionsSummary: string;
    metricsBrief: ArtifactMetric[];
  };
  detail: {
    sections: ArtifactSection[];
    governanceNotes?: string;
    limitations?: string[];
    evidenceLogs?: { timestamp: string; source: string; entry: string }[];
  };
  humanReview?: ArtifactHumanReview;
  agreementsSummary?: {
    total: number;
    completed: number;
    pending: number;
    overdue: number;
    renegotiated?: number;
  };
}

export type AgreementType = 'decisao' | 'tarefa' | 'encaminhamento' | 'compromisso';
export type AgreementStatus = 'RASCUNHO' | 'AGUARDANDO_CONFIRMACAO' | 'CONFIRMADO' | 'EM_ANDAMENTO' | 'CONCLUIDO' | 'CANCELADO';
export type AgreementDestination = 'GLPI' | 'GESTAO_HEAL';
export type AgreementPriority = 'P1_CRITICA' | 'ALTA' | 'MEDIA' | 'BAIXA';
export type SourceMeetingType = 'DAILY' | 'ALINHAMENTO_SEMANAL' | 'REUNIAO_GERENCIAL';

export interface AgreementHistoryItem {
  id: string;
  timestamp: string;
  author: string;
  action: string;
  notes?: string;
  previousStatus?: AgreementStatus;
  newStatus?: AgreementStatus;
}

export interface MeetingAgreement {
  agreementId: string;
  sourceArtifactId?: string;
  sourceMeetingType: SourceMeetingType;
  meetingReferenceDate?: string; // ex: '05/11/2026' ou 'Semana 44/2026'
  isPreviousMeeting?: boolean; // indica se é da reunião anterior
  description: string;
  type: AgreementType;
  responsibleId?: number;
  responsibleName: string;
  deadline: string;
  priority: AgreementPriority;
  status: AgreementStatus;
  destination: AgreementDestination;
  relatedTicketId?: number;
  evidenceRefs?: string[];
  notes?: string;
  createdAt: string;
  confirmedAt?: string;
  confirmedBy?: string;
  updatedAt: string;
  history: AgreementHistoryItem[];
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
  pathType?: 'FAST_PATH' | 'AGY';
  sources?: string[];
  analyticalDetail?: string; // Conteúdo aprofundado para revelação progressiva ("Ver análise completa")
  quickArtifact?: ArtifactPanel;
  isStreaming?: boolean;
}

export interface ChatSession {
  id: string;
  title: string;
  updatedAt: string;
  messages: ChatMessage[];
  templateGenerated?: string;
}

export type NavigationRoute = 
  | 'visao-geral'
  | 'chamados'
  | 'equipe'
  | 'pendencias'
  | 'auditorias'
  | 'indicadores'
  | 'agente-gerencial'
  | 'daily-paineis'
  | 'templates'
  | 'configuracoes';

export interface NavMenuItemConfig {
  id: NavigationRoute;
  label: string;
  isVisible: boolean;
  isLocked?: boolean; // ex: 'configuracoes' não pode ser desativado
}

export interface PopRule {
  id: string; // ex: 'POP-TIN-017-R1'
  title: string;
  description: string;
  defaultEvidenceLevel: EvidenceLevel;
  thresholdHours: number; // ex: 24h
  severity: 'CRITICA' | 'ALTA' | 'MEDIA' | 'BAIXA';
  isActive: boolean;
  applicableExceptions: string;
  createdAt: string;
  updatedAt: string;
}

export interface PopRevision {
  version: string;
  date: string;
  author: string;
  summary: string;
  rulesCount: number;
}

export interface PopSpecification {
  code: string; // 'POP-TIN-017'
  version: string; // 'v2.4'
  status: 'VIGENTE' | 'HOMOLOGADA' | 'RASCUNHO' | 'ARQUIVADA';
  homologatedBy: string; // 'Diretoria de Tecnologia da Informação (DTI)'
  effectiveDate: string; // '01/08/2026'
  changeNotes: string;
  rules: PopRule[];
  revisionHistory: PopRevision[];
}

export interface OperationalCalculationSettings {
  // Limiar de estagnação geral
  stagnationThresholdHours: number; // 24

  // Parâmetros do Tempo Médio Observado
  avgResolutionTime: {
    excludeWeekends: boolean;
    excludeWaitingExternal: boolean;
    excludeUnassignedTime: boolean;
    excludeReopened: boolean;
    calculationWindowDays: number; // 30
  };

  // Governança de Equipe
  teamGovernance: {
    excludeManagementGroup48: boolean;
    maxActiveTicketsPerTechThreshold: number; // 6
    stalledTicketsAlertThreshold: number; // 2
    excludedGroupIds: number[]; // [48]
  };

  // Horários dos Snapshots Oficiais (America/Sao_Paulo)
  snapshotSchedules: {
    nightlyAuditTime: string; // '04:00'
    morningBriefTime: string; // '07:00'
    shiftCutoffTime: string; // '17:00'
  };

  // Classificação de Autoria Humana vs Automação
  authorshipRules: {
    automationKeywords: string[]; // ['glpi_sync', 'notificacao_automatica', 'alert_bot', 'rotina_noturna', 'system']
    minCharsForValidHumanEvidence: number; // 15
  };

  // Setores Críticos de Alta Prioridade
  emergencyLocations: string[];
}

export interface SettingsAuditLog {
  id: string;
  timestamp: string;
  user: string;
  section: string;
  changeDescription: string;
}

// ==========================================
// PARTE A: PLANOS DE EVOLUÇÃO INDIVIDUAL
// ==========================================

export type DevelopmentCommitmentStatus = 
  | 'PROPOSTO'
  | 'AGUARDANDO_CIENCIA'
  | 'EM_ANDAMENTO'
  | 'AGUARDANDO_VALIDACAO'
  | 'CUMPRIDO'
  | 'PARCIALMENTE_CUMPRIDO'
  | 'NAO_CUMPRIDO'
  | 'REPLANEJADO'
  | 'CANCELADO';

export interface DevelopmentAction {
  id: string;
  description: string;
  deadline: string;
  completed: boolean;
  completedAt?: string;
  evidenceRef?: string;
}

export interface DevelopmentHistoryItem {
  id: string;
  timestamp: string;
  author: string;
  action: string;
  fieldChanged?: string;
  previousValue?: string;
  newValue?: string;
  justification?: string;
}

export interface DevelopmentCommitment {
  id: string;
  sourceMeetingType: SourceMeetingType;
  meetingReferenceDate: string; // ex: 'Semana 44/2026' ou '06/11/2026'
  isPreviousAlignment?: boolean;
  collaboratorId: number;
  collaboratorName: string;
  collaboratorRole?: string;
  registeredAt: string;
  developmentArea: string; // Atendimento ao usuário, Comunicação técnica, Cumprimento de prazos, POP-TIN-017, Homologação e testes, etc.
  observedSituation: string; // Descrição demonstrativa, factual e respeitosa
  evidencesObserved: string[]; // Chamados GLPI, logs, relatos com data
  operationalImpact: string; // Impacto na operação/equipe
  agreedGoal: string; // Resultado esperado mensurável
  collaboratorProposedCommitment: string; // O que o colaborador combinou que fará
  practicalActions: DevelopmentAction[];
  mentorOrManagerId?: number;
  mentorOrManagerName: string;
  startDate: string;
  deadlineOrNextReview: string;
  successCriteria: string; // Critérios objetivos mensuráveis
  collaboratorNotes?: string;
  collaboratorSignedScience?: boolean; // Ciência formal do colaborador
  collaboratorSignedScienceAt?: string;
  managerNotes?: string;
  status: DevelopmentCommitmentStatus;
  validationFeedback?: string;
  validatedBy?: string;
  validatedAt?: string;
  history: DevelopmentHistoryItem[];
}

export interface DevelopmentPlanSummary {
  activePlans: number;
  completedCommitments: number;
  monitoringCommitments: number;
  overdueCommitments: number;
  awaitingValidation: number;
}

// ==========================================
// PARTE B: GESTÃO COMPLETA DE PROJETOS (TPL-04)
// ==========================================

export type ProjectTaskStatus = 
  | 'NAO_INICIADO'
  | 'PLANEJADO'
  | 'EM_ANDAMENTO'
  | 'BLOQUEADO'
  | 'AGUARDANDO_VALIDACAO'
  | 'AJUSTES_SOLICITADOS'
  | 'CONCLUIDO'
  | 'CANCELADO';

export interface ProjectSubtask {
  id: string;
  title: string;
  completed: boolean;
  completedAt?: string;
}

export interface ProjectDeliverable {
  id: string;
  code: string; // 'ENT-01'
  phaseId: string;
  title: string;
  description: string;
  targetDate: string;
  completedDate?: string;
  status: 'PLANEJADA' | 'EM_ANDAMENTO' | 'AGUARDANDO_VALIDACAO' | 'HOMOLOGADA' | 'ATRASADA';
  progressPercentage: number;
  validatedBy?: string;
  validatedAt?: string;
  evidenceRefs?: string[];
}

export interface ProjectTask {
  id: string;
  code: string; // 'TSK-01'
  phaseId: string;
  deliverableId?: string;
  title: string;
  description: string;
  responsibleId?: number;
  responsibleName: string;
  role: string;
  startDate: string;
  dueDate: string;
  priority: 'CRITICA' | 'ALTA' | 'MEDIA' | 'BAIXA';
  status: ProjectTaskStatus;
  progressPercentage: number; // 0 - 100
  blockReason?: string;
  unblockAction?: string;
  evidenceNote?: string;
  evidenceUrls?: string[];
  subtasks: ProjectSubtask[];
  dependencies?: string[]; // Códigos de tarefas pré-requisito
  lastUpdated: string;
  history?: { timestamp: string; author: string; action: string; note?: string }[];
}

export interface ProjectMilestone {
  id: string;
  phaseId: string;
  title: string;
  targetDate: string;
  actualDate?: string;
  isCriticalPath: boolean;
  status: 'CONCLUIDO' | 'EM_ANDAMENTO' | 'PENDENTE' | 'ATRASADO';
  description: string;
}

export interface ProjectPhase {
  id: string;
  order: number;
  code: string; // 'FASE_1'
  title: string;
  objective: string;
  startDate: string;
  endDate: string;
  status: 'CONCLUIDA' | 'EM_ANDAMENTO' | 'NAO_INICIADA' | 'ATRASADA';
  progressPercentage: number;
  deliverables: ProjectDeliverable[];
  milestones: ProjectMilestone[];
}

export interface ProjectRisk {
  id: string;
  title: string;
  category: 'TECNICO' | 'OPERACIONAL' | 'FORNECEDOR' | 'CLINICO' | 'INFRAESTRUTURA';
  probability: 'BAIXA' | 'MEDIA' | 'ALTA';
  impact: 'BAIXO' | 'MEDIO' | 'ALTO' | 'CRITICO';
  mitigationAction: string;
  owner: string;
  status: 'ATIVO' | 'MITIGADO' | 'OCORRIDO';
}

export interface ProjectDecision {
  id: string;
  title: string;
  committee: string;
  date: string;
  decision: string;
  rationale: string;
  participants: string[];
}

export interface ProjectChangeLog {
  id: string;
  date: string;
  author: string;
  type: 'ESCOPO' | 'CRONOGRAMA' | 'RECURSO' | 'ARQUITETURA';
  description: string;
  baselineBefore: string;
  baselineAfter: string;
  justification: string;
  approvedBy: string;
}

export interface ManagedProject {
  id: string;
  code: string; // 'PRJ-PACS-01'
  name: string;
  sponsor: string;
  manager: string;
  targetDate: string;
  generalValidatedProgress: number; // % ponderado
  completedMilestonesCount: number;
  totalMilestonesCount: number;
  pendingDeliverablesCount: number;
  overdueTasksCount: number;
  criticalBlocksCount: number;
  nextMilestone: { title: string; date: string; daysRemaining: number };
  phases: ProjectPhase[];
  tasks: ProjectTask[];
  risks: ProjectRisk[];
  decisions: ProjectDecision[];
  changeLogs: ProjectChangeLog[];
}

// ==========================================
// PARTE C: EVOLUÇÃO DO TPL-03 — FEEDBACK E ALINHAMENTOS
// ==========================================

export type AlignmentCategory = 
  | 'ORIENTACAO_CONDUTA'
  | 'RECONHECIMENTO'
  | 'ALINHAMENTO_OPERACIONAL'
  | 'PASSAGEM_PLATAOR_ESCALA'
  | 'AJUSTE_DE_ESCALA'
  | 'AJUSTE_FERIAS'
  | 'DEFINICAO_PAPEL'
  | 'ORIENTACAO_TECNICA'
  | 'FEEDBACK_GERENCIAL'
  | 'LIVRE'
  | 'ORIENTACAO_CONDUTA_PROCEDIMENTO'
  | 'ELOGIO_RECONHECIMENTO_FORMAL'
  | 'TROCA_DE_PLANTAO'
  | 'AJUSTE_PERIODO_FERIAS'
  | 'DEFINICAO_RESPONSABILIDADES'
  | 'REGISTRO_LIVRE_OUTROS';

export type AlignmentParticipantRole = 'CONDUTOR' | 'PARTICIPANTE' | 'RELATOR' | 'OUVINTE';
export type AlignmentPresence = 'PRESENTE' | 'AUSENTE' | 'JUSTIFICADO' | 'PRESENCA_NAO_CONFIRMADA';

export type AlignmentScienceStatus = 
  | 'PENDENTE'
  | 'CIENCIA_ELETRONICA_CONFIRMADA'
  | 'SOLICITOU_CORRECAO'
  | 'NAO_COMPARECEU'
  | 'PENDENTE_CIENCIA'
  | 'RECUSOU_CIENCIA'
  | 'CIENTE';

export type AlignmentSignatureStatus = 
  | 'PENDENTE'
  | 'ASSINATURA_FISICA_PENDENTE'
  | 'ASSINATURA_FISICA_COLETADA'
  | 'RECUSOU_ASSINATURA'
  | 'ASSINADO_FISICO'
  | 'ASSINADO_DIGITAL';

export type FormalDocumentStatus = 
  | 'RASCUNHO'
  | 'RASCUNHO_PREPARACAO'
  | 'AGUARDANDO_REALIZACAO'
  | 'EM_REVISAO'
  | 'APROVADO'
  | 'FORMALIZADO'
  | 'PDF_EMITIDO'
  | 'AGUARDANDO_ASSINATURAS'
  | 'PARCIALMENTE_ASSINADO'
  | 'ASSINATURAS_COLETADAS'
  | 'COM_RECUSA_ASSINATURA'
  | 'ARQUIVADO'
  | 'ARQUIVADO_FISICO'
  | 'RETIFICADO'
  | 'CANCELADO';

export interface PhysicalSignatureRecord {
  participantId: string | number;
  participantName: string;
  collectedBy: string; // Operador responsável
  collectedAt: string; // Data e hora
  evidenceNote?: string; // Observações / livro / comprovante
  isSimulation: boolean; // Disclaimer explícito de simulação aguardando FastAPI
}

export interface PhysicalArchivingRecord {
  isArchivedPhysical: boolean;
  bookNumber?: string;
  physicalLocation?: string;
  registeredBy?: string;
  archivedAt?: string;
  scannedPdfUploaded?: boolean;
  uploadedAt?: string;
  notes?: string;
  isSimulation?: boolean;
}

export interface AlignmentParticipant {
  id: string | number;
  collaboratorId?: number;
  name: string;
  role: string;
  department: string;
  alignmentRole: AlignmentParticipantRole;
  presence: AlignmentPresence;
  individualStatement?: string; // manifestação individual do participante
  scienceStatus: AlignmentScienceStatus;
  scienceDate?: string;
  signatureStatus: AlignmentSignatureStatus;
  signatureDate?: string;
  physicalSignatureRecord?: PhysicalSignatureRecord;
}

export interface AlignmentCommitment {
  id: string;
  description: string;
  responsibleName: string;
  responsibleId?: number;
  isCollective: boolean; // Coletivo (geral) ou individual
  assignedParticipantIds?: (string | number)[];
  deadline: string;
  successCriteria: string;
  status: 'EM_ANDAMENTO' | 'CONCLUIDO' | 'CANCELADO';
}

export interface FormalAlignment {
  id: string;
  alignmentNumber: string; // ex: 'ALN-2026-088' ou 'MINUTA-LOC-XXXX'
  dateTime: string; // ex: '06/11/2026 14:30'
  location: string;
  managerId: string | number;
  managerName: string;
  managerRole: string;
  periodicity: 'PERIODICO_MENSAL' | 'ESPORADICO';
  scope: 'INDIVIDUAL' | 'COLETIVO';
  category: AlignmentCategory;
  subject: string;
  objective: string;
  context: string;
  topicsDiscussed: string[];
  observedFactsOrSituations: string;
  transmittedOrientations: string;
  participants: AlignmentParticipant[];
  generalCommitments: AlignmentCommitment[];
  individualCommitments: { participantId: string | number; participantName: string; commitment: AlignmentCommitment }[];
  decisions: string[];
  nextReviewDate?: string;
  status: FormalDocumentStatus;
  version: string;
  elaboratedBy: string;
  reviewedBy?: string;
  approvedAt?: string;
  managerSignatureStatus?: AlignmentSignatureStatus;
  managerSignatureDate?: string;
  archivingInfo?: PhysicalArchivingRecord;
  history: { timestamp: string; author: string; action: string; note?: string }[];
}

// ==========================================
// PREPARAÇÃO NATURAL DE ALINHAMENTOS COM IA
// ==========================================

export type AlignmentTone = 
  | 'EQUILIBRADO_PROFISSIONAL'
  | 'ACOLHEDOR'
  | 'DIRETO_ASSERTIVO'
  | 'ORIENTADO_DESENVOLVIMENTO';

export interface AlignmentAiPreparationInput {
  participantIds: number[];
  category: AlignmentCategory;
  spontaneousStrengths: string;
  spontaneousDevPoints: string;
  spontaneousContext: string;
  primaryObjective: string;
  previousCommitmentsToRescue?: string;
  includeGlpiMetrics?: boolean;
  tone: AlignmentTone;
}

export interface ConversationScriptBlock {
  stepNumber: number;
  title: string;
  guideline: string;
  suggestedTalkingPoints: string[];
  reflectiveQuestions?: string[];
}

export interface ProposedGoalDraft {
  id: string;
  objective: string;
  target: string;
  practicalActions: string[];
  responsible: string;
  deadline: string;
  expectedEvidence: string;
}

export interface AlignmentAiPreparationResult {
  tone: AlignmentTone;
  toneLabel: string;
  generatedAt: string;
  conversationScript: ConversationScriptBlock[];
  proposedGoals: ProposedGoalDraft[];
  preliminaryDraft: {
    subject: string;
    objective: string;
    context: string;
    topicsDiscussed: string[];
    observedFactsOrSituations: string;
    transmittedOrientations: string;
  };
  isSimulation: boolean;
}

export interface FeedbackStrength {
  id: string;
  title: string;
  description: string;
  category?: string;
}

export interface FeedbackDevelopmentPoint {
  id: string;
  title: string;
  description: string;
  operationalImpact?: string;
  category?: string;
}

export type GoalStatus = 
  | 'NAO_INICIADA'
  | 'EM_ANDAMENTO'
  | 'ATINGIDA'
  | 'PARCIALMENTE_ATINGIDA'
  | 'NAO_ATINGIDA'
  | 'RENEGOCIADA'
  | 'CANCELADA';

export interface DevelopmentGoal {
  id: string;
  objective: string;
  target: string;
  practicalActions: string[];
  responsible: string;
  startDate: string;
  deadline: string;
  successCriteria: string;
  expectedEvidences: string;
  status: GoalStatus;
  reviewDate?: string;
  justification?: string;
}

export interface ManagerialFeedback {
  id: string;
  feedbackNumber: string; // ex: 'FDB-2026-042'
  collaboratorId: number;
  collaboratorName: string;
  collaboratorRole: string;
  collaboratorDepartment: string;
  managerId: string | number;
  managerName: string;
  managerRole: string;
  feedbackDate: string;
  periodEvaluated: string;
  feedbackType: 'PERIODICO_MENSAL' | 'DESENVOLVIMENTO' | 'TECNICO' | 'PONTUAL' | 'PROBATORIO';
  previousFeedbackRefId?: string;
  strengths: FeedbackStrength[];
  developmentPoints: FeedbackDevelopmentPoint[];
  technicalMetrics?: { label: string; value: string | number; source?: string; target?: string; period?: string }[];
  managerialEvaluation: { 
    collaboration?: string; 
    communication?: string; 
    organization?: string; 
    posture?: string; 
    autonomy?: string; 
    commitmentsCompliance?: string; 
    notes?: string; 
  };
  developmentGoals: DevelopmentGoal[];
  collaboratorStatement?: string;
  collaboratorSignedScience?: boolean;
  collaboratorSignedScienceAt?: string;
  status: 'RASCUNHO' | 'EM_REVISAO' | 'HOMOLOGADO' | 'ARQUIVADO';
  version: string;
  archivingInfo?: { isArchivedPhysical: boolean; bookNumber?: string; physicalLocation?: string };
  history: { timestamp: string; author: string; action: string; note?: string }[];
}

export interface FeedbackAndAlignmentSettings {
  defaultPeriodicityMonths: number;
  enableMultiParticipantSignatures: boolean;
  documentNumberingPrefix: string;
  requireIndividualStatements: boolean;
  scienceDeadlineDays: number;
  pdfHeaderInstitutionName: string;
  pdfHeaderDepartmentName: string;
  archivingBookDefault: string;
  categoriesConfig: { id: AlignmentCategory; label: string; isEnabled: boolean }[];
}

// ==========================================
// PARTE D: ALINHAMENTO SEMANAL (TPL-02) E DAILY OPERACIONAL (TPL-01) INTEGRADOS
// ==========================================

export type TechnicalAreaKey = 'SUPORTE_TECNICO' | 'SISTEMAS' | 'INFRAESTRUTURA' | 'GESTAO';

export interface TechnicalAreaReference {
  areaKey: TechnicalAreaKey;
  areaLabel: string;
  referenceTechnicianId?: number;
  referenceName: string;
  deliveries: string;
  pendings: string;
  impediments: string;
  priorities: string;
  notes: string;
}

export type WeeklyGoalProgressStatus = 'NAO_INICIADA' | 'EM_ANDAMENTO' | 'ATINGIDA' | 'PARCIAL' | 'NAO_ATINGIDA';

export interface WeeklyGoal {
  id: string;
  description: string;
  indicator: string;
  expectedValue: string;
  currentProgressValue?: string;
  progressStatus: WeeklyGoalProgressStatus;
  responsible: string;
  deadline: string;
  completionCriterion: string;
}

export type WeeklyPortfolioItemStatus = 'ATIVA' | 'CONCLUIDA' | 'REABERTA' | 'HISTORICO';

export type TicketPriorityClassification =
  | 'PRIORIDADE_SEMANA'
  | 'TRATATIVA_PLANEJADA'
  | 'PENDENTE'
  | 'ENCERRADO';

export interface WeeklyPortfolioItem {
  ticketId: number;
  title: string;
  currentGlpiStatus: TicketStatus;
  targetGlpiStatus:
    | 'Em Atendimento (Atribuído)'
    | 'Em Atendimento (Planejado)'
    | 'Pendente (Mantido)'
    | 'Solucionado/Fechado (Mantido)';
  priorityClass: TicketPriorityClassification;
  category: string;
  area: string;
  technicianName?: string;
  requesterName?: string;
  openingDate: string;
  lastHumanActionDate: string;
  includedAt: string;
  includedBy: string;
  completedAt?: string;
  dailyDatesAppeared: string[];
  statusInPortfolio: WeeklyPortfolioItemStatus;
  managerNotes?: string;
  isExternalPending?: boolean;
}

export type PendingReviewCategory =
  | 'PERSISTENTE'
  | 'REABERTA'
  | 'NOVA'
  | 'TERCEIROS'
  | 'ACORDO_VENCIDO'
  | 'PRIORIDADE_NAO_CONCLUIDA';

export type PendingManagerDecision =
  | 'MANTER_PENDENTE'
  | 'REPLANEJAR'
  | 'ESCALONAR_GESTAO'
  | 'SOLICITAR_RETORNO'
  | 'DEFINIR_PROXIMO_PASSO';

export interface WeeklyPendingReview {
  id: string;
  ticketId?: number;
  title: string;
  category: PendingReviewCategory;
  isResolved?: boolean;
  responsible: string;
  area: string;
  daysPending: number;
  lastUpdate: string;
  externalDependencyLabel?: string;
  managerDecision: PendingManagerDecision;
  managerNote: string;
}

export type WeeklyAgreementCategory = 'EQUIPE' | 'GESTAO' | 'DEPENDENCIA_EXTERNA';

export interface WeeklyAgreementRecord {
  id: string;
  category: WeeklyAgreementCategory;
  description: string;
  responsible: string;
  deadline: string;
  completionCriterion: string;
  status: 'PENDENTE' | 'EM_ANDAMENTO' | 'CONCLUIDO' | 'VENCIDO';
  evidence: string;
  notes: string;
  carriedOverFromPrevious?: boolean;
}

export interface WeeklyProjectOrGmud {
  id: string;
  code: string;
  title: string;
  type: 'PROJETO' | 'GMUD';
  responsible: string;
  phaseOrStatus: string;
  deadline: string;
  riskOrAttention: string;
  relatedTicketId?: number;
  isRelevantActive: boolean;
}

export interface WeeklyOperationLogItem {
  id: string;
  label: string;
  endpoint: string;
  status: 'PENDENTE' | 'EXECUTANDO' | 'SUCESSO' | 'ERRO' | 'SIMULADO_PENDENTE_SYNC';
  detail: string;
}

export type WeeklyAlignmentStatus =
  | 'NAO_INICIADO'
  | 'RASCUNHO'
  | 'PLANEJAMENTO_CONFIRMADO'
  | 'FINALIZADO';

export interface WeeklyTrendPoint {
  dayLabel: string;
  opened: number;
  solved: number;
  closed: number;
  pending: number;
}

export interface WeeklyPreviousResultsSummary {
  periodLabel: string;
  openedCount: number;
  solvedCount: number;
  closedCount: number;
  openAtEndCount: number;
  pendingCount: number;
  stalled24hCount: number;
  unassignedCount: number;
  reopenedCount: number;
  previousWeekCompletedPrioritiesCount: number;
  previousWeekTotalPrioritiesCount: number;
  trendSeries: WeeklyTrendPoint[];
}

export interface WeeklyPortfolioSession {
  id: string;
  weekLabel: string; // ex: 'Semana 45/2026'
  previousWeekPeriod: string; // ex: '26/10/2026 a 01/11/2026'
  currentWeekPeriod: string; // ex: '02/11/2026 a 08/11/2026'
  meetingDate: string; // ex: '06/11/2026'
  meetingTime: string; // ex: '09:00'
  managerName: string;
  participants: string[];
  status: WeeklyAlignmentStatus;
  currentStepIndex: number;
  referencesConfigured: boolean;
  technicalReferences: TechnicalAreaReference[];
  goals: WeeklyGoal[];
  portfolioItems: WeeklyPortfolioItem[]; // Max 5 ATIVA
  plannedTicketIds: number[]; // Tratativa planejada
  pendingReviews: WeeklyPendingReview[];
  agreements: WeeklyAgreementRecord[];
  projectsOrGmuds: WeeklyProjectOrGmud[];
  previousWeekResults?: WeeklyPreviousResultsSummary;
  syncPending: boolean;
  lastSavedAt?: string;
  finalizedAt?: string;
  operationLogs?: WeeklyOperationLogItem[];
}

export type DailyImpedimentClassification = 'INTERNA' | 'GESTAO' | 'EXTERNA';

export interface DailyActionItem {
  id: string;
  description: string;
  responsible: string;
  deadline: string;
  status: 'PENDENTE' | 'EM_ANDAMENTO' | 'CONCLUIDO';
  completionCriterion: string;
  relatedTicketId?: number;
}

export interface DailyImpedimentItem {
  id: string;
  title: string;
  classification: DailyImpedimentClassification;
  owner: string;
  impact: string;
  nextStep: string;
  relatedTicketId?: number;
}

export type DailyChallengeStage =
  | 'ANALISAR'
  | 'PLANEJAR'
  | 'DESENVOLVER'
  | 'HOMOLOGAR'
  | 'IMPLANTAR';

export interface DailyChallenge {
  isActive: boolean;
  title: string;
  problem: string;
  proposedSolution: string;
  participants: string[];
  currentStage: DailyChallengeStage;
  evidences: string;
  status: 'ATIVO' | 'CONCLUIDO' | 'PAUSADO';
  result: string;
}

export interface DailySession {
  id: string;
  weeklyAlignmentId?: string;
  weekLabel?: string;
  date: string;
  desiredTime: string; // 08:30
  actualTime: string; // 09:00 ou horário real
  managerName: string;
  participants: string[];
  status: 'RASCUNHO' | 'FINALIZADA';
  currentStepIndex: number;
  inheritedReferences: TechnicalAreaReference[];
  inheritedGoals: WeeklyGoal[];
  prioritiesOfDay: DailyActionItem[]; // Máx 3 ações
  impediments: DailyImpedimentItem[];
  challenge?: DailyChallenge;
  agreementsReviewed: { agreementId: string; status: string; note: string }[];
  newActions: DailyActionItem[];
  fridayReadyForNextWeek: boolean;
  fridaySummaryNote?: string;
  syncPending: boolean;
  lastSavedAt?: string;
  finalizedAt?: string;
}

// ==========================================
// CONTRATOS DE API (FASTAPI / GLPI) + SIMULAÇÃO CONTROLADA
// ==========================================

export type ApiSimulationMode =
  | 'DEMO_SYNC_PENDING'
  | 'LOADING'
  | 'ERROR'
  | 'EMPTY'
  | 'UNAVAILABLE'
  | 'CONFLICT';

export interface ApiServiceMeta {
  isSimulation: boolean;
  syncPending: boolean;
  mode: ApiSimulationMode;
  timestamp: string;
  message?: string;
}

export interface ApiResult<T> {
  ok: boolean;
  status: number;
  data?: T;
  error?: {
    code: string;
    message: string;
    details?: string;
  };
  meta: ApiServiceMeta;
}

// 1. GET /api/weekly-alignment/current
export interface WeeklyAlignmentCurrentResponse {
  session: WeeklyPortfolioSession | null;
  previousSessionSummary?: {
    id: string;
    weekLabel: string;
    completedPriorities: WeeklyPortfolioItem[];
    uncompletedPriorities: WeeklyPortfolioItem[];
    persistentPendings: WeeklyPendingReview[];
    previousReferences: TechnicalAreaReference[];
  };
}

// 2. GET /api/weekly-alignment/tickets
export interface WeeklyAlignmentTicketsFilter {
  area?: string;
  status?: TicketStatus | 'ALL';
  category?: string;
  technician?: string;
  dateFrom?: string;
  dateTo?: string;
  pendingOnly?: boolean;
  noRecentUpdate?: boolean;
  search?: string;
}

export interface WeeklyAlignmentTicketsResponse {
  tickets: Ticket[];
  totalCount: number;
  eligibleForPriorityCount: number;
  pendingCount: number;
  closedOrSolvedCount: number;
}

// 3. POST /api/weekly-alignment/preview
export interface WeeklyAlignmentPreviewRequest {
  weeklyAlignmentId: string;
  currentWeekPeriod: string;
  selectedPriorityTicketIds: number[];
  allFilteredOrPoolTicketIds: number[];
}

export interface WeeklyAlignmentPreviewClassificationItem {
  ticketId: number;
  title: string;
  currentStatus: TicketStatus;
  classification: TicketPriorityClassification;
  futureStatusLabel: string;
  followupText?: string;
  willChangeStatus: boolean;
  willSendFollowup: boolean;
  reason: string;
}

export interface WeeklyAlignmentPreviewResponse {
  currentWeekPeriod: string;
  selectedPrioritiesCount: number;
  maxPrioritiesAllowed: number;
  classifications: WeeklyAlignmentPreviewClassificationItem[];
  plannedOperations: {
    id: string;
    label: string;
    endpoint: string;
    affectedCount: number;
  }[];
}

// 4. POST /api/weekly-alignment/confirm
export interface WeeklyAlignmentConfirmRequest {
  session: WeeklyPortfolioSession;
  finalizeMeeting: boolean;
}

export interface WeeklyAlignmentConfirmResponse {
  session: WeeklyPortfolioSession;
  operationLogs: WeeklyOperationLogItem[];
  confirmedAt: string;
  syncPending: boolean;
}

// 5. GET /api/weekly-alignment/priorities
export interface WeeklyAlignmentPrioritiesResponse {
  weeklyAlignmentId: string;
  weekLabel: string;
  maxSlots: number;
  activeItems: WeeklyPortfolioItem[];
  completedHistoryItems: WeeklyPortfolioItem[];
  reopenedItems: WeeklyPortfolioItem[];
  availableSlots: number;
}

// 6. GET /api/daily/current
export interface DailyCurrentResponse {
  dailySession: DailySession | null;
  activeWeeklySession: WeeklyPortfolioSession | null;
}

// 7. GET /api/daily/priorities
export interface DailyPrioritiesResponse {
  weeklyAlignmentId: string;
  activeItems: WeeklyPortfolioItem[];
  completedHistoryItems: WeeklyPortfolioItem[];
  reopenedItems: WeeklyPortfolioItem[];
  availableSlots: number;
  eligibleTicketsForSlotFill: Ticket[];
}

// 8. POST /api/daily/priorities
export interface DailyAddPriorityRequest {
  weeklyAlignmentId: string;
  dailyDate: string;
  ticketIds: number[];
  includedBy: string;
}

export interface DailyAddPriorityResponse {
  addedItems: WeeklyPortfolioItem[];
  updatedPortfolio: WeeklyPortfolioItem[];
  availableSlotsAfter: number;
  followupPreviewText: string;
}

// 9. GET /api/daily/pending
export interface DailyPendingResponse {
  items: WeeklyPendingReview[];
  externalCount: number;
  internalCount: number;
}

// 10. GET /api/daily/indicators
export interface DailyIndicatorsResponse {
  referenceDate: string;
  yesterday: {
    newCount: number;
    solvedCount: number;
    closedCount: number;
    netDelta: number;
    matchingTicketIds: {
      newIds: number[];
      solvedIds: number[];
      closedIds: number[];
    };
  };
  today: {
    openCount: number;
    pendingCount: number;
    stalled24hCount: number;
    unassignedCount: number;
    matchingTicketIds: {
      openIds: number[];
      pendingIds: number[];
      stalled24hIds: number[];
      unassignedIds: number[];
    };
  };
  goalsProgress: WeeklyGoal[];
}

// 11. POST /api/daily/finalize
export interface DailyFinalizeRequest {
  dailySession: DailySession;
  updatedPortfolioItems?: WeeklyPortfolioItem[];
}

export interface DailyFinalizeResponse {
  dailySession: DailySession;
  finalizedAt: string;
  syncPending: boolean;
}


