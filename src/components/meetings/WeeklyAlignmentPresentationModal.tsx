/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * HEAL Ops — Apresentação Completa do Alinhamento Semanal (TPL-02 — 8 Etapas)
 */

import React, { useMemo, useState } from 'react';
import {
  Calendar,
  Clock,
  Users,
  CheckCircle2,
  AlertTriangle,
  Search,
  Lock,
  Plus,
  Trash2,
  ShieldCheck,
  FileCheck2,
  FolderKanban,
  ArrowRight,
  RefreshCw,
  Info,
  X
} from 'lucide-react';
import {
  ApiSimulationMode,
  Technician,
  Ticket,
  TicketStatus,
  WeeklyAgreementCategory,
  WeeklyAgreementRecord,
  WeeklyAlignmentPreviewResponse,
  WeeklyAlignmentTicketsFilter,
  WeeklyGoal,
  WeeklyPendingReview,
  WeeklyPortfolioSession,
  PendingManagerDecision
} from '../../types';
import {
  MAX_WEEKLY_PRIORITIES,
  buildPortfolioItemsFromSelection,
  buildWeeklyAlignmentSteps,
  computeWeeklyPreviousResults,
  filterWeeklyAlignmentTickets,
  formatIsoToShortBr,
  getClassificationLabelPt,
  getStatusLabelPt,
  isTicketEligibleForPriority,
  toggleWeeklyPrioritySelection
} from '../../utils/weeklyDailyRules';
import { meetingApiService } from '../../services/meetingApiService';
import { generateWeeklyAlignmentPDF } from '../../utils/pdfGenerator';
import { MeetingPresentationShell } from './MeetingPresentationShell';
import { TicketsDrilldownModal } from './TicketsDrilldownModal';

interface WeeklyAlignmentPresentationModalProps {
  isOpen: boolean;
  session: WeeklyPortfolioSession;
  previousSession?: WeeklyPortfolioSession | null;
  historySessions: WeeklyPortfolioSession[];
  tickets: Ticket[];
  technicians: Technician[];
  isDarkMode: boolean;
  onToggleTheme: () => void;
  onUpdateSession: (updated: WeeklyPortfolioSession) => void;
  onFinalizeSession: (finalized: WeeklyPortfolioSession) => void;
  onOpenTicketById: (ticketId: number) => void;
  onClose: () => void;
}

export const WeeklyAlignmentPresentationModal: React.FC<WeeklyAlignmentPresentationModalProps> = ({
  isOpen,
  session,
  previousSession,
  historySessions,
  tickets,
  technicians,
  isDarkMode,
  onToggleTheme,
  onUpdateSession,
  onFinalizeSession,
  onOpenTicketById,
  onClose
}) => {
  const [apiMode, setApiMode] = useState<ApiSimulationMode>('DEMO_SYNC_PENDING');
  const [isLoadingApi, setIsLoadingApi] = useState(false);
  const [apiError, setApiError] = useState<{ code: string; message: string; details?: string } | null>(null);
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);

  // Participante temporário para adicionar na Tela 01
  const [newParticipantName, setNewParticipantName] = useState('');

  // Drill-down modal na Tela 02
  const [drilldownState, setDrilldownState] = useState<{
    isOpen: boolean;
    title: string;
    subtitle: string;
    tickets: Ticket[];
  }>({ isOpen: false, title: '', subtitle: '', tickets: [] });

  // Filtro pendentes Tela 03
  const [pendingViewFilter, setPendingViewFilter] = useState<'UNRESOLVED' | 'RESOLVED' | 'ALL'>('UNRESOLVED');

  // Tela 06: 9 filtros preservando seleção
  const [ticketFilters, setTicketFilters] = useState<WeeklyAlignmentTicketsFilter>({
    area: 'ALL',
    status: 'ALL',
    category: 'ALL',
    technician: 'ALL',
    dateFrom: '',
    dateTo: '',
    pendingOnly: false,
    noRecentUpdate: false,
    search: ''
  });
  const [selectionWarning, setSelectionWarning] = useState<string | null>(null);

  // Nova meta Tela 06 Parte A
  const [newGoalDraft, setNewGoalDraft] = useState<Omit<WeeklyGoal, 'id' | 'progressStatus'>>({
    description: '',
    indicator: '',
    expectedValue: '',
    currentProgressValue: '',
    responsible: '',
    deadline: session.currentWeekPeriod.split(' a ')[1] || '08/11/2026',
    completionCriterion: ''
  });

  // Novo acordo Tela 07
  const [newAgreementDraft, setNewAgreementDraft] = useState<{
    category: WeeklyAgreementCategory;
    description: string;
    responsible: string;
    deadline: string;
    completionCriterion: string;
  }>({
    category: 'EQUIPE',
    description: '',
    responsible: '',
    deadline: '',
    completionCriterion: ''
  });

  // Modal de pré-visualização e confirmação de planejamento (Tela 06 / 08)
  const [previewModalOpen, setPreviewModalOpen] = useState(false);
  const [previewData, setPreviewData] = useState<WeeklyAlignmentPreviewResponse | null>(null);
  const [confirmFeedbackMessage, setConfirmFeedbackMessage] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  // Modal de histórico
  const [historyModalOpen, setHistoryModalOpen] = useState(false);

  const steps = useMemo(
    () => buildWeeklyAlignmentSteps(session.projectsOrGmuds),
    [session.projectsOrGmuds]
  );

  const safeStepIndex = Math.min(session.currentStepIndex, Math.max(0, steps.length - 1));
  const currentStep = steps[safeStepIndex] || steps[0];

  // Se modo API estiver EMPTY, simula lista vazia de chamados para testar o estado vazio
  const effectiveTickets = useMemo(() => (apiMode === 'EMPTY' ? [] : tickets), [apiMode, tickets]);

  // Indicadores calculados dinamicamente na Tela 02
  const previousResults = useMemo(
    () =>
      computeWeeklyPreviousResults(
        effectiveTickets,
        previousSession?.portfolioItems || [],
        session.previousWeekPeriod
      ),
    [effectiveTickets, previousSession, session.previousWeekPeriod]
  );

  // IDs selecionados atualmente como prioridade na semana (carteira ATIVA)
  const selectedPriorityIds = useMemo(
    () => session.portfolioItems.filter(p => p.statusInPortfolio === 'ATIVA').map(p => p.ticketId),
    [session.portfolioItems]
  );

  const filteredTickets = useMemo(
    () => filterWeeklyAlignmentTickets(effectiveTickets, ticketFilters),
    [effectiveTickets, ticketFilters]
  );

  const uniqueAreas = useMemo(
    () => Array.from(new Set(tickets.map(t => t.groupName))),
    [tickets]
  );
  const uniqueCategories = useMemo(
    () => Array.from(new Set(tickets.map(t => t.category))),
    [tickets]
  );

  const mutateSession = (updater: (prev: WeeklyPortfolioSession) => WeeklyPortfolioSession) => {
    const next = updater(session);
    setHasUnsavedChanges(true);
    onUpdateSession(next);
  };

  const handleSaveDraft = () => {
    const nowBr =
      new Date().toLocaleDateString('pt-BR') +
      ' ' +
      new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
    const next: WeeklyPortfolioSession = {
      ...session,
      status: session.status === 'NAO_INICIADO' ? 'RASCUNHO' : session.status,
      lastSavedAt: nowBr
    };
    setHasUnsavedChanges(false);
    onUpdateSession(next);
  };

  const handleToggleTicketPriority = (ticket: Ticket) => {
    setSelectionWarning(null);
    const result = toggleWeeklyPrioritySelection(selectedPriorityIds, ticket);
    if (!result.allowed) {
      setSelectionWarning(result.error || 'Seleção não permitida.');
      return;
    }

    const updatedPortfolio = buildPortfolioItemsFromSelection(
      tickets,
      result.nextSelectedIds,
      session.meetingDate,
      session.managerName,
      session.portfolioItems
    );

    // Mantém itens concluídos/históricos já existentes na semana
    const preservedNonActive = session.portfolioItems.filter(
      item =>
        (item.statusInPortfolio === 'CONCLUIDA' || item.statusInPortfolio === 'HISTORICO') &&
        !result.nextSelectedIds.includes(item.ticketId)
    );

    mutateSession(prev => ({
      ...prev,
      portfolioItems: [...preservedNonActive, ...updatedPortfolio]
    }));
  };

  const handleOpenPlanningPreview = async (finalizeAfter = false) => {
    setApiError(null);
    setConfirmFeedbackMessage(null);
    setIsLoadingApi(true);
    const res = await meetingApiService.previewWeeklyAlignmentPlanning(
      apiMode,
      {
        weeklyAlignmentId: session.id,
        currentWeekPeriod: session.currentWeekPeriod,
        selectedPriorityTicketIds: selectedPriorityIds,
        allFilteredOrPoolTicketIds: effectiveTickets.map(t => t.id)
      },
      effectiveTickets
    );
    setIsLoadingApi(false);

    if (!res.ok || !res.data) {
      setApiError(res.error || { code: 'PREVIEW_ERROR', message: 'Falha ao gerar pré-visualização.' });
      return;
    }

    setPreviewData(res.data);
    setPreviewModalOpen(true);
    if (finalizeAfter) {
      setConfirmFeedbackMessage({
        type: 'success',
        text: 'Revise as operações abaixo e clique em Confirmar Planejamento para concluir.'
      });
    }
  };

  const handleConfirmPlanning = async (finalizeMeeting: boolean) => {
    setApiError(null);
    setConfirmFeedbackMessage(null);
    setIsLoadingApi(true);
    const res = await meetingApiService.confirmWeeklyAlignment(
      apiMode,
      {
        session,
        finalizeMeeting
      },
      effectiveTickets,
      session.managerName
    );
    setIsLoadingApi(false);

    if (!res.ok || !res.data) {
      const errObj = res.error || {
        code: 'CONFIRM_ERROR',
        message: 'Não foi possível confirmar o planejamento semanal.'
      };
      setApiError(errObj);
      setConfirmFeedbackMessage({ type: 'error', text: errObj.message });
      return;
    }

    setHasUnsavedChanges(false);
    if (finalizeMeeting) {
      onFinalizeSession(res.data.session);
    } else {
      onUpdateSession(res.data.session);
    }

    setConfirmFeedbackMessage({
      type: 'success',
      text: `${
        finalizeMeeting ? 'Alinhamento Semanal finalizado' : 'Planejamento confirmado'
      } em Modo Demonstração Local às ${res.data.confirmedAt} (Sincronização Pendente com FastAPI/GLPI).`
    });
  };

  const handleReusePreviousReferences = () => {
    if (!previousSession?.technicalReferences?.length) return;
    mutateSession(prev => ({
      ...prev,
      referencesConfigured: true,
      technicalReferences: prev.technicalReferences.map(area => {
        const old = previousSession.technicalReferences.find(o => o.areaKey === area.areaKey);
        if (!old) return area;
        return {
          ...area,
          referenceTechnicianId: old.referenceTechnicianId,
          referenceName: old.referenceName
        };
      })
    }));
  };

  const handleToggleDemoProjects = () => {
    mutateSession(prev => {
      const hasAny = prev.projectsOrGmuds.some(p => p.isRelevantActive);
      return {
        ...prev,
        projectsOrGmuds: prev.projectsOrGmuds.map(p => ({ ...p, isRelevantActive: !hasAny }))
      };
    });
  };

  const handleAddGoal = () => {
    if (!newGoalDraft.description.trim() || !newGoalDraft.expectedValue.trim()) return;
    const goal: WeeklyGoal = {
      id: `goal-${Date.now()}`,
      description: newGoalDraft.description.trim(),
      indicator: newGoalDraft.indicator.trim() || 'Indicador Operacional',
      expectedValue: newGoalDraft.expectedValue.trim(),
      currentProgressValue: newGoalDraft.currentProgressValue?.trim() || '0%',
      progressStatus: 'EM_ANDAMENTO',
      responsible: newGoalDraft.responsible.trim() || session.managerName,
      deadline: newGoalDraft.deadline.trim() || session.currentWeekPeriod.split(' a ')[1] || 'Sexta-feira',
      completionCriterion: newGoalDraft.completionCriterion.trim() || 'Validação em Daily'
    };
    mutateSession(prev => ({ ...prev, goals: [...prev.goals, goal] }));
    setNewGoalDraft({
      description: '',
      indicator: '',
      expectedValue: '',
      currentProgressValue: '',
      responsible: '',
      deadline: session.currentWeekPeriod.split(' a ')[1] || '08/11/2026',
      completionCriterion: ''
    });
  };

  const handleAddAgreement = () => {
    if (!newAgreementDraft.description.trim() || !newAgreementDraft.responsible.trim()) return;
    const item: WeeklyAgreementRecord = {
      id: `wa-agr-${Date.now()}`,
      category: newAgreementDraft.category,
      description: newAgreementDraft.description.trim(),
      responsible: newAgreementDraft.responsible.trim(),
      deadline: newAgreementDraft.deadline.trim() || session.currentWeekPeriod.split(' a ')[1] || '08/11/2026',
      completionCriterion: newAgreementDraft.completionCriterion.trim() || 'Evidência validada na Daily',
      status: 'PENDENTE',
      evidence: '',
      notes: ''
    };
    mutateSession(prev => ({ ...prev, agreements: [...prev.agreements, item] }));
    setNewAgreementDraft({
      category: newAgreementDraft.category,
      description: '',
      responsible: '',
      deadline: '',
      completionCriterion: ''
    });
  };

  // Helper para abrir drilldown de indicador da Tela 02
  const openKpiDrilldown = (title: string, filterFn: (t: Ticket) => boolean) => {
    const matched = effectiveTickets.filter(filterFn);
    setDrilldownState({
      isOpen: true,
      title,
      subtitle: `${matched.length} chamado(s) no período analisado (${session.previousWeekPeriod})`,
      tickets: matched
    });
  };

  // RENDERIZAÇÃO DAS ETAPAS
  const renderStepContent = () => {
    switch (currentStep.id) {
      // =====================================================
      // TELA 01 — ABERTURA DA REUNIÃO (SEM KPI OPERACIONAL)
      // =====================================================
      case 'abertura':
        return (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 h-full">
            <div className="lg:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-4 flex flex-col justify-between gap-3">
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-2 pb-3 border-b border-slate-100 dark:border-slate-800">
                  <div>
                    <div className="text-xs font-mono font-semibold text-[#134F9F] dark:text-blue-400">
                      INSTITUTO HEAL · DIRETORIA DE TECNOLOGIA DA INFORMAÇÃO (TI)
                    </div>
                    <h2 className="text-xl font-bold text-slate-900 dark:text-slate-100 mt-0.5">
                      Alinhamento Semanal Operacional — {session.weekLabel}
                    </h2>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                      Consolidação de resultados, pendências, metas e seleção da carteira semanal de até 5 prioridades.
                    </p>
                  </div>
                  <span className="font-mono text-xs font-bold px-2.5 py-1 rounded bg-blue-500/10 text-[#134F9F] dark:text-blue-400 shrink-0">
                    {session.status}
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  <label className="block space-y-1">
                    <span className="font-semibold text-slate-600 dark:text-slate-400">Data da Reunião</span>
                    <input
                      type="text"
                      value={session.meetingDate}
                      onChange={e => mutateSession(p => ({ ...p, meetingDate: e.target.value }))}
                      className="w-full px-2.5 py-1.5 rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono"
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className="font-semibold text-slate-600 dark:text-slate-400">Horário</span>
                    <input
                      type="text"
                      value={session.meetingTime}
                      onChange={e => mutateSession(p => ({ ...p, meetingTime: e.target.value }))}
                      className="w-full px-2.5 py-1.5 rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono"
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className="font-semibold text-slate-600 dark:text-slate-400">Período Analisado (Semana Anterior)</span>
                    <input
                      type="text"
                      value={session.previousWeekPeriod}
                      onChange={e => mutateSession(p => ({ ...p, previousWeekPeriod: e.target.value }))}
                      className="w-full px-2.5 py-1.5 rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono"
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className="font-semibold text-slate-600 dark:text-slate-400">Semana Corrente (Planejamento)</span>
                    <input
                      type="text"
                      value={session.currentWeekPeriod}
                      onChange={e => mutateSession(p => ({ ...p, currentWeekPeriod: e.target.value }))}
                      className="w-full px-2.5 py-1.5 rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono"
                    />
                  </label>
                  <label className="block space-y-1 sm:col-span-2">
                    <span className="font-semibold text-slate-600 dark:text-slate-400">Gestor Condutor</span>
                    <input
                      type="text"
                      value={session.managerName}
                      onChange={e => mutateSession(p => ({ ...p, managerName: e.target.value }))}
                      className="w-full px-2.5 py-1.5 rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                    />
                  </label>
                </div>

                {/* Participantes */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-slate-600 dark:text-slate-400 flex items-center gap-1.5">
                      <Users className="w-3.5 h-3.5" />
                      Participantes ({session.participants.length})
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {session.participants.map(part => (
                      <span
                        key={part}
                        className="inline-flex items-center gap-1.5 px-2 py-1 text-xs rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                      >
                        <span>{part}</span>
                        <button
                          type="button"
                          onClick={() =>
                            mutateSession(p => ({
                              ...p,
                              participants: p.participants.filter(x => x !== part)
                            }))
                          }
                          className="text-slate-400 hover:text-rose-500 cursor-pointer"
                          title="Remover participante"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </span>
                    ))}
                  </div>
                  <div className="flex gap-1.5 pt-1">
                    <input
                      type="text"
                      placeholder="Adicionar participante..."
                      value={newParticipantName}
                      onChange={e => setNewParticipantName(e.target.value)}
                      className="flex-1 text-xs px-2.5 py-1 rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        if (!newParticipantName.trim()) return;
                        mutateSession(p => ({
                          ...p,
                          participants: [...p.participants, newParticipantName.trim()]
                        }));
                        setNewParticipantName('');
                      }}
                      className="px-2.5 py-1 text-xs font-semibold rounded bg-slate-200 dark:bg-slate-800 hover:bg-slate-300 dark:hover:bg-slate-700 cursor-pointer"
                    >
                      + Adicionar
                    </button>
                  </div>
                </div>
              </div>

              <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs text-slate-500">
                <span>Tela de abertura institucional — sem indicadores operacionais nesta etapa.</span>
                <label className="inline-flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={session.projectsOrGmuds.some(p => p.isRelevantActive)}
                    onChange={handleToggleDemoProjects}
                  />
                  <span>Exibir Projetos/GMUDs ativos (Etapa 05 condicional)</span>
                </label>
              </div>
            </div>

            {/* Painel lateral: Transição da Semana Anterior */}
            <div className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-4 flex flex-col justify-between gap-3">
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                    Contexto da Semana Anterior ({previousSession?.weekLabel || 'Semana 44/2026'})
                  </h3>
                  <Calendar className="w-4 h-4 text-[#134F9F] dark:text-blue-400" />
                </div>

                {previousSession ? (
                  <div className="space-y-2.5 text-xs">
                    <div className="p-2.5 rounded bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
                      <div className="font-semibold text-slate-700 dark:text-slate-300">
                        Prioridades concluídas na semana anterior
                      </div>
                      <ul className="mt-1 space-y-1 text-slate-600 dark:text-slate-400">
                        {previousSession.portfolioItems
                          .filter(p => p.statusInPortfolio === 'CONCLUIDA')
                          .map(p => (
                            <li key={p.ticketId} className="font-mono">
                              ✓ #{p.ticketId} — {p.title.slice(0, 58)}
                            </li>
                          ))}
                      </ul>
                    </div>

                    <div className="p-2.5 rounded bg-amber-50 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-900/50">
                      <div className="font-semibold text-amber-800 dark:text-amber-300">
                        Não concluídas / Reabertas (não transportadas automaticamente)
                      </div>
                      <ul className="mt-1 space-y-1 text-amber-900/80 dark:text-amber-200/80">
                        {previousSession.portfolioItems
                          .filter(p => p.statusInPortfolio !== 'CONCLUIDA')
                          .map(p => (
                            <li key={p.ticketId} className="font-mono">
                              ! #{p.ticketId} ({p.statusInPortfolio}) — {p.title.slice(0, 50)}
                            </li>
                          ))}
                      </ul>
                      <p className="mt-1.5 text-[11px] text-amber-700 dark:text-amber-400">
                        Regra: prioridades não concluídas exigem decisão explícita do gestor na etapa de seleção antes de entrarem na nova semana.
                      </p>
                    </div>

                    <div className="p-2.5 rounded bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
                      <div className="font-semibold text-slate-700 dark:text-slate-300">
                        Pendências persistentes herdadas para revisão
                      </div>
                      <div className="mt-1 font-mono text-slate-600 dark:text-slate-400">
                        {previousSession.pendingReviews.length} pendência(s) registrada(s) para avaliação na Tela 03.
                      </div>
                    </div>
                  </div>
                ) : (
                  <p className="text-xs text-slate-500">Sem histórico de semana anterior carregado.</p>
                )}
              </div>

              <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between">
                <span className="text-xs text-slate-500">Pronto para iniciar a revisão?</span>
                <button
                  type="button"
                  onClick={() => mutateSession(p => ({ ...p, currentStepIndex: 1 }))}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded bg-[#134F9F] hover:bg-blue-800 text-white cursor-pointer"
                >
                  <span>Avançar para Resultados</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>
        );

      // =====================================================
      // TELA 02 — RESULTADOS DA SEMANA ANTERIOR
      // =====================================================
      case 'resultados': {
        const kpiCards = [
          {
            label: 'Chamados Abertos',
            value: previousResults.openedCount,
            tone: 'text-slate-900 dark:text-slate-100',
            filter: () => true
          },
          {
            label: 'Chamados Solucionados',
            value: previousResults.solvedCount,
            tone: 'text-emerald-600 dark:text-emerald-400',
            filter: (t: Ticket) => t.status === 'solucionado'
          },
          {
            label: 'Chamados Fechados',
            value: previousResults.closedCount,
            tone: 'text-emerald-700 dark:text-emerald-300',
            filter: (t: Ticket) => t.status === 'fechado'
          },
          {
            label: 'Em Aberto ao Fim da Semana',
            value: previousResults.openAtEndCount,
            tone: 'text-[#134F9F] dark:text-blue-400',
            filter: (t: Ticket) => t.status === 'novo' || t.status === 'em_atendimento' || t.status === 'planejado'
          },
          {
            label: 'Chamados Pendentes',
            value: previousResults.pendingCount,
            tone: 'text-sky-700 dark:text-sky-400',
            filter: (t: Ticket) => t.status === 'pendente'
          },
          {
            label: '>24h Sem Atualização',
            value: previousResults.stalled24hCount,
            tone: 'text-amber-600 dark:text-amber-400',
            filter: (t: Ticket) => t.isWithoutEvolution24h && t.status !== 'solucionado' && t.status !== 'fechado'
          },
          {
            label: 'Sem Técnico Atribuído',
            value: previousResults.unassignedCount,
            tone: 'text-rose-600 dark:text-rose-400',
            filter: (t: Ticket) => !t.hasNominalTech && t.status !== 'solucionado' && t.status !== 'fechado'
          },
          {
            label: 'Chamados Reabertos',
            value: previousResults.reopenedCount,
            tone: 'text-amber-700 dark:text-amber-300',
            filter: (t: Ticket) => Boolean(t.isReopened)
          }
        ];

        const maxBar = Math.max(
          1,
          ...previousResults.trendSeries.map(d => Math.max(d.opened, d.solved + d.closed, d.pending))
        );

        return (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                  Indicadores Consolidados — Período {previousResults.periodLabel}
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Cálculo dinâmico sobre a carteira de chamados · Clique em qualquer card para abrir a lista analítica · Sem ranking individual.
                </p>
              </div>
              <div className="text-xs font-mono text-slate-600 dark:text-slate-300 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded px-2.5 py-1">
                Prioridades semana anterior concluídas: {previousResults.previousWeekCompletedPrioritiesCount} de{' '}
                {previousResults.previousWeekTotalPrioritiesCount}
              </div>
            </div>

            {effectiveTickets.length === 0 ? (
              <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-8 text-center text-xs text-slate-500">
                Nenhum chamado retornado pela API para o período selecionado (Estado: {apiMode}).
              </div>
            ) : (
              <>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  {kpiCards.map(card => (
                    <button
                      key={card.label}
                      type="button"
                      onClick={() => openKpiDrilldown(card.label, card.filter)}
                      className="text-left bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-[#134F9F] dark:hover:border-blue-500 rounded-lg p-3 transition-colors cursor-pointer"
                    >
                      <div className="text-xs text-slate-500 dark:text-slate-400 font-medium">
                        {card.label}
                      </div>
                      <div className={`text-2xl font-mono font-bold tabular-nums mt-1 ${card.tone}`}>
                        {card.value}
                      </div>
                      <div className="text-[11px] text-[#134F9F] dark:text-blue-400 mt-1 font-medium">
                        Ver chamados →
                      </div>
                    </button>
                  ))}
                </div>

                {/* Gráfico SVG de Evolução da Semana */}
                <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                    <h3 className="text-xs font-bold uppercase tracking-wide text-slate-600 dark:text-slate-300">
                      Evolução Diária de Abertura vs Solução/Fechamento vs Pendentes
                    </h3>
                    <div className="flex items-center gap-4 text-[11px] text-slate-500 dark:text-slate-400">
                      <span className="inline-flex items-center gap-1.5">
                        <span className="w-2.5 h-2.5 rounded-xs bg-[#134F9F] inline-block" /> Abertos
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <span className="w-2.5 h-2.5 rounded-xs bg-emerald-600 inline-block" /> Solucionados/Fechados
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <span className="w-2.5 h-2.5 rounded-xs bg-sky-500 inline-block" /> Pendentes
                      </span>
                    </div>
                  </div>

                  <div className="grid grid-cols-7 gap-2 items-end h-40 pt-4 border-b border-slate-200 dark:border-slate-800">
                    {previousResults.trendSeries.map(pt => {
                      const openH = Math.round((pt.opened / maxBar) * 100);
                      const resolvedTotal = pt.solved + pt.closed;
                      const resH = Math.round((resolvedTotal / maxBar) * 100);
                      const pendH = Math.round((pt.pending / maxBar) * 100);
                      return (
                        <div key={pt.dayLabel} className="flex flex-col items-center justify-end h-full gap-1">
                          <div className="flex items-end gap-1 h-28 w-full justify-center">
                            <div
                              title={`Abertos: ${pt.opened}`}
                              style={{ height: `${Math.max(4, openH)}%` }}
                              className="w-3 bg-[#134F9F] rounded-t-xs"
                            />
                            <div
                              title={`Solucionados/Fechados: ${resolvedTotal}`}
                              style={{ height: `${Math.max(4, resH)}%` }}
                              className="w-3 bg-emerald-600 rounded-t-xs"
                            />
                            <div
                              title={`Pendentes: ${pt.pending}`}
                              style={{ height: `${Math.max(4, pendH)}%` }}
                              className="w-3 bg-sky-500 rounded-t-xs"
                            />
                          </div>
                          <div className="text-[11px] font-mono text-slate-600 dark:text-slate-400">
                            {pt.dayLabel}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </>
            )}
          </div>
        );
      }

      // =====================================================
      // TELA 03 — BACKLOG E PENDÊNCIAS DA SEMANA ANTERIOR
      // =====================================================
      case 'pendencias': {
        const filteredPendings = session.pendingReviews.filter(item => {
          if (pendingViewFilter === 'UNRESOLVED') return !item.isResolved;
          if (pendingViewFilter === 'RESOLVED') return Boolean(item.isResolved);
          return true;
        });

        const categoryLabels: Record<WeeklyPendingReview['category'], string> = {
          PERSISTENTE: 'Pendência Persistente',
          REABERTA: 'Chamado Reaberto',
          NOVA: 'Pendência Nova',
          TERCEIROS: 'Aguardando Terceiros (Dependência Externa)',
          ACORDO_VENCIDO: 'Acordo Vencido Semana Anterior',
          PRIORIDADE_NAO_CONCLUIDA: 'Prioridade Anterior Não Concluída'
        };

        return (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-3">
              <div>
                <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                  Revisão de Backlog e Pendências ({session.pendingReviews.length} itens)
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Pendências de terceiros são sinalizadas de forma neutra, sem penalização à equipe. Decisões registradas aqui alimentam os acordos.
                </p>
              </div>
              <div className="flex items-center gap-1.5 text-xs">
                {(
                  [
                    { id: 'UNRESOLVED', label: `Não Resolvidas (${session.pendingReviews.filter(p => !p.isResolved).length})` },
                    { id: 'RESOLVED', label: `Resolvidas (${session.pendingReviews.filter(p => p.isResolved).length})` },
                    { id: 'ALL', label: 'Todas' }
                  ] as const
                ).map(tab => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setPendingViewFilter(tab.id)}
                    className={`px-2.5 py-1 rounded font-semibold cursor-pointer ${
                      pendingViewFilter === tab.id
                        ? 'bg-[#134F9F] text-white'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              {filteredPendings.map(item => (
                <div
                  key={item.id}
                  className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-3 space-y-2"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="space-y-0.5 flex-1 min-w-0">
                      <div className="flex items-center flex-wrap gap-2 text-xs">
                        {item.ticketId && (
                          <button
                            type="button"
                            onClick={() => onOpenTicketById(item.ticketId!)}
                            className="font-mono font-bold text-[#134F9F] dark:text-blue-400 hover:underline cursor-pointer"
                          >
                            #{item.ticketId}
                          </button>
                        )}
                        <span className="font-semibold text-slate-700 dark:text-slate-300">
                          {categoryLabels[item.category]}
                        </span>
                        <span className="text-slate-400">·</span>
                        <span className="text-slate-600 dark:text-slate-400">{item.area}</span>
                        <span className="text-slate-400">·</span>
                        <span className="font-mono text-slate-600 dark:text-slate-400">
                          {item.daysPending} dia(s) em pendência
                        </span>
                        {item.externalDependencyLabel && (
                          <>
                            <span className="text-slate-400">·</span>
                            <span className="text-sky-700 dark:text-sky-400 font-medium">
                              {item.externalDependencyLabel}
                            </span>
                          </>
                        )}
                      </div>
                      <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">{item.title}</h3>
                      <div className="text-xs text-slate-500 dark:text-slate-400">
                        Responsável: <strong className="text-slate-700 dark:text-slate-300">{item.responsible}</strong> · Última atualização:{' '}
                        <span className="font-mono">{item.lastUpdate}</span>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() =>
                        mutateSession(prev => ({
                          ...prev,
                          pendingReviews: prev.pendingReviews.map(p =>
                            p.id === item.id ? { ...p, isResolved: !p.isResolved } : p
                          )
                        }))
                      }
                      className={`px-2.5 py-1 rounded text-xs font-semibold cursor-pointer ${
                        item.isResolved
                          ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-400'
                          : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                      }`}
                    >
                      {item.isResolved ? '✓ Marcada como Resolvida' : 'Marcar Resolvida'}
                    </button>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-2 pt-2 border-t border-slate-100 dark:border-slate-800 text-xs">
                    <label className="block space-y-1">
                      <span className="font-semibold text-slate-500">Decisão do Gestor</span>
                      <select
                        value={item.managerDecision}
                        onChange={e =>
                          mutateSession(prev => ({
                            ...prev,
                            pendingReviews: prev.pendingReviews.map(p =>
                              p.id === item.id
                                ? { ...p, managerDecision: e.target.value as PendingManagerDecision }
                                : p
                            )
                          }))
                        }
                        className="w-full px-2 py-1 rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                      >
                        <option value="MANTER_PENDENTE">Manter pendente (monitorado)</option>
                        <option value="REPLANEJAR">Replanejar tratativa</option>
                        <option value="ESCALONAR_GESTAO">Escalonar para gestão</option>
                        <option value="SOLICITAR_RETORNO">Solicitar retorno / evidência</option>
                        <option value="DEFINIR_PROXIMO_PASSO">Definir próximo passo</option>
                      </select>
                    </label>

                    <label className="block space-y-1 md:col-span-2">
                      <span className="font-semibold text-slate-500">Nota Gerencial / Encaminhamento</span>
                      <input
                        type="text"
                        value={item.managerNote}
                        onChange={e =>
                          mutateSession(prev => ({
                            ...prev,
                            pendingReviews: prev.pendingReviews.map(p =>
                              p.id === item.id ? { ...p, managerNote: e.target.value } : p
                            )
                          }))
                        }
                        className="w-full px-2.5 py-1 rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                      />
                    </label>
                  </div>
                </div>
              ))}
            </div>
          </div>
        );
      }

      // =====================================================
      // TELA 04 — SITUAÇÃO DAS ÁREAS (COM PERGUNTA DE REFERÊNCIAS)
      // =====================================================
      case 'areas':
        return (
          <div className="space-y-3">
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-3 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                    Quem serão as referências técnicas deste alinhamento?
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Defina ou confirme o responsável de cada área técnica. A Daily Operacional herdará essas referências automaticamente.
                  </p>
                </div>
                {previousSession && (
                  <button
                    type="button"
                    onClick={handleReusePreviousReferences}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded border border-blue-500/30 text-[#134F9F] dark:text-blue-400 bg-blue-500/10 hover:bg-blue-500/20 cursor-pointer"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    <span>Reutilizar referências da semana anterior</span>
                  </button>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2 text-xs">
                {session.technicalReferences.map(area => (
                  <label key={area.areaKey} className="block space-y-1">
                    <span className="font-semibold text-slate-600 dark:text-slate-300">{area.areaLabel}</span>
                    <select
                      value={area.referenceName}
                      onChange={e => {
                        const selectedTech = technicians.find(t => t.name === e.target.value);
                        mutateSession(prev => ({
                          ...prev,
                          referencesConfigured: true,
                          technicalReferences: prev.technicalReferences.map(r =>
                            r.areaKey === area.areaKey
                              ? {
                                  ...r,
                                  referenceTechnicianId: selectedTech?.id,
                                  referenceName: e.target.value
                                }
                              : r
                          )
                        }));
                      }}
                      className="w-full px-2 py-1.5 rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-medium"
                    >
                      <option value="">Selecionar referência...</option>
                      {technicians.map(tech => (
                        <option key={tech.id} value={tech.name}>
                          {tech.name} ({tech.groupName})
                        </option>
                      ))}
                    </select>
                  </label>
                ))}
              </div>
            </div>

            {/* Cards das 4 Áreas */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {session.technicalReferences.map(area => (
                <div
                  key={area.areaKey}
                  className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-3 space-y-2"
                >
                  <div className="flex items-center justify-between pb-1.5 border-b border-slate-100 dark:border-slate-800">
                    <h3 className="text-sm font-bold text-[#134F9F] dark:text-blue-400">{area.areaLabel}</h3>
                    <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                      Ref.: {area.referenceName || 'Não definida'}
                    </span>
                  </div>

                  <div className="grid grid-cols-1 gap-1.5 text-xs">
                    <label className="block">
                      <span className="text-[11px] font-semibold text-slate-500">Entregas</span>
                      <textarea
                        rows={2}
                        value={area.deliveries}
                        onChange={e =>
                          mutateSession(prev => ({
                            ...prev,
                            technicalReferences: prev.technicalReferences.map(r =>
                              r.areaKey === area.areaKey ? { ...r, deliveries: e.target.value } : r
                            )
                          }))
                        }
                        className="w-full mt-0.5 px-2 py-1 rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                      />
                    </label>
                    <label className="block">
                      <span className="text-[11px] font-semibold text-slate-500">Pendências</span>
                      <input
                        type="text"
                        value={area.pendings}
                        onChange={e =>
                          mutateSession(prev => ({
                            ...prev,
                            technicalReferences: prev.technicalReferences.map(r =>
                              r.areaKey === area.areaKey ? { ...r, pendings: e.target.value } : r
                            )
                          }))
                        }
                        className="w-full mt-0.5 px-2 py-1 rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                      />
                    </label>
                    <label className="block">
                      <span className="text-[11px] font-semibold text-slate-500">Impedimentos</span>
                      <input
                        type="text"
                        value={area.impediments}
                        onChange={e =>
                          mutateSession(prev => ({
                            ...prev,
                            technicalReferences: prev.technicalReferences.map(r =>
                              r.areaKey === area.areaKey ? { ...r, impediments: e.target.value } : r
                            )
                          }))
                        }
                        className="w-full mt-0.5 px-2 py-1 rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                      />
                    </label>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                      <label className="block">
                        <span className="text-[11px] font-semibold text-slate-500">Prioridades da Área</span>
                        <input
                          type="text"
                          value={area.priorities}
                          onChange={e =>
                            mutateSession(prev => ({
                              ...prev,
                              technicalReferences: prev.technicalReferences.map(r =>
                                r.areaKey === area.areaKey ? { ...r, priorities: e.target.value } : r
                              )
                            }))
                          }
                          className="w-full mt-0.5 px-2 py-1 rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                        />
                      </label>
                      <label className="block">
                        <span className="text-[11px] font-semibold text-slate-500">Observações</span>
                        <input
                          type="text"
                          value={area.notes}
                          onChange={e =>
                            mutateSession(prev => ({
                              ...prev,
                              technicalReferences: prev.technicalReferences.map(r =>
                                r.areaKey === area.areaKey ? { ...r, notes: e.target.value } : r
                              )
                            }))
                          }
                          className="w-full mt-0.5 px-2 py-1 rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                        />
                      </label>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        );

      // =====================================================
      // TELA 05 — PROJETOS E MUDANÇAS (CONDICIONAL)
      // =====================================================
      case 'projetos': {
        const activeProjects = session.projectsOrGmuds.filter(p => p.isRelevantActive);
        return (
          <div className="space-y-3">
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-3 flex items-center justify-between">
              <div>
                <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                  Projetos e Mudanças (GMUDs) Relevantes Ativos
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Esta etapa aparece apenas quando existem projetos ou mudanças ativas impactando a operação da semana.
                </p>
              </div>
              <FolderKanban className="w-5 h-5 text-[#134F9F] dark:text-blue-400" />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {activeProjects.map(item => (
                <div
                  key={item.id}
                  className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-4 space-y-2"
                >
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-mono font-bold text-[#134F9F] dark:text-blue-400">
                      {item.code} · {item.type}
                    </span>
                    <span className="font-mono text-slate-500">Prazo: {item.deadline}</span>
                  </div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">{item.title}</h3>
                  <div className="text-xs text-slate-600 dark:text-slate-300 space-y-1">
                    <div>
                      <strong>Responsável:</strong> {item.responsible}
                    </div>
                    <div>
                      <strong>Situação / Fase:</strong> {item.phaseOrStatus}
                    </div>
                    <div className="text-amber-700 dark:text-amber-400">
                      <strong>Risco / Atenção:</strong> {item.riskOrAttention}
                    </div>
                  </div>
                  {item.relatedTicketId && (
                    <button
                      type="button"
                      onClick={() => onOpenTicketById(item.relatedTicketId!)}
                      className="text-xs font-mono font-semibold text-[#134F9F] dark:text-blue-400 hover:underline cursor-pointer"
                    >
                      Abrir chamado vinculado #{item.relatedTicketId} →
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>
        );
      }

      // =====================================================
      // TELA 06 — METAS E PRIORIDADES DA SEMANA (COM 9 FILTROS + LIMITE 5)
      // =====================================================
      case 'metas-prioridades':
        return (
          <div className="space-y-3">
            {/* PARTE A: METAS DA SEMANA */}
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-3 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                    Parte A — Metas da Semana (consumidas pela Daily Operacional)
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Defina metas objetivas com indicador, valor esperado, responsável, prazo e critério de conclusão.
                  </p>
                </div>
                <span className="font-mono text-xs font-semibold text-slate-600 dark:text-slate-300">
                  {session.goals.length} meta(s) ativa(s)
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                {session.goals.map(goal => (
                  <div
                    key={goal.id}
                    className="p-2.5 rounded border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-xs space-y-1"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <span className="font-bold text-slate-900 dark:text-slate-100">{goal.description}</span>
                      <button
                        type="button"
                        onClick={() =>
                          mutateSession(prev => ({
                            ...prev,
                            goals: prev.goals.filter(g => g.id !== goal.id)
                          }))
                        }
                        className="text-slate-400 hover:text-rose-500 cursor-pointer shrink-0"
                        title="Remover meta"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <div className="text-slate-600 dark:text-slate-400">
                      Indicador: <strong>{goal.indicator}</strong> · Alvo:{' '}
                      <strong className="font-mono">{goal.expectedValue}</strong> · Resp.: {goal.responsible} · Prazo:{' '}
                      <span className="font-mono">{goal.deadline}</span>
                    </div>
                    <div className="text-[11px] text-slate-500">Critério: {goal.completionCriterion}</div>
                  </div>
                ))}
              </div>

              {/* Formulário rápido nova meta */}
              <div className="grid grid-cols-1 sm:grid-cols-6 gap-1.5 pt-2 border-t border-slate-100 dark:border-slate-800 text-xs">
                <input
                  type="text"
                  placeholder="Descrição da meta..."
                  value={newGoalDraft.description}
                  onChange={e => setNewGoalDraft(p => ({ ...p, description: e.target.value }))}
                  className="sm:col-span-2 px-2 py-1 rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                />
                <input
                  type="text"
                  placeholder="Indicador"
                  value={newGoalDraft.indicator}
                  onChange={e => setNewGoalDraft(p => ({ ...p, indicator: e.target.value }))}
                  className="px-2 py-1 rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                />
                <input
                  type="text"
                  placeholder="Valor esperado"
                  value={newGoalDraft.expectedValue}
                  onChange={e => setNewGoalDraft(p => ({ ...p, expectedValue: e.target.value }))}
                  className="px-2 py-1 rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                />
                <input
                  type="text"
                  placeholder="Responsável"
                  value={newGoalDraft.responsible}
                  onChange={e => setNewGoalDraft(p => ({ ...p, responsible: e.target.value }))}
                  className="px-2 py-1 rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                />
                <button
                  type="button"
                  onClick={handleAddGoal}
                  className="inline-flex items-center justify-center gap-1 px-2.5 py-1 rounded bg-[#134F9F] hover:bg-blue-800 text-white font-semibold cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Meta</span>
                </button>
              </div>
            </div>

            {/* PARTE B: SELEÇÃO DA CARTEIRA DE PRIORIDADES (MÁX 5) */}
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-3 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                    Parte B — Seleção de Prioridades da Semana (Carteira Compartilhada)
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Selecione até 5 chamados elegíveis. Pendentes e Solucionados/Fechados são bloqueados para prioridade e preservados sem alteração automática.
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <span
                    className={`font-mono text-xs font-bold px-2.5 py-1 rounded border ${
                      selectedPriorityIds.length >= MAX_WEEKLY_PRIORITIES
                        ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30'
                        : 'bg-blue-500/10 text-[#134F9F] dark:text-blue-400 border-blue-500/20'
                    }`}
                  >
                    Prioridades selecionadas: {selectedPriorityIds.length} de {MAX_WEEKLY_PRIORITIES}
                  </span>

                  <button
                    type="button"
                    onClick={() => handleOpenPlanningPreview(false)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded bg-[#134F9F] hover:bg-blue-800 text-white cursor-pointer"
                  >
                    <ShieldCheck className="w-3.5 h-3.5" />
                    <span>Confirmar Planejamento da Semana</span>
                  </button>
                </div>
              </div>

              {selectionWarning && (
                <div className="bg-amber-50 dark:bg-amber-950/30 border border-amber-300 dark:border-amber-800 rounded px-3 py-2 text-xs text-amber-800 dark:text-amber-300 flex items-center justify-between">
                  <span className="font-semibold">{selectionWarning}</span>
                  <button
                    type="button"
                    onClick={() => setSelectionWarning(null)}
                    className="text-amber-700 hover:text-amber-900 cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}

              {/* 9 FILTROS OBRIGATÓRIOS (SELEÇÃO PRESERVADA AO ALTERNAR) */}
              <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-9 gap-1.5 text-[11px] bg-slate-50 dark:bg-slate-950 p-2 rounded border border-slate-200 dark:border-slate-800">
                <div className="relative col-span-2 sm:col-span-2">
                  <Search className="w-3 h-3 text-slate-400 absolute left-2 top-2" />
                  <input
                    type="text"
                    placeholder="Buscar #ID ou texto..."
                    value={ticketFilters.search || ''}
                    onChange={e => setTicketFilters(f => ({ ...f, search: e.target.value }))}
                    className="w-full pl-6 pr-2 py-1 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                  />
                </div>

                <select
                  aria-label="Filtrar por Área"
                  value={ticketFilters.area || 'ALL'}
                  onChange={e => setTicketFilters(f => ({ ...f, area: e.target.value }))}
                  className="px-1.5 py-1 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                >
                  <option value="ALL">Todas Áreas</option>
                  {uniqueAreas.map(a => (
                    <option key={a} value={a}>{a}</option>
                  ))}
                </select>

                <select
                  aria-label="Filtrar por Status"
                  value={ticketFilters.status || 'ALL'}
                  onChange={e => setTicketFilters(f => ({ ...f, status: e.target.value as TicketStatus | 'ALL' }))}
                  className="px-1.5 py-1 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                >
                  <option value="ALL">Todos Status</option>
                  <option value="novo">Novo</option>
                  <option value="em_atendimento">Em Atendimento</option>
                  <option value="planejado">Planejado</option>
                  <option value="pendente">Pendente</option>
                  <option value="solucionado">Solucionado</option>
                  <option value="fechado">Fechado</option>
                </select>

                <select
                  aria-label="Filtrar por Categoria"
                  value={ticketFilters.category || 'ALL'}
                  onChange={e => setTicketFilters(f => ({ ...f, category: e.target.value }))}
                  className="px-1.5 py-1 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                >
                  <option value="ALL">Todas Categorias</option>
                  {uniqueCategories.map(c => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>

                <select
                  aria-label="Filtrar por Técnico"
                  value={ticketFilters.technician || 'ALL'}
                  onChange={e => setTicketFilters(f => ({ ...f, technician: e.target.value }))}
                  className="px-1.5 py-1 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                >
                  <option value="ALL">Todos Técnicos</option>
                  <option value="UNASSIGNED">Sem técnico nominal</option>
                  {technicians.map(t => (
                    <option key={t.id} value={t.name}>{t.name}</option>
                  ))}
                </select>

                <input
                  type="date"
                  title="Data inicial"
                  value={ticketFilters.dateFrom || ''}
                  onChange={e => setTicketFilters(f => ({ ...f, dateFrom: e.target.value }))}
                  className="px-1.5 py-1 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono"
                />

                <input
                  type="date"
                  title="Data final"
                  value={ticketFilters.dateTo || ''}
                  onChange={e => setTicketFilters(f => ({ ...f, dateTo: e.target.value }))}
                  className="px-1.5 py-1 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono"
                />

                <div className="col-span-2 sm:col-span-4 lg:col-span-9 flex flex-wrap items-center justify-between gap-2 pt-1">
                  <div className="flex flex-wrap items-center gap-4">
                    <label className="inline-flex items-center gap-1.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={Boolean(ticketFilters.pendingOnly)}
                        onChange={e => setTicketFilters(f => ({ ...f, pendingOnly: e.target.checked }))}
                      />
                      <span>Somente pendentes</span>
                    </label>
                    <label className="inline-flex items-center gap-1.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={Boolean(ticketFilters.noRecentUpdate)}
                        onChange={e => setTicketFilters(f => ({ ...f, noRecentUpdate: e.target.checked }))}
                      />
                      <span>Somente &gt;24h sem atualização humana</span>
                    </label>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      setTicketFilters({
                        area: 'ALL',
                        status: 'ALL',
                        category: 'ALL',
                        technician: 'ALL',
                        dateFrom: '',
                        dateTo: '',
                        pendingOnly: false,
                        noRecentUpdate: false,
                        search: ''
                      })
                    }
                    className="text-[#134F9F] dark:text-blue-400 font-semibold hover:underline cursor-pointer"
                  >
                    Limpar filtros (preserva prioridades selecionadas)
                  </button>
                </div>
              </div>

              {/* Cards de Chamados */}
              {filteredTickets.length === 0 ? (
                <div className="p-6 text-center text-xs text-slate-500 border border-dashed border-slate-200 dark:border-slate-800 rounded">
                  Nenhum chamado encontrado com os filtros aplicados (sua seleção de {selectedPriorityIds.length} prioridade(s) foi preservada).
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-2 max-h-[300px] overflow-y-auto pr-1">
                  {filteredTickets.map(ticket => {
                    const isSelected = selectedPriorityIds.includes(ticket.id);
                    const eligibility = isTicketEligibleForPriority(ticket);
                    const futureBadge = isSelected
                      ? 'Prioridade da semana → Em Atendimento (Atribuído)'
                      : !eligibility.eligible
                      ? ticket.status === 'pendente'
                        ? 'Pendente (Mantido sem alteração)'
                        : 'Encerrado (Histórico preservado)'
                      : 'Tratativa planejada → Em Atendimento (Planejado)';

                    return (
                      <div
                        key={ticket.id}
                        className={`rounded-md border p-2.5 text-xs transition-colors flex flex-col justify-between gap-1.5 ${
                          isSelected
                            ? 'bg-blue-50/70 dark:bg-blue-950/30 border-[#134F9F] dark:border-blue-500'
                            : 'bg-slate-50 dark:bg-slate-950 border-slate-200 dark:border-slate-800'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0 flex-1 space-y-0.5">
                            <div className="flex items-center flex-wrap gap-1.5">
                              <span className="font-mono font-bold text-[#134F9F] dark:text-blue-400">
                                #{ticket.id}
                              </span>
                              <span className="text-slate-400">·</span>
                              <span className="font-semibold text-slate-700 dark:text-slate-300">
                                {getStatusLabelPt(ticket.status)}
                              </span>
                              <span className="text-slate-400">·</span>
                              <span className="text-slate-500">{ticket.groupName}</span>
                              {ticket.isPendingExternal && (
                                <span className="text-sky-700 dark:text-sky-400 font-medium">
                                  · Terceiros
                                </span>
                              )}
                            </div>
                            <p className="font-semibold text-slate-900 dark:text-slate-100 line-clamp-1">
                              {ticket.title}
                            </p>
                          </div>

                          <button
                            type="button"
                            disabled={!eligibility.eligible && !isSelected}
                            onClick={() => handleToggleTicketPriority(ticket)}
                            title={
                              eligibility.eligible
                                ? isSelected
                                  ? 'Remover da carteira de prioridades'
                                  : 'Selecionar como Prioridade da Semana'
                                : eligibility.reason
                            }
                            className={`px-2 py-1 rounded text-[11px] font-semibold shrink-0 flex items-center gap-1 ${
                              isSelected
                                ? 'bg-[#134F9F] text-white cursor-pointer'
                                : eligibility.eligible
                                ? 'bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 hover:border-[#134F9F] cursor-pointer'
                                : 'bg-slate-200 dark:bg-slate-800 text-slate-500 cursor-not-allowed'
                            }`}
                          >
                            {!eligibility.eligible && <Lock className="w-3 h-3" />}
                            <span>
                              {isSelected ? 'Prioridade ✓' : eligibility.eligible ? 'Selecionar' : 'Bloqueado'}
                            </span>
                          </button>
                        </div>

                        <div className="text-[11px] text-slate-500 dark:text-slate-400 flex flex-wrap gap-x-3 gap-y-0.5">
                          <span>Cat.: {ticket.category}</span>
                          <span>Téc.: {ticket.technicianName || 'Sem técnico'}</span>
                          <span>Solic.: {ticket.requesterName || ticket.hospitalLocation}</span>
                          <span className="font-mono">Abert.: {formatIsoToShortBr(ticket.dateCreation)}</span>
                          <span className="font-mono">Últ. ação: {formatIsoToShortBr(ticket.lastHumanActionDate)}</span>
                        </div>

                        <div className="text-[11px] font-mono text-slate-600 dark:text-slate-300 pt-1 border-t border-slate-200/70 dark:border-slate-800">
                          {futureBadge}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        );

      // =====================================================
      // TELA 07 — ACORDOS E RESPONSABILIDADES
      // =====================================================
      case 'acordos': {
        const categories: { key: WeeklyAgreementCategory; title: string; hint: string }[] = [
          { key: 'EQUIPE', title: 'Compromissos da Equipe', hint: 'Execução técnica e entregas combinadas' },
          { key: 'GESTAO', title: 'Compromissos da Gestão', hint: 'Decisões, compras e articulação executiva' },
          { key: 'DEPENDENCIA_EXTERNA', title: 'Dependências Externas', hint: 'Fornecedores, terceiros e contratos' }
        ];

        return (
          <div className="space-y-3">
            {/* Formulário de inclusão */}
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-3 space-y-2">
              <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                Registrar Novo Acordo / Compromisso da Semana
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-6 gap-2 text-xs">
                <select
                  value={newAgreementDraft.category}
                  onChange={e =>
                    setNewAgreementDraft(p => ({ ...p, category: e.target.value as WeeklyAgreementCategory }))
                  }
                  className="px-2 py-1.5 rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                >
                  <option value="EQUIPE">Equipe</option>
                  <option value="GESTAO">Gestão</option>
                  <option value="DEPENDENCIA_EXTERNA">Dependência Externa</option>
                </select>
                <input
                  type="text"
                  placeholder="Descrição do acordo..."
                  value={newAgreementDraft.description}
                  onChange={e => setNewAgreementDraft(p => ({ ...p, description: e.target.value }))}
                  className="sm:col-span-2 px-2 py-1.5 rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                />
                <input
                  type="text"
                  placeholder="Responsável"
                  value={newAgreementDraft.responsible}
                  onChange={e => setNewAgreementDraft(p => ({ ...p, responsible: e.target.value }))}
                  className="px-2 py-1.5 rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                />
                <input
                  type="text"
                  placeholder="Prazo (ex: 08/11 17h)"
                  value={newAgreementDraft.deadline}
                  onChange={e => setNewAgreementDraft(p => ({ ...p, deadline: e.target.value }))}
                  className="px-2 py-1.5 rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                />
                <button
                  type="button"
                  onClick={handleAddAgreement}
                  className="inline-flex items-center justify-center gap-1 px-3 py-1.5 rounded bg-[#134F9F] hover:bg-blue-800 text-white font-semibold cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Registrar</span>
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-3">
              {categories.map(cat => {
                const items = session.agreements.filter(a => a.category === cat.key);
                return (
                  <div
                    key={cat.key}
                    className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-3 space-y-2"
                  >
                    <div className="pb-1.5 border-b border-slate-100 dark:border-slate-800">
                      <h3 className="text-xs font-bold uppercase tracking-wide text-[#134F9F] dark:text-blue-400">
                        {cat.title} ({items.length})
                      </h3>
                      <p className="text-[11px] text-slate-500">{cat.hint}</p>
                    </div>

                    <div className="space-y-2">
                      {items.length === 0 ? (
                        <p className="text-xs text-slate-400 italic py-2">Nenhum item registrado.</p>
                      ) : (
                        items.map(ag => (
                          <div
                            key={ag.id}
                            className="p-2.5 rounded border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-xs space-y-1.5"
                          >
                            <div className="flex items-start justify-between gap-2">
                              <span className="font-semibold text-slate-900 dark:text-slate-100">{ag.description}</span>
                              <button
                                type="button"
                                onClick={() =>
                                  mutateSession(prev => ({
                                    ...prev,
                                    agreements: prev.agreements.filter(x => x.id !== ag.id)
                                  }))
                                }
                                className="text-slate-400 hover:text-rose-500 cursor-pointer shrink-0"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                            <div className="text-[11px] text-slate-500">
                              Resp.: <strong>{ag.responsible}</strong> · Prazo: <span className="font-mono">{ag.deadline}</span>
                              {ag.carriedOverFromPrevious && ' · Transportado da semana anterior'}
                            </div>
                            <div className="grid grid-cols-2 gap-1.5 pt-1">
                              <select
                                value={ag.status}
                                onChange={e =>
                                  mutateSession(prev => ({
                                    ...prev,
                                    agreements: prev.agreements.map(x =>
                                      x.id === ag.id
                                        ? { ...x, status: e.target.value as WeeklyAgreementRecord['status'] }
                                        : x
                                    )
                                  }))
                                }
                                className="px-1.5 py-1 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-[11px]"
                              >
                                <option value="PENDENTE">Pendente</option>
                                <option value="EM_ANDAMENTO">Em andamento</option>
                                <option value="CONCLUIDO">Concluído</option>
                                <option value="VENCIDO">Vencido</option>
                              </select>
                              <input
                                type="text"
                                placeholder="Evidência / Observação..."
                                value={ag.evidence}
                                onChange={e =>
                                  mutateSession(prev => ({
                                    ...prev,
                                    agreements: prev.agreements.map(x =>
                                      x.id === ag.id ? { ...x, evidence: e.target.value } : x
                                    )
                                  }))
                                }
                                className="px-1.5 py-1 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-[11px]"
                              />
                            </div>
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        );
      }

      // =====================================================
      // TELA 08 — ENCERRAMENTO DO ALINHAMENTO
      // =====================================================
      case 'encerramento': {
        const activePortfolio = session.portfolioItems.filter(p => p.statusInPortfolio === 'ATIVA');
        return (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-3">
            <div className="lg:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-4 space-y-3">
              <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-2.5">
                <div>
                  <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                    Resumo Executivo e Encerramento — {session.weekLabel}
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Revise os elementos consolidados antes de confirmar o planejamento ou finalizar a reunião.
                  </p>
                </div>
                <FileCheck2 className="w-5 h-5 text-[#134F9F] dark:text-blue-400" />
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                <div className="p-2.5 rounded bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
                  <div className="text-slate-500">Áreas c/ Ref.</div>
                  <div className="font-mono text-lg font-bold">
                    {session.technicalReferences.filter(r => r.referenceName).length}/4
                  </div>
                </div>
                <div className="p-2.5 rounded bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
                  <div className="text-slate-500">Metas Semanais</div>
                  <div className="font-mono text-lg font-bold">{session.goals.length}</div>
                </div>
                <div className="p-2.5 rounded bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
                  <div className="text-slate-500">Prioridades Ativas</div>
                  <div className="font-mono text-lg font-bold text-[#134F9F] dark:text-blue-400">
                    {activePortfolio.length} / 5
                  </div>
                </div>
                <div className="p-2.5 rounded bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
                  <div className="text-slate-500">Acordos Firmados</div>
                  <div className="font-mono text-lg font-bold">{session.agreements.length}</div>
                </div>
              </div>

              <div className="space-y-1.5 text-xs">
                <div className="font-bold text-slate-700 dark:text-slate-300">
                  Carteira de Prioridades Selecionada para Consumo na Daily:
                </div>
                {activePortfolio.length === 0 ? (
                  <p className="text-slate-500 italic">Nenhum chamado selecionado ainda.</p>
                ) : (
                  <ul className="space-y-1">
                    {activePortfolio.map(item => (
                      <li
                        key={item.ticketId}
                        className="p-2 rounded bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2"
                      >
                        <span className="truncate">
                          <strong className="font-mono text-[#134F9F] dark:text-blue-400">#{item.ticketId}</strong> —{' '}
                          {item.title}
                        </span>
                        <span className="font-mono text-[11px] text-slate-500 shrink-0">
                          {item.technicianName || 'Sem técnico'}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              {/* 5 Ações de Encerramento */}
              <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => mutateSession(p => ({ ...p, currentStepIndex: 0 }))}
                  className="px-3 py-1.5 text-xs font-semibold rounded border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                >
                  Revisar
                </button>
                <button
                  type="button"
                  onClick={handleSaveDraft}
                  className="px-3 py-1.5 text-xs font-semibold rounded border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                >
                  Salvar Rascunho
                </button>
                <button
                  type="button"
                  onClick={() => handleOpenPlanningPreview(false)}
                  className="px-3 py-1.5 text-xs font-semibold rounded bg-blue-600 hover:bg-blue-700 text-white cursor-pointer"
                >
                  Confirmar Planejamento
                </button>
                <button
                  type="button"
                  onClick={() => handleOpenPlanningPreview(true)}
                  className="px-3 py-1.5 text-xs font-semibold rounded bg-emerald-600 hover:bg-emerald-700 text-white cursor-pointer"
                >
                  Finalizar Alinhamento
                </button>
                <button
                  type="button"
                  onClick={() => generateWeeklyAlignmentPDF(session, previousResults, true)}
                  className="px-3 py-1.5 text-xs font-semibold rounded bg-[#134F9F] hover:bg-blue-800 text-white cursor-pointer"
                >
                  Gerar PDF
                </button>
              </div>
            </div>

            {/* Painel de Operações Backend/GLPI */}
            <div className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-4 space-y-2.5">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                  Operações de Sincronização (8 Etapas FastAPI/GLPI)
                </h3>
                {session.syncPending && (
                  <span className="text-[11px] font-semibold text-amber-700 dark:text-amber-400">
                    Sincronização Pendente
                  </span>
                )}
              </div>

              {session.operationLogs && session.operationLogs.length > 0 ? (
                <div className="space-y-1.5 max-h-[340px] overflow-y-auto">
                  {session.operationLogs.map(op => (
                    <div
                      key={op.id}
                      className="p-2 rounded border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-xs"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-slate-800 dark:text-slate-200">{op.label}</span>
                        <span className="font-mono text-[10px] font-bold text-amber-700 dark:text-amber-400 shrink-0">
                          {op.status}
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-500 mt-0.5">{op.detail}</div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="p-4 rounded border border-dashed border-slate-200 dark:border-slate-800 text-xs text-slate-500 space-y-1.5">
                  <div className="flex items-center gap-1.5 font-semibold text-slate-700 dark:text-slate-300">
                    <Info className="w-4 h-4 text-[#134F9F]" />
                    Nenhuma gravação disparada ainda
                  </div>
                  <p>
                    Clique em <strong>Confirmar Planejamento</strong> ou <strong>Finalizar Alinhamento</strong> para inspecionar a pré-visualização das 8 operações e executar a confirmação na camada de serviço.
                  </p>
                </div>
              )}
            </div>
          </div>
        );
      }

      default:
        return null;
    }
  };

  return (
    <>
      <MeetingPresentationShell
        isOpen={isOpen}
        templateBadge="TPL-02 · Alinhamento Semanal"
        meetingTitle={`${session.weekLabel} (${session.currentWeekPeriod})`}
        subtitle={`Gestor: ${session.managerName}`}
        steps={steps}
        currentStepIndex={safeStepIndex}
        onSelectStep={idx => mutateSession(p => ({ ...p, currentStepIndex: idx }))}
        isDarkMode={isDarkMode}
        onToggleTheme={onToggleTheme}
        apiMode={apiMode}
        onChangeApiMode={m => {
          setApiMode(m);
          setApiError(null);
        }}
        isLoadingApi={isLoadingApi}
        apiError={apiError}
        onRetryApi={() => setApiError(null)}
        syncPending={session.syncPending}
        lastSavedAt={session.lastSavedAt}
        hasUnsavedChanges={hasUnsavedChanges}
        onSaveDraft={handleSaveDraft}
        onOpenHistory={() => setHistoryModalOpen(true)}
        onExportPdf={() => generateWeeklyAlignmentPDF(session, previousResults, true)}
        onCloseConfirmed={onClose}
      >
        {renderStepContent()}
      </MeetingPresentationShell>

      {/* MODAL DE DRILL-DOWN DOS INDICADORES DA TELA 02 */}
      <TicketsDrilldownModal
        isOpen={drilldownState.isOpen}
        title={drilldownState.title}
        subtitle={drilldownState.subtitle}
        tickets={drilldownState.tickets}
        onClose={() => setDrilldownState(s => ({ ...s, isOpen: false }))}
        onOpenTicketById={id => {
          onClose();
          onOpenTicketById(id);
        }}
      />

      {/* MODAL DE CONFIRMAÇÃO DO PLANEJAMENTO SEMANAL */}
      {previewModalOpen && previewData && (
        <div className="fixed inset-0 z-[75] bg-slate-950/65 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg max-w-4xl w-full max-h-[88vh] flex flex-col shadow-2xl overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                  Confirmação do Planejamento Semanal — {session.weekLabel} ({previewData.currentWeekPeriod})
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Revise as classificações e ações que serão enviadas ao backend FastAPI/GLPI antes de confirmar.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPreviewModalOpen(false)}
                className="p-1.5 rounded hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-3 text-xs">
              {confirmFeedbackMessage && (
                <div
                  className={`p-3 rounded border font-semibold ${
                    confirmFeedbackMessage.type === 'success'
                      ? 'bg-emerald-50 dark:bg-emerald-950/30 border-emerald-300 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200'
                      : 'bg-rose-50 dark:bg-rose-950/30 border-rose-300 dark:border-rose-800 text-rose-800 dark:text-rose-200'
                  }`}
                >
                  {confirmFeedbackMessage.text}
                </div>
              )}

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                <div className="p-2.5 rounded border border-blue-200 dark:border-blue-800 bg-blue-50/50 dark:bg-blue-950/20">
                  <div className="text-slate-500">Prioridade da Semana</div>
                  <div className="font-mono text-base font-bold text-[#134F9F] dark:text-blue-400">
                    {previewData.classifications.filter(c => c.classification === 'PRIORIDADE_SEMANA').length} / 5
                  </div>
                </div>
                <div className="p-2.5 rounded border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950">
                  <div className="text-slate-500">Tratativa Planejada</div>
                  <div className="font-mono text-base font-bold">
                    {previewData.classifications.filter(c => c.classification === 'TRATATIVA_PLANEJADA').length}
                  </div>
                </div>
                <div className="p-2.5 rounded border border-sky-200 dark:border-sky-800 bg-sky-50/50 dark:bg-sky-950/20">
                  <div className="text-slate-500">Pendentes (Mantidos)</div>
                  <div className="font-mono text-base font-bold text-sky-700 dark:text-sky-400">
                    {previewData.classifications.filter(c => c.classification === 'PENDENTE').length}
                  </div>
                </div>
                <div className="p-2.5 rounded border border-emerald-200 dark:border-emerald-800 bg-emerald-50/50 dark:bg-emerald-950/20">
                  <div className="text-slate-500">Solucionados / Fechados</div>
                  <div className="font-mono text-base font-bold text-emerald-700 dark:text-emerald-400">
                    {previewData.classifications.filter(c => c.classification === 'ENCERRADO').length}
                  </div>
                </div>
              </div>

              {/* Lista de chamados classificados */}
              <div className="space-y-1.5">
                <div className="font-bold text-slate-700 dark:text-slate-300">
                  Classificação Individual dos Chamados e Acompanhamentos Previstos:
                </div>
                <div className="max-h-48 overflow-y-auto space-y-1 pr-1">
                  {previewData.classifications.map(item => (
                    <div
                      key={item.ticketId}
                      className="p-2 rounded border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 flex flex-col gap-0.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold truncate">
                          <strong className="font-mono text-[#134F9F] dark:text-blue-400">#{item.ticketId}</strong> —{' '}
                          {item.title}
                        </span>
                        <span className="font-mono text-[11px] font-bold shrink-0">
                          {getClassificationLabelPt(item.classification)} → {item.futureStatusLabel}
                        </span>
                      </div>
                      {item.followupText ? (
                        <div className="text-[11px] text-slate-600 dark:text-slate-400">
                          Acompanhamento futuro: <em>"{item.followupText}"</em>
                        </div>
                      ) : (
                        <div className="text-[11px] text-slate-500">{item.reason}</div>
                      )}
                    </div>
                  ))}
                </div>
              </div>

              {/* 8 operações */}
              <div className="space-y-1">
                <div className="font-bold text-slate-700 dark:text-slate-300">
                  Operações Planejadas ao Confirmar:
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                  {previewData.plannedOperations.map(op => (
                    <div
                      key={op.id}
                      className="p-2 rounded border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex items-center justify-between gap-2"
                    >
                      <span className="text-[11px] font-medium">{op.label}</span>
                      <span className="font-mono text-[11px] font-bold text-[#134F9F] dark:text-blue-400 shrink-0">
                        {op.affectedCount}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            <div className="px-4 py-3 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 bg-slate-50 dark:bg-slate-950">
              <span className="text-[11px] text-amber-700 dark:text-amber-400 font-medium">
                Modo Demonstração Local: confirmação grava na sessão e marca sincronização pendente até conexão FastAPI.
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setPreviewModalOpen(false)}
                  className="px-3 py-1.5 text-xs font-semibold rounded border border-slate-200 dark:border-slate-700 cursor-pointer"
                >
                  Voltar à Edição
                </button>
                <button
                  type="button"
                  disabled={isLoadingApi}
                  onClick={() => handleConfirmPlanning(false)}
                  className="px-3 py-1.5 text-xs font-semibold rounded bg-[#134F9F] hover:bg-blue-800 text-white disabled:opacity-50 cursor-pointer"
                >
                  Confirmar Planejamento
                </button>
                <button
                  type="button"
                  disabled={isLoadingApi}
                  onClick={() => handleConfirmPlanning(true)}
                  className="px-3 py-1.5 text-xs font-semibold rounded bg-emerald-600 hover:bg-emerald-700 text-white disabled:opacity-50 cursor-pointer"
                >
                  Confirmar e Finalizar Reunião
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MODAL DE HISTÓRICO DE ALINHAMENTOS SEMANAIS */}
      {historyModalOpen && (
        <div className="fixed inset-0 z-[75] bg-slate-950/60 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg max-w-3xl w-full max-h-[80vh] flex flex-col overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <h3 className="text-sm font-bold">Histórico de Alinhamentos Semanais</h3>
              <button
                type="button"
                onClick={() => setHistoryModalOpen(false)}
                className="p-1 rounded hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-4 overflow-y-auto space-y-2 text-xs">
              {historySessions.map(hist => (
                <div
                  key={hist.id}
                  className="p-3 rounded border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 flex flex-wrap items-center justify-between gap-2"
                >
                  <div>
                    <div className="font-bold text-slate-900 dark:text-slate-100">
                      {hist.weekLabel} — {hist.currentWeekPeriod}
                    </div>
                    <div className="text-slate-500">
                      Data: {hist.meetingDate} · Gestor: {hist.managerName} · Status: {hist.status} · Prioridades:{' '}
                      {hist.portfolioItems.length}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => generateWeeklyAlignmentPDF(hist, undefined, true)}
                    className="px-2.5 py-1 rounded bg-[#134F9F] text-white font-semibold cursor-pointer"
                  >
                    Exportar PDF
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </>
  );
};
