/**
 * Suíte de Testes — Alinhamento Semanal (TPL-02) e Daily Operacional (TPL-01)
 * Conectada diretamente ao código de produção:
 * - src/utils/weeklyDailyRules.ts
 * - src/services/meetingApiService.ts
 */

import {
  MOCK_CURRENT_WEEKLY_ALIGNMENT,
  MOCK_INITIAL_DAILY_SESSION,
  MOCK_PROJECTS_GMUDS_WEEKLY,
  MOCK_TICKETS
} from '../data/mockData';
import { Ticket } from '../types';
import {
  MAX_WEEKLY_PRIORITIES,
  addPrioritiesToPortfolioInDaily,
  buildDailySteps,
  buildWeeklyAlignmentSteps,
  buildWeeklyPlanningPreview,
  classifyTicketForWeeklyPreview,
  computeDailyYesterdayTodayIndicators,
  computeWeeklyPreviousResults,
  filterWeeklyAlignmentTickets,
  isTicketEligibleForPriority,
  reconcileWeeklyPortfolioWithGlpi,
  toggleWeeklyPrioritySelection
} from '../utils/weeklyDailyRules';
import { meetingApiService } from '../services/meetingApiService';

let passed = 0;
let failed = 0;

function assert(cond: boolean, msg: string) {
  if (cond) {
    console.log(`  ✓ PASS: ${msg}`);
    passed++;
  } else {
    console.error(`  ✗ FAIL: ${msg}`);
    failed++;
  }
}

async function runTests() {
  console.log('\n=== TESTES ALINHAMENTO SEMANAL & DAILY OPERACIONAL ===\n');

  // 1. Etapas condicionais
  console.log('1. TESTE: Numeração dinâmica condicional (Projetos e Desafio)');
  {
    const stepsWithoutProjects = buildWeeklyAlignmentSteps([]);
    assert(stepsWithoutProjects.length === 7, 'Alinhamento Semanal sem projetos tem 7 etapas');
    assert(stepsWithoutProjects[4].id === 'metas-prioridades' && stepsWithoutProjects[4].stepNumber === 5, 'Metas e Prioridades renumerada para Tela 05');

    const stepsWithProjects = buildWeeklyAlignmentSteps(MOCK_PROJECTS_GMUDS_WEEKLY);
    assert(stepsWithProjects.length === 8, 'Alinhamento Semanal com projetos ativos tem 8 etapas');
    assert(stepsWithProjects[4].id === 'projetos' && stepsWithProjects[4].stepNumber === 5, 'Tela 05 Projetos inserida corretamente');

    const dailyWithoutChallenge = buildDailySteps({ ...MOCK_INITIAL_DAILY_SESSION.challenge!, isActive: false });
    assert(dailyWithoutChallenge.length === 5, 'Daily sem desafio ativo tem 5 etapas');
    assert(dailyWithoutChallenge[4].id === 'encerramento' && dailyWithoutChallenge[4].stepNumber === 5, 'Encerramento renumerado para Tela 05');

    const dailyWithChallenge = buildDailySteps({ ...MOCK_INITIAL_DAILY_SESSION.challenge!, isActive: true });
    assert(dailyWithChallenge.length === 6, 'Daily com desafio ativo tem 6 etapas');
    assert(dailyWithChallenge[4].id === 'desafio' && dailyWithChallenge[4].stepNumber === 5, 'Tela 05 Desafio inserida corretamente');
  }

  // 2. Limite de 5 prioridades e bloqueio da 6ª + proteção de pendentes/encerrados
  console.log('\n2. TESTE: Limite de 5 prioridades e proteção de pendentes/encerrados');
  {
    const eligibleTickets = MOCK_TICKETS.filter(t => isTicketEligibleForPriority(t).eligible);
    assert(eligibleTickets.length >= 6, 'Base de teste possui ao menos 6 chamados elegíveis');

    let selected: number[] = [];
    for (let i = 0; i < MAX_WEEKLY_PRIORITIES; i++) {
      const res = toggleWeeklyPrioritySelection(selected, eligibleTickets[i]);
      assert(res.allowed, `Permite selecionar prioridade ${i + 1}/5 (#${eligibleTickets[i].id})`);
      selected = res.nextSelectedIds;
    }
    assert(selected.length === 5, '5 prioridades selecionadas');

    const sixth = toggleWeeklyPrioritySelection(selected, eligibleTickets[5]);
    assert(sixth.allowed === false, 'Bloqueia 6ª prioridade acima do limite de 5');
    assert(sixth.nextSelectedIds.length === 5, 'Mantém 5 selecionadas após tentativa da 6ª');

    const pendingTicket = MOCK_TICKETS.find(t => t.status === 'pendente')!;
    const pendingAttempt = toggleWeeklyPrioritySelection([], pendingTicket);
    assert(pendingAttempt.allowed === false, 'Bloqueia seleção de chamado Pendente como prioridade');

    const solvedTicket = MOCK_TICKETS.find(t => t.status === 'solucionado')!;
    const solvedAttempt = toggleWeeklyPrioritySelection([], solvedTicket);
    assert(solvedAttempt.allowed === false, 'Bloqueia seleção de chamado Solucionado como prioridade');

    const closedTicket = MOCK_TICKETS.find(t => t.status === 'fechado')!;
    const closedAttempt = toggleWeeklyPrioritySelection([], closedTicket);
    assert(closedAttempt.allowed === false, 'Bloqueia seleção de chamado Fechado como prioridade');
  }

  // 3. Classificação e textos de acompanhamento previstos
  console.log('\n3. TESTE: Classificação das 4 categorias e textos de acompanhamento');
  {
    const period = '02/11/2026 a 08/11/2026';
    const prioTicket = MOCK_TICKETS.find(t => t.id === 48219)!;
    const plannedTicket = MOCK_TICKETS.find(t => t.id === 48155)!;
    const pendingTicket = MOCK_TICKETS.find(t => t.status === 'pendente')!;
    const closedTicket = MOCK_TICKETS.find(t => t.status === 'fechado')!;

    const c1 = classifyTicketForWeeklyPreview(prioTicket, [48219], period);
    assert(c1.classification === 'PRIORIDADE_SEMANA', 'Selecionado classificado como PRIORIDADE_SEMANA');
    assert(c1.futureStatusLabel === 'Em Atendimento (Atribuído)', 'Status futuro Em Atendimento (Atribuído)');
    assert(c1.followupText === `Chamado marcado com prioridade para a semana corrente (${period}).`, 'Texto exato de acompanhamento da prioridade');

    const c2 = classifyTicketForWeeklyPreview(plannedTicket, [48219], period);
    assert(c2.classification === 'TRATATIVA_PLANEJADA', 'Não selecionado elegível classificado como TRATATIVA_PLANEJADA');
    assert(c2.futureStatusLabel === 'Em Atendimento (Planejado)', 'Status futuro Em Atendimento (Planejado)');
    assert(c2.followupText === 'Chamado está em processamento.', 'Texto exato de tratativa planejada');

    const c3 = classifyTicketForWeeklyPreview(pendingTicket, [48219], period);
    assert(c3.classification === 'PENDENTE' && !c3.willChangeStatus && !c3.willSendFollowup, 'Pendente não sofre alteração automática nem followup');

    const c4 = classifyTicketForWeeklyPreview(closedTicket, [48219], period);
    assert(c4.classification === 'ENCERRADO' && !c4.willChangeStatus && !c4.willSendFollowup, 'Fechado não sofre alteração automática nem followup');

    const preview = buildWeeklyPlanningPreview(MOCK_TICKETS, [48219], period);
    assert(preview.plannedOperations.length === 8, 'Preview gera exatamente as 8 operações planejadas');
  }

  // 4. Reconciliação na Daily, liberação de vaga, preenchimento e reabertura
  console.log('\n4. TESTE: Reconciliação da carteira semanal na Daily e reabertura');
  {
    const basePortfolio = MOCK_CURRENT_WEEKLY_ALIGNMENT.portfolioItems;
    const reconciled = reconcileWeeklyPortfolioWithGlpi(basePortfolio, MOCK_TICKETS, '06/11/2026');
    assert(reconciled.activeItems.length === 4, '4 prioridades ativas na carteira atual');
    assert(reconciled.completedHistoryItems.length === 1, '1 prioridade concluída preservada no histórico');
    assert(reconciled.availableSlots === 1, '1 vaga disponível calculada corretamente (5 - 4 = 1)');

    // Simula conclusão de #48219 no GLPI -> libera +1 vaga
    const ticketsAfterSolve: Ticket[] = MOCK_TICKETS.map(t =>
      t.id === 48219 ? { ...t, status: 'solucionado', solvedAt: '2026-11-06T09:50:00-03:00' } : t
    );
    const reconciledAfterSolve = reconcileWeeklyPortfolioWithGlpi(basePortfolio, ticketsAfterSolve, '06/11/2026');
    assert(reconciledAfterSolve.activeItems.length === 3, 'Após concluir #48219, restam 3 ativas');
    assert(reconciledAfterSolve.completedHistoryItems.length === 2, 'Histórico preservado passa a ter 2 concluídas');
    assert(reconciledAfterSolve.availableSlots === 2, 'Vagas disponíveis sobe para 2');

    // Simula reabertura de #47980 no GLPI
    const ticketsWithReopen: Ticket[] = MOCK_TICKETS.map(t =>
      t.id === 47980 ? { ...t, status: 'em_atendimento', isReopened: true } : t
    );
    const reconciledReopen = reconcileWeeklyPortfolioWithGlpi(basePortfolio, ticketsWithReopen, '06/11/2026');
    assert(reconciledReopen.reopenedItems.some(i => i.ticketId === 47980), 'Detecta chamado concluído que foi reaberto no GLPI');

    // Tentar preencher mais que as vagas disponíveis na Daily deve bloquear
    const eligibleToAdd = MOCK_TICKETS.filter(t => t.id === 48155 || t.id === 48112);
    const overLimit = addPrioritiesToPortfolioInDaily(reconciled.reconciledItems, eligibleToAdd, '06/11/2026', 'Gestor');
    assert(overLimit.allowed === false, 'Bloqueia inclusão na Daily quando excede vagas disponíveis (2 para 1 vaga)');

    const singleAdd = addPrioritiesToPortfolioInDaily(reconciled.reconciledItems, [eligibleToAdd[0]], '06/11/2026', 'Gestor');
    assert(singleAdd.allowed === true, 'Permite preencher a 1 vaga disponível com chamado elegível');
    assert(
      singleAdd.updatedPortfolio.filter(i => i.statusInPortfolio === 'ATIVA').length === 5,
      'Carteira volta a 5/5 prioridades ativas'
    );
  }

  // 5. 9 Filtros e Indicadores Dinâmicos
  console.log('\n5. TESTE: Filtros e indicadores dinâmicos sem números fixos');
  {
    const onlyPending = filterWeeklyAlignmentTickets(MOCK_TICKETS, { pendingOnly: true });
    assert(onlyPending.every(t => t.status === 'pendente') && onlyPending.length >= 2, 'Filtro somente pendentes funciona');

    const onlyNoTech = filterWeeklyAlignmentTickets(MOCK_TICKETS, { technician: 'UNASSIGNED' });
    assert(onlyNoTech.every(t => !t.hasNominalTech) && onlyNoTech.length >= 2, 'Filtro sem técnico nominal funciona');

    const weeklyRes = computeWeeklyPreviousResults(MOCK_TICKETS, [], '26/10/2026 a 01/11/2026');
    assert(weeklyRes.openedCount === MOCK_TICKETS.length, 'Total de abertos calculado dinamicamente da lista');

    const dailyInd = computeDailyYesterdayTodayIndicators(MOCK_TICKETS, MOCK_CURRENT_WEEKLY_ALIGNMENT.goals);
    assert(dailyInd.today.pendingCount === MOCK_TICKETS.filter(t => t.status === 'pendente').length, 'Pendentes hoje calculado dinamicamente');
  }

  // 6. Estados da API (Demo Sync Pending, Empty, Error 500, Unavailable 503, Conflict 409)
  console.log('\n6. TESTE: Contratos da camada de serviços e estados de API');
  {
    const okRes = await meetingApiService.getCurrentWeeklyAlignment('DEMO_SYNC_PENDING', MOCK_CURRENT_WEEKLY_ALIGNMENT);
    assert(okRes.ok && okRes.meta.syncPending === true && okRes.meta.isSimulation === true, 'Demo local sinaliza explicitamente simulação e syncPending');

    const emptyRes = await meetingApiService.getWeeklyAlignmentTickets('EMPTY', MOCK_TICKETS, {});
    assert(emptyRes.ok && emptyRes.data?.totalCount === 0, 'Estado EMPTY retorna 0 chamados');

    const errRes = await meetingApiService.confirmWeeklyAlignment(
      'ERROR',
      { session: MOCK_CURRENT_WEEKLY_ALIGNMENT, finalizeMeeting: false },
      MOCK_TICKETS,
      'Gestor'
    );
    assert(!errRes.ok && errRes.status === 500, 'Estado ERROR retorna HTTP 500 sem falso sucesso');

    const unavailRes = await meetingApiService.getDailyIndicators('UNAVAILABLE', MOCK_TICKETS, MOCK_CURRENT_WEEKLY_ALIGNMENT, '06/11/2026');
    assert(!unavailRes.ok && unavailRes.status === 503, 'Estado UNAVAILABLE retorna HTTP 503');

    const conflictRes = await meetingApiService.finalizeDaily('CONFLICT', { dailySession: MOCK_INITIAL_DAILY_SESSION });
    assert(!conflictRes.ok && conflictRes.status === 409, 'Estado CONFLICT retorna HTTP 409');
  }

  console.log('\n=============================================================');
  console.log(`RESULTADO TESTES SEMANAL & DAILY: ${passed} PASSOU | ${failed} FALHOU`);
  console.log('=============================================================\n');

  if (failed > 0) {
    process.exit(1);
  }
}

runTests();
