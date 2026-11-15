/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * HEAL Ops — Casca Reutilizável de Apresentação Guiada (1366x768)
 * Suporta temas Claro/Escuro, barra de etapas, salvamento de rascunho,
 * seletor de estados de API, histórico, exportação PDF e confirmação ao fechar.
 */

import React, { useEffect, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  X,
  Sun,
  Moon,
  Save,
  History,
  FileDown,
  AlertTriangle,
  RefreshCw,
  WifiOff,
  Loader2,
  Database,
  CheckCircle2
} from 'lucide-react';
import { ApiSimulationMode } from '../../types';
import { PresentationStepDef } from '../../utils/weeklyDailyRules';

interface MeetingPresentationShellProps {
  isOpen: boolean;
  templateBadge: string;
  meetingTitle: string;
  subtitle: string;
  steps: PresentationStepDef[];
  currentStepIndex: number;
  onSelectStep: (idx: number) => void;
  isDarkMode: boolean;
  onToggleTheme: () => void;
  apiMode: ApiSimulationMode;
  onChangeApiMode: (mode: ApiSimulationMode) => void;
  isLoadingApi?: boolean;
  apiError?: { code: string; message: string; details?: string } | null;
  onRetryApi?: () => void;
  syncPending: boolean;
  lastSavedAt?: string;
  hasUnsavedChanges?: boolean;
  onSaveDraft: () => void;
  onOpenHistory: () => void;
  onExportPdf: () => void;
  onCloseConfirmed: () => void;
  headerRightExtra?: React.ReactNode;
  children: React.ReactNode;
}

export const MeetingPresentationShell: React.FC<MeetingPresentationShellProps> = ({
  isOpen,
  templateBadge,
  meetingTitle,
  subtitle,
  steps,
  currentStepIndex,
  onSelectStep,
  isDarkMode,
  onToggleTheme,
  apiMode,
  onChangeApiMode,
  isLoadingApi = false,
  apiError = null,
  onRetryApi,
  syncPending,
  lastSavedAt,
  hasUnsavedChanges = false,
  onSaveDraft,
  onOpenHistory,
  onExportPdf,
  onCloseConfirmed,
  headerRightExtra,
  children
}) => {
  const [confirmCloseOpen, setConfirmCloseOpen] = useState(false);

  // Navegação por teclado (setas esquerda/direita) quando fora de campos editáveis
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName?.toLowerCase();
      if (tag === 'input' || tag === 'textarea' || tag === 'select' || target?.isContentEditable) {
        return;
      }
      if (e.key === 'ArrowRight' && currentStepIndex < steps.length - 1) {
        e.preventDefault();
        onSelectStep(currentStepIndex + 1);
      } else if (e.key === 'ArrowLeft' && currentStepIndex > 0) {
        e.preventDefault();
        onSelectStep(currentStepIndex - 1);
      } else if (e.key === 'Escape') {
        e.preventDefault();
        setConfirmCloseOpen(true);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, currentStepIndex, steps.length, onSelectStep]);

  if (!isOpen) return null;

  const activeStep = steps[currentStepIndex] || steps[0];

  return (
    <div className="fixed inset-0 z-50 flex flex-col justify-between bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 overflow-hidden select-none sm:select-auto">
      {/* CABEÇALHO INSTITUCIONAL DA APRESENTAÇÃO */}
      <header className="shrink-0 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 px-4 py-2.5 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-8 h-8 rounded bg-[#134F9F] text-white flex items-center justify-center font-mono text-xs font-bold shrink-0">
            TI
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
              <span className="font-mono font-bold text-[#134F9F] dark:text-blue-400">{templateBadge}</span>
              <span>·</span>
              <span className="truncate font-medium text-slate-700 dark:text-slate-300">{meetingTitle}</span>
              {syncPending && (
                <>
                  <span>·</span>
                  <span className="inline-flex items-center gap-1 text-amber-700 dark:text-amber-400 font-medium">
                    <Database className="w-3 h-3" />
                    Modo Demonstração Local (Sincronização Pendente)
                  </span>
                </>
              )}
            </div>
            <h1 className="text-sm sm:text-base font-bold text-slate-900 dark:text-slate-100 truncate">
              {activeStep?.title}
            </h1>
          </div>
        </div>

        {/* CONTROLES DE APRESENTAÇÃO E TESTE DE ESTADOS DE API */}
        <div className="flex items-center flex-wrap gap-1.5">
          {headerRightExtra}

          <div className="flex items-center gap-1 bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded px-2 py-1 text-[11px]">
            <span className="text-slate-500 dark:text-slate-400 font-medium">API:</span>
            <select
              aria-label="Estado de Simulação da API"
              value={apiMode}
              onChange={(e) => onChangeApiMode(e.target.value as ApiSimulationMode)}
              className="bg-transparent font-mono font-semibold text-slate-800 dark:text-slate-200 focus:outline-none cursor-pointer"
            >
              <option value="DEMO_SYNC_PENDING" className="bg-white dark:bg-slate-900">Demo Local (Sync Pendente)</option>
              <option value="LOADING" className="bg-white dark:bg-slate-900">Carregando (Latência)</option>
              <option value="EMPTY" className="bg-white dark:bg-slate-900">Dados Vazios</option>
              <option value="ERROR" className="bg-white dark:bg-slate-900">Erro Interno (500)</option>
              <option value="UNAVAILABLE" className="bg-white dark:bg-slate-900">Indisponível (503)</option>
              <option value="CONFLICT" className="bg-white dark:bg-slate-900">Conflito Concorrência (409)</option>
            </select>
          </div>

          <button
            type="button"
            onClick={onSaveDraft}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 cursor-pointer"
            title="Salvar rascunho da reunião"
          >
            <Save className="w-3.5 h-3.5 text-[#134F9F] dark:text-blue-400" />
            <span>Salvar Rascunho</span>
          </button>

          <button
            type="button"
            onClick={onOpenHistory}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 cursor-pointer"
            title="Consultar histórico de reuniões"
          >
            <History className="w-3.5 h-3.5" />
            <span className="hidden md:inline">Histórico</span>
          </button>

          <button
            type="button"
            onClick={onExportPdf}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 cursor-pointer"
            title="Gerar PDF institucional da reunião"
          >
            <FileDown className="w-3.5 h-3.5" />
            <span className="hidden md:inline">Gerar PDF</span>
          </button>

          <button
            type="button"
            onClick={onToggleTheme}
            className="p-1.5 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 cursor-pointer"
            title={isDarkMode ? 'Alternar para Modo Claro' : 'Alternar para Modo Escuro'}
          >
            {isDarkMode ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4" />}
          </button>

          <button
            type="button"
            onClick={() => setConfirmCloseOpen(true)}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold rounded bg-slate-900 dark:bg-slate-700 hover:bg-slate-800 text-white cursor-pointer"
            title="Encerrar apresentação"
          >
            <X className="w-3.5 h-3.5" />
            <span>Fechar</span>
          </button>
        </div>
      </header>

      {/* BARRA DE PROGRESSO POR ETAPAS */}
      <nav
        aria-label="Etapas da Reunião"
        className="shrink-0 bg-white dark:bg-slate-900/70 border-b border-slate-200 dark:border-slate-800 px-4 py-1.5 flex items-center gap-1.5 overflow-x-auto"
      >
        {steps.map((step, idx) => {
          const isCurrent = idx === currentStepIndex;
          const isPast = idx < currentStepIndex;
          return (
            <button
              key={step.id}
              type="button"
              onClick={() => onSelectStep(idx)}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded text-xs font-medium whitespace-nowrap transition-colors cursor-pointer border ${
                isCurrent
                  ? 'bg-[#134F9F] text-white border-[#134F9F] font-semibold'
                  : isPast
                  ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-500/20 hover:bg-emerald-500/15'
                  : 'bg-slate-50 dark:bg-slate-900 text-slate-600 dark:text-slate-400 border-slate-200 dark:border-slate-800 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              <span className="font-mono text-[11px] font-bold">
                {String(step.stepNumber).padStart(2, '0')}
              </span>
              <span>{step.shortTitle}</span>
              {isPast && <CheckCircle2 className="w-3 h-3 opacity-80" />}
            </button>
          );
        })}
      </nav>

      {/* BANNERS DE ESTADO DE API (ERRO / CARREGAMENTO / INDISPONIBILIDADE) */}
      {(isLoadingApi || apiError) && (
        <div className="shrink-0 px-4 pt-2">
          {isLoadingApi && (
            <div className="bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-800 rounded-md px-3 py-2 flex items-center justify-between text-xs text-blue-800 dark:text-blue-200">
              <div className="flex items-center gap-2">
                <Loader2 className="w-4 h-4 animate-spin" />
                <span className="font-semibold">Consultando camada de serviço ({subtitle})...</span>
              </div>
              <span className="font-mono text-[11px]">Estado: LOADING</span>
            </div>
          )}

          {apiError && !isLoadingApi && (
            <div className="bg-rose-50 dark:bg-rose-950/40 border border-rose-300 dark:border-rose-800 rounded-md px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-xs text-rose-800 dark:text-rose-200">
              <div className="flex items-start gap-2">
                {apiError.code === 'GLPI_BACKEND_UNAVAILABLE' ? (
                  <WifiOff className="w-4 h-4 shrink-0 mt-0.5" />
                ) : (
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                )}
                <div>
                  <span className="font-bold">[{apiError.code}] {apiError.message}</span>
                  {apiError.details && <p className="text-[11px] opacity-90">{apiError.details}</p>}
                </div>
              </div>
              {onRetryApi && (
                <button
                  type="button"
                  onClick={onRetryApi}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-rose-600 hover:bg-rose-700 text-white font-semibold cursor-pointer"
                >
                  <RefreshCw className="w-3 h-3" />
                  <span>Tentar Novamente</span>
                </button>
              )}
            </div>
          )}
        </div>
      )}

      {/* ÁREA DE CONTEÚDO DA ETAPA ATIVA (ERGONOMIA 1366x768) */}
      <main className="flex-1 min-h-0 overflow-y-auto px-4 py-3">
        <div className="max-w-[1320px] mx-auto h-full flex flex-col gap-3">
          {children}
        </div>
      </main>

      {/* RODAPÉ DE NAVEGAÇÃO ENTRE ETAPAS */}
      <footer className="shrink-0 bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800 px-4 py-2 flex items-center justify-between text-xs">
        <div className="flex items-center gap-3 text-slate-500 dark:text-slate-400">
          <span className="font-mono font-semibold text-slate-700 dark:text-slate-300">
            Etapa {currentStepIndex + 1} de {steps.length}
          </span>
          <span className="hidden sm:inline">·</span>
          <span className="hidden sm:inline">{subtitle}</span>
          {lastSavedAt && (
            <>
              <span className="hidden md:inline">·</span>
              <span className="hidden md:inline font-mono text-[11px]">
                Último rascunho local: {lastSavedAt}
              </span>
            </>
          )}
          {hasUnsavedChanges && (
            <span className="text-amber-600 dark:text-amber-400 font-semibold">
              · Alterações pendentes de salvamento
            </span>
          )}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={currentStepIndex <= 0}
            onClick={() => onSelectStep(currentStepIndex - 1)}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 font-semibold disabled:opacity-40 hover:bg-slate-100 dark:hover:bg-slate-700 cursor-pointer"
          >
            <ChevronLeft className="w-4 h-4" />
            <span>Anterior</span>
          </button>

          <button
            type="button"
            disabled={currentStepIndex >= steps.length - 1}
            onClick={() => onSelectStep(currentStepIndex + 1)}
            className="inline-flex items-center gap-1 px-3.5 py-1.5 rounded bg-[#134F9F] hover:bg-blue-800 text-white font-semibold disabled:opacity-40 cursor-pointer"
          >
            <span>Próximo</span>
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </footer>

      {/* MODAL DE CONFIRMAÇÃO ANTES DE FECHAR */}
      {confirmCloseOpen && (
        <div className="fixed inset-0 z-[60] bg-slate-950/60 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg max-w-md w-full p-4 shadow-lg space-y-3">
            <div className="flex items-start gap-2.5">
              <AlertTriangle className="w-5 h-5 text-amber-500 shrink-0 mt-0.5" />
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                  Encerrar modo apresentação?
                </h3>
                <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">
                  Você pode salvar o rascunho atual antes de sair para continuar posteriormente do mesmo ponto, ou sair mantendo o estado já salvo.
                </p>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
              <button
                type="button"
                onClick={() => setConfirmCloseOpen(false)}
                className="px-3 py-1.5 text-xs font-semibold rounded border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                Continuar na Reunião
              </button>
              <button
                type="button"
                onClick={() => {
                  onSaveDraft();
                  setConfirmCloseOpen(false);
                  onCloseConfirmed();
                }}
                className="px-3 py-1.5 text-xs font-semibold rounded bg-[#134F9F] hover:bg-blue-800 text-white cursor-pointer"
              >
                Salvar Rascunho e Sair
              </button>
              <button
                type="button"
                onClick={() => {
                  setConfirmCloseOpen(false);
                  onCloseConfirmed();
                }}
                className="px-3 py-1.5 text-xs font-semibold rounded bg-slate-200 dark:bg-slate-800 hover:bg-slate-300 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 cursor-pointer"
              >
                Sair
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
