/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * HEAL Ops — Modal de Drill-Down Analítico de Chamados por Indicador
 */

import React from 'react';
import { X, ExternalLink, Clock, User } from 'lucide-react';
import { Ticket } from '../../types';
import { formatIsoToShortBr, getStatusLabelPt } from '../../utils/weeklyDailyRules';

interface TicketsDrilldownModalProps {
  isOpen: boolean;
  title: string;
  subtitle?: string;
  tickets: Ticket[];
  onClose: () => void;
  onOpenTicketById?: (ticketId: number) => void;
}

export const TicketsDrilldownModal: React.FC<TicketsDrilldownModalProps> = ({
  isOpen,
  title,
  subtitle,
  tickets,
  onClose,
  onOpenTicketById
}) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[70] bg-slate-950/60 flex items-center justify-center p-4">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg max-w-4xl w-full max-h-[82vh] flex flex-col shadow-xl overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <div>
            <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">{title}</h3>
            {subtitle && (
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{subtitle}</p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-2">
          {tickets.length === 0 ? (
            <div className="text-center py-8 text-xs text-slate-500 dark:text-slate-400">
              Nenhum chamado corresponde a este indicador no conjunto atual.
            </div>
          ) : (
            tickets.map(t => (
              <div
                key={t.id}
                className="bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-md p-3 flex flex-wrap items-start justify-between gap-2"
              >
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex items-center flex-wrap gap-2 text-xs">
                    <span className="font-mono font-bold text-[#134F9F] dark:text-blue-400">
                      #{t.id}
                    </span>
                    <span className="text-slate-400">·</span>
                    <span className="font-semibold text-slate-700 dark:text-slate-300">
                      {getStatusLabelPt(t.status)}
                    </span>
                    <span className="text-slate-400">·</span>
                    <span className="text-slate-600 dark:text-slate-400">{t.groupName}</span>
                    {t.isPendingExternal && (
                      <>
                        <span className="text-slate-400">·</span>
                        <span className="text-sky-700 dark:text-sky-400 font-medium">
                          Dependência externa
                        </span>
                      </>
                    )}
                    {t.isReopened && (
                      <>
                        <span className="text-slate-400">·</span>
                        <span className="text-amber-700 dark:text-amber-400 font-medium">
                          Reaberto
                        </span>
                      </>
                    )}
                  </div>
                  <p className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                    {t.title}
                  </p>
                  <div className="flex items-center flex-wrap gap-3 text-[11px] text-slate-500 dark:text-slate-400">
                    <span className="inline-flex items-center gap-1">
                      <User className="w-3 h-3" />
                      {t.technicianName || 'Sem técnico nominal'}
                    </span>
                    <span>Setor: {t.hospitalLocation}</span>
                    <span className="inline-flex items-center gap-1 font-mono">
                      <Clock className="w-3 h-3" />
                      Últ. ação humana: {formatIsoToShortBr(t.lastHumanActionDate)}
                    </span>
                  </div>
                </div>

                {onOpenTicketById && (
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenTicketById(t.id);
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-[#134F9F] dark:text-blue-400 border border-blue-500/30 rounded hover:bg-blue-500/10 cursor-pointer shrink-0"
                  >
                    <span>Abrir Chamado</span>
                    <ExternalLink className="w-3 h-3" />
                  </button>
                )}
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};
