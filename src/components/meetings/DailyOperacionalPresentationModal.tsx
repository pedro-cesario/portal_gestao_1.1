/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * HEAL Ops — Apresentação Completa da Daily Operacional (TPL-01 — 6 Etapas)
 */

import React, { useMemo, useState } from 'react';
import {
  Clock,
  Users,
  AlertTriangle,
  CheckCircle2,
  Plus,
  Trash2,
  ArrowRight,
  Layers,
  Target,
  ShieldAlert,
  Sparkles,
  FileCheck2,
  X,
  RotateCcw
} from 'lucide-react';
import {
  ApiSimulationMode,
  DailyActionItem,
  DailyChallengeStage,
  DailyImpedimentClassification,
  DailyImpedimentItem,
  DailySession,
  Technician,
  Ticket,
  WeeklyPortfolioSession
} from '../../types';
import {
  MAX_DAILY_ACTIONS,
  MAX_WEEKLY_PRIORITIES,
  buildDailySteps,
  computeDailyYesterdayTodayIndicators,
  formatIsoToShortBr,
  getStatusLabelPt,
  isTicketEligibleForPriority,
  reconcileWeeklyPortfolioWithGlpi
} from '../../utils/weeklyDailyRules';
import { meetingApiService } from '../../services/meetingApiService';
import { generateDailyMeetingPDF } from '../../utils/pdfGenerator';
import { MeetingPresentationShell } from './MeetingPresentationShell';
import { TicketsDrilldownModal } from './TicketsDrilldownModal';

interface DailyOperacionalPresentationModalProps {
  isOpen: boolean;
  dailySession: DailySession;
  weeklySession: WeeklyPortfolioSession | null;
  historyDailies: DailySession[];
  tickets: Ticket[];
  technicians: Technician[];
  isDarkMode: boolean;
  onToggleTheme: () => void;
  onUpdateDaily: (updated: DailySession) => void;
  onFinalizeDaily: (finalized: DailySession) => void;
  onUpdateWeeklySession: (updated: WeeklyPortfolioSession) => void;
  onOpenWeeklyAlignment: () => void;
  onOpenTicketById: (ticketId: number) => void;
  onClose: () => void;
}

const CHALLENGE_STAGES: { id: DailyChallengeStage; label: string }[] = [
  { id: 'ANALISAR', label: '1. Analisar' },
  { id: 'PLANEJAR', label: '2. Planejar' },
  { id: 'DESENVOLVER', label: '3. Desenvolver' },
  { id: 'HOMOLOGAR', label: '4. Homologar' },
  { id: 'IMPLANTAR', label: '5. Implantar' }
];

export const DailyOperacionalPresentationModal: React.FC<DailyOperacionalPresentationModalProps> = ({
  isOpen,
  dailySession,
  weeklySession,
  historyDailies,
  tickets,
  technicians,
  isDarkMode,
  onToggleTheme,
  onUpdateDaily,
  onFinalizeDaily,
  onUpdateWeeklySession,
  onOpenWeeklyAlignment,
  onOpenTicketById,
  onClose
}) => {
  const [apiMode, setApiMode] = useState<ApiSimulationMode>('DEMO_SYNC_PENDING');
  const [isLoadingApi, setIsLoadingApi] = useState(false);
  const [apiError, setApiError] = useState<{ code: string; message: string; details?: string } | null>(null);
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);
  const [newParticipant, setNewParticipant] = useState('');

  // Drilldown modal Tela 02
  const [drilldownState, setDrilldownState] = useState<{
    isOpen: boolean;
    title: string;
    subtitle: string;
    tickets: Ticket[];
  }>({ isOpen: false, title: '', subtitle: '', tickets: [] });

  // Modal de adicionar nova prioridade na vaga disponível (Tela 03)
  const [addPriorityModalOpen, setAddPriorityModalOpen] = useState(false);
  const [selectedToAddIds, setSelectedToAddIds] = useState<number[]>([]);
  const [slotFeedback, setSlotFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Fallback rápido para configurar referências se não houver Alinhamento Semanal ativo
  const [manualRefOpen, setManualRefOpen] = useState(false);

  // Nova ação do dia (Tela 04, máx 3)
  const [newActionDraft, setNewActionDraft] = useState({
    description: '',
    responsible: '',
    deadline: 'Hoje 17:00',
    completionCriterion: ''
  });
  const [actionLimitWarning, setActionLimitWarning] = useState<string | null>(null);

  // Novo impedimento (Tela 04)
  const [newImpedimentDraft, setNewImpedimentDraft] = useState<{
    title: string;
    classification: DailyImpedimentClassification;
    owner: string;
    impact: string;
    nextStep: string;
  }>({
    title: '',
    classification: 'INTERNA',
    owner: '',
    impact: '',
    nextStep: ''
  });

  // Finalização e Histórico
  const [finalizeMessage, setFinalizeMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [historyModalOpen, setHistoryModalOpen] = useState(false);

  const effectiveWeekly = apiMode === 'EMPTY' ? null : weeklySession;
  const effectiveTickets = useMemo(() => (apiMode === 'EMPTY' ? [] : tickets), [apiMode, tickets]);

  const steps = useMemo(
    () => buildDailySteps(dailySession.challenge),
    [dailySession.challenge]
  );
  const safeStepIndex = Math.min(dailySession.currentStepIndex, Math.max(0, steps.length - 1));
  const currentStep = steps[safeStepIndex] || steps[0];

  // Referências herdadas (sem perguntar novamente quando há Alinhamento Semanal ativo)
  const activeReferences = useMemo(() => {
    if (effectiveWeekly?.technicalReferences?.length) {
      return effectiveWeekly.technicalReferences;
    }
    return dailySession.inheritedReferences;
  }, [effectiveWeekly, dailySession.inheritedReferences]);

  const activeGoals = useMemo(() => {
    if (effectiveWeekly?.goals?.length) return effectiveWeekly.goals;
    return dailySession.inheritedGoals;
  }, [effectiveWeekly, dailySession.inheritedGoals]);

  // Indicadores dinâmicos Ontem x Hoje
  const indicators = useMemo(
    () => computeDailyYesterdayTodayIndicators(effectiveTickets, activeGoals, dailySession.date),
    [effectiveTickets, activeGoals, dailySession.date]
  );

  // Reconciliação ao vivo da carteira compartilhada de 5 prioridades com GLPI
  const reconciledPortfolio = useMemo(() => {
    if (!effectiveWeekly) {
      return {
        reconciledItems: [],
        activeItems: [],
        completedHistoryItems: [],
        reopenedItems: [],
        availableSlots: MAX_WEEKLY_PRIORITIES
      };
    }
    return reconcileWeeklyPortfolioWithGlpi(
      effectiveWeekly.portfolioItems,
      effectiveTickets,
      dailySession.date
    );
  }, [effectiveWeekly, effectiveTickets, dailySession.date]);

  // Chamados elegíveis para ocupar vagas livres (exclui pendentes, solucionados, fechados e já ativos)
  const eligibleTicketsForNewSlots = useMemo(() => {
    const activeIds = new Set(reconciledPortfolio.activeItems.map(i => i.ticketId));
    return effectiveTickets.filter(
      t => !activeIds.has(t.id) && isTicketEligibleForPriority(t).eligible
    );
  }, [effectiveTickets, reconciledPortfolio.activeItems]);

  // Pendências operacionais sem duplicação com as prioridades ativas
  const operationalPendings = useMemo(() => {
    if (!effectiveWeekly) return [];
    const activeTicketIds = new Set(reconciledPortfolio.activeItems.map(i => i.ticketId));
    return effectiveWeekly.pendingReviews.filter(
      p => !p.isResolved && (!p.ticketId || !activeTicketIds.has(p.ticketId))
    );
  }, [effectiveWeekly, reconciledPortfolio.activeItems]);

  const mutateDaily = (updater: (prev: DailySession) => DailySession) => {
    setHasUnsavedChanges(true);
    onUpdateDaily(updater(dailySession));
  };

  const handleSaveDraft = () => {
    const nowBr =
      new Date().toLocaleDateString('pt-BR') +
      ' ' +
      new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
    setHasUnsavedChanges(false);
    onUpdateDaily({
      ...dailySession,
      lastSavedAt: nowBr
    });
  };

  const handleToggleChallengeActive = () => {
    mutateDaily(prev => ({
      ...prev,
      challenge: prev.challenge
        ? { ...prev.challenge, isActive: !prev.challenge.isActive }
        : {
            isActive: true,
            title: 'Desafio Operacional da Semana',
            problem: '',
            proposedSolution: '',
            participants: [],
            currentStage: 'ANALISAR',
            evidences: '',
            status: 'ATIVO',
            result: ''
          }
    }));
  };

  const handleConfirmAddPriorities = async () => {
    if (!effectiveWeekly) return;
    setSlotFeedback(null);
    setApiError(null);
    setIsLoadingApi(true);

    const res = await meetingApiService.addDailyPriorities(
      apiMode,
      {
        weeklyAlignmentId: effectiveWeekly.id,
        dailyDate: dailySession.date,
        ticketIds: selectedToAddIds,
        includedBy: dailySession.managerName
      },
      {
        ...effectiveWeekly,
        portfolioItems: reconciledPortfolio.reconciledItems
      },
      effectiveTickets
    );
    setIsLoadingApi(false);

    if (!res.ok || !res.data) {
      const err = res.error || { code: 'ADD_PRIORITY_ERR', message: 'Erro ao adicionar prioridade.' };
      setApiError(err);
      setSlotFeedback({ type: 'error', text: err.message });
      return;
    }

    onUpdateWeeklySession({
      ...effectiveWeekly,
      portfolioItems: res.data.updatedPortfolio,
      syncPending: true
    });
    setSelectedToAddIds([]);
    setAddPriorityModalOpen(false);
    setSlotFeedback({
      type: 'success',
      text: `${res.data.addedItems.length} prioridade(s) incluída(s) na carteira da semana. Acompanhamento previsto: "${res.data.followupPreviewText}" (Sincronização Pendente).`
    });
  };

  const handleReconcileReopenedTicket = (ticketId: number, decision: 'REATIVAR' | 'TRATATIVA') => {
    if (!effectiveWeekly) return;
    setSlotFeedback(null);

    if (decision === 'REATIVAR') {
      if (reconciledPortfolio.availableSlots <= 0) {
        setSlotFeedback({
          type: 'error',
          text: 'Não há vaga disponível (5/5 prioridades ativas ocupadas). Conclua ou libere uma prioridade ou mova o reaberto para Tratativa Planejada.'
        });
        return;
      }
      onUpdateWeeklySession({
        ...effectiveWeekly,
        portfolioItems: reconciledPortfolio.reconciledItems.map(item =>
          item.ticketId === ticketId
            ? {
                ...item,
                statusInPortfolio: 'ATIVA',
                managerNotes: `${item.managerNotes || ''} | Reativado como prioridade na Daily ${dailySession.date}.`
              }
            : item
        )
      });
      setSlotFeedback({
        type: 'success',
        text: `Chamado reaberto #${ticketId} reativado na carteira semanal.`
      });
      return;
    }

    // Mover para tratativa planejada (histórico preservado)
    onUpdateWeeklySession({
      ...effectiveWeekly,
      portfolioItems: reconciledPortfolio.reconciledItems.map(item =>
        item.ticketId === ticketId ? { ...item, statusInPortfolio: 'HISTORICO' } : item
      ),
      plannedTicketIds: Array.from(new Set([...effectiveWeekly.plannedTicketIds, ticketId]))
    });
    setSlotFeedback({
      type: 'success',
      text: `Chamado reaberto #${ticketId} encaminhado para Tratativa Planejada preservando histórico.`
    });
  };

  const handleAddDailyAction = () => {
    setActionLimitWarning(null);
    if (dailySession.prioritiesOfDay.length >= MAX_DAILY_ACTIONS) {
      setActionLimitWarning(
        `Limite da Daily atingido: defina no máximo ${MAX_DAILY_ACTIONS} prioridades principais do dia.`
      );
      return;
    }
    if (!newActionDraft.description.trim() || !newActionDraft.responsible.trim()) return;
    const item: DailyActionItem = {
      id: `d-act-${Date.now()}`,
      description: newActionDraft.description.trim(),
      responsible: newActionDraft.responsible.trim(),
      deadline: newActionDraft.deadline.trim() || 'Hoje 17:00',
      status: 'PENDENTE',
      completionCriterion: newActionDraft.completionCriterion.trim() || 'Validação na próxima Daily'
    };
    mutateDaily(prev => ({
      ...prev,
      prioritiesOfDay: [...prev.prioritiesOfDay, item]
    }));
    setNewActionDraft({
      description: '',
      responsible: '',
      deadline: 'Hoje 17:00',
      completionCriterion: ''
    });
  };

  const handleAddImpediment = () => {
    if (!newImpedimentDraft.title.trim()) return;
    const imp: DailyImpedimentItem = {
      id: `imp-${Date.now()}`,
      title: newImpedimentDraft.title.trim(),
      classification: newImpedimentDraft.classification,
      owner: newImpedimentDraft.owner.trim() || dailySession.managerName,
      impact: newImpedimentDraft.impact.trim() || 'Em monitoramento',
      nextStep: newImpedimentDraft.nextStep.trim() || 'Acompanhar até o próximo turno'
    };
    mutateDaily(prev => ({
      ...prev,
      impediments: [...prev.impediments, imp]
    }));
    setNewImpedimentDraft({
      title: '',
      classification: 'INTERNA',
      owner: '',
      impact: '',
      nextStep: ''
    });
  };

  const handleFinalizeDailySubmit = async () => {
    setFinalizeMessage(null);
    setApiError(null);
    setIsLoadingApi(true);
    const res = await meetingApiService.finalizeDaily(apiMode, {
      dailySession: {
        ...dailySession,
        inheritedReferences: activeReferences,
        inheritedGoals: activeGoals
      },
      updatedPortfolioItems: reconciledPortfolio.reconciledItems
    });
    setIsLoadingApi(false);

    if (!res.ok || !res.data) {
      const err = res.error || { code: 'FINALIZE_ERR', message: 'Falha ao finalizar Daily.' };
      setApiError(err);
      setFinalizeMessage({ type: 'error', text: err.message });
      return;
    }

    setHasUnsavedChanges(false);
    onFinalizeDaily(res.data.dailySession);
    setFinalizeMessage({
      type: 'success',
      text: `Daily finalizada às ${res.data.finalizedAt} em Modo Demonstração Local (Sincronização Pendente com FastAPI/GLPI).`
    });
  };

  const openDrilldownByIds = (title: string, ids: number[]) => {
    const matched = effectiveTickets.filter(t => ids.includes(t.id));
    setDrilldownState({
      isOpen: true,
      title,
      subtitle: `${matched.length} chamado(s) correspondente(s)`,
      tickets: matched
    });
  };

  const renderStepContent = () => {
    switch (currentStep.id) {
      // =====================================================
      // TELA 01 — ABERTURA DA DAILY
      // =====================================================
      case 'abertura':
        return (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-3">
            <div className="lg:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-4 space-y-3">
              <div className="flex items-start justify-between gap-2 pb-2.5 border-b border-slate-100 dark:border-slate-800">
                <div>
                  <div className="text-xs font-mono font-semibold text-[#134F9F] dark:text-blue-400">
                    INSTITUTO HEAL · ROTINA MATINAL DE OPERAÇÃO
                  </div>
                  <h2 className="text-xl font-bold text-slate-900 dark:text-slate-100">
                    Daily Operacional — {dailySession.date}
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Acompanhamento diário conectado diretamente à carteira compartilhada e metas do Alinhamento Semanal.
                  </p>
                </div>
                <span className="font-mono text-xs font-bold px-2.5 py-1 rounded bg-blue-500/10 text-[#134F9F] dark:text-blue-400">
                  {dailySession.status}
                </span>
              </div>

              {!effectiveWeekly && (
                <div className="bg-amber-50 dark:bg-amber-950/30 border border-amber-300 dark:border-amber-800 rounded-md p-3 text-xs space-y-2">
                  <div className="flex items-start gap-2 text-amber-800 dark:text-amber-300 font-semibold">
                    <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>
                      Nenhum Alinhamento Semanal ativo encontrado para vincular automaticamente metas, carteira de 5 prioridades e referências técnicas.
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => setManualRefOpen(o => !o)}
                      className="px-2.5 py-1 rounded bg-amber-600 text-white font-semibold cursor-pointer"
                    >
                      Configurar referências nesta Daily
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onOpenWeeklyAlignment();
                      }}
                      className="px-2.5 py-1 rounded border border-amber-600 text-amber-800 dark:text-amber-300 font-semibold cursor-pointer"
                    >
                      Abrir Alinhamento Semanal
                    </button>
                  </div>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
                <label className="block space-y-1">
                  <span className="font-semibold text-slate-500">Data da Daily</span>
                  <input
                    type="text"
                    value={dailySession.date}
                    onChange={e => mutateDaily(p => ({ ...p, date: e.target.value }))}
                    className="w-full px-2.5 py-1.5 rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="font-semibold text-slate-500">Horário Desejado</span>
                  <input
                    type="text"
                    value={dailySession.desiredTime}
                    onChange={e => mutateDaily(p => ({ ...p, desiredTime: e.target.value }))}
                    className="w-full px-2.5 py-1.5 rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="font-semibold text-slate-500">Horário Real / Atual</span>
                  <input
                    type="text"
                    value={dailySession.actualTime}
                    onChange={e => mutateDaily(p => ({ ...p, actualTime: e.target.value }))}
                    className="w-full px-2.5 py-1.5 rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono"
                  />
                </label>
                <label className="block space-y-1 sm:col-span-3">
                  <span className="font-semibold text-slate-500">Gestor Condutor</span>
                  <input
                    type="text"
                    value={dailySession.managerName}
                    onChange={e => mutateDaily(p => ({ ...p, managerName: e.target.value }))}
                    className="w-full px-2.5 py-1.5 rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                  />
                </label>
              </div>

              {/* Participantes */}
              <div className="space-y-1.5 text-xs">
                <span className="font-semibold text-slate-500 flex items-center gap-1.5">
                  <Users className="w-3.5 h-3.5" />
                  Participantes ({dailySession.participants.length})
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {dailySession.participants.map(part => (
                    <span
                      key={part}
                      className="inline-flex items-center gap-1.5 px-2 py-1 rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                    >
                      <span>{part}</span>
                      <button
                        type="button"
                        onClick={() =>
                          mutateDaily(p => ({
                            ...p,
                            participants: p.participants.filter(x => x !== part)
                          }))
                        }
                        className="text-slate-400 hover:text-rose-500 cursor-pointer"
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
                    value={newParticipant}
                    onChange={e => setNewParticipant(e.target.value)}
                    className="flex-1 px-2.5 py-1 rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      if (!newParticipant.trim()) return;
                      mutateDaily(p => ({
                        ...p,
                        participants: [...p.participants, newParticipant.trim()]
                      }));
                      setNewParticipant('');
                    }}
                    className="px-2.5 py-1 rounded bg-slate-200 dark:bg-slate-800 font-semibold cursor-pointer"
                  >
                    + Adicionar
                  </button>
                </div>
              </div>

              <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs">
                <label className="inline-flex items-center gap-1.5 cursor-pointer text-slate-600 dark:text-slate-400">
                  <input
                    type="checkbox"
                    checked={Boolean(dailySession.challenge?.isActive)}
                    onChange={handleToggleChallengeActive}
                  />
                  <span>Ativar Desafio do Dia nesta Daily (exibe Etapa 05 condicional)</span>
                </label>
              </div>
            </div>

            {/* Painel lateral: Herança automática do Alinhamento Semanal */}
            <div className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-4 space-y-3 text-xs">
              <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-2">
                <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                  Herança Automática do Alinhamento Semanal
                </h3>
                <span className="font-mono font-bold text-[#134F9F] dark:text-blue-400">
                  {effectiveWeekly ? effectiveWeekly.weekLabel : 'Sem vínculo'}
                </span>
              </div>

              {effectiveWeekly && (
                <div className="p-2.5 rounded bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-1">
                  <div className="font-semibold text-slate-700 dark:text-slate-300">
                    Semana ativa: <span className="font-mono">{effectiveWeekly.currentWeekPeriod}</span>
                  </div>
                  <div className="text-slate-500">
                    Carteira compartilhada: <strong className="font-mono">{reconciledPortfolio.activeItems.length}</strong> ativa(s),{' '}
                    <strong className="font-mono">{reconciledPortfolio.availableSlots}</strong> vaga(s) livre(s).
                  </div>
                </div>
              )}

              <div className="space-y-1.5">
                <div className="font-bold text-slate-700 dark:text-slate-300">
                  Referências Técnicas Herdadas (não solicita redefinição)
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  {activeReferences.map(ref => (
                    <div
                      key={ref.areaKey}
                      className="p-2 rounded border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950"
                    >
                      <div className="text-[11px] text-slate-500">{ref.areaLabel}</div>
                      <div className="font-semibold text-slate-900 dark:text-slate-100 truncate">
                        {ref.referenceName || 'Não definida'}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {(manualRefOpen || !effectiveWeekly) && (
                <div className="p-2.5 rounded border border-slate-200 dark:border-slate-800 space-y-1.5">
                  <div className="font-semibold text-slate-700 dark:text-slate-300">
                    Ajuste manual excepcional de referências:
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    {dailySession.inheritedReferences.map(ref => (
                      <select
                        key={ref.areaKey}
                        value={ref.referenceName}
                        onChange={e =>
                          mutateDaily(p => ({
                            ...p,
                            inheritedReferences: p.inheritedReferences.map(r =>
                              r.areaKey === ref.areaKey ? { ...r, referenceName: e.target.value } : r
                            )
                          }))
                        }
                        className="px-2 py-1 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                      >
                        <option value="">{ref.areaLabel}...</option>
                        {technicians.map(t => (
                          <option key={t.id} value={t.name}>
                            {t.name}
                          </option>
                        ))}
                      </select>
                    ))}
                  </div>
                </div>
              )}

              <div className="space-y-1.5">
                <div className="font-bold text-slate-700 dark:text-slate-300">
                  Metas Ativas da Semana ({activeGoals.length})
                </div>
                {activeGoals.length === 0 ? (
                  <p className="text-slate-500 italic">Nenhuma meta semanal cadastrada.</p>
                ) : (
                  <ul className="space-y-1">
                    {activeGoals.map(g => (
                      <li
                        key={g.id}
                        className="p-2 rounded border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950"
                      >
                        <div className="font-semibold text-slate-900 dark:text-slate-100">{g.description}</div>
                        <div className="text-[11px] text-slate-500">
                          Alvo: <strong className="font-mono">{g.expectedValue}</strong> · Atual:{' '}
                          <strong className="font-mono">{g.currentProgressValue || 'Em curso'}</strong>
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          </div>
        );

      // =====================================================
      // TELA 02 — RESULTADOS DE ONTEM X HOJE
      // =====================================================
      case 'ontem-hoje':
        return (
          <div className="space-y-3">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
              {/* Bloco ONTEM */}
              <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-4 space-y-3">
                <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-2">
                  <div>
                    <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                      Movimento de Ontem (05/11/2026)
                    </h2>
                    <p className="text-xs text-slate-500">Entradas vs saídas observadas no último dia útil</p>
                  </div>
                  <span className="font-mono text-xs font-bold px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800">
                    Saldo líquido: {indicators.yesterday.netDelta > 0 ? `+${indicators.yesterday.netDelta}` : indicators.yesterday.netDelta}
                  </span>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      openDrilldownByIds('Chamados Novos Ontem', indicators.yesterday.matchingTicketIds.newIds)
                    }
                    className="text-left p-2.5 rounded border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 hover:border-[#134F9F] cursor-pointer"
                  >
                    <div className="text-[11px] text-slate-500">Novos</div>
                    <div className="font-mono text-2xl font-bold tabular-nums">{indicators.yesterday.newCount}</div>
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      openDrilldownByIds('Chamados Solucionados Ontem', indicators.yesterday.matchingTicketIds.solvedIds)
                    }
                    className="text-left p-2.5 rounded border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 hover:border-[#134F9F] cursor-pointer"
                  >
                    <div className="text-[11px] text-slate-500">Solucionados</div>
                    <div className="font-mono text-2xl font-bold tabular-nums text-emerald-600 dark:text-emerald-400">
                      {indicators.yesterday.solvedCount}
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      openDrilldownByIds('Chamados Fechados Ontem', indicators.yesterday.matchingTicketIds.closedIds)
                    }
                    className="text-left p-2.5 rounded border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 hover:border-[#134F9F] cursor-pointer"
                  >
                    <div className="text-[11px] text-slate-500">Fechados</div>
                    <div className="font-mono text-2xl font-bold tabular-nums text-emerald-700 dark:text-emerald-300">
                      {indicators.yesterday.closedCount}
                    </div>
                  </button>
                  <div className="p-2.5 rounded border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950">
                    <div className="text-[11px] text-slate-500">Variação Líquida</div>
                    <div
                      className={`font-mono text-2xl font-bold tabular-nums ${
                        indicators.yesterday.netDelta <= 0
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : 'text-amber-600 dark:text-amber-400'
                      }`}
                    >
                      {indicators.yesterday.netDelta > 0
                        ? `+${indicators.yesterday.netDelta}`
                        : indicators.yesterday.netDelta}
                    </div>
                  </div>
                </div>
              </div>

              {/* Bloco HOJE */}
              <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-4 space-y-3">
                <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-2">
                  <div>
                    <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                      Cenário Atual de Hoje ({dailySession.date})
                    </h2>
                    <p className="text-xs text-slate-500">Clique em qualquer indicador para abrir os chamados</p>
                  </div>
                  <Clock className="w-4 h-4 text-[#134F9F] dark:text-blue-400" />
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      openDrilldownByIds('Chamados Em Aberto Hoje', indicators.today.matchingTicketIds.openIds)
                    }
                    className="text-left p-2.5 rounded border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 hover:border-[#134F9F] cursor-pointer"
                  >
                    <div className="text-[11px] text-slate-500">Em Aberto</div>
                    <div className="font-mono text-2xl font-bold tabular-nums text-[#134F9F] dark:text-blue-400">
                      {indicators.today.openCount}
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      openDrilldownByIds('Chamados Pendentes Hoje', indicators.today.matchingTicketIds.pendingIds)
                    }
                    className="text-left p-2.5 rounded border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 hover:border-[#134F9F] cursor-pointer"
                  >
                    <div className="text-[11px] text-slate-500">Pendentes</div>
                    <div className="font-mono text-2xl font-bold tabular-nums text-sky-600 dark:text-sky-400">
                      {indicators.today.pendingCount}
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      openDrilldownByIds('>24h Sem Atualização', indicators.today.matchingTicketIds.stalled24hIds)
                    }
                    className="text-left p-2.5 rounded border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 hover:border-[#134F9F] cursor-pointer"
                  >
                    <div className="text-[11px] text-slate-500">&gt;24h Sem Atualiz.</div>
                    <div className="font-mono text-2xl font-bold tabular-nums text-amber-600 dark:text-amber-400">
                      {indicators.today.stalled24hCount}
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      openDrilldownByIds('Sem Técnico Atribuído', indicators.today.matchingTicketIds.unassignedIds)
                    }
                    className="text-left p-2.5 rounded border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 hover:border-[#134F9F] cursor-pointer"
                  >
                    <div className="text-[11px] text-slate-500">Sem Técnico</div>
                    <div className="font-mono text-2xl font-bold tabular-nums text-rose-600 dark:text-rose-400">
                      {indicators.today.unassignedCount}
                    </div>
                  </button>
                </div>
              </div>
            </div>

            {/* Progresso das Metas da Semana */}
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-4 space-y-2.5">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
                  <Target className="w-4 h-4 text-[#134F9F] dark:text-blue-400" />
                  Acompanhamento das Metas da Semana (definidas no Alinhamento Semanal)
                </h3>
                <span className="text-xs text-slate-500">Editável em tempo real</span>
              </div>

              {activeGoals.length === 0 ? (
                <p className="text-xs text-slate-500 italic">Nenhuma meta semanal herdada.</p>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 text-xs">
                  {activeGoals.map(g => (
                    <div
                      key={g.id}
                      className="p-3 rounded border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 space-y-2"
                    >
                      <div className="font-bold text-slate-900 dark:text-slate-100">{g.description}</div>
                      <div className="text-slate-500">
                        Indicador: <strong>{g.indicator}</strong> · Alvo esperado:{' '}
                        <strong className="font-mono text-[#134F9F] dark:text-blue-400">{g.expectedValue}</strong>
                      </div>
                      <div className="grid grid-cols-2 gap-2">
                        <input
                          type="text"
                          placeholder="Valor / avanço atual..."
                          value={g.currentProgressValue || ''}
                          onChange={e => {
                            if (effectiveWeekly) {
                              onUpdateWeeklySession({
                                ...effectiveWeekly,
                                goals: effectiveWeekly.goals.map(x =>
                                  x.id === g.id ? { ...x, currentProgressValue: e.target.value } : x
                                )
                              });
                            }
                          }}
                          className="px-2 py-1 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono"
                        />
                        <select
                          value={g.progressStatus}
                          onChange={e => {
                            if (effectiveWeekly) {
                              onUpdateWeeklySession({
                                ...effectiveWeekly,
                                goals: effectiveWeekly.goals.map(x =>
                                  x.id === g.id
                                    ? { ...x, progressStatus: e.target.value as typeof g.progressStatus }
                                    : x
                                )
                              });
                            }
                          }}
                          className="px-2 py-1 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                        >
                          <option value="EM_ANDAMENTO">Em andamento</option>
                          <option value="ATINGIDA">Atingida</option>
                          <option value="PARCIAL">Parcialmente atingida</option>
                          <option value="NAO_ATINGIDA">Não atingida</option>
                        </select>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        );

      // =====================================================
      // TELA 03 — BACKLOG E PRIORIDADES DA SEMANA (CARTEIRA COMPARTILHADA)
      // =====================================================
      case 'carteira-semana':
        return (
          <div className="space-y-3">
            {/* Cabeçalho da Carteira Semanal */}
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-3 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
                  <Layers className="w-4 h-4 text-[#134F9F] dark:text-blue-400" />
                  Carteira Compartilhada de Prioridades da Semana
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {reconciledPortfolio.activeItems.length} prioridade(s) ativa(s) —{' '}
                  <strong className="font-mono text-[#134F9F] dark:text-blue-400">
                    {reconciledPortfolio.availableSlots} vaga(s) disponível(is)
                  </strong>{' '}
                  (limite máximo de {MAX_WEEKLY_PRIORITIES}).
                </p>
              </div>

              <button
                type="button"
                disabled={!effectiveWeekly || reconciledPortfolio.availableSlots <= 0}
                onClick={() => {
                  setSelectedToAddIds([]);
                  setSlotFeedback(null);
                  setAddPriorityModalOpen(true);
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded bg-[#134F9F] hover:bg-blue-800 text-white disabled:opacity-40 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Adicionar nova prioridade ({reconciledPortfolio.availableSlots} vaga)</span>
              </button>
            </div>

            {slotFeedback && (
              <div
                className={`p-2.5 rounded border text-xs font-semibold flex items-center justify-between ${
                  slotFeedback.type === 'success'
                    ? 'bg-emerald-50 dark:bg-emerald-950/30 border-emerald-300 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200'
                    : 'bg-rose-50 dark:bg-rose-950/30 border-rose-300 dark:border-rose-800 text-rose-800 dark:text-rose-200'
                }`}
              >
                <span>{slotFeedback.text}</span>
                <button type="button" onClick={() => setSlotFeedback(null)} className="cursor-pointer">
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            )}

            {/* Alerta de Chamados Reabertos */}
            {reconciledPortfolio.reopenedItems.length > 0 && (
              <div className="bg-amber-50 dark:bg-amber-950/30 border border-amber-300 dark:border-amber-800 rounded-lg p-3 space-y-2 text-xs">
                <div className="font-bold text-amber-800 dark:text-amber-300 flex items-center gap-1.5">
                  <RotateCcw className="w-4 h-4" />
                  Reconciliação Necessária: Chamado(s) Prioritário(s) Reaberto(s) no GLPI
                </div>
                {reconciledPortfolio.reopenedItems.map(item => (
                  <div
                    key={item.ticketId}
                    className="p-2 rounded bg-white dark:bg-slate-900 border border-amber-200 dark:border-amber-900 flex flex-wrap items-center justify-between gap-2"
                  >
                    <div>
                      <span className="font-mono font-bold text-[#134F9F] dark:text-blue-400">#{item.ticketId}</span> —{' '}
                      <strong>{item.title}</strong>
                      <div className="text-[11px] text-slate-500">{item.managerNotes}</div>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        disabled={reconciledPortfolio.availableSlots <= 0}
                        onClick={() => handleReconcileReopenedTicket(item.ticketId, 'REATIVAR')}
                        className="px-2.5 py-1 rounded bg-[#134F9F] text-white font-semibold disabled:opacity-40 cursor-pointer"
                      >
                        Reativar como Prioridade
                      </button>
                      <button
                        type="button"
                        onClick={() => handleReconcileReopenedTicket(item.ticketId, 'TRATATIVA')}
                        className="px-2.5 py-1 rounded border border-slate-300 dark:border-slate-700 font-semibold cursor-pointer"
                      >
                        Mover p/ Tratativa Planejada
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* Grade Principal: Prioridades Ativas + Histórico Concluído + Pendências Operacionais */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-3">
              <div className="lg:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-3 space-y-2">
                <h3 className="text-xs font-bold uppercase tracking-wide text-[#134F9F] dark:text-blue-400">
                  Prioridades Ativas na Semana ({reconciledPortfolio.activeItems.length} de 5)
                </h3>

                {reconciledPortfolio.activeItems.length === 0 ? (
                  <div className="p-4 text-center text-xs text-slate-500 border border-dashed border-slate-200 dark:border-slate-800 rounded">
                    Nenhuma prioridade ativa no momento. Utilize "+ Adicionar nova prioridade" para ocupar as vagas disponíveis.
                  </div>
                ) : (
                  <div className="space-y-2">
                    {reconciledPortfolio.activeItems.map(item => (
                      <div
                        key={item.ticketId}
                        className="p-2.5 rounded border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-xs space-y-1"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center flex-wrap gap-1.5">
                              <button
                                type="button"
                                onClick={() => onOpenTicketById(item.ticketId)}
                                className="font-mono font-bold text-[#134F9F] dark:text-blue-400 hover:underline cursor-pointer"
                              >
                                #{item.ticketId}
                              </button>
                              <span className="text-slate-400">·</span>
                              <span className="font-semibold text-slate-700 dark:text-slate-300">
                                {getStatusLabelPt(item.currentGlpiStatus)}
                              </span>
                              <span className="text-slate-400">·</span>
                              <span className="text-slate-500">{item.area}</span>
                            </div>
                            <p className="font-bold text-slate-900 dark:text-slate-100 mt-0.5">{item.title}</p>
                          </div>
                        </div>

                        <div className="text-[11px] text-slate-500 flex flex-wrap gap-x-3">
                          <span>Técnico: <strong>{item.technicianName || 'Sem técnico'}</strong></span>
                          <span className="font-mono">Incluído em: {item.includedAt}</span>
                          <span className="font-mono">Aparições em Daily: {item.dailyDatesAppeared.length}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="lg:col-span-5 space-y-3">
                {/* Histórico Concluído Preservado */}
                <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-3 space-y-2">
                  <h3 className="text-xs font-bold uppercase tracking-wide text-emerald-700 dark:text-emerald-400">
                    Histórico Concluído da Semana ({reconciledPortfolio.completedHistoryItems.length})
                  </h3>
                  {reconciledPortfolio.completedHistoryItems.length === 0 ? (
                    <p className="text-xs text-slate-500 italic">Nenhuma prioridade concluída nesta semana ainda.</p>
                  ) : (
                    <div className="space-y-1.5 text-xs">
                      {reconciledPortfolio.completedHistoryItems.map(item => (
                        <div
                          key={item.ticketId}
                          className="p-2 rounded border border-emerald-200 dark:border-emerald-900/50 bg-emerald-50/50 dark:bg-emerald-950/20"
                        >
                          <div className="font-semibold text-slate-900 dark:text-slate-100">
                            <span className="font-mono text-emerald-700 dark:text-emerald-400">#{item.ticketId}</span> —{' '}
                            {item.title}
                          </div>
                          <div className="text-[11px] text-slate-500 font-mono mt-0.5">
                            Incluído: {item.includedAt} · Concluído: {item.completedAt || 'Recente'} · Vaga liberada
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Pendências Operacionais e Terceiros sem duplicação */}
                <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-3 space-y-2">
                  <h3 className="text-xs font-bold uppercase tracking-wide text-slate-700 dark:text-slate-300">
                    Pendências Operacionais & Terceiros ({operationalPendings.length})
                  </h3>
                  {operationalPendings.length === 0 ? (
                    <p className="text-xs text-slate-500 italic">Nenhuma pendência adicional fora da carteira.</p>
                  ) : (
                    <div className="space-y-1.5 text-xs max-h-44 overflow-y-auto">
                      {operationalPendings.map(p => (
                        <div
                          key={p.id}
                          className="p-2 rounded border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-semibold text-slate-900 dark:text-slate-100 truncate">
                              {p.ticketId ? `#${p.ticketId} · ` : ''}{p.title}
                            </span>
                            {p.category === 'TERCEIROS' && (
                              <span className="text-[10px] font-semibold text-sky-700 dark:text-sky-400 shrink-0">
                                Terceiros (Neutro)
                              </span>
                            )}
                          </div>
                          <div className="text-[11px] text-slate-500 mt-0.5">
                            Resp.: {p.responsible} · {p.managerNote}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        );

      // =====================================================
      // TELA 04 — PRIORIDADES E IMPEDIMENTOS DO DIA
      // =====================================================
      case 'prioridades-impedimentos':
        return (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-3">
            {/* Até 3 ações do dia */}
            <div className="lg:col-span-6 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-3 space-y-2.5">
              <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-2">
                <div>
                  <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                    Prioridades Principais do Dia (Máx. 3)
                  </h2>
                  <p className="text-xs text-slate-500">Foco executivo imediato do turno</p>
                </div>
                <span className="font-mono text-xs font-bold text-[#134F9F] dark:text-blue-400">
                  {dailySession.prioritiesOfDay.length} / {MAX_DAILY_ACTIONS}
                </span>
              </div>

              {actionLimitWarning && (
                <div className="p-2 rounded bg-amber-50 dark:bg-amber-950/30 border border-amber-300 dark:border-amber-800 text-xs text-amber-800 dark:text-amber-300 font-semibold">
                  {actionLimitWarning}
                </div>
              )}

              <div className="space-y-2">
                {dailySession.prioritiesOfDay.map((act, idx) => (
                  <div
                    key={act.id}
                    className="p-2.5 rounded border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-xs space-y-1.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <span className="font-bold text-slate-900 dark:text-slate-100">
                        {idx + 1}. {act.description}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          mutateDaily(p => ({
                            ...p,
                            prioritiesOfDay: p.prioritiesOfDay.filter(x => x.id !== act.id)
                          }))
                        }
                        className="text-slate-400 hover:text-rose-500 cursor-pointer shrink-0"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <div className="text-[11px] text-slate-500">
                      Resp.: <strong>{act.responsible}</strong> · Prazo: <span className="font-mono">{act.deadline}</span> · Critério:{' '}
                      {act.completionCriterion}
                    </div>
                    <select
                      value={act.status}
                      onChange={e =>
                        mutateDaily(p => ({
                          ...p,
                          prioritiesOfDay: p.prioritiesOfDay.map(x =>
                            x.id === act.id
                              ? { ...x, status: e.target.value as DailyActionItem['status'] }
                              : x
                          )
                        }))
                      }
                      className="px-2 py-1 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-[11px] font-semibold"
                    >
                      <option value="PENDENTE">Pendente</option>
                      <option value="EM_ANDAMENTO">Em andamento</option>
                      <option value="CONCLUIDO">Concluído</option>
                    </select>
                  </div>
                ))}
              </div>

              <div className="pt-2 border-t border-slate-100 dark:border-slate-800 grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-xs">
                <input
                  type="text"
                  placeholder="Nova ação do dia..."
                  value={newActionDraft.description}
                  onChange={e => setNewActionDraft(p => ({ ...p, description: e.target.value }))}
                  className="sm:col-span-2 px-2 py-1 rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                />
                <input
                  type="text"
                  placeholder="Responsável"
                  value={newActionDraft.responsible}
                  onChange={e => setNewActionDraft(p => ({ ...p, responsible: e.target.value }))}
                  className="px-2 py-1 rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                />
                <input
                  type="text"
                  placeholder="Prazo (ex: Hoje 16:00)"
                  value={newActionDraft.deadline}
                  onChange={e => setNewActionDraft(p => ({ ...p, deadline: e.target.value }))}
                  className="px-2 py-1 rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                />
                <input
                  type="text"
                  placeholder="Critério de conclusão"
                  value={newActionDraft.completionCriterion}
                  onChange={e => setNewActionDraft(p => ({ ...p, completionCriterion: e.target.value }))}
                  className="px-2 py-1 rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                />
                <button
                  type="button"
                  onClick={handleAddDailyAction}
                  className="inline-flex items-center justify-center gap-1 px-2.5 py-1 rounded bg-[#134F9F] hover:bg-blue-800 text-white font-semibold cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Adicionar Ação</span>
                </button>
              </div>
            </div>

            {/* Impedimentos Classificados */}
            <div className="lg:col-span-6 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-3 space-y-2.5">
              <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-2">
                <div>
                  <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
                    <ShieldAlert className="w-4 h-4 text-amber-600" />
                    Impedimentos Classificados ({dailySession.impediments.length})
                  </h2>
                  <p className="text-xs text-slate-500">Interno (Equipe) · Gestão · Dependência Externa</p>
                </div>
              </div>

              <div className="space-y-2 max-h-[260px] overflow-y-auto pr-1">
                {dailySession.impediments.map(imp => {
                  const clsLabel =
                    imp.classification === 'EXTERNA'
                      ? 'Dependência Externa'
                      : imp.classification === 'GESTAO'
                      ? 'Dependência de Gestão'
                      : 'Impedimento Interno';
                  return (
                    <div
                      key={imp.id}
                      className="p-2.5 rounded border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-xs space-y-1"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <span className="font-mono text-[11px] font-bold text-[#134F9F] dark:text-blue-400">
                            {clsLabel}
                          </span>
                          <div className="font-bold text-slate-900 dark:text-slate-100">{imp.title}</div>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            mutateDaily(p => ({
                              ...p,
                              impediments: p.impediments.filter(x => x.id !== imp.id)
                            }))
                          }
                          className="text-slate-400 hover:text-rose-500 cursor-pointer shrink-0"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                      <div className="text-[11px] text-slate-500">
                        Resp.: <strong>{imp.owner}</strong> · Impacto: {imp.impact} · Próximo passo: {imp.nextStep}
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="pt-2 border-t border-slate-100 dark:border-slate-800 grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-xs">
                <input
                  type="text"
                  placeholder="Descrição do impedimento..."
                  value={newImpedimentDraft.title}
                  onChange={e => setNewImpedimentDraft(p => ({ ...p, title: e.target.value }))}
                  className="sm:col-span-2 px-2 py-1 rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                />
                <select
                  value={newImpedimentDraft.classification}
                  onChange={e =>
                    setNewImpedimentDraft(p => ({
                      ...p,
                      classification: e.target.value as DailyImpedimentClassification
                    }))
                  }
                  className="px-2 py-1 rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                >
                  <option value="INTERNA">Interno (Equipe)</option>
                  <option value="GESTAO">Gestão</option>
                  <option value="EXTERNA">Dependência Externa</option>
                </select>
                <input
                  type="text"
                  placeholder="Responsável pelo destravamento"
                  value={newImpedimentDraft.owner}
                  onChange={e => setNewImpedimentDraft(p => ({ ...p, owner: e.target.value }))}
                  className="px-2 py-1 rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                />
                <input
                  type="text"
                  placeholder="Próximo passo"
                  value={newImpedimentDraft.nextStep}
                  onChange={e => setNewImpedimentDraft(p => ({ ...p, nextStep: e.target.value }))}
                  className="px-2 py-1 rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                />
                <button
                  type="button"
                  onClick={handleAddImpediment}
                  className="inline-flex items-center justify-center gap-1 px-2.5 py-1 rounded bg-amber-600 hover:bg-amber-700 text-white font-semibold cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Registrar Impedimento</span>
                </button>
              </div>
            </div>
          </div>
        );

      // =====================================================
      // TELA 05 — DESAFIO DO DIA (CONDICIONAL)
      // =====================================================
      case 'desafio': {
        const ch = dailySession.challenge;
        if (!ch) return null;
        return (
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-4 space-y-3 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 dark:border-slate-800 pb-2.5">
              <div>
                <h2 className="text-base font-bold text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
                  <Sparkles className="w-4 h-4 text-[#134F9F] dark:text-blue-400" />
                  Desafio do Dia (Etapa Condicional)
                </h2>
                <p className="text-slate-500">Acompanhamento de iniciativa técnica pontual em 5 estágios.</p>
              </div>
              <button
                type="button"
                onClick={handleToggleChallengeActive}
                className="px-2.5 py-1 rounded border border-slate-300 dark:border-slate-700 font-semibold cursor-pointer"
              >
                Ocultar Desafio (pular etapa)
              </button>
            </div>

            {/* 5 Etapas do Desafio */}
            <div className="grid grid-cols-5 gap-1.5">
              {CHALLENGE_STAGES.map(st => (
                <button
                  key={st.id}
                  type="button"
                  onClick={() =>
                    mutateDaily(p => ({
                      ...p,
                      challenge: p.challenge ? { ...p.challenge, currentStage: st.id } : undefined
                    }))
                  }
                  className={`py-2 px-2 rounded font-semibold text-center border cursor-pointer ${
                    ch.currentStage === st.id
                      ? 'bg-[#134F9F] text-white border-[#134F9F]'
                      : 'bg-slate-50 dark:bg-slate-950 border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400'
                  }`}
                >
                  {st.label}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <label className="block space-y-1">
                <span className="font-semibold text-slate-500">Título do Desafio</span>
                <input
                  type="text"
                  value={ch.title}
                  onChange={e =>
                    mutateDaily(p => ({
                      ...p,
                      challenge: p.challenge ? { ...p.challenge, title: e.target.value } : undefined
                    }))
                  }
                  className="w-full px-2.5 py-1.5 rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                />
              </label>
              <label className="block space-y-1">
                <span className="font-semibold text-slate-500">Status</span>
                <select
                  value={ch.status}
                  onChange={e =>
                    mutateDaily(p => ({
                      ...p,
                      challenge: p.challenge
                        ? { ...p.challenge, status: e.target.value as typeof ch.status }
                        : undefined
                    }))
                  }
                  className="w-full px-2.5 py-1.5 rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                >
                  <option value="ATIVO">Ativo</option>
                  <option value="PAUSADO">Pausado</option>
                  <option value="CONCLUIDO">Concluído</option>
                </select>
              </label>
              <label className="block space-y-1">
                <span className="font-semibold text-slate-500">Problema</span>
                <textarea
                  rows={2}
                  value={ch.problem}
                  onChange={e =>
                    mutateDaily(p => ({
                      ...p,
                      challenge: p.challenge ? { ...p.challenge, problem: e.target.value } : undefined
                    }))
                  }
                  className="w-full px-2.5 py-1.5 rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                />
              </label>
              <label className="block space-y-1">
                <span className="font-semibold text-slate-500">Solução Proposta</span>
                <textarea
                  rows={2}
                  value={ch.proposedSolution}
                  onChange={e =>
                    mutateDaily(p => ({
                      ...p,
                      challenge: p.challenge ? { ...p.challenge, proposedSolution: e.target.value } : undefined
                    }))
                  }
                  className="w-full px-2.5 py-1.5 rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                />
              </label>
              <label className="block space-y-1">
                <span className="font-semibold text-slate-500">Evidências</span>
                <input
                  type="text"
                  value={ch.evidences}
                  onChange={e =>
                    mutateDaily(p => ({
                      ...p,
                      challenge: p.challenge ? { ...p.challenge, evidences: e.target.value } : undefined
                    }))
                  }
                  className="w-full px-2.5 py-1.5 rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                />
              </label>
              <label className="block space-y-1">
                <span className="font-semibold text-slate-500">Resultado</span>
                <input
                  type="text"
                  value={ch.result}
                  onChange={e =>
                    mutateDaily(p => ({
                      ...p,
                      challenge: p.challenge ? { ...p.challenge, result: e.target.value } : undefined
                    }))
                  }
                  className="w-full px-2.5 py-1.5 rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                />
              </label>
            </div>
          </div>
        );
      }

      // =====================================================
      // TELA 06 — COMPROMISSOS E ENCERRAMENTO
      // =====================================================
      case 'encerramento':
        return (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 text-xs">
            <div className="lg:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-4 space-y-3">
              <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-2">
                <div>
                  <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                    Compromissos e Encerramento da Daily — {dailySession.date}
                  </h2>
                  <p className="text-slate-500">Síntese operacional do turno e fechamento formal</p>
                </div>
                <FileCheck2 className="w-5 h-5 text-[#134F9F] dark:text-blue-400" />
              </div>

              {finalizeMessage && (
                <div
                  className={`p-3 rounded border font-semibold ${
                    finalizeMessage.type === 'success'
                      ? 'bg-emerald-50 dark:bg-emerald-950/30 border-emerald-300 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200'
                      : 'bg-rose-50 dark:bg-rose-950/30 border-rose-300 dark:border-rose-800 text-rose-800 dark:text-rose-200'
                  }`}
                >
                  {finalizeMessage.text}
                </div>
              )}

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                <div className="p-2.5 rounded border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950">
                  <div className="text-slate-500">Prioridades Ativas</div>
                  <div className="font-mono text-lg font-bold text-[#134F9F] dark:text-blue-400">
                    {reconciledPortfolio.activeItems.length} / 5
                  </div>
                </div>
                <div className="p-2.5 rounded border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950">
                  <div className="text-slate-500">Concluídos Semana</div>
                  <div className="font-mono text-lg font-bold text-emerald-600 dark:text-emerald-400">
                    {reconciledPortfolio.completedHistoryItems.length}
                  </div>
                </div>
                <div className="p-2.5 rounded border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950">
                  <div className="text-slate-500">Ações do Dia</div>
                  <div className="font-mono text-lg font-bold">{dailySession.prioritiesOfDay.length}</div>
                </div>
                <div className="p-2.5 rounded border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950">
                  <div className="text-slate-500">Impedimentos</div>
                  <div className="font-mono text-lg font-bold text-amber-600 dark:text-amber-400">
                    {dailySession.impediments.length}
                  </div>
                </div>
              </div>

              {/* Preparação da Sexta-feira para próximo Alinhamento Semanal */}
              <div className="p-3 rounded border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 space-y-2">
                <label className="inline-flex items-center gap-2 font-semibold text-slate-800 dark:text-slate-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={dailySession.fridayReadyForNextWeek}
                    onChange={e => mutateDaily(p => ({ ...p, fridayReadyForNextWeek: e.target.checked }))}
                  />
                  <span>Fechamento de Sexta-feira: marcar semana pronta para revisão no próximo Alinhamento Semanal</span>
                </label>
                {dailySession.fridayReadyForNextWeek && (
                  <textarea
                    rows={2}
                    placeholder="Observações de passagem de semana para o Alinhamento Semanal..."
                    value={dailySession.fridaySummaryNote || ''}
                    onChange={e => mutateDaily(p => ({ ...p, fridaySummaryNote: e.target.value }))}
                    className="w-full px-2.5 py-1.5 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                  />
                )}
              </div>

              {/* Botões de Encerramento */}
              <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={handleSaveDraft}
                  className="px-3 py-1.5 rounded border border-slate-200 dark:border-slate-700 font-semibold cursor-pointer"
                >
                  Salvar Rascunho
                </button>
                <button
                  type="button"
                  disabled={isLoadingApi}
                  onClick={handleFinalizeDailySubmit}
                  className="px-3.5 py-1.5 rounded bg-emerald-600 hover:bg-emerald-700 text-white font-semibold disabled:opacity-50 cursor-pointer"
                >
                  Finalizar Daily
                </button>
                <button
                  type="button"
                  onClick={() => generateDailyMeetingPDF(dailySession, effectiveWeekly, true)}
                  className="px-3 py-1.5 rounded bg-[#134F9F] hover:bg-blue-800 text-white font-semibold cursor-pointer"
                >
                  Gerar PDF
                </button>
                <button
                  type="button"
                  onClick={() => setHistoryModalOpen(true)}
                  className="px-3 py-1.5 rounded border border-slate-200 dark:border-slate-700 font-semibold cursor-pointer"
                >
                  Consultar Histórico
                </button>
              </div>
            </div>

            {/* Pendências de gestão e metas */}
            <div className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-4 space-y-2.5">
              <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                Pendências de Gestão & Metas Atingidas/Pendentes
              </h3>
              <div className="space-y-1.5">
                <div className="font-semibold text-slate-600 dark:text-slate-400">Impedimentos com Gestão/Externo:</div>
                {dailySession.impediments
                  .filter(i => i.classification !== 'INTERNA')
                  .map(i => (
                    <div
                      key={i.id}
                      className="p-2 rounded border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950"
                    >
                      <strong>[{i.classification}]</strong> {i.title} — <em>{i.owner}</em>
                    </div>
                  ))}
              </div>
              <div className="space-y-1.5 pt-2 border-t border-slate-100 dark:border-slate-800">
                <div className="font-semibold text-slate-600 dark:text-slate-400">Status das Metas Semanais:</div>
                {activeGoals.map(g => (
                  <div
                    key={g.id}
                    className="p-2 rounded border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 flex items-center justify-between gap-2"
                  >
                    <span className="truncate">{g.description}</span>
                    <span className="font-mono font-bold text-[#134F9F] dark:text-blue-400 shrink-0">
                      {g.progressStatus}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        );

      default:
        return null;
    }
  };

  return (
    <>
      <MeetingPresentationShell
        isOpen={isOpen}
        templateBadge="TPL-01 · Daily Operacional"
        meetingTitle={`${dailySession.date} · ${effectiveWeekly ? effectiveWeekly.weekLabel : 'Sem vínculo semanal'}`}
        subtitle={`Horário alvo: ${dailySession.desiredTime} · Atual: ${dailySession.actualTime}`}
        steps={steps}
        currentStepIndex={safeStepIndex}
        onSelectStep={idx => mutateDaily(p => ({ ...p, currentStepIndex: idx }))}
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
        syncPending={dailySession.syncPending}
        lastSavedAt={dailySession.lastSavedAt}
        hasUnsavedChanges={hasUnsavedChanges}
        onSaveDraft={handleSaveDraft}
        onOpenHistory={() => setHistoryModalOpen(true)}
        onExportPdf={() => generateDailyMeetingPDF(dailySession, effectiveWeekly, true)}
        onCloseConfirmed={onClose}
      >
        {renderStepContent()}
      </MeetingPresentationShell>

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

      {/* MODAL PARA PREENCHER VAGA DISPONÍVEL NA CARTEIRA SEMANAL */}
      {addPriorityModalOpen && effectiveWeekly && (
        <div className="fixed inset-0 z-[75] bg-slate-950/65 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg max-w-3xl w-full max-h-[82vh] flex flex-col overflow-hidden shadow-xl">
            <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold">
                  Adicionar Prioridade na Carteira da Semana ({reconciledPortfolio.availableSlots} vaga(s) disponível(is))
                </h3>
                <p className="text-xs text-slate-500">
                  Apenas chamados elegíveis (excluindo Pendentes e Solucionados/Fechados) podem ocupar vagas liberadas.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setAddPriorityModalOpen(false)}
                className="p-1 rounded hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 overflow-y-auto space-y-2 text-xs">
              {eligibleTicketsForNewSlots.length === 0 ? (
                <p className="text-center py-6 text-slate-500">Nenhum chamado elegível disponível para seleção.</p>
              ) : (
                eligibleTicketsForNewSlots.map(t => {
                  const checked = selectedToAddIds.includes(t.id);
                  const limitReached = !checked && selectedToAddIds.length >= reconciledPortfolio.availableSlots;
                  return (
                    <div
                      key={t.id}
                      className={`p-2.5 rounded border flex items-center justify-between gap-2 ${
                        checked
                          ? 'border-[#134F9F] bg-blue-50/50 dark:bg-blue-950/30'
                          : 'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950'
                      }`}
                    >
                      <div className="min-w-0 flex-1">
                        <div className="font-mono font-bold text-[#134F9F] dark:text-blue-400">
                          #{t.id} · {getStatusLabelPt(t.status)} · {t.groupName}
                        </div>
                        <div className="font-semibold text-slate-900 dark:text-slate-100 truncate">{t.title}</div>
                        <div className="text-[11px] text-slate-500">
                          Téc.: {t.technicianName || 'Sem técnico'} · Últ. ação: {formatIsoToShortBr(t.lastHumanActionDate)}
                        </div>
                      </div>

                      <button
                        type="button"
                        disabled={limitReached}
                        onClick={() =>
                          setSelectedToAddIds(prev =>
                            checked ? prev.filter(x => x !== t.id) : [...prev, t.id]
                          )
                        }
                        className={`px-2.5 py-1 rounded font-semibold shrink-0 ${
                          checked
                            ? 'bg-[#134F9F] text-white cursor-pointer'
                            : limitReached
                            ? 'bg-slate-200 dark:bg-slate-800 text-slate-400 cursor-not-allowed'
                            : 'bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 cursor-pointer'
                        }`}
                      >
                        {checked ? 'Selecionado ✓' : 'Selecionar'}
                      </button>
                    </div>
                  );
                })
              )}
            </div>

            <div className="px-4 py-3 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between bg-slate-50 dark:bg-slate-950 text-xs">
              <span className="font-mono">
                Selecionados: {selectedToAddIds.length} / {reconciledPortfolio.availableSlots} vaga(s)
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setAddPriorityModalOpen(false)}
                  className="px-3 py-1.5 rounded border border-slate-200 dark:border-slate-700 font-semibold cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  disabled={selectedToAddIds.length === 0 || isLoadingApi}
                  onClick={handleConfirmAddPriorities}
                  className="px-3 py-1.5 rounded bg-[#134F9F] hover:bg-blue-800 text-white font-semibold disabled:opacity-40 cursor-pointer"
                >
                  Confirmar Inclusão
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MODAL DE HISTÓRICO DE DAILIES */}
      {historyModalOpen && (
        <div className="fixed inset-0 z-[75] bg-slate-950/60 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg max-w-3xl w-full max-h-[80vh] flex flex-col overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <h3 className="text-sm font-bold">Histórico de Dailies Operacionais</h3>
              <button
                type="button"
                onClick={() => setHistoryModalOpen(false)}
                className="p-1 rounded hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-4 overflow-y-auto space-y-2 text-xs">
              {historyDailies.map(h => (
                <div
                  key={h.id}
                  className="p-3 rounded border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 flex flex-wrap items-center justify-between gap-2"
                >
                  <div>
                    <div className="font-bold text-slate-900 dark:text-slate-100">
                      Daily {h.date} — {h.weekLabel || 'Sem vínculo'}
                    </div>
                    <div className="text-slate-500">
                      Gestor: {h.managerName} · Horário: {h.actualTime} · Status: {h.status} · Ações: {h.prioritiesOfDay.length}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => generateDailyMeetingPDF(h, effectiveWeekly, true)}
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
