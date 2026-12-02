import React from 'react';
import {
  ArrowRight,
  Award,
  BookOpen,
  Bot,
  CheckCircle2,
  Droplets,
  Flame,
  ShoppingCart,
  Utensils,
} from 'lucide-react';
import {
  AchievementDefinition,
  DailyProgressRecord,
  EntitlementKey,
  JourneyDay,
  PlanTier,
  Recipe,
  UserProfile,
} from '../types/domain';
import { ACHIEVEMENT_DEFINITIONS, calculateStreakDays } from '../lib/domainRules';
import { PWAInstallButton } from './PWAInstallButton';

export type AppRouteTab =
  | 'inicio'
  | 'jornada'
  | 'modulos'
  | 'mentor'
  | 'perfil'
  | 'guia'
  | 'receitas'
  | 'compras'
  | 'hidratacao'
  | 'admin';

interface DashboardViewProps {
  user: UserProfile;
  journeyDays: JourneyDay[];
  recipes: Recipe[];
  dailyProgress: DailyProgressRecord[];
  completedLessons: string[];
  waterTodayMl: number;
  unlockedAchievements: { achievement_id: string; unlocked_at: string }[];
  onNavigate: (tab: AppRouteTab, options?: { day?: number; moduleSub?: string }) => void;
  onQuickAddWater: (ml: number) => void;
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  user,
  journeyDays,
  recipes,
  dailyProgress,
  completedLessons,
  waterTodayMl,
  unlockedAchievements,
  onNavigate,
  onQuickAddWater,
}) => {
  const completedDayNumbers = dailyProgress.filter((d) => d.completed).map((d) => d.day);
  const completedCount = completedDayNumbers.length;
  const currentDayNum = Math.min(30, completedCount + 1);
  const currentDay = journeyDays.find((d) => d.day === currentDayNum) || journeyDays[0];
  const streak = calculateStreakDays(completedDayNumbers);
  const progressPct = Math.round((completedCount / 30) * 100);
  const guideCompleted = completedLessons.length;

  const lunchRecipe = recipes.find((r) => r.id === currentDay?.mealIds.almoco);

  const hour = new Date().getHours();
  const greeting = hour < 12 ? 'Bom dia' : hour < 18 ? 'Boa tarde' : 'Boa noite';

  const waterPct = Math.min(100, Math.round((waterTodayMl / Math.max(1, user.dailyWaterGoalMl)) * 100));

  const recentAchievements: AchievementDefinition[] = ACHIEVEMENT_DEFINITIONS.filter((def) =>
    unlockedAchievements.some((u) => u.achievement_id === def.id)
  );

  const moduleCards = [
    {
      id: 'guia',
      title: 'Guia Definitivo',
      meta: `${guideCompleted}/8 capítulos`,
      unlocked: true,
      action: () => onNavigate('guia'),
    },
    {
      id: 'pos',
      title: 'Os 10 Pós Selvagens',
      meta: 'Biblioteca natural',
      unlocked: user.entitlements.includes(EntitlementKey.POS_SELVAGENS),
      action: () => onNavigate('modulos', { moduleSub: 'pos' }),
    },
    {
      id: 'vitalidade',
      title: 'Código da Vitalidade Masculina',
      meta: '13 nutrientes · 6 aulas',
      unlocked: user.entitlements.includes(EntitlementKey.VITALIDADE_MASCULINA),
      action: () => onNavigate('modulos', { moduleSub: 'vitalidade' }),
    },
    {
      id: 'elixires',
      title: 'Elixires Ancestrais',
      meta: '30 bebidas naturais',
      unlocked: user.entitlements.includes(EntitlementKey.ELIXIRES_ANCESTRAIS),
      action: () => onNavigate('modulos', { moduleSub: 'elixires' }),
    },
    {
      id: 'treinamento',
      title: 'Treinamento Selvagem',
      meta: 'Trilha 30 dias adaptável',
      unlocked: user.entitlements.includes(EntitlementKey.TREINAMENTO_SELVAGEM),
      action: () => onNavigate('modulos', { moduleSub: 'treinamento' }),
    },
  ];

  return (
    <div className="space-y-6">
      {/* Greeting & Plan Summary */}
      <section className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-[#D6B87A]">
            {greeting} · {user.plan === PlanTier.PLUS ? 'Plano Plus' : 'Plano Essencial'} · Dia {currentDayNum} de 30
          </p>
          <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-wide text-[#F5F5F0] mt-1">
            {user.name}
          </h1>
        </div>
        <div className="flex items-center gap-3">
          <PWAInstallButton compact />
          <button
            type="button"
            onClick={() => onNavigate('jornada', { day: currentDayNum })}
            className="min-h-[44px] inline-flex items-center gap-2 rounded-xl bg-[#D6B87A] px-5 py-2.5 text-sm font-bold text-[#101310] hover:bg-[#C6A568] transition-colors whitespace-nowrap shrink-0"
          >
            Continuar minha jornada
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </section>

      {/* 30-Day Progress & Streak Strip */}
      <section className="rounded-2xl border border-[#465346] bg-[#141E16] p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-xs text-[#BFC5BE]">Progresso da Jornada de 30 Dias</p>
            <p className="font-mono-num text-2xl font-bold text-[#F5F5F0] mt-0.5 tabular-nums">
              {completedCount}/30 dias concluídos <span className="text-sm font-normal text-[#D6B87A]">({progressPct}%)</span>
            </p>
          </div>
          <div className="flex items-center gap-6 text-sm">
            <div>
              <p className="text-xs text-[#BFC5BE]">Sequência ativa</p>
              <p className="font-mono-num text-lg font-bold text-[#D6B87A] flex items-center gap-1.5 tabular-nums">
                <Flame className="w-4 h-4" />
                {streak} {streak === 1 ? 'dia' : 'dias'}
              </p>
            </div>
            <div>
              <p className="text-xs text-[#BFC5BE]">Guia Definitivo</p>
              <p className="font-mono-num text-lg font-bold text-[#F5F5F0] tabular-nums">
                {guideCompleted}/8
              </p>
            </div>
          </div>
        </div>
        <div className="mt-4 h-2.5 w-full rounded-full bg-[#101310] overflow-hidden border border-[#465346]/40">
          <div
            className="h-full rounded-full bg-[#D6B87A] transition-all duration-300"
            style={{ width: `${Math.max(4, progressPct)}%` }}
          />
        </div>
      </section>

      {/* Main Focal Card: Today's Theme & Meal + Hydration & Challenge */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <article className="lg:col-span-7 rounded-2xl border border-[#465346] bg-[#141E16] overflow-hidden flex flex-col">
          <div className="relative h-52 sm:h-60">
            <img
              src={currentDay.image}
              alt={currentDay.title}
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#141E16] via-[#141E16]/50 to-transparent" />
            <div className="absolute bottom-4 left-5 right-5">
              <p className="text-xs font-medium text-[#D6B87A]">
                {currentDay.phaseName} · Dia {currentDay.day}
              </p>
              <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#F5F5F0] mt-0.5">
                {currentDay.title}
              </h2>
            </div>
          </div>
          <div className="p-5 flex-1 flex flex-col justify-between gap-4">
            <div className="space-y-2">
              <p className="text-sm text-[#BFC5BE] leading-relaxed">{currentDay.motivationalMessage}</p>
              {lunchRecipe && (
                <p className="text-xs text-[#F5F5F0]/90 pt-1">
                  <span className="text-[#D6B87A] font-semibold">Sugestão de almoço do dia:</span> {lunchRecipe.name}
                </p>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => onNavigate('jornada', { day: currentDay.day })}
                className="min-h-[44px] inline-flex items-center gap-2 rounded-xl bg-[#D6B87A] px-5 text-sm font-bold text-[#101310] hover:bg-[#C6A568] transition-colors"
              >
                Abrir Dia {currentDay.day}
                <ArrowRight className="w-4 h-4" />
              </button>
              {guideCompleted < 8 && (
                <button
                  type="button"
                  onClick={() => onNavigate('guia')}
                  className="min-h-[44px] inline-flex items-center gap-2 rounded-xl border border-[#465346] bg-[#253328] px-4 text-sm font-medium text-[#F5F5F0] hover:border-[#D6B87A] transition-colors"
                >
                  <BookOpen className="w-4 h-4 text-[#D6B87A]" />
                  Ler Guia Definitivo
                </button>
              )}
            </div>
          </div>
        </article>

        {/* Right Column: Hydration + Daily Challenge */}
        <div className="lg:col-span-5 flex flex-col gap-5">
          <section className="rounded-2xl border border-[#465346] bg-[#253328] p-5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Droplets className="w-5 h-5 text-[#D6B87A]" />
                <h3 className="font-display text-xl font-bold text-[#F5F5F0]">HIDRATAÇÃO HOJE</h3>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('hidratacao')}
                className="text-xs font-semibold text-[#D6B87A] hover:underline min-h-[36px]"
              >
                Ajustar meta
              </button>
            </div>
            <p className="mt-2 font-mono-num text-2xl font-bold text-[#F5F5F0] tabular-nums">
              {waterTodayMl} ml <span className="text-sm font-normal text-[#BFC5BE]">/ {user.dailyWaterGoalMl} ml ({waterPct}%)</span>
            </p>
            <div className="mt-3 h-2 w-full rounded-full bg-[#101310] overflow-hidden">
              <div className="h-full bg-[#D6B87A] transition-all" style={{ width: `${waterPct}%` }} />
            </div>
            <div className="mt-4 grid grid-cols-3 gap-2">
              {[200, 300, 500].map((ml) => (
                <button
                  key={ml}
                  type="button"
                  onClick={() => onQuickAddWater(ml)}
                  className="min-h-[44px] rounded-xl border border-[#465346] bg-[#141E16] text-xs font-semibold text-[#F5F5F0] hover:border-[#D6B87A] hover:text-[#D6B87A] transition-colors font-mono-num tabular-nums"
                >
                  +{ml} ml
                </button>
              ))}
            </div>
          </section>

          <section className="rounded-2xl border border-[#465346] bg-[#141E16] p-5 flex-1 flex flex-col justify-between">
            <div>
              <div className="flex items-center gap-2 text-xs font-semibold text-[#D6B87A]">
                <CheckCircle2 className="w-4 h-4" />
                <span>DESAFIO DIÁRIO · DIA {currentDay.day}</span>
              </div>
              <p className="mt-2 text-sm text-[#F5F5F0] leading-relaxed">{currentDay.dailyChallenge}</p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('jornada', { day: currentDay.day })}
              className="mt-4 min-h-[42px] w-full rounded-xl border border-[#465346] bg-[#253328] text-xs font-semibold text-[#D6B87A] hover:border-[#D6B87A] transition-colors"
            >
              Registrar conclusão na Jornada
            </button>
          </section>
        </div>
      </div>

      {/* Quick Shortcuts Row */}
      <section className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <button
          type="button"
          onClick={() => onNavigate('guia')}
          className="min-h-[76px] rounded-2xl border border-[#465346] bg-[#141E16] p-4 text-left hover:border-[#D6B87A] transition-colors"
        >
          <BookOpen className="w-5 h-5 text-[#D6B87A]" />
          <p className="mt-2 text-sm font-semibold text-[#F5F5F0]">Guia Definitivo</p>
          <p className="text-xs text-[#BFC5BE]">8 capítulos base</p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('receitas')}
          className="min-h-[76px] rounded-2xl border border-[#465346] bg-[#141E16] p-4 text-left hover:border-[#D6B87A] transition-colors"
        >
          <Utensils className="w-5 h-5 text-[#D6B87A]" />
          <p className="mt-2 text-sm font-semibold text-[#F5F5F0]">120 Receitas</p>
          <p className="text-xs text-[#BFC5BE]">Naturais e acessíveis</p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('compras')}
          className="min-h-[76px] rounded-2xl border border-[#465346] bg-[#141E16] p-4 text-left hover:border-[#D6B87A] transition-colors"
        >
          <ShoppingCart className="w-5 h-5 text-[#D6B87A]" />
          <p className="mt-2 text-sm font-semibold text-[#F5F5F0]">Lista de Compras</p>
          <p className="text-xs text-[#BFC5BE]">Por corredor de mercado</p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('mentor')}
          className="min-h-[76px] rounded-2xl border border-[#465346] bg-[#253328] p-4 text-left hover:border-[#D6B87A] transition-colors"
        >
          <Bot className="w-5 h-5 text-[#D6B87A]" />
          <p className="mt-2 text-sm font-semibold text-[#F5F5F0]">Mentor Selvagem IA</p>
          <p className="text-xs text-[#D6B87A] font-mono-num tabular-nums">
            {user.aiCreditsRemaining} interações restantes
          </p>
        </button>
      </section>

      {/* Modules & Recent Achievements */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <section className="lg:col-span-7 rounded-2xl border border-[#465346] bg-[#141E16] p-5">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-display text-2xl font-bold text-[#F5F5F0]">MÓDULOS E TRILHA</h3>
            <button
              type="button"
              onClick={() => onNavigate('modulos')}
              className="text-xs font-semibold text-[#D6B87A] hover:underline min-h-[36px]"
            >
              Ver trilha completa
            </button>
          </div>
          <div className="divide-y divide-[#465346]/50">
            {moduleCards.map((mod) => (
              <button
                key={mod.id}
                type="button"
                onClick={mod.action}
                className="w-full min-h-[54px] py-3 flex items-center justify-between gap-4 text-left hover:bg-[#253328]/40 px-2 rounded-lg transition-colors"
              >
                <div>
                  <p className="text-sm font-semibold text-[#F5F5F0]">{mod.title}</p>
                  <p className="text-xs text-[#BFC5BE]">{mod.meta}</p>
                </div>
                <span className={`text-xs font-semibold whitespace-nowrap ${mod.unlocked ? 'text-[#D6B87A]' : 'text-[#BFC5BE]/70'}`}>
                  {mod.unlocked ? 'Acessar' : 'Disponível no Plus / Avulso'}
                </span>
              </button>
            ))}
          </div>
        </section>

        <section className="lg:col-span-5 rounded-2xl border border-[#465346] bg-[#141E16] p-5">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-display text-2xl font-bold text-[#F5F5F0]">CONQUISTAS</h3>
            <button
              type="button"
              onClick={() => onNavigate('perfil')}
              className="text-xs font-semibold text-[#D6B87A] hover:underline min-h-[36px]"
            >
              Ver todas
            </button>
          </div>
          {recentAchievements.length === 0 ? (
            <div className="py-6 text-center space-y-2">
              <Award className="w-8 h-8 text-[#D6B87A]/60 mx-auto" />
              <p className="text-sm text-[#F5F5F0]">Sua primeira medalha está logo ali</p>
              <p className="text-xs text-[#BFC5BE]">
                Conclua o Dia 1 da jornada para desbloquear <strong className="text-[#D6B87A]">Primeiro Passo</strong>.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {recentAchievements.map((ach) => (
                <div key={ach.id} className="flex items-start gap-3 rounded-xl border border-[#465346]/60 bg-[#253328] p-3.5">
                  <Award className="w-5 h-5 text-[#D6B87A] shrink-0 mt-0.5" />
                  <div>
                    <p className="text-sm font-semibold text-[#F5F5F0]">
                      {ach.title} <span className="text-xs font-normal text-[#D6B87A]">· {ach.badgeLabel}</span>
                    </p>
                    <p className="text-xs text-[#BFC5BE] mt-0.5">{ach.description}</p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
};
