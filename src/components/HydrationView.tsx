import React, { useState } from 'react';
import { Bell, Droplets, Plus, Trash2 } from 'lucide-react';
import { UserProfile } from '../types/domain';

interface HydrationViewProps {
  user: UserProfile;
  logsToday: { id: string; amount_ml: number; created_at: string }[];
  history: { logged_date: string; total_ml: number }[];
  onAddWater: (ml: number) => Promise<void>;
  onDeleteLog: (id: string) => Promise<void>;
  onUpdateGoal: (goalMl: number) => Promise<void>;
  onToggleNotifications: (enabled: boolean) => Promise<void>;
}

export const HydrationView: React.FC<HydrationViewProps> = ({
  user,
  logsToday,
  history,
  onAddWater,
  onDeleteLog,
  onUpdateGoal,
  onToggleNotifications,
}) => {
  const [customMl, setCustomMl] = useState('');
  const [goalInput, setGoalInput] = useState(String(user.dailyWaterGoalMl));
  const [msg, setMsg] = useState('');

  const totalToday = logsToday.reduce((acc, l) => acc + l.amount_ml, 0);
  const pct = Math.min(100, Math.round((totalToday / Math.max(1, user.dailyWaterGoalMl)) * 100));

  const handleCustomSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const val = Number(customMl);
    if (!Number.isFinite(val) || val <= 0 || val > 3000) return;
    await onAddWater(val);
    setCustomMl('');
  };

  const handleSaveGoal = async (e: React.FormEvent) => {
    e.preventDefault();
    const g = Number(goalInput);
    if (!Number.isFinite(g) || g < 800 || g > 6000) {
      setMsg('Informe uma meta pessoal razoável entre 800 ml e 6000 ml.');
      return;
    }
    await onUpdateGoal(g);
    setMsg('Meta pessoal atualizada.');
    setTimeout(() => setMsg(''), 2500);
  };

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-medium text-[#D6B87A]">Controle de Hidratação Pessoal</p>
        <h1 className="font-display text-3xl sm:text-4xl font-bold text-[#F5F5F0] mt-1">
          HIDRATAÇÃO DIÁRIA
        </h1>
        <p className="text-xs text-[#BFC5BE] mt-1 max-w-2xl">
          Ajuste sua meta pessoal conforme sua sede, clima e nível de atividade. Não há meta universal obrigatória nem recomendação de consumo excessivo de água.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <section className="lg:col-span-7 rounded-2xl border border-[#465346] bg-[#141E16] p-6 space-y-5">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs text-[#BFC5BE]">Consumido hoje</p>
              <p className="font-mono-num text-4xl font-bold text-[#D6B87A] tabular-nums mt-1">
                {totalToday} ml
              </p>
              <p className="text-xs text-[#BFC5BE] mt-0.5 font-mono-num tabular-nums">
                Meta configurada por você: {user.dailyWaterGoalMl} ml ({pct}%)
              </p>
            </div>
            <div className="h-20 w-20 rounded-full border-4 border-[#253328] flex items-center justify-center relative">
              <Droplets className="w-7 h-7 text-[#D6B87A]" />
            </div>
          </div>

          <div className="h-3 w-full rounded-full bg-[#101310] overflow-hidden border border-[#465346]/50">
            <div className="h-full bg-[#D6B87A] transition-all" style={{ width: `${pct}%` }} />
          </div>

          <div className="grid grid-cols-3 gap-3">
            {[200, 300, 500].map((ml) => (
              <button
                key={ml}
                type="button"
                onClick={() => onAddWater(ml)}
                className="min-h-[52px] rounded-xl border border-[#465346] bg-[#253328] text-sm font-bold text-[#F5F5F0] hover:border-[#D6B87A] hover:text-[#D6B87A] transition-colors font-mono-num tabular-nums"
              >
                +{ml} ml
              </button>
            ))}
          </div>

          <form onSubmit={handleCustomSubmit} className="flex gap-2.5">
            <input
              type="number"
              min={50}
              max={3000}
              value={customMl}
              onChange={(e) => setCustomMl(e.target.value)}
              placeholder="Quantidade personalizada (ml)"
              aria-label="Quantidade personalizada de água em ml"
              className="flex-1 min-h-[44px] rounded-xl border border-[#465346] bg-[#101310] px-3.5 text-sm text-[#F5F5F0]"
            />
            <button
              type="submit"
              className="min-h-[44px] inline-flex items-center gap-1.5 rounded-xl bg-[#D6B87A] px-5 text-sm font-bold text-[#101310] hover:bg-[#C6A568]"
            >
              <Plus className="w-4 h-4" />
              Registrar
            </button>
          </form>

          <div className="pt-4 border-t border-[#465346]/50 space-y-3">
            <form onSubmit={handleSaveGoal} className="flex flex-wrap items-end gap-2.5">
              <div className="flex-1 min-w-[180px]">
                <label htmlFor="water-goal" className="block text-xs text-[#BFC5BE] mb-1">
                  Ajustar meta pessoal (ml)
                </label>
                <input
                  id="water-goal"
                  type="number"
                  min={800}
                  max={6000}
                  value={goalInput}
                  onChange={(e) => setGoalInput(e.target.value)}
                  className="w-full min-h-[42px] rounded-xl border border-[#465346] bg-[#101310] px-3 text-sm text-[#F5F5F0] font-mono-num"
                />
              </div>
              <button
                type="submit"
                className="min-h-[42px] rounded-xl border border-[#465346] bg-[#253328] px-4 text-xs font-semibold text-[#D6B87A] hover:border-[#D6B87A]"
              >
                Atualizar meta
              </button>
            </form>

            <label className="flex items-center justify-between gap-3 text-sm text-[#F5F5F0] pt-1 cursor-pointer">
              <span className="inline-flex items-center gap-2 text-xs text-[#BFC5BE]">
                <Bell className="w-4 h-4 text-[#D6B87A]" />
                Lembretes opcionais de hidratação no aplicativo
              </span>
              <input
                type="checkbox"
                checked={user.notificationsEnabled}
                onChange={(e) => onToggleNotifications(e.target.checked)}
                className="h-4 w-4 accent-[#D6B87A]"
              />
            </label>
            {msg && <p className="text-xs text-[#D6B87A]">{msg}</p>}
          </div>
        </section>

        <section className="lg:col-span-5 space-y-5">
          <div className="rounded-2xl border border-[#465346] bg-[#141E16] p-5">
            <h2 className="text-sm font-bold text-[#F5F5F0] mb-3">Registros de hoje</h2>
            {logsToday.length === 0 ? (
              <p className="text-xs text-[#BFC5BE]">Nenhum registro hoje ainda.</p>
            ) : (
              <div className="divide-y divide-[#465346]/40">
                {logsToday.map((log) => (
                  <div key={log.id} className="py-2.5 flex items-center justify-between text-sm">
                    <span className="font-mono-num font-semibold text-[#D6B87A] tabular-nums">{log.amount_ml} ml</span>
                    <button
                      type="button"
                      aria-label={`Remover registro de ${log.amount_ml} ml`}
                      onClick={() => onDeleteLog(log.id)}
                      className="min-h-[32px] min-w-[32px] flex items-center justify-center text-[#BFC5BE]/60 hover:text-red-400"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="rounded-2xl border border-[#465346] bg-[#141E16] p-5">
            <h2 className="text-sm font-bold text-[#F5F5F0] mb-3">Histórico recente</h2>
            {history.length === 0 ? (
              <p className="text-xs text-[#BFC5BE]">Seu histórico aparecerá aqui conforme os registros diários.</p>
            ) : (
              <div className="divide-y divide-[#465346]/40">
                {history.map((h) => (
                  <div key={h.logged_date} className="py-2 flex items-center justify-between text-xs">
                    <span className="text-[#BFC5BE]">{h.logged_date}</span>
                    <span className="font-mono-num font-semibold text-[#F5F5F0] tabular-nums">{h.total_ml} ml</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>
      </div>
    </div>
  );
};
