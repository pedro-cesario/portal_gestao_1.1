/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * HEAL Ops — Regras Puras e Compartilhadas de Alinhamento Semanal (TPL-02) e Daily Operacional (TPL-01)
 */

import {
  Ticket,
  TicketStatus,
  WeeklyPortfolioItem,
  WeeklyProjectOrGmud,
  WeeklyGoal,
  DailyChallenge,
  DailyIndicatorsResponse,
  WeeklyPreviousResultsSummary,
  WeeklyAlignmentTicketsFilter,
  WeeklyAlignmentPreviewClassificationItem,
  WeeklyAlignmentPreviewResponse,
  WeeklyOperationLogItem,
  TicketPriorityClassification
} from '../types';

export const MAX_WEEKLY_PRIORITIES = 5;
export const MAX_DAILY_ACTIONS = 3;

export interface PresentationStepDef {
  id: string;
  stepNumber: number;
  title: string;
  shortTitle: string;
}

/**
 * Gera a lista dinâmica de etapas do Alinhamento Semanal.
 * Regra: Tela 05 (Projetos e Mudanças) é omitida e a sequência renumerada automaticamente
 * quando não há registros ativos relevantes.
 */
export function buildWeeklyAlignmentSteps(projectsOrGmuds: WeeklyProjectOrGmud[]): PresentationStepDef[] {
  const hasRelevantProjects = projectsOrGmuds.some(item => item.isRelevantActive);
  const rawSteps: Omit<PresentationStepDef, 'stepNumber'>[] = [
    { id: 'abertura', title: 'Tela 01 — Abertura da Reunião', shortTitle: 'Abertura' },
    { id: 'resultados', title: 'Tela 02 — Resultados da Semana Anterior', shortTitle: 'Resultados' },
    { id: 'pendencias', title: 'Tela 03 — Backlog e Pendências da Semana Anterior', shortTitle: 'Backlog & Pendências' },
    { id: 'areas', title: 'Tela 04 — Situação das Áreas', shortTitle: 'Áreas' },
    ...(hasRelevantProjects
      ? [{ id: 'projetos', title: 'Tela 05 — Projetos e Mudanças', shortTitle: 'Projetos / GMUDs' }]
      : []),
    { id: 'metas-prioridades', title: 'Metas e Prioridades da Semana', shortTitle: 'Metas & Prioridades' },
    { id: 'acordos', title: 'Acordos e Responsabilidades', shortTitle: 'Acordos' },
    { id: 'encerramento', title: 'Encerramento do Alinhamento', shortTitle: 'Encerramento' }
  ];

  return rawSteps.map((step, index) => {
    const num = index + 1;
    const prefix = `Tela ${String(num).padStart(2, '0')} — `;
    const cleanTitle = step.title.replace(/^Tela \d{2} — /, '');
    return {
      ...step,
      stepNumber: num,
      title: `${prefix}${cleanTitle}`
    };
  });
}

/**
 * Gera a lista dinâmica de etapas da Daily Operacional.
 * Regra: Tela 05 (Desafio do Dia) só é exibida quando há desafio ativo ou habilitado pelo gestor.
 */
export function buildDailySteps(challenge?: DailyChallenge, forceShowChallenge?: boolean): PresentationStepDef[] {
  const showChallenge = Boolean(challenge?.isActive || forceShowChallenge);
  const rawSteps: Omit<PresentationStepDef, 'stepNumber'>[] = [
    { id: 'abertura', title: 'Abertura da Daily', shortTitle: 'Abertura' },
    { id: 'ontem-hoje', title: 'Resultados de Ontem x Hoje', shortTitle: 'Ontem x Hoje' },
    { id: 'carteira-semana', title: 'Backlog e Prioridades da Semana', shortTitle: 'Carteira Semanal' },
    { id: 'prioridades-impedimentos', title: 'Prioridades e Impedimentos do Dia', shortTitle: 'Dia & Impedimentos' },
    ...(showChallenge
      ? [{ id: 'desafio', title: 'Desafio do Dia', shortTitle: 'Desafio' }]
      : []),
    { id: 'encerramento', title: 'Compromissos e Encerramento', shortTitle: 'Encerramento' }
  ];

  return rawSteps.map((step, index) => {
    const num = index + 1;
    return {
      ...step,
      stepNumber: num,
      title: `Tela ${String(num).padStart(2, '0')} — ${step.title}`
    };
  });
}

/**
 * Verifica se um chamado é elegível para seleção como Prioridade da Semana.
 * Regra:
 * - Chamados em Pendente NÃO podem ser marcados como prioridade ativa.
 * - Chamados Solucionados ou Fechados NÃO podem ser marcados como prioridade ativa.
 */
export function isTicketEligibleForPriority(ticket: Ticket): {
  eligible: boolean;
  reason?: string;
} {
  if (ticket.status === 'pendente') {
    return {
      eligible: false,
      reason: 'Chamado em status Pendente não pode ser marcado como prioridade ativa; permanece na seção de pendências sem alteração automática de status ou acompanhamento.'
    };
  }
  if (ticket.status === 'solucionado' || ticket.status === 'fechado') {
    return {
      eligible: false,
      reason: 'Chamado já solucionado/fechado no GLPI; preserva histórico e não recebe alteração automática.'
    };
  }
  return { eligible: true };
}

/**
 * Toggle controlado de prioridade semanal com limite rigoroso de 5 ativas.
 */
export function toggleWeeklyPrioritySelection(
  currentSelectedIds: number[],
  ticket: Ticket
): {
  allowed: boolean;
  nextSelectedIds: number[];
  error?: string;
} {
  const isAlreadySelected = currentSelectedIds.includes(ticket.id);
  if (isAlreadySelected) {
    return {
      allowed: true,
      nextSelectedIds: currentSelectedIds.filter(id => id !== ticket.id)
    };
  }

  const eligibility = isTicketEligibleForPriority(ticket);
  if (!eligibility.eligible) {
    return {
      allowed: false,
      nextSelectedIds: currentSelectedIds,
      error: eligibility.reason
    };
  }

  if (currentSelectedIds.length >= MAX_WEEKLY_PRIORITIES) {
    return {
      allowed: false,
      nextSelectedIds: currentSelectedIds,
      error: `Limite máximo atingido: no máximo ${MAX_WEEKLY_PRIORITIES} chamados podem ser marcados como Prioridade da Semana.`
    };
  }

  return {
    allowed: true,
    nextSelectedIds: [...currentSelectedIds, ticket.id]
  };
}

/**
 * Gera a classificação e o texto exato de acompanhamento futuro por chamado.
 */
export function classifyTicketForWeeklyPreview(
  ticket: Ticket,
  selectedPriorityIds: number[],
  currentWeekPeriod: string
): WeeklyAlignmentPreviewClassificationItem {
  if (ticket.status === 'pendente') {
    return {
      ticketId: ticket.id,
      title: ticket.title,
      currentStatus: ticket.status,
      classification: 'PENDENTE',
      futureStatusLabel: 'Pendente (Mantido sem alteração)',
      willChangeStatus: false,
      willSendFollowup: false,
      reason: ticket.isPendingExternal
        ? 'Dependência externa registrada — mantido em pendências sem penalização ou alteração automática.'
        : 'Chamado pendente — mantido na seção de pendências sem alteração de status.'
    };
  }

  if (ticket.status === 'solucionado' || ticket.status === 'fechado') {
    return {
      ticketId: ticket.id,
      title: ticket.title,
      currentStatus: ticket.status,
      classification: 'ENCERRADO',
      futureStatusLabel: ticket.status === 'solucionado' ? 'Solucionado (Mantido)' : 'Fechado (Mantido)',
      willChangeStatus: false,
      willSendFollowup: false,
      reason: 'Chamado encerrado/solucionado — histórico preservado sem alteração automática.'
    };
  }

  if (selectedPriorityIds.includes(ticket.id)) {
    return {
      ticketId: ticket.id,
      title: ticket.title,
      currentStatus: ticket.status,
      classification: 'PRIORIDADE_SEMANA',
      futureStatusLabel: 'Em Atendimento (Atribuído)',
      followupText: `Chamado marcado com prioridade para a semana corrente (${currentWeekPeriod}).`,
      willChangeStatus: true,
      willSendFollowup: true,
      reason: 'Selecionado como Prioridade da Semana (carteira de até 5 chamados).'
    };
  }

  return {
    ticketId: ticket.id,
    title: ticket.title,
    currentStatus: ticket.status,
    classification: 'TRATATIVA_PLANEJADA',
    futureStatusLabel: 'Em Atendimento (Planejado)',
    followupText: 'Chamado está em processamento.',
    willChangeStatus: true,
    willSendFollowup: true,
    reason: 'Chamado elegível não marcado entre as 5 prioridades ativas.'
  };
}

/**
 * Monta o payload completo de pré-visualização da confirmação do planejamento semanal.
 */
export function buildWeeklyPlanningPreview(
  tickets: Ticket[],
  selectedPriorityIds: number[],
  currentWeekPeriod: string
): WeeklyAlignmentPreviewResponse {
  const classifications = tickets.map(t =>
    classifyTicketForWeeklyPreview(t, selectedPriorityIds, currentWeekPeriod)
  );

  const priorityCount = classifications.filter(c => c.classification === 'PRIORIDADE_SEMANA').length;
  const plannedCount = classifications.filter(c => c.classification === 'TRATATIVA_PLANEJADA').length;
  const pendingCount = classifications.filter(c => c.classification === 'PENDENTE').length;
  const closedCount = classifications.filter(c => c.classification === 'ENCERRADO').length;

  return {
    currentWeekPeriod,
    selectedPrioritiesCount: priorityCount,
    maxPrioritiesAllowed: MAX_WEEKLY_PRIORITIES,
    classifications,
    plannedOperations: [
      {
        id: 'op-1',
        label: '1. Salvar registro completo do alinhamento semanal',
        endpoint: 'POST /api/weekly-alignment/confirm',
        affectedCount: 1
      },
      {
        id: 'op-2',
        label: '2. Salvar metas semanais para consumo na Daily',
        endpoint: 'POST /api/weekly-alignment/confirm (goals)',
        affectedCount: 1
      },
      {
        id: 'op-3',
        label: '3. Salvar carteira compartilhada de até 5 prioridades semanais',
        endpoint: 'POST /api/weekly-alignment/confirm (portfolio)',
        affectedCount: priorityCount
      },
      {
        id: 'op-4',
        label: '4. Atualizar prioridades para Em Atendimento (Atribuído)',
        endpoint: 'GLPI /Ticket (Atribuído — via backend FastAPI)',
        affectedCount: priorityCount
      },
      {
        id: 'op-5',
        label: '5. Registrar acompanhamento padrão nas prioridades selecionadas',
        endpoint: 'GLPI /TicketFollowup (Prioridade semana corrente)',
        affectedCount: priorityCount
      },
      {
        id: 'op-6',
        label: '6. Atualizar demais elegíveis para Em Atendimento (Planejado)',
        endpoint: 'GLPI /Ticket (Planejado — via backend FastAPI)',
        affectedCount: plannedCount
      },
      {
        id: 'op-7',
        label: '7. Registrar acompanhamento padrão nos chamados em tratativa planejada',
        endpoint: 'GLPI /TicketFollowup (Em processamento)',
        affectedCount: plannedCount
      },
      {
        id: 'op-8',
        label: `8. Preservar ${pendingCount} pendente(s) e ${closedCount} solucionado(s)/fechado(s) sem alteração automática`,
        endpoint: 'Regra de imutabilidade GLPI',
        affectedCount: pendingCount + closedCount
      }
    ]
  };
}

/**
 * Converte a seleção de prioridades confirmada no Alinhamento Semanal em itens da Carteira Compartilhada.
 */
export function buildPortfolioItemsFromSelection(
  tickets: Ticket[],
  selectedPriorityIds: number[],
  includedAt: string,
  includedBy: string,
  existingPortfolio: WeeklyPortfolioItem[] = []
): WeeklyPortfolioItem[] {
  const existingMap = new Map(existingPortfolio.map(item => [item.ticketId, item]));
  const selectedTickets = tickets.filter(t => selectedPriorityIds.includes(t.id));

  return selectedTickets.slice(0, MAX_WEEKLY_PRIORITIES).map(t => {
    const prev = existingMap.get(t.id);
    const isClosed = t.status === 'solucionado' || t.status === 'fechado';
    return {
      ticketId: t.id,
      title: t.title,
      currentGlpiStatus: t.status,
      targetGlpiStatus: isClosed ? 'Solucionado/Fechado (Mantido)' : 'Em Atendimento (Atribuído)',
      priorityClass: isClosed ? 'ENCERRADO' : 'PRIORIDADE_SEMANA',
      category: t.category,
      area: t.groupName,
      technicianName: t.technicianName || 'Sem técnico nominal',
      requesterName: t.requesterName || t.hospitalLocation,
      openingDate: formatIsoToShortBr(t.dateCreation),
      lastHumanActionDate: formatIsoToShortBr(t.lastHumanActionDate),
      includedAt: prev?.includedAt || includedAt,
      includedBy: prev?.includedBy || includedBy,
      completedAt: isClosed ? prev?.completedAt || includedAt : undefined,
      dailyDatesAppeared: prev?.dailyDatesAppeared || [],
      statusInPortfolio: isClosed ? 'CONCLUIDA' : 'ATIVA',
      managerNotes: prev?.managerNotes,
      isExternalPending: t.isPendingExternal
    };
  });
}

/**
 * Reconcilia a carteira compartilhada da semana com o estado atual dos chamados no GLPI:
 * - Chamados solucionados/fechados passam para histórico concluído (CONCLUIDA) e liberam vagas.
 * - Chamados que estavam CONCLUIDA/HISTORICO e voltaram a ficar abertos no GLPI são marcados como REABERTA.
 * - Calcula quantas vagas estão disponíveis até o limite de 5 prioridades ativas.
 */
export function reconcileWeeklyPortfolioWithGlpi(
  portfolioItems: WeeklyPortfolioItem[],
  glpiTickets: Ticket[],
  referenceDateBr: string
): {
  reconciledItems: WeeklyPortfolioItem[];
  activeItems: WeeklyPortfolioItem[];
  completedHistoryItems: WeeklyPortfolioItem[];
  reopenedItems: WeeklyPortfolioItem[];
  availableSlots: number;
} {
  const ticketMap = new Map(glpiTickets.map(t => [t.id, t]));

  const reconciledItems: WeeklyPortfolioItem[] = portfolioItems.map(item => {
    const live = ticketMap.get(item.ticketId);
    if (!live) return item;

    const isLiveSolvedOrClosed = live.status === 'solucionado' || live.status === 'fechado';

    // Se estava concluída/histórico mas voltou a abrir no GLPI
    if ((item.statusInPortfolio === 'CONCLUIDA' || item.statusInPortfolio === 'HISTORICO') && !isLiveSolvedOrClosed) {
      return {
        ...item,
        currentGlpiStatus: live.status,
        technicianName: live.technicianName || item.technicianName,
        lastHumanActionDate: formatIsoToShortBr(live.lastHumanActionDate),
        statusInPortfolio: 'REABERTA',
        managerNotes: item.managerNotes
          ? `${item.managerNotes} | Reaberto no GLPI em ${referenceDateBr}.`
          : `Reaberto no GLPI em ${referenceDateBr} — requer decisão gerencial.`
      };
    }

    // Se estava ativa (ou reaberta) e foi solucionada/fechada no GLPI
    if ((item.statusInPortfolio === 'ATIVA' || item.statusInPortfolio === 'REABERTA') && isLiveSolvedOrClosed) {
      return {
        ...item,
        currentGlpiStatus: live.status,
        technicianName: live.technicianName || item.technicianName,
        lastHumanActionDate: formatIsoToShortBr(live.lastHumanActionDate),
        statusInPortfolio: 'CONCLUIDA',
        completedAt: item.completedAt || formatIsoToShortBr(live.solvedAt || live.dateMod) || referenceDateBr
      };
    }

    // Caso contrário, atualiza metadados vivos sem perder histórico
    const appeared = item.dailyDatesAppeared.includes(referenceDateBr)
      ? item.dailyDatesAppeared
      : [...item.dailyDatesAppeared, referenceDateBr];

    return {
      ...item,
      currentGlpiStatus: live.status,
      technicianName: live.technicianName || item.technicianName,
      lastHumanActionDate: formatIsoToShortBr(live.lastHumanActionDate),
      dailyDatesAppeared: appeared
    };
  });

  const activeItems = reconciledItems.filter(i => i.statusInPortfolio === 'ATIVA');
  const completedHistoryItems = reconciledItems.filter(
    i => i.statusInPortfolio === 'CONCLUIDA' || i.statusInPortfolio === 'HISTORICO'
  );
  const reopenedItems = reconciledItems.filter(i => i.statusInPortfolio === 'REABERTA');
  const availableSlots = Math.max(0, MAX_WEEKLY_PRIORITIES - activeItems.length);

  return {
    reconciledItems,
    activeItems,
    completedHistoryItems,
    reopenedItems,
    availableSlots
  };
}

/**
 * Adiciona novas prioridades na Daily respeitando exatamente as vagas disponíveis (máx 5 ativas).
 */
export function addPrioritiesToPortfolioInDaily(
  portfolioItems: WeeklyPortfolioItem[],
  ticketsToAdd: Ticket[],
  dailyDate: string,
  includedBy: string
): {
  allowed: boolean;
  updatedPortfolio: WeeklyPortfolioItem[];
  addedItems: WeeklyPortfolioItem[];
  error?: string;
} {
  const currentActiveCount = portfolioItems.filter(i => i.statusInPortfolio === 'ATIVA').length;
  const availableSlots = Math.max(0, MAX_WEEKLY_PRIORITIES - currentActiveCount);

  if (ticketsToAdd.length === 0) {
    return {
      allowed: false,
      updatedPortfolio: portfolioItems,
      addedItems: [],
      error: 'Selecione ao menos um chamado elegível para preencher a vaga.'
    };
  }

  if (ticketsToAdd.length > availableSlots) {
    return {
      allowed: false,
      updatedPortfolio: portfolioItems,
      addedItems: [],
      error: `Apenas ${availableSlots} vaga(s) disponível(is) na carteira da semana (máximo ${MAX_WEEKLY_PRIORITIES} prioridades ativas).`
    };
  }

  for (const t of ticketsToAdd) {
    const elig = isTicketEligibleForPriority(t);
    if (!elig.eligible) {
      return {
        allowed: false,
        updatedPortfolio: portfolioItems,
        addedItems: [],
        error: `Chamado #${t.id} não é elegível: ${elig.reason}`
      };
    }
    const alreadyActive = portfolioItems.some(i => i.ticketId === t.id && i.statusInPortfolio === 'ATIVA');
    if (alreadyActive) {
      return {
        allowed: false,
        updatedPortfolio: portfolioItems,
        addedItems: [],
        error: `Chamado #${t.id} já está na carteira ativa da semana.`
      };
    }
  }

  const newItems: WeeklyPortfolioItem[] = ticketsToAdd.map(t => ({
    ticketId: t.id,
    title: t.title,
    currentGlpiStatus: t.status,
    targetGlpiStatus: 'Em Atendimento (Atribuído)',
    priorityClass: 'PRIORIDADE_SEMANA',
    category: t.category,
    area: t.groupName,
    technicianName: t.technicianName || 'Sem técnico nominal',
    requesterName: t.requesterName || t.hospitalLocation,
    openingDate: formatIsoToShortBr(t.dateCreation),
    lastHumanActionDate: formatIsoToShortBr(t.lastHumanActionDate),
    includedAt: dailyDate,
    includedBy,
    dailyDatesAppeared: [dailyDate],
    statusInPortfolio: 'ATIVA',
    managerNotes: `Incluído durante a Daily de ${dailyDate} para ocupação de vaga.`
  }));

  // Remove eventual entrada antiga duplicada não-ativa apenas se estiver reativando o mesmo ID
  const newIds = new Set(newItems.map(n => n.ticketId));
  const preservedHistory = portfolioItems.filter(
    i => !newIds.has(i.ticketId) || i.statusInPortfolio === 'CONCLUIDA' || i.statusInPortfolio === 'HISTORICO'
  );

  return {
    allowed: true,
    updatedPortfolio: [...preservedHistory, ...newItems],
    addedItems: newItems
  };
}

/**
 * Filtra os chamados na Tela 06 do Alinhamento Semanal aplicando os 9 filtros obrigatórios.
 * IMPORTANTE: A seleção atual de prioridades é sempre preservada em tela ou no estado,
 * nunca sendo limpa quando o usuário muda os filtros.
 */
export function filterWeeklyAlignmentTickets(
  tickets: Ticket[],
  filters: WeeklyAlignmentTicketsFilter
): Ticket[] {
  return tickets.filter(t => {
    if (filters.area && filters.area !== 'ALL' && t.groupName !== filters.area) return false;
    if (filters.status && filters.status !== 'ALL' && t.status !== filters.status) return false;
    if (filters.category && filters.category !== 'ALL' && t.category !== filters.category) return false;
    if (filters.technician && filters.technician !== 'ALL') {
      if (filters.technician === 'UNASSIGNED') {
        if (t.hasNominalTech) return false;
      } else if ((t.technicianName || '') !== filters.technician) {
        return false;
      }
    }
    if (filters.pendingOnly && t.status !== 'pendente') return false;
    if (filters.noRecentUpdate && !t.isWithoutEvolution24h) return false;

    const creationDateOnly = t.dateCreation.slice(0, 10);
    if (filters.dateFrom && creationDateOnly < filters.dateFrom) return false;
    if (filters.dateTo && creationDateOnly > filters.dateTo) return false;

    if (filters.search && filters.search.trim() !== '') {
      const q = filters.search.trim().toLowerCase();
      const matchId = String(t.id).includes(q);
      const matchTitle = t.title.toLowerCase().includes(q);
      const matchLoc = t.hospitalLocation.toLowerCase().includes(q);
      const matchTech = (t.technicianName || '').toLowerCase().includes(q);
      if (!matchId && !matchTitle && !matchLoc && !matchTech) return false;
    }

    return true;
  });
}

/**
 * Calcula dinamicamente os indicadores da Tela 02 do Alinhamento Semanal a partir dos chamados reais/simulados.
 */
export function computeWeeklyPreviousResults(
  tickets: Ticket[],
  previousPortfolio: WeeklyPortfolioItem[] = [],
  periodLabel: string
): WeeklyPreviousResultsSummary {
  const openedCount = tickets.length;
  const solvedTickets = tickets.filter(t => t.status === 'solucionado');
  const closedTickets = tickets.filter(t => t.status === 'fechado');
  const pendingTickets = tickets.filter(t => t.status === 'pendente');
  const openAtEndTickets = tickets.filter(
    t => t.status === 'novo' || t.status === 'em_atendimento' || t.status === 'planejado'
  );
  const stalled24hTickets = tickets.filter(
    t => t.isWithoutEvolution24h && t.status !== 'solucionado' && t.status !== 'fechado'
  );
  const unassignedTickets = tickets.filter(
    t => !t.hasNominalTech && t.status !== 'solucionado' && t.status !== 'fechado'
  );
  const reopenedTickets = tickets.filter(t => Boolean(t.isReopened));

  const prevCompleted = previousPortfolio.filter(
    p => p.statusInPortfolio === 'CONCLUIDA' || p.statusInPortfolio === 'HISTORICO'
  ).length;

  // Série semanal derivada por dia a partir das datas dos chamados
  const buckets = new Map<string, { opened: number; solved: number; closed: number; pending: number }>();
  const orderedDays = ['31/10', '01/11', '02/11', '03/11', '04/11', '05/11', '06/11'];
  orderedDays.forEach(d => buckets.set(d, { opened: 0, solved: 0, closed: 0, pending: 0 }));

  tickets.forEach(t => {
    const dayKey = formatIsoToDayMonth(t.dateCreation);
    const bucket = buckets.get(dayKey);
    if (bucket) {
      bucket.opened += 1;
      if (t.status === 'solucionado') bucket.solved += 1;
      if (t.status === 'fechado') bucket.closed += 1;
      if (t.status === 'pendente') bucket.pending += 1;
    }
  });

  const trendSeries = orderedDays.map(dayLabel => {
    const b = buckets.get(dayLabel)!;
    return {
      dayLabel,
      opened: b.opened,
      solved: b.solved,
      closed: b.closed,
      pending: b.pending
    };
  });

  return {
    periodLabel,
    openedCount,
    solvedCount: solvedTickets.length,
    closedCount: closedTickets.length,
    openAtEndCount: openAtEndTickets.length,
    pendingCount: pendingTickets.length,
    stalled24hCount: stalled24hTickets.length,
    unassignedCount: unassignedTickets.length,
    reopenedCount: reopenedTickets.length,
    previousWeekCompletedPrioritiesCount: prevCompleted,
    previousWeekTotalPrioritiesCount: previousPortfolio.length,
    trendSeries
  };
}

/**
 * Calcula dinamicamente os indicadores de Ontem x Hoje da Tela 02 da Daily a partir dos chamados e metas ativas.
 * Sem metas fixas como "15%".
 */
export function computeDailyYesterdayTodayIndicators(
  tickets: Ticket[],
  goals: WeeklyGoal[],
  referenceDateBr: string = '06/11/2026',
  yesterdayIsoPrefix: string = '2026-11-05'
): DailyIndicatorsResponse {
  const newYesterday = tickets.filter(t => t.dateCreation.startsWith(yesterdayIsoPrefix));
  const solvedYesterday = tickets.filter(
    t => (t.solvedAt && t.solvedAt.startsWith(yesterdayIsoPrefix)) ||
      (t.status === 'solucionado' && t.dateMod.startsWith(yesterdayIsoPrefix))
  );
  const closedYesterday = tickets.filter(
    t => (t.closedAt && t.closedAt.startsWith(yesterdayIsoPrefix)) ||
      (t.status === 'fechado' && t.dateMod.startsWith(yesterdayIsoPrefix))
  );

  const openToday = tickets.filter(
    t => t.status === 'novo' || t.status === 'em_atendimento' || t.status === 'planejado'
  );
  const pendingToday = tickets.filter(t => t.status === 'pendente');
  const stalledToday = tickets.filter(
    t => t.isWithoutEvolution24h && t.status !== 'solucionado' && t.status !== 'fechado'
  );
  const unassignedToday = tickets.filter(
    t => !t.hasNominalTech && t.status !== 'solucionado' && t.status !== 'fechado'
  );

  const netDelta = newYesterday.length - (solvedYesterday.length + closedYesterday.length);

  return {
    referenceDate: referenceDateBr,
    yesterday: {
      newCount: newYesterday.length,
      solvedCount: solvedYesterday.length,
      closedCount: closedYesterday.length,
      netDelta,
      matchingTicketIds: {
        newIds: newYesterday.map(t => t.id),
        solvedIds: solvedYesterday.map(t => t.id),
        closedIds: closedYesterday.map(t => t.id)
      }
    },
    today: {
      openCount: openToday.length,
      pendingCount: pendingToday.length,
      stalled24hCount: stalledToday.length,
      unassignedCount: unassignedToday.length,
      matchingTicketIds: {
        openIds: openToday.map(t => t.id),
        pendingIds: pendingToday.map(t => t.id),
        stalled24hIds: stalledToday.map(t => t.id),
        unassignedIds: unassignedToday.map(t => t.id)
      }
    },
    goalsProgress: goals
  };
}

/**
 * Gera os logs das 8 operações de confirmação do Alinhamento Semanal.
 */
export function buildSimulatedOperationLogs(
  preview: WeeklyAlignmentPreviewResponse
): WeeklyOperationLogItem[] {
  return preview.plannedOperations.map(op => ({
    id: op.id,
    label: op.label,
    endpoint: op.endpoint,
    status: 'SIMULADO_PENDENTE_SYNC',
    detail: `Simulado localmente (${op.affectedCount} registro(s)) — sincronização pendente com backend FastAPI/GLPI.`
  }));
}

export function formatIsoToShortBr(iso: string): string {
  if (!iso) return '—';
  // Se já estiver em formato DD/MM/AAAA
  if (/^\d{2}\/\d{2}/.test(iso)) return iso;
  const datePart = iso.slice(0, 10);
  const timePart = iso.length >= 16 ? iso.slice(11, 16) : '';
  const [y, m, d] = datePart.split('-');
  if (!y || !m || !d) return iso;
  return timePart ? `${d}/${m}/${y} ${timePart}` : `${d}/${m}/${y}`;
}

export function formatIsoToDayMonth(iso: string): string {
  if (!iso || iso.length < 10) return '';
  const [, m, d] = iso.slice(0, 10).split('-');
  return `${d}/${m}`;
}

export function getStatusLabelPt(status: TicketStatus): string {
  switch (status) {
    case 'novo': return 'Novo';
    case 'em_atendimento': return 'Em Atendimento (Atribuído)';
    case 'planejado': return 'Em Atendimento (Planejado)';
    case 'pendente': return 'Pendente';
    case 'solucionado': return 'Solucionado';
    case 'fechado': return 'Fechado';
    default: return status;
  }
}

export function getClassificationLabelPt(cls: TicketPriorityClassification): string {
  switch (cls) {
    case 'PRIORIDADE_SEMANA': return 'Prioridade da semana';
    case 'TRATATIVA_PLANEJADA': return 'Tratativa planejada';
    case 'PENDENTE': return 'Pendente (mantido)';
    case 'ENCERRADO': return 'Solucionado / Fechado';
  }
}
