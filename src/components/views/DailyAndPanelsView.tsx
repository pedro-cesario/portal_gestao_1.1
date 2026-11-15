/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * HEAL Ops — Módulo Daily e Painéis (Biblioteca & Histórico de Artefatos Gerados)
 * REGRA MANDATÓRIA: Exclusivamente catálogo e visualização dos painéis homologados.
 * Criação sob demanda é realizada estritamente pelo Agente Gerencial.
 * UX: SINTÉTICO PRIMEIRO, ANALÍTICO SOB DEMANDA (Desktop Zero-Scroll).
 */

import React, { useState } from 'react';
import { 
  FileSpreadsheet, 
  Search, 
  Sparkles, 
  Calendar, 
  User, 
  Clock, 
  CheckCircle2, 
  ChevronRight, 
  ArrowLeft,
  Printer,
  FileText,
  Info,
  Presentation,
  Edit3,
  Layers,
  FolderKanban,
  Eye,
  SlidersHorizontal
} from 'lucide-react';
import { 
  ArtifactPanel, 
  MeetingAgreement, 
  AgreementStatus, 
  CurrentUser,
  DevelopmentCommitment,
  DevelopmentCommitmentStatus,
  ManagedProject,
  ProjectTaskStatus,
  Ticket,
  Technician,
  WeeklyPortfolioSession,
  DailySession,
  FormalAlignment,
  ManagerialFeedback
} from '../../types';
import { TemplateSyntheticDashboard } from '../panels/TemplateSyntheticDashboard';
import { TemplateDetailDrawer } from '../panels/TemplateDetailDrawer';
import { PresentationModeModal } from '../panels/PresentationModeModal';
import { HumanReviewModal } from '../panels/HumanReviewModal';
import { RegisterAgreementModal } from '../panels/RegisterAgreementModal';
import { AgreementsTrackingDrawer } from '../panels/AgreementsTrackingDrawer';
import { RegisterImprovementCommitmentModal } from '../panels/RegisterImprovementCommitmentModal';
import { DevelopmentPlansDrawer } from '../panels/DevelopmentPlansDrawer';
import { ProjectManagementDrawer } from '../panels/ProjectManagementDrawer';
import { RegisterFeedbackModal } from '../panels/RegisterFeedbackModal';
import { RegisterAlignmentModal } from '../panels/RegisterAlignmentModal';
import { FeedbackAndAlignmentsDrawer } from '../panels/FeedbackAndAlignmentsDrawer';
import { DocumentPreviewModal } from '../panels/DocumentPreviewModal';
import { AiAlignmentPreparationModal } from '../panels/AiAlignmentPreparationModal';
import { WeeklyAlignmentPresentationModal } from '../meetings/WeeklyAlignmentPresentationModal';
import { DailyOperacionalPresentationModal } from '../meetings/DailyOperacionalPresentationModal';
import { MAX_WEEKLY_PRIORITIES, reconcileWeeklyPortfolioWithGlpi } from '../../utils/weeklyDailyRules';

interface DailyAndPanelsViewProps {
  savedPanels: ArtifactPanel[];
  agreements?: MeetingAgreement[];
  onSaveAgreement?: (newAgreement: MeetingAgreement) => void;
  onUpdateAgreementStatus?: (agreementId: string, newStatus: AgreementStatus, note?: string) => void;
  developmentCommitments?: DevelopmentCommitment[];
  onSaveCommitment?: (newCommitment: DevelopmentCommitment) => void;
  onUpdateCommitmentStatus?: (commitmentId: string, newStatus: DevelopmentCommitmentStatus, note?: string, validationFeedback?: string) => void;
  onToggleActionCompleted?: (commitmentId: string, actionId: string) => void;
  onAddEvolutionNote?: (commitmentId: string, note: string) => void;
  managedProjects?: ManagedProject[];
  onUpdateTaskStatus?: (taskId: string, newStatus: ProjectTaskStatus, note?: string) => void;
  onUpdateTaskProgress?: (taskId: string, progress: number) => void;
  onToggleSubtask?: (taskId: string, subtaskId: string) => void;
  onReportBlock?: (taskId: string, reason: string, action: string) => void;
  formalAlignments?: FormalAlignment[];
  onSaveAlignment?: (alignment: FormalAlignment) => void;
  managerialFeedbacks?: ManagerialFeedback[];
  onSaveFeedback?: (feedback: ManagerialFeedback) => void;
  onConfirmScience?: (documentId: string, participantId: string | number) => void;
  onCollectPhysicalSignature?: (
    documentId: string, 
    participantId: string | number, 
    operatorName?: string, 
    date?: string, 
    notes?: string
  ) => void;
  onCollectManagerSignature?: (documentId: string, operatorName?: string, date?: string) => void;
  onArchivePhysical?: (
    documentId: string, 
    bookNumber: string, 
    physicalLocation: string,
    operatorName?: string,
    archiveDate?: string
  ) => void;
  currentUser?: CurrentUser | null;
  onNavigateToAgente: (prefillPrompt?: string) => void;
  onOpenTicketById: (ticketId: number) => void;
  onUpdatePanel?: (updatedPanel: ArtifactPanel) => void;
  tickets?: Ticket[];
  technicians?: Technician[];
  isDarkMode?: boolean;
  onToggleTheme?: () => void;
  weeklySession?: WeeklyPortfolioSession;
  previousWeeklySession?: WeeklyPortfolioSession | null;
  weeklyHistory?: WeeklyPortfolioSession[];
  onUpdateWeeklySession?: (updated: WeeklyPortfolioSession) => void;
  onFinalizeWeeklySession?: (finalized: WeeklyPortfolioSession) => void;
  dailySession?: DailySession;
  dailyHistory?: DailySession[];
  onUpdateDailySession?: (updated: DailySession) => void;
  onFinalizeDailySession?: (finalized: DailySession) => void;
}

export const DailyAndPanelsView: React.FC<DailyAndPanelsViewProps> = ({
  savedPanels,
  agreements = [],
  onSaveAgreement = () => {},
  onUpdateAgreementStatus = () => {},
  developmentCommitments = [],
  onSaveCommitment = () => {},
  onUpdateCommitmentStatus = () => {},
  onToggleActionCompleted = () => {},
  onAddEvolutionNote = () => {},
  managedProjects = [],
  onUpdateTaskStatus = () => {},
  onUpdateTaskProgress = () => {},
  onToggleSubtask = () => {},
  onReportBlock = () => {},
  formalAlignments = [],
  onSaveAlignment = () => {},
  managerialFeedbacks = [],
  onSaveFeedback = () => {},
  onConfirmScience = () => {},
  onCollectPhysicalSignature = () => {},
  onCollectManagerSignature = () => {},
  onArchivePhysical = () => {},
  currentUser,
  onNavigateToAgente,
  onOpenTicketById,
  onUpdatePanel,
  tickets = [],
  technicians = [],
  isDarkMode = false,
  onToggleTheme = () => {},
  weeklySession,
  previousWeeklySession = null,
  weeklyHistory = [],
  onUpdateWeeklySession = () => {},
  onFinalizeWeeklySession = () => {},
  dailySession,
  dailyHistory = [],
  onUpdateDailySession = () => {},
  onFinalizeDailySession = () => {}
}) => {
  const [selectedPanel, setSelectedPanel] = useState<ArtifactPanel | null>(null);
  const [templateFilter, setTemplateFilter] = useState<string>('all');
  const [searchTerm, setSearchTerm] = useState<string>('');
  
  // Modais e gavetas
  const [isDetailDrawerOpen, setIsDetailDrawerOpen] = useState<boolean>(false);
  const [isPresentationOpen, setIsPresentationOpen] = useState<boolean>(false);
  const [isReviewModalOpen, setIsReviewModalOpen] = useState<boolean>(false);
  const [isRegisterAgreementOpen, setIsRegisterAgreementOpen] = useState<boolean>(false);
  const [isAgreementsTrackingOpen, setIsAgreementsTrackingOpen] = useState<boolean>(false);
  const [isRegisterCommitmentOpen, setIsRegisterCommitmentOpen] = useState<boolean>(false);
  const [isDevelopmentPlansOpen, setIsDevelopmentPlansOpen] = useState<boolean>(false);
  const [isProjectManagementOpen, setIsProjectManagementOpen] = useState<boolean>(false);

  // Apresentações Guiadas Integradas (Alinhamento Semanal 8 etapas + Daily 6 etapas)
  const [isWeeklyMeetingModalOpen, setIsWeeklyMeetingModalOpen] = useState<boolean>(false);
  const [isDailyMeetingModalOpen, setIsDailyMeetingModalOpen] = useState<boolean>(false);
  
  // TPL-03 Feedback e Alinhamentos
  const [isRegisterFeedbackOpen, setIsRegisterFeedbackOpen] = useState<boolean>(false);
  const [isRegisterAlignmentOpen, setIsRegisterAlignmentOpen] = useState<boolean>(false);
  const [isAiPreparationOpen, setIsAiPreparationOpen] = useState<boolean>(false);
  const [isFeedbackAndAlignmentsOpen, setIsFeedbackAndAlignmentsOpen] = useState<boolean>(false);
  const [isPreviewDocModalOpen, setIsPreviewDocModalOpen] = useState<boolean>(false);
  const [previewDocType, setPreviewDocType] = useState<'ALIGNMENT' | 'FEEDBACK'>('ALIGNMENT');
  const [selectedAlignmentForPreview, setSelectedAlignmentForPreview] = useState<FormalAlignment | null>(null);
  const [selectedFeedbackForPreview, setSelectedFeedbackForPreview] = useState<ManagerialFeedback | null>(null);

  const [activePanelForModal, setActivePanelForModal] = useState<ArtifactPanel | null>(null);

  const portfolioPreviewStats = weeklySession
    ? reconcileWeeklyPortfolioWithGlpi(weeklySession.portfolioItems, tickets, dailySession?.date || '06/11/2026')
    : null;

  const handlePreviewAlignment = (aln: FormalAlignment) => {
    setSelectedAlignmentForPreview(aln);
    setSelectedFeedbackForPreview(null);
    setPreviewDocType('ALIGNMENT');
    setIsPreviewDocModalOpen(true);
  };

  const handlePreviewFeedback = (fdb: ManagerialFeedback) => {
    setSelectedFeedbackForPreview(fdb);
    setSelectedAlignmentForPreview(null);
    setPreviewDocType('FEEDBACK');
    setIsPreviewDocModalOpen(true);
  };

  const filteredPanels = savedPanels.filter(p => {
    if (templateFilter !== 'all' && p.templateType !== templateFilter) return false;
    if (searchTerm) {
      const q = searchTerm.toLowerCase();
      const matchTitle = p.title.toLowerCase().includes(q);
      const matchOwner = p.ownerName.toLowerCase().includes(q);
      const matchRef = p.referenceDate.toLowerCase().includes(q);
      if (!matchTitle && !matchOwner && !matchRef) return false;
    }
    return true;
  });

  const [catalogPage, setCatalogPage] = useState<number>(1);
  const pageSize = 6;
  const totalPages = Math.ceil(filteredPanels.length / pageSize) || 1;
  const paginatedPanels = filteredPanels.slice((catalogPage - 1) * pageSize, catalogPage * pageSize);

  const handleOpenPresentationForPanel = (panel: ArtifactPanel) => {
    setActivePanelForModal(panel);
    setIsPresentationOpen(true);
  };

  const handleOpenDetailForPanel = (panel: ArtifactPanel) => {
    setActivePanelForModal(panel);
    setIsDetailDrawerOpen(true);
  };

  const handleOpenReviewForPanel = (panel: ArtifactPanel) => {
    setActivePanelForModal(panel);
    setIsReviewModalOpen(true);
  };

  const handleSaveReviewed = (reviewed: ArtifactPanel) => {
    if (onUpdatePanel) {
      onUpdatePanel(reviewed);
    }
    if (selectedPanel && selectedPanel.id === reviewed.id) {
      setSelectedPanel(reviewed);
    }
  };

  const getTemplateIcon = (type: string) => {
    switch (type) {
      case 'TPL-01': return FileSpreadsheet;
      case 'TPL-02': return Layers;
      case 'TPL-03': return User;
      case 'TPL-04': return FolderKanban;
      default: return FileSpreadsheet;
    }
  };

  return (
    <div className="w-full h-full flex flex-col justify-between p-2.5 sm:p-3 overflow-hidden gap-2.5">
      {/* SE NÃO HOUVER PAINEL SELECIONADO: EXIBIR O CATÁLOGO (NÍVEL 1 SINTÉTICO) */}
      {!selectedPanel ? (
        <div className="flex-1 min-h-0 flex flex-col justify-between gap-2.5 overflow-hidden">
          {/* Banner de Governança da Biblioteca */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-2.5 sm:p-3 flex flex-wrap items-center justify-between gap-2.5 shadow-xs shrink-0">
            <div>
              <div className="flex items-center gap-2">
                <FileSpreadsheet className="w-5 h-5 text-[#134F9F] dark:text-blue-400" />
                <h2 className="text-sm sm:text-base font-bold text-slate-900 dark:text-slate-100">
                  Catálogo Oficial de Painéis e Dailies Operacionais
                </h2>
                <span className="text-[10px] font-mono font-bold bg-blue-500/10 text-[#134F9F] dark:text-blue-400 px-2 py-0.5 rounded border border-blue-500/20">
                  HEAL Ops 1.1
                </span>
              </div>
              <p className="text-xs text-slate-500 mt-0.5">
                Artefatos gerenciais padronizados (TPL-01 a TPL-04) · Sintético primeiro, analítico sob demanda
              </p>
            </div>

            {/* Ação: Gerar Novo Painel no Agente Gerencial */}
            <div className="flex items-center gap-2">
              <span className="hidden sm:inline text-xs text-slate-400">
                Novo painel sob demanda?
              </span>
              <button
                type="button"
                onClick={() => onNavigateToAgente()}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs sm:text-sm font-semibold text-white bg-[#134F9F] hover:bg-blue-800 rounded-md transition-colors shadow-xs cursor-pointer"
              >
                <Sparkles className="w-4 h-4" />
                <span>Solicitar ao Agente Gerencial</span>
              </button>
            </div>
          </div>

          {/* ATALHOS DIRETOS PARA CONDUÇÃO DAS REUNIÕES GUIADAS (TPL-02 E TPL-01 INTEGRADOS) */}
          {(weeklySession || dailySession) && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 shrink-0">
              {weeklySession && (
                <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-3 flex items-center justify-between gap-3">
                  <div className="min-w-0 space-y-0.5">
                    <div className="flex items-center gap-2 text-[11px] font-mono text-slate-500 dark:text-slate-400">
                      <span className="font-bold text-[#134F9F] dark:text-blue-400">TPL-02 · ALINHAMENTO SEMANAL</span>
                      <span>·</span>
                      <span>{weeklySession.weekLabel}</span>
                      <span>·</span>
                      <span>{weeklySession.status}</span>
                    </div>
                    <div className="text-xs font-bold text-slate-900 dark:text-slate-100 truncate">
                      8 etapas guiadas · Carteira de {portfolioPreviewStats?.activeItems.length ?? 0}/{MAX_WEEKLY_PRIORITIES} prioridades
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">
                      Período: <span className="font-mono">{weeklySession.currentWeekPeriod}</span> · Metas:{' '}
                      <span className="font-mono">{weeklySession.goals.length}</span>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => setIsWeeklyMeetingModalOpen(true)}
                    className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-md bg-[#134F9F] hover:bg-blue-800 text-white shrink-0 cursor-pointer"
                  >
                    <Layers className="w-3.5 h-3.5" />
                    <span>
                      {weeklySession.status === 'RASCUNHO' ? 'Continuar Alinhamento' : 'Iniciar Alinhamento'}
                    </span>
                  </button>
                </div>
              )}

              {dailySession && (
                <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-3 flex items-center justify-between gap-3">
                  <div className="min-w-0 space-y-0.5">
                    <div className="flex items-center gap-2 text-[11px] font-mono text-slate-500 dark:text-slate-400">
                      <span className="font-bold text-[#134F9F] dark:text-blue-400">TPL-01 · DAILY OPERACIONAL</span>
                      <span>·</span>
                      <span>{dailySession.date}</span>
                      <span>·</span>
                      <span>{dailySession.status}</span>
                    </div>
                    <div className="text-xs font-bold text-slate-900 dark:text-slate-100 truncate">
                      6 etapas guiadas · {portfolioPreviewStats?.activeItems.length ?? 0} ativas / {portfolioPreviewStats?.availableSlots ?? MAX_WEEKLY_PRIORITIES} vagas
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">
                      Horário alvo: <span className="font-mono">{dailySession.desiredTime}</span> · Real:{' '}
                      <span className="font-mono">{dailySession.actualTime}</span> · Ações do dia:{' '}
                      <span className="font-mono">{dailySession.prioritiesOfDay.length}/3</span>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => setIsDailyMeetingModalOpen(true)}
                    className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-md bg-emerald-600 hover:bg-emerald-700 text-white shrink-0 cursor-pointer"
                  >
                    <Presentation className="w-3.5 h-3.5" />
                    <span>
                      {dailySession.status === 'RASCUNHO' ? 'Continuar Daily' : 'Iniciar Daily'}
                    </span>
                  </button>
                </div>
              )}
            </div>
          )}

          {/* Barra de Filtros e Busca do Catálogo */}
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs shrink-0 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-2">
            <div className="flex items-center gap-2 flex-1 min-w-[220px]">
              <div className="relative flex-1">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2" />
                <input
                  type="text"
                  placeholder="Buscar por título, autor ou data..."
                  value={searchTerm}
                  onChange={(e) => {
                    setSearchTerm(e.target.value);
                    setCatalogPage(1);
                  }}
                  className="w-full text-xs pl-8 pr-2.5 py-1 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded text-slate-900 dark:text-slate-100 focus:outline-none focus:border-blue-500"
                />
              </div>

              <select
                value={templateFilter}
                onChange={(e) => {
                  setTemplateFilter(e.target.value);
                  setCatalogPage(1);
                }}
                className="text-xs px-2 py-1 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded text-slate-700 dark:text-slate-300 focus:outline-none cursor-pointer"
              >
                <option value="all">Todos os Modelos (TPL-01 a TPL-04)</option>
                <option value="TPL-01">TPL-01 — Daily Operacional</option>
                <option value="TPL-02">TPL-02 — Alinhamento Semanal</option>
                <option value="TPL-03">TPL-03 — Feedback Individual</option>
                <option value="TPL-04">TPL-04 — Gestão de Projetos</option>
              </select>
            </div>

            <div className="text-slate-400 text-[11px] font-mono">
              {filteredPanels.length} artefatos disponíveis
            </div>
          </div>

          {/* GRADE DE ARTEFATOS DO CATÁLOGO (COM AS 3 AÇÕES: VISUALIZAR, APRESENTAR, DETALHAR) */}
          <div className="flex-1 min-h-0 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2.5 overflow-hidden">
            {paginatedPanels.map(panel => {
              const Icon = getTemplateIcon(panel.templateType);
              return (
                <div
                  key={panel.id}
                  className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-3 flex flex-col justify-between hover:border-blue-500/50 transition-all group shadow-2xs hover:shadow-sm"
                >
                  <div>
                    {/* Topline do Card: Tipo de Template, Status e Fonte */}
                    <div className="flex items-center justify-between text-[11px] mb-1.5">
                      <div className="flex items-center gap-1.5">
                        <Icon className="w-3.5 h-3.5 text-[#134F9F] dark:text-blue-400" />
                        <span className="font-mono font-bold text-[#134F9F] dark:text-blue-400">
                          {panel.templateType}
                        </span>
                      </div>
                      <div className="flex items-center gap-1">
                        <span className={`font-mono text-[10px] px-1.5 py-0.5 rounded font-bold ${
                          panel.status === 'APROVADO'
                            ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'
                            : 'bg-amber-500/10 text-amber-600 dark:text-amber-400'
                        }`}>
                          {panel.status === 'APROVADO' ? 'HOMOLOGADO' : 'RASCUNHO'}
                        </span>
                        <span className="font-mono text-slate-400 text-[10px] bg-slate-100 dark:bg-slate-800 px-1.5 py-0.5 rounded">
                          {panel.source}
                        </span>
                      </div>
                    </div>

                    <h3 className="text-xs font-bold text-slate-900 dark:text-slate-100 group-hover:text-[#134F9F] dark:group-hover:text-blue-400 transition-colors line-clamp-1">
                      {panel.title}
                    </h3>

                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 line-clamp-2 italic">
                      "{panel.summary.headline}"
                    </p>

                    {/* Metadados: Data de Referência e Atualização */}
                    <div className="mt-2 pt-2 border-t border-slate-100 dark:border-slate-800/80 grid grid-cols-2 gap-2 text-[11px] text-slate-400">
                      <div>
                        <span>Referência:</span>
                        <strong className="block text-slate-700 dark:text-slate-300 font-mono truncate">{panel.referenceDate}</strong>
                      </div>
                      <div>
                        <span>Última Atualização:</span>
                        <strong className="block text-slate-700 dark:text-slate-300 font-mono truncate">{panel.generationDate.split(' ')[0]}</strong>
                      </div>
                    </div>
                  </div>

                  {/* AS 3 AÇÕES EXPLICITAS CONFORME ITEM 5: VISUALIZAR, APRESENTAR, DETALHAR */}
                  <div className="mt-2.5 pt-2 border-t border-slate-100 dark:border-slate-800 grid grid-cols-3 gap-1.5">
                    <button
                      type="button"
                      onClick={() => setSelectedPanel(panel)}
                      className="inline-flex items-center justify-center gap-1 py-1 px-1.5 text-xs font-semibold text-[#134F9F] dark:text-blue-400 bg-blue-500/10 hover:bg-blue-500/20 rounded transition-colors cursor-pointer"
                      title="Visualizar Painel Sintético"
                    >
                      <Eye className="w-3.5 h-3.5" />
                      <span>Visualizar</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleOpenPresentationForPanel(panel)}
                      className="inline-flex items-center justify-center gap-1 py-1 px-1.5 text-xs font-semibold text-white bg-[#134F9F] hover:bg-blue-800 rounded transition-colors shadow-2xs cursor-pointer"
                      title="Modo Apresentação Executivo"
                    >
                      <Presentation className="w-3.5 h-3.5" />
                      <span>Apresentar</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleOpenDetailForPanel(panel)}
                      className="inline-flex items-center justify-center gap-1 py-1 px-1.5 text-xs font-semibold text-slate-700 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded transition-colors cursor-pointer"
                      title="Detalhar Evidências Analíticas"
                    >
                      <FileText className="w-3.5 h-3.5" />
                      <span>Detalhar</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-2 flex items-center justify-between text-xs text-slate-500 shadow-2xs shrink-0">
            <div>
              Mostrando <strong className="font-mono text-slate-900 dark:text-slate-100">{paginatedPanels.length}</strong> de <strong className="font-mono">{filteredPanels.length}</strong> artefatos gerenciais registrados
            </div>

            <div className="flex items-center gap-2">
              <span>
                Página <strong className="font-mono text-slate-900 dark:text-slate-100">{catalogPage}</strong> de <strong className="font-mono">{totalPages}</strong>
              </span>

              <div className="flex items-center gap-1">
                <button
                  type="button"
                  disabled={catalogPage <= 1}
                  onClick={() => setCatalogPage(p => Math.max(1, p - 1))}
                  className="px-2 py-0.5 rounded border border-slate-200 dark:border-slate-800 disabled:opacity-40 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs cursor-pointer"
                >
                  ←
                </button>
                <button
                  type="button"
                  disabled={catalogPage >= totalPages}
                  onClick={() => setCatalogPage(p => Math.min(totalPages, p + 1))}
                  className="px-2 py-0.5 rounded border border-slate-200 dark:border-slate-800 text-xs disabled:opacity-40 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                >
                  →
                </button>
              </div>
            </div>
          </div>
        </div>
      ) : (
        /* VISUALIZAÇÃO SINTÉTICA EXECUTIVA DO PAINEL SELECIONADO (ZERO-SCROLL) */
        <div className="flex-1 min-h-0 flex flex-col justify-between overflow-hidden">
          <TemplateSyntheticDashboard
            panel={selectedPanel}
            agreements={agreements}
            developmentCommitments={developmentCommitments}
            managedProjects={managedProjects}
            onOpenPresentation={() => {
              setActivePanelForModal(selectedPanel);
              setIsPresentationOpen(true);
            }}
            onOpenDetailDrawer={() => {
              setActivePanelForModal(selectedPanel);
              setIsDetailDrawerOpen(true);
            }}
            onOpenHumanReview={() => {
              setActivePanelForModal(selectedPanel);
              setIsReviewModalOpen(true);
            }}
            onOpenRegisterAgreement={() => {
              setActivePanelForModal(selectedPanel);
              setIsRegisterAgreementOpen(true);
            }}
            onOpenAgreementsTracking={() => {
              setActivePanelForModal(selectedPanel);
              setIsAgreementsTrackingOpen(true);
            }}
            onOpenRegisterCommitment={() => {
              setActivePanelForModal(selectedPanel);
              setIsRegisterCommitmentOpen(true);
            }}
            onOpenDevelopmentPlans={() => {
              setActivePanelForModal(selectedPanel);
              setIsDevelopmentPlansOpen(true);
            }}
            onOpenProjectManagement={() => {
              setActivePanelForModal(selectedPanel);
              setIsProjectManagementOpen(true);
            }}
            onOpenRegisterFeedback={() => setIsRegisterFeedbackOpen(true)}
            onOpenRegisterAlignment={() => setIsRegisterAlignmentOpen(true)}
            onOpenFeedbackAndAlignments={() => setIsFeedbackAndAlignmentsOpen(true)}
            onOpenAiPreparation={() => setIsAiPreparationOpen(true)}
            onBackToCatalog={() => setSelectedPanel(null)}
            onOpenTicketById={onOpenTicketById}
          />
        </div>
      )}

      {/* MODAL MODO APRESENTAÇÃO EXECUTIVO */}
      {isPresentationOpen && activePanelForModal && (
        <PresentationModeModal
          panel={activePanelForModal}
          agreements={agreements}
          isOpen={isPresentationOpen}
          onClose={() => setIsPresentationOpen(false)}
          onOpenTicketById={onOpenTicketById}
          onOpenRegisterAgreement={() => setIsRegisterAgreementOpen(true)}
          onOpenAgreementsTracking={() => setIsAgreementsTrackingOpen(true)}
          onOpenRegisterCommitment={() => setIsRegisterCommitmentOpen(true)}
          onOpenDevelopmentPlans={() => setIsDevelopmentPlansOpen(true)}
          onUpdateAgreementStatus={onUpdateAgreementStatus}
        />
      )}

      {/* DRAWER ANALÍTICO SOB DEMANDA */}
      {isDetailDrawerOpen && activePanelForModal && (
        <TemplateDetailDrawer
          isOpen={isDetailDrawerOpen}
          onClose={() => setIsDetailDrawerOpen(false)}
          panel={activePanelForModal}
          onOpenTicketById={onOpenTicketById}
          onOpenPresentation={() => {
            setIsDetailDrawerOpen(false);
            setIsPresentationOpen(true);
          }}
          onOpenHumanReview={() => {
            setIsDetailDrawerOpen(false);
            setIsReviewModalOpen(true);
          }}
        />
      )}

      {/* MODAL DE REVISÃO HUMANA */}
      {isReviewModalOpen && activePanelForModal && (
        <HumanReviewModal
          isOpen={isReviewModalOpen}
          onClose={() => setIsReviewModalOpen(false)}
          panel={activePanelForModal}
          currentUser={currentUser}
          onSaveReviewedPanel={handleSaveReviewed}
        />
      )}

      {/* MODAL DE REGISTRO DE ACORDO (+ Registrar acordo) */}
      {isRegisterAgreementOpen && activePanelForModal && (
        <RegisterAgreementModal
          isOpen={isRegisterAgreementOpen}
          onClose={() => setIsRegisterAgreementOpen(false)}
          sourceMeetingType={activePanelForModal.templateType === 'TPL-02' ? 'ALINHAMENTO_SEMANAL' : 'DAILY'}
          sourceArtifactId={activePanelForModal.id}
          meetingReferenceDate={activePanelForModal.referenceDate}
          currentUser={currentUser}
          onSaveAgreement={onSaveAgreement}
        />
      )}

      {/* DRAWER ANALÍTICO DE ACOMPANHAMENTO DE ACORDOS */}
      {isAgreementsTrackingOpen && activePanelForModal && (
        <AgreementsTrackingDrawer
          isOpen={isAgreementsTrackingOpen}
          onClose={() => setIsAgreementsTrackingOpen(false)}
          agreements={agreements}
          sourceMeetingType={activePanelForModal.templateType === 'TPL-02' ? 'ALINHAMENTO_SEMANAL' : 'DAILY'}
          meetingReferenceDate={activePanelForModal.referenceDate}
          onOpenRegisterModal={() => {
            setIsAgreementsTrackingOpen(false);
            setIsRegisterAgreementOpen(true);
          }}
          onUpdateAgreementStatus={onUpdateAgreementStatus}
          onOpenTicketById={onOpenTicketById}
          currentUser={currentUser}
        />
      )}

      {/* MODAL DE REGISTRO DE COMPROMISSO DE MELHORIA (+ Registrar compromisso de melhoria) */}
      {isRegisterCommitmentOpen && activePanelForModal && (
        <RegisterImprovementCommitmentModal
          isOpen={isRegisterCommitmentOpen}
          onClose={() => setIsRegisterCommitmentOpen(false)}
          currentUser={currentUser}
          sourceMeetingReferenceDate={activePanelForModal.referenceDate}
          onSaveCommitment={onSaveCommitment}
        />
      )}

      {/* DRAWER ANALÍTICO DE PLANOS DE EVOLUÇÃO INDIVIDUAL */}
      {isDevelopmentPlansOpen && (
        <DevelopmentPlansDrawer
          isOpen={isDevelopmentPlansOpen}
          onClose={() => setIsDevelopmentPlansOpen(false)}
          commitments={developmentCommitments}
          onUpdateCommitmentStatus={onUpdateCommitmentStatus}
          onToggleActionCompleted={onToggleActionCompleted}
          onAddEvolutionNote={onAddEvolutionNote}
          onOpenRegisterModal={() => {
            setIsDevelopmentPlansOpen(false);
            setIsRegisterCommitmentOpen(true);
          }}
          currentUser={currentUser}
          onOpenTicketById={onOpenTicketById}
        />
      )}

      {/* DRAWER ANALÍTICO DE GESTÃO COMPLETA DE PROJETOS */}
      {isProjectManagementOpen && managedProjects[0] && (
        <ProjectManagementDrawer
          isOpen={isProjectManagementOpen}
          onClose={() => setIsProjectManagementOpen(false)}
          project={managedProjects[0]}
          currentUser={currentUser}
          onUpdateTaskStatus={onUpdateTaskStatus}
          onUpdateTaskProgress={onUpdateTaskProgress}
          onToggleSubtask={onToggleSubtask}
          onReportBlock={onReportBlock}
          onOpenTicketById={onOpenTicketById}
        />
      )}

      {/* NOVO FEEDBACK MODAL (TPL-03) */}
      {isRegisterFeedbackOpen && (
        <RegisterFeedbackModal
          isOpen={isRegisterFeedbackOpen}
          onClose={() => setIsRegisterFeedbackOpen(false)}
          onSaveFeedback={(newFdb) => {
            onSaveFeedback(newFdb);
            handlePreviewFeedback(newFdb);
          }}
          existingFeedbacks={managerialFeedbacks}
          currentUser={currentUser ? { name: currentUser.name, role: currentUser.role, id: currentUser.id } : undefined}
        />
      )}

      {/* NOVO ALINHAMENTO MODAL (TPL-03) */}
      {isRegisterAlignmentOpen && (
        <RegisterAlignmentModal
          isOpen={isRegisterAlignmentOpen}
          onClose={() => setIsRegisterAlignmentOpen(false)}
          onSaveAlignment={(newAln) => {
            onSaveAlignment(newAln);
            handlePreviewAlignment(newAln);
          }}
          currentUser={currentUser ? { name: currentUser.name, role: currentUser.role, id: currentUser.id } : undefined}
        />
      )}

      {/* PREPARAÇÃO HUMANIZADA DE ALINHAMENTOS COM IA (5 ETAPAS) */}
      {isAiPreparationOpen && (
        <AiAlignmentPreparationModal
          isOpen={isAiPreparationOpen}
          onClose={() => setIsAiPreparationOpen(false)}
          onSaveAlignment={(newAln) => {
            onSaveAlignment(newAln);
            handlePreviewAlignment(newAln);
          }}
          onPreviewAlignment={(newAln) => {
            handlePreviewAlignment(newAln);
          }}
          currentUser={currentUser ? { name: currentUser.name, role: currentUser.role, id: currentUser.id } : undefined}
        />
      )}

      {/* DRAWER ANALÍTICO FEEDBACK E ALINHAMENTOS (TPL-03) */}
      {isFeedbackAndAlignmentsOpen && (
        <FeedbackAndAlignmentsDrawer
          isOpen={isFeedbackAndAlignmentsOpen}
          onClose={() => setIsFeedbackAndAlignmentsOpen(false)}
          alignments={formalAlignments}
          feedbacks={managerialFeedbacks}
          onOpenNewFeedback={() => {
            setIsFeedbackAndAlignmentsOpen(false);
            setIsRegisterFeedbackOpen(true);
          }}
          onOpenNewAlignment={() => {
            setIsFeedbackAndAlignmentsOpen(false);
            setIsRegisterAlignmentOpen(true);
          }}
          onOpenAiPreparation={() => {
            setIsFeedbackAndAlignmentsOpen(false);
            setIsAiPreparationOpen(true);
          }}
          onPreviewAlignment={(aln) => {
            handlePreviewAlignment(aln);
          }}
          onPreviewFeedback={(fdb) => {
            handlePreviewFeedback(fdb);
          }}
          onConfirmParticipantScience={onConfirmScience}
        />
      )}

      {/* MODAL DE PRÉ-VISUALIZAÇÃO, IMPRESSÃO E ARQUIVAMENTO FÍSICO A4 */}
      {isPreviewDocModalOpen && (
        <DocumentPreviewModal
          isOpen={isPreviewDocModalOpen}
          onClose={() => setIsPreviewDocModalOpen(false)}
          documentType={previewDocType}
          alignment={selectedAlignmentForPreview}
          feedback={selectedFeedbackForPreview}
          onConfirmScience={onConfirmScience}
          onCollectPhysicalSignature={onCollectPhysicalSignature}
          onCollectManagerSignature={onCollectManagerSignature}
          onArchivePhysical={onArchivePhysical}
          currentUser={currentUser ? { name: currentUser.name, role: currentUser.role, id: currentUser.id } : undefined}
        />
      )}

      {/* MODO APRESENTAÇÃO COMPLETO: ALINHAMENTO SEMANAL (8 ETAPAS) */}
      {isWeeklyMeetingModalOpen && weeklySession && (
        <WeeklyAlignmentPresentationModal
          isOpen={isWeeklyMeetingModalOpen}
          session={weeklySession}
          previousSession={previousWeeklySession}
          historySessions={[weeklySession, ...weeklyHistory]}
          tickets={tickets}
          technicians={technicians}
          isDarkMode={isDarkMode}
          onToggleTheme={onToggleTheme}
          onUpdateSession={onUpdateWeeklySession}
          onFinalizeSession={onFinalizeWeeklySession}
          onOpenTicketById={onOpenTicketById}
          onClose={() => setIsWeeklyMeetingModalOpen(false)}
        />
      )}

      {/* MODO APRESENTAÇÃO COMPLETO: DAILY OPERACIONAL (6 ETAPAS) */}
      {isDailyMeetingModalOpen && dailySession && (
        <DailyOperacionalPresentationModal
          isOpen={isDailyMeetingModalOpen}
          dailySession={dailySession}
          weeklySession={weeklySession || null}
          historyDailies={[dailySession, ...dailyHistory]}
          tickets={tickets}
          technicians={technicians}
          isDarkMode={isDarkMode}
          onToggleTheme={onToggleTheme}
          onUpdateDaily={onUpdateDailySession}
          onFinalizeDaily={onFinalizeDailySession}
          onUpdateWeeklySession={onUpdateWeeklySession}
          onOpenWeeklyAlignment={() => {
            setIsDailyMeetingModalOpen(false);
            setIsWeeklyMeetingModalOpen(true);
          }}
          onOpenTicketById={onOpenTicketById}
          onClose={() => setIsDailyMeetingModalOpen(false)}
        />
      )}
    </div>
  );
};
