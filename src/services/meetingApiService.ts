/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * HEAL Ops — Camada de Serviços Tipada para Alinhamento Semanal e Daily Operacional
 *
 * Contratos preparados para integração com FastAPI (/home/matrix/daily_operacional_heal/).
 * Enquanto o backend não está conectado, opera em Modo Demonstração Local explicitamente
 * sinalizado (syncPending: true) e permite testar estados de API (loading, erro, vazio,
 * indisponibilidade e conflito 409).
 */

import {
  ApiResult,
  ApiSimulationMode,
  DailyAddPriorityRequest,
  DailyAddPriorityResponse,
  DailyCurrentResponse,
  DailyFinalizeRequest,
  DailyFinalizeResponse,
  DailyIndicatorsResponse,
  DailyPendingResponse,
  DailyPrioritiesResponse,
  DailySession,
  Ticket,
  WeeklyAlignmentConfirmRequest,
  WeeklyAlignmentConfirmResponse,
  WeeklyAlignmentCurrentResponse,
  WeeklyAlignmentPreviewRequest,
  WeeklyAlignmentPreviewResponse,
  WeeklyAlignmentPrioritiesResponse,
  WeeklyAlignmentTicketsFilter,
  WeeklyAlignmentTicketsResponse,
  WeeklyPortfolioSession
} from '../types';
import {
  MAX_WEEKLY_PRIORITIES,
  addPrioritiesToPortfolioInDaily,
  buildPortfolioItemsFromSelection,
  buildSimulatedOperationLogs,
  buildWeeklyPlanningPreview,
  computeDailyYesterdayTodayIndicators,
  filterWeeklyAlignmentTickets,
  isTicketEligibleForPriority,
  reconcileWeeklyPortfolioWithGlpi
} from '../utils/weeklyDailyRules';

const wait = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

function buildMeta(mode: ApiSimulationMode, message?: string) {
  return {
    isSimulation: true,
    syncPending: true,
    mode,
    timestamp: new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
    message
  };
}

function buildSimulatedFailure<T>(mode: ApiSimulationMode, endpoint: string): ApiResult<T> | null {
  if (mode === 'ERROR') {
    return {
      ok: false,
      status: 500,
      error: {
        code: 'SIMULATED_INTERNAL_ERROR',
        message: `Erro simulado ao consultar ${endpoint}.`,
        details: 'O backend FastAPI retornou falha interna simulada. Nenhuma alteração foi persistida.'
      },
      meta: buildMeta(mode, 'Estado de erro simulado ativo')
    };
  }
  if (mode === 'UNAVAILABLE') {
    return {
      ok: false,
      status: 503,
      error: {
        code: 'GLPI_BACKEND_UNAVAILABLE',
        message: `Serviço GLPI/FastAPI temporariamente indisponível em ${endpoint}.`,
        details: 'Verifique a conectividade com o servidor FastAPI antes de tentar sincronizar.'
      },
      meta: buildMeta(mode, 'Indisponibilidade simulada')
    };
  }
  if (mode === 'CONFLICT') {
    return {
      ok: false,
      status: 409,
      error: {
        code: 'PORTFOLIO_VERSION_CONFLICT',
        message: `Conflito de concorrência (HTTP 409) ao gravar em ${endpoint}.`,
        details: 'Outro operador atualizou a carteira da semana no backend após o carregamento inicial. Recarregue antes de confirmar.'
      },
      meta: buildMeta(mode, 'Conflito 409 simulado')
    };
  }
  return null;
}

export const meetingApiService = {
  /**
   * 1. GET /api/weekly-alignment/current
   */
  async getCurrentWeeklyAlignment(
    mode: ApiSimulationMode,
    currentSession: WeeklyPortfolioSession | null,
    previousSession?: WeeklyPortfolioSession | null
  ): Promise<ApiResult<WeeklyAlignmentCurrentResponse>> {
    await wait(mode === 'LOADING' ? 900 : 120);
    const fail = buildSimulatedFailure<WeeklyAlignmentCurrentResponse>(mode, 'GET /api/weekly-alignment/current');
    if (fail) return fail;

    if (mode === 'EMPTY') {
      return {
        ok: true,
        status: 200,
        data: { session: null },
        meta: buildMeta(mode, 'Simulação de estado vazio (nenhum alinhamento semanal encontrado)')
      };
    }

    return {
      ok: true,
      status: 200,
      data: {
        session: currentSession,
        previousSessionSummary: previousSession
          ? {
              id: previousSession.id,
              weekLabel: previousSession.weekLabel,
              completedPriorities: previousSession.portfolioItems.filter(
                p => p.statusInPortfolio === 'CONCLUIDA' || p.statusInPortfolio === 'HISTORICO'
              ),
              uncompletedPriorities: previousSession.portfolioItems.filter(
                p => p.statusInPortfolio === 'ATIVA' || p.statusInPortfolio === 'REABERTA'
              ),
              persistentPendings: previousSession.pendingReviews.filter(p => !p.isResolved),
              previousReferences: previousSession.technicalReferences
            }
          : undefined
      },
      meta: buildMeta(mode, 'Modo Demonstração Local — Sincronização Pendente')
    };
  },

  /**
   * 2. GET /api/weekly-alignment/tickets
   */
  async getWeeklyAlignmentTickets(
    mode: ApiSimulationMode,
    allTickets: Ticket[],
    filters: WeeklyAlignmentTicketsFilter
  ): Promise<ApiResult<WeeklyAlignmentTicketsResponse>> {
    await wait(mode === 'LOADING' ? 800 : 80);
    const fail = buildSimulatedFailure<WeeklyAlignmentTicketsResponse>(mode, 'GET /api/weekly-alignment/tickets');
    if (fail) return fail;

    if (mode === 'EMPTY') {
      return {
        ok: true,
        status: 200,
        data: {
          tickets: [],
          totalCount: 0,
          eligibleForPriorityCount: 0,
          pendingCount: 0,
          closedOrSolvedCount: 0
        },
        meta: buildMeta(mode, 'Nenhum chamado retornado no estado vazio simulado')
      };
    }

    const filtered = filterWeeklyAlignmentTickets(allTickets, filters);
    return {
      ok: true,
      status: 200,
      data: {
        tickets: filtered,
        totalCount: filtered.length,
        eligibleForPriorityCount: filtered.filter(t => isTicketEligibleForPriority(t).eligible).length,
        pendingCount: filtered.filter(t => t.status === 'pendente').length,
        closedOrSolvedCount: filtered.filter(t => t.status === 'solucionado' || t.status === 'fechado').length
      },
      meta: buildMeta(mode)
    };
  },

  /**
   * 3. POST /api/weekly-alignment/preview
   */
  async previewWeeklyAlignmentPlanning(
    mode: ApiSimulationMode,
    request: WeeklyAlignmentPreviewRequest,
    ticketPool: Ticket[]
  ): Promise<ApiResult<WeeklyAlignmentPreviewResponse>> {
    await wait(mode === 'LOADING' ? 850 : 120);
    const fail = buildSimulatedFailure<WeeklyAlignmentPreviewResponse>(mode, 'POST /api/weekly-alignment/preview');
    if (fail) return fail;

    if (request.selectedPriorityTicketIds.length > MAX_WEEKLY_PRIORITIES) {
      return {
        ok: false,
        status: 422,
        error: {
          code: 'MAX_PRIORITIES_EXCEEDED',
          message: `Máximo de ${MAX_WEEKLY_PRIORITIES} prioridades semanais excedido (${request.selectedPriorityTicketIds.length} selecionadas).`
        },
        meta: buildMeta(mode)
      };
    }

    const scopedTickets = ticketPool.filter(t => request.allFilteredOrPoolTicketIds.includes(t.id));
    const preview = buildWeeklyPlanningPreview(
      scopedTickets,
      request.selectedPriorityTicketIds,
      request.currentWeekPeriod
    );

    return {
      ok: true,
      status: 200,
      data: preview,
      meta: buildMeta(mode, 'Pré-visualização calculada localmente — sem gravação no GLPI')
    };
  },

  /**
   * 4. POST /api/weekly-alignment/confirm
   */
  async confirmWeeklyAlignment(
    mode: ApiSimulationMode,
    request: WeeklyAlignmentConfirmRequest,
    ticketPool: Ticket[],
    operatorName: string
  ): Promise<ApiResult<WeeklyAlignmentConfirmResponse>> {
    await wait(mode === 'LOADING' ? 1100 : 180);
    const fail = buildSimulatedFailure<WeeklyAlignmentConfirmResponse>(mode, 'POST /api/weekly-alignment/confirm');
    if (fail) return fail;

    const selectedIds = request.session.portfolioItems
      .filter(p => p.statusInPortfolio === 'ATIVA')
      .map(p => p.ticketId);

    if (selectedIds.length > MAX_WEEKLY_PRIORITIES) {
      return {
        ok: false,
        status: 422,
        error: {
          code: 'MAX_PRIORITIES_EXCEEDED',
          message: `Não é possível confirmar mais de ${MAX_WEEKLY_PRIORITIES} prioridades semanais ativas.`
        },
        meta: buildMeta(mode)
      };
    }

    const nowBr =
      new Date().toLocaleDateString('pt-BR') +
      ' ' +
      new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });

    const preview = buildWeeklyPlanningPreview(
      ticketPool,
      selectedIds,
      request.session.currentWeekPeriod
    );
    const operationLogs = buildSimulatedOperationLogs(preview);
    const updatedPortfolio = buildPortfolioItemsFromSelection(
      ticketPool,
      selectedIds,
      request.session.meetingDate || nowBr.split(' ')[0],
      operatorName,
      request.session.portfolioItems
    );

    const updatedSession: WeeklyPortfolioSession = {
      ...request.session,
      status: request.finalizeMeeting ? 'FINALIZADO' : 'PLANEJAMENTO_CONFIRMADO',
      portfolioItems: updatedPortfolio,
      plannedTicketIds: preview.classifications
        .filter(c => c.classification === 'TRATATIVA_PLANEJADA')
        .map(c => c.ticketId),
      syncPending: true,
      lastSavedAt: nowBr,
      finalizedAt: request.finalizeMeeting ? nowBr : request.session.finalizedAt,
      operationLogs
    };

    return {
      ok: true,
      status: 200,
      data: {
        session: updatedSession,
        operationLogs,
        confirmedAt: nowBr,
        syncPending: true
      },
      meta: buildMeta(mode, 'Confirmado em simulação local — sincronização pendente com backend FastAPI/GLPI')
    };
  },

  /**
   * 5. GET /api/weekly-alignment/priorities
   */
  async getWeeklyPriorities(
    mode: ApiSimulationMode,
    weeklySession: WeeklyPortfolioSession | null,
    glpiTickets: Ticket[],
    referenceDateBr: string
  ): Promise<ApiResult<WeeklyAlignmentPrioritiesResponse>> {
    await wait(mode === 'LOADING' ? 750 : 90);
    const fail = buildSimulatedFailure<WeeklyAlignmentPrioritiesResponse>(mode, 'GET /api/weekly-alignment/priorities');
    if (fail) return fail;

    if (mode === 'EMPTY' || !weeklySession) {
      return {
        ok: true,
        status: 200,
        data: {
          weeklyAlignmentId: weeklySession?.id || 'none',
          weekLabel: weeklySession?.weekLabel || 'Sem semana ativa',
          maxSlots: MAX_WEEKLY_PRIORITIES,
          activeItems: [],
          completedHistoryItems: [],
          reopenedItems: [],
          availableSlots: MAX_WEEKLY_PRIORITIES
        },
        meta: buildMeta(mode)
      };
    }

    const reconciled = reconcileWeeklyPortfolioWithGlpi(
      weeklySession.portfolioItems,
      glpiTickets,
      referenceDateBr
    );

    return {
      ok: true,
      status: 200,
      data: {
        weeklyAlignmentId: weeklySession.id,
        weekLabel: weeklySession.weekLabel,
        maxSlots: MAX_WEEKLY_PRIORITIES,
        activeItems: reconciled.activeItems,
        completedHistoryItems: reconciled.completedHistoryItems,
        reopenedItems: reconciled.reopenedItems,
        availableSlots: reconciled.availableSlots
      },
      meta: buildMeta(mode)
    };
  },

  /**
   * 6. GET /api/daily/current
   */
  async getCurrentDaily(
    mode: ApiSimulationMode,
    dailySession: DailySession | null,
    activeWeeklySession: WeeklyPortfolioSession | null
  ): Promise<ApiResult<DailyCurrentResponse>> {
    await wait(mode === 'LOADING' ? 800 : 100);
    const fail = buildSimulatedFailure<DailyCurrentResponse>(mode, 'GET /api/daily/current');
    if (fail) return fail;

    if (mode === 'EMPTY') {
      return {
        ok: true,
        status: 200,
        data: { dailySession: null, activeWeeklySession: null },
        meta: buildMeta(mode, 'Estado vazio simulado para Daily')
      };
    }

    return {
      ok: true,
      status: 200,
      data: {
        dailySession,
        activeWeeklySession
      },
      meta: buildMeta(mode)
    };
  },

  /**
   * 7. GET /api/daily/priorities
   */
  async getDailyPriorities(
    mode: ApiSimulationMode,
    weeklySession: WeeklyPortfolioSession | null,
    glpiTickets: Ticket[],
    referenceDateBr: string
  ): Promise<ApiResult<DailyPrioritiesResponse>> {
    await wait(mode === 'LOADING' ? 750 : 90);
    const fail = buildSimulatedFailure<DailyPrioritiesResponse>(mode, 'GET /api/daily/priorities');
    if (fail) return fail;

    if (mode === 'EMPTY' || !weeklySession) {
      return {
        ok: true,
        status: 200,
        data: {
          weeklyAlignmentId: weeklySession?.id || 'none',
          activeItems: [],
          completedHistoryItems: [],
          reopenedItems: [],
          availableSlots: MAX_WEEKLY_PRIORITIES,
          eligibleTicketsForSlotFill: []
        },
        meta: buildMeta(mode)
      };
    }

    const reconciled = reconcileWeeklyPortfolioWithGlpi(
      weeklySession.portfolioItems,
      glpiTickets,
      referenceDateBr
    );
    const activeIds = new Set(reconciled.activeItems.map(i => i.ticketId));
    const eligibleToFill = glpiTickets.filter(
      t => !activeIds.has(t.id) && isTicketEligibleForPriority(t).eligible
    );

    return {
      ok: true,
      status: 200,
      data: {
        weeklyAlignmentId: weeklySession.id,
        activeItems: reconciled.activeItems,
        completedHistoryItems: reconciled.completedHistoryItems,
        reopenedItems: reconciled.reopenedItems,
        availableSlots: reconciled.availableSlots,
        eligibleTicketsForSlotFill: eligibleToFill
      },
      meta: buildMeta(mode)
    };
  },

  /**
   * 8. POST /api/daily/priorities
   */
  async addDailyPriorities(
    mode: ApiSimulationMode,
    request: DailyAddPriorityRequest,
    weeklySession: WeeklyPortfolioSession,
    glpiTickets: Ticket[]
  ): Promise<ApiResult<DailyAddPriorityResponse>> {
    await wait(mode === 'LOADING' ? 900 : 140);
    const fail = buildSimulatedFailure<DailyAddPriorityResponse>(mode, 'POST /api/daily/priorities');
    if (fail) return fail;

    const ticketsToAdd = glpiTickets.filter(t => request.ticketIds.includes(t.id));
    const result = addPrioritiesToPortfolioInDaily(
      weeklySession.portfolioItems,
      ticketsToAdd,
      request.dailyDate,
      request.includedBy
    );

    if (!result.allowed) {
      return {
        ok: false,
        status: 422,
        error: {
          code: 'DAILY_SLOT_VALIDATION_ERROR',
          message: result.error || 'Não foi possível adicionar prioridade na carteira da semana.'
        },
        meta: buildMeta(mode)
      };
    }

    const activeCountAfter = result.updatedPortfolio.filter(i => i.statusInPortfolio === 'ATIVA').length;

    return {
      ok: true,
      status: 200,
      data: {
        addedItems: result.addedItems,
        updatedPortfolio: result.updatedPortfolio,
        availableSlotsAfter: Math.max(0, MAX_WEEKLY_PRIORITIES - activeCountAfter),
        followupPreviewText: `Chamado marcado com prioridade para a semana corrente (${weeklySession.currentWeekPeriod}).`
      },
      meta: buildMeta(mode, 'Inclusão simulada localmente — sincronização pendente com GLPI')
    };
  },

  /**
   * 9. GET /api/daily/pending
   */
  async getDailyPending(
    mode: ApiSimulationMode,
    weeklySession: WeeklyPortfolioSession | null
  ): Promise<ApiResult<DailyPendingResponse>> {
    await wait(mode === 'LOADING' ? 700 : 80);
    const fail = buildSimulatedFailure<DailyPendingResponse>(mode, 'GET /api/daily/pending');
    if (fail) return fail;

    if (mode === 'EMPTY' || !weeklySession) {
      return {
        ok: true,
        status: 200,
        data: { items: [], externalCount: 0, internalCount: 0 },
        meta: buildMeta(mode)
      };
    }

    const items = weeklySession.pendingReviews.filter(p => !p.isResolved);
    const externalCount = items.filter(p => p.category === 'TERCEIROS').length;

    return {
      ok: true,
      status: 200,
      data: {
        items,
        externalCount,
        internalCount: items.length - externalCount
      },
      meta: buildMeta(mode)
    };
  },

  /**
   * 10. GET /api/daily/indicators
   */
  async getDailyIndicators(
    mode: ApiSimulationMode,
    glpiTickets: Ticket[],
    weeklySession: WeeklyPortfolioSession | null,
    referenceDateBr: string
  ): Promise<ApiResult<DailyIndicatorsResponse>> {
    await wait(mode === 'LOADING' ? 700 : 80);
    const fail = buildSimulatedFailure<DailyIndicatorsResponse>(mode, 'GET /api/daily/indicators');
    if (fail) return fail;

    if (mode === 'EMPTY') {
      return {
        ok: true,
        status: 200,
        data: computeDailyYesterdayTodayIndicators([], weeklySession?.goals || [], referenceDateBr),
        meta: buildMeta(mode)
      };
    }

    return {
      ok: true,
      status: 200,
      data: computeDailyYesterdayTodayIndicators(
        glpiTickets,
        weeklySession?.goals || [],
        referenceDateBr
      ),
      meta: buildMeta(mode)
    };
  },

  /**
   * 11. POST /api/daily/finalize
   */
  async finalizeDaily(
    mode: ApiSimulationMode,
    request: DailyFinalizeRequest
  ): Promise<ApiResult<DailyFinalizeResponse>> {
    await wait(mode === 'LOADING' ? 1000 : 150);
    const fail = buildSimulatedFailure<DailyFinalizeResponse>(mode, 'POST /api/daily/finalize');
    if (fail) return fail;

    const nowBr =
      new Date().toLocaleDateString('pt-BR') +
      ' ' +
      new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });

    const finalizedSession: DailySession = {
      ...request.dailySession,
      status: 'FINALIZADA',
      syncPending: true,
      lastSavedAt: nowBr,
      finalizedAt: nowBr
    };

    return {
      ok: true,
      status: 200,
      data: {
        dailySession: finalizedSession,
        finalizedAt: nowBr,
        syncPending: true
      },
      meta: buildMeta(mode, 'Daily finalizada em simulação local — sincronização pendente com backend FastAPI')
    };
  }
};
