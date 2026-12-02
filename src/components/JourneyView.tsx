import React, { useEffect, useState } from 'react';
import {
  BookOpen,
  CheckCircle2,
  Droplets,
  Flame,
  Heart,
  ShoppingCart,
  SkipForward,
  Utensils,
} from 'lucide-react';
import {
  DailyProgressRecord,
  EntitlementKey,
  JourneyDay,
  Recipe,
  UserProfile,
} from '../types/domain';
import { POWDERS_10 } from '../data/powders10';
import { NUTRIENTS_13 } from '../data/nutrients13';
import { ALL_ELIXIRS_30 } from '../data/elixirs30';
import { TRAINING_EXERCISES } from '../data/trainingModules';

interface JourneyViewProps {
  user: UserProfile;
  journeyDays: JourneyDay[];
  recipes: Recipe[];
  dailyProgress: DailyProgressRecord[];
  favoriteRecipeIds: string[];
  waterTodayMl: number;
  initialDay?: number;
  onSaveDayProgress: (payload: {
    day: number;
    completed: boolean;
    completedChecklist: string[];
    challengeCompleted: boolean;
    notes: string;
    skippedActivities: string[];
  }) => Promise<void>;
  onQuickAddWater: (ml: number) => void;
  onAddRecipesToShoppingList: (recipesToAdd: Recipe[]) => Promise<void>;
  onToggleFavorite: (recipeId: string) => Promise<void>;
  onOpenRecipeModal: (recipe: Recipe) => void;
  onOpenModuleSub: (sub: string) => void;
}

const PHASES = [
  { num: 1, label: 'Fase 1 · Origens (1-7)' },
  { num: 2, label: 'Fase 2 · Combustível (8-14)' },
  { num: 3, label: 'Fase 3 · Força (15-21)' },
  { num: 4, label: 'Fase 4 · Vitalidade (22-28)' },
  { num: 5, label: 'Fase 5 · Permanente (29-30)' },
];

export const JourneyView: React.FC<JourneyViewProps> = ({
  user,
  journeyDays,
  recipes,
  dailyProgress,
  favoriteRecipeIds,
  waterTodayMl,
  initialDay,
  onSaveDayProgress,
  onQuickAddWater,
  onAddRecipesToShoppingList,
  onToggleFavorite,
  onOpenRecipeModal,
  onOpenModuleSub,
}) => {
  const completedCount = dailyProgress.filter((d) => d.completed).length;
  const [selectedDay, setSelectedDay] = useState<number>(initialDay || Math.min(30, completedCount + 1));

  useEffect(() => {
    if (initialDay) setSelectedDay(initialDay);
  }, [initialDay]);

  const dayObj = journeyDays.find((d) => d.day === selectedDay) || journeyDays[0];
  const saved = dailyProgress.find((d) => d.day === selectedDay);

  const [checklistState, setChecklistState] = useState<string[]>(saved?.completedChecklist || []);
  const [challengeDone, setChallengeDone] = useState<boolean>(saved?.challengeCompleted || false);
  const [notes, setNotes] = useState<string>(saved?.notes || '');
  const [skipped, setSkipped] = useState<string[]>(saved?.skippedActivities || []);
  const [saving, setSaving] = useState(false);
  const [statusFeedback, setStatusFeedback] = useState('');

  useEffect(() => {
    const rec = dailyProgress.find((d) => d.day === selectedDay);
    setChecklistState(rec?.completedChecklist || []);
    setChallengeDone(rec?.challengeCompleted || false);
    setNotes(rec?.notes || '');
    setSkipped(rec?.skippedActivities || []);
    setStatusFeedback('');
  }, [selectedDay, dailyProgress]);

  const dayRecipes = [
    { label: 'Café da Manhã', recipe: recipes.find((r) => r.id === dayObj.mealIds.cafe) },
    { label: 'Almoço', recipe: recipes.find((r) => r.id === dayObj.mealIds.almoco) },
    { label: 'Lanche', recipe: recipes.find((r) => r.id === dayObj.mealIds.lanche) },
    { label: 'Jantar', recipe: recipes.find((r) => r.id === dayObj.mealIds.jantar) },
  ];

  const toggleChecklistItem = (item: string) => {
    setChecklistState((prev) => (prev.includes(item) ? prev.filter((i) => i !== item) : [...prev, item]));
  };

  const toggleSkipActivity = (activity: string) => {
    setSkipped((prev) => (prev.includes(activity) ? prev.filter((a) => a !== activity) : [...prev, activity]));
  };

  const handleCompleteDay = async (markCompleted: boolean) => {
    setSaving(true);
    setStatusFeedback('');
    try {
      await onSaveDayProgress({
        day: selectedDay,
        completed: markCompleted,
        completedChecklist: checklistState,
        challengeCompleted: challengeDone,
        notes,
        skippedActivities: skipped,
      });
      setStatusFeedback(markCompleted ? `Dia ${selectedDay} concluído e salvo.` : 'Anotações e progresso atualizados.');
    } finally {
      setSaving(false);
    }
  };

  const handleAddDayToShopping = async () => {
    const valid = dayRecipes.map((m) => m.recipe).filter((r): r is Recipe => Boolean(r));
    await onAddRecipesToShoppingList(valid);
    setStatusFeedback('Ingredientes das 4 refeições adicionados à sua Lista de Compras.');
  };

  const relatedPowder = POWDERS_10.find((p) => p.id === dayObj.relatedModules.powderId);
  const relatedNutrient = NUTRIENTS_13.find((n) => n.id === dayObj.relatedModules.nutrientId);
  const relatedElixir = ALL_ELIXIRS_30.find((e) => e.id === dayObj.relatedModules.elixirId);
  const relatedTraining = TRAINING_EXERCISES.find((t) => t.id === dayObj.relatedModules.trainingId);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-[#D6B87A]">
            Jornada Definitiva de 30 Dias · {completedCount}/30 dias concluídos
          </p>
          <h1 className="font-display text-3xl sm:text-4xl font-bold text-[#F5F5F0] mt-1">
            {dayObj.phaseName}
          </h1>
        </div>
        <button
          type="button"
          onClick={handleAddDayToShopping}
          className="min-h-[44px] inline-flex items-center gap-2 rounded-xl border border-[#465346] bg-[#253328] px-4 text-xs sm:text-sm font-semibold text-[#D6B87A] hover:border-[#D6B87A] transition-colors whitespace-nowrap shrink-0"
        >
          <ShoppingCart className="w-4 h-4" />
          Adicionar dia à Lista de Compras
        </button>
      </div>

      {/* Phase Quick Jump + 30-Day Horizontal Strip */}
      <div className="space-y-3">
        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          {PHASES.map((p) => (
            <button
              key={p.num}
              type="button"
              onClick={() => setSelectedDay(p.num === 1 ? 1 : (p.num - 1) * 7 + 1)}
              className={`px-3.5 py-2 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 min-h-[40px] transition-colors ${
                dayObj.phaseNumber === p.num
                  ? 'bg-[#D6B87A] text-[#101310]'
                  : 'border border-[#465346] bg-[#141E16] text-[#BFC5BE] hover:text-[#F5F5F0]'
              }`}
            >
              {p.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto pb-2" role="tablist" aria-label="Selecionar dia da jornada">
          {journeyDays.map((d) => {
            const isDone = dailyProgress.some((p) => p.day === d.day && p.completed);
            const active = d.day === selectedDay;
            return (
              <button
                key={d.day}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setSelectedDay(d.day)}
                className={`min-w-[46px] min-h-[46px] rounded-xl font-mono-num text-xs font-bold flex flex-col items-center justify-center shrink-0 transition-colors ${
                  active
                    ? 'bg-[#D6B87A] text-[#101310]'
                    : isDone
                    ? 'border border-[#D6B87A]/50 bg-[#253328] text-[#D6B87A]'
                    : 'border border-[#465346]/60 bg-[#141E16] text-[#BFC5BE] hover:border-[#D6B87A]/40'
                }`}
              >
                <span>D{d.day}</span>
                {isDone && !active && <span className="text-[9px]">OK</span>}
              </button>
            );
          })}
        </div>
      </div>

      {/* Main Day Hero + Content */}
      <article className="rounded-2xl border border-[#465346] bg-[#141E16] overflow-hidden">
        <div className="relative h-52 sm:h-64">
          <img
            src={dayObj.image}
            alt={dayObj.title}
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#141E16] via-[#141E16]/45 to-transparent" />
          <div className="absolute bottom-4 left-5 right-5">
            <p className="text-xs font-semibold text-[#D6B87A]">
              Dia {dayObj.day} de 30 {saved?.completed ? '· Concluído' : ''}
            </p>
            <h2 className="font-display text-3xl sm:text-4xl font-bold text-[#F5F5F0] mt-0.5">
              {dayObj.title}
            </h2>
          </div>
        </div>

        <div className="p-5 sm:p-7 space-y-6">
          <blockquote className="rounded-xl border border-[#D6B87A]/30 bg-[#253328]/70 p-4 text-sm sm:text-base italic text-[#F5F5F0]">
            "{dayObj.motivationalMessage}"
          </blockquote>

          <section className="space-y-2">
            <h3 className="flex items-center gap-2 text-base font-semibold text-[#D6B87A]">
              <BookOpen className="w-4 h-4" />
              Conteúdo educativo do dia
            </h3>
            <p className="text-sm sm:text-base text-[#BFC5BE] leading-relaxed">{dayObj.educationalContent}</p>
            <p className="text-xs text-[#BFC5BE]/75">
              Nota: As sugestões abaixo são exemplos educativos flexíveis e não constituem prescrição nutricional individualizada.
            </p>
          </section>

          {/* 4 Flexible Meals of the Day */}
          <section className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="flex items-center gap-2 text-base font-semibold text-[#F5F5F0]">
                <Utensils className="w-4 h-4 text-[#D6B87A]" />
                Sugestões flexíveis de refeições
              </h3>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {dayRecipes.map(({ label, recipe }) => {
                if (!recipe) return null;
                const isFav = favoriteRecipeIds.includes(recipe.id);
                return (
                  <div
                    key={recipe.id}
                    className="rounded-xl border border-[#465346] bg-[#101310] overflow-hidden flex flex-col justify-between"
                  >
                    <div>
                      <div className="relative h-28">
                        <img
                          src={recipe.image}
                          alt={recipe.name}
                          loading="lazy"
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                        <div className="absolute inset-0 bg-gradient-to-t from-[#101310] via-[#101310]/30 to-transparent" />
                        <span className="absolute bottom-2 left-3 text-xs font-semibold text-[#D6B87A]">
                          {label}
                        </span>
                        <div className="absolute top-2 right-2 flex items-center gap-1.5 text-xs text-[#F5F5F0]">
                          <span className="rounded-md bg-[#101310]/80 px-2 py-0.5 text-[11px] font-mono-num">
                            {recipe.prepTimeMinutes} min
                          </span>
                          <button
                            type="button"
                            aria-label={isFav ? `Remover ${recipe.name} dos favoritos` : `Favoritar ${recipe.name}`}
                            onClick={() => onToggleFavorite(recipe.id)}
                            className="min-h-[34px] min-w-[34px] flex items-center justify-center rounded-full bg-[#101310]/80 hover:bg-[#253328]"
                          >
                            <Heart className={`w-4 h-4 ${isFav ? 'fill-[#D6B87A] text-[#D6B87A]' : 'text-[#F5F5F0]'}`} />
                          </button>
                        </div>
                      </div>
                      <div className="p-4 pb-3">
                        <h4 className="text-sm sm:text-base font-semibold text-[#F5F5F0]">{recipe.name}</h4>
                        <p className="text-xs text-[#BFC5BE] mt-1.5">
                          {recipe.ingredients.map((i) => `${i.name} (${i.quantity})`).join(' · ')}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center justify-between gap-2 px-4 py-2.5 border-t border-[#465346]/40">
                      <span className="text-[11px] text-[#BFC5BE]/80">{recipe.servings}</span>
                      <button
                        type="button"
                        onClick={() => onOpenRecipeModal(recipe)}
                        className="text-xs font-semibold text-[#D6B87A] hover:underline min-h-[36px]"
                      >
                        Ver preparo e substituições
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Daily Challenge, Hydration & Connected Modules */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <section className="rounded-xl border border-[#465346] bg-[#253328] p-4 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="flex items-center gap-2 text-sm font-bold text-[#D6B87A]">
                  <Flame className="w-4 h-4" />
                  DESAFIO DO DIA
                </h3>
                <button
                  type="button"
                  onClick={() => toggleSkipActivity('desafio')}
                  className="inline-flex items-center gap-1 text-xs text-[#BFC5BE] hover:text-[#F5F5F0]"
                >
                  <SkipForward className="w-3.5 h-3.5" />
                  {skipped.includes('desafio') ? 'Pulado (sem penalização)' : 'Adaptar / Pular hoje'}
                </button>
              </div>
              <p className="text-sm text-[#F5F5F0]">{dayObj.dailyChallenge}</p>
              <label className="flex items-center gap-2.5 text-sm text-[#F5F5F0] cursor-pointer min-h-[40px]">
                <input
                  type="checkbox"
                  checked={challengeDone}
                  onChange={(e) => setChallengeDone(e.target.checked)}
                  className="h-4 w-4 accent-[#D6B87A]"
                />
                <span>Marcar desafio diário como realizado</span>
              </label>
            </section>

            <section className="rounded-xl border border-[#465346] bg-[#101310] p-4 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="flex items-center gap-2 text-sm font-bold text-[#D6B87A]">
                  <Droplets className="w-4 h-4" />
                  HIDRATAÇÃO HOJE
                </h3>
                <span className="font-mono-num text-sm font-semibold text-[#F5F5F0] tabular-nums">
                  {waterTodayMl} / {user.dailyWaterGoalMl} ml
                </span>
              </div>
              <div className="grid grid-cols-3 gap-2">
                {[200, 300, 500].map((ml) => (
                  <button
                    key={ml}
                    type="button"
                    onClick={() => onQuickAddWater(ml)}
                    className="min-h-[42px] rounded-lg border border-[#465346] bg-[#141E16] text-xs font-semibold text-[#F5F5F0] hover:border-[#D6B87A] font-mono-num tabular-nums"
                  >
                    +{ml}ml
                  </button>
                ))}
              </div>
            </section>
          </div>

          {/* Contextual Connections to Specialized Modules */}
          <section className="rounded-xl border border-[#465346]/70 bg-[#101310] p-4 space-y-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-[#D6B87A]">
              Conexões complementares para o tema de hoje (opcionais)
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
              {relatedPowder && (
                <button
                  type="button"
                  onClick={() => onOpenModuleSub('pos')}
                  className="p-3 rounded-lg border border-[#465346]/60 bg-[#141E16] text-left hover:border-[#D6B87A]"
                >
                  <p className="text-[#D6B87A] font-semibold">
                    Pó Natural · {user.entitlements.includes(EntitlementKey.POS_SELVAGENS) ? 'Liberado' : 'Módulo Adicional'}
                  </p>
                  <p className="text-[#F5F5F0] mt-0.5">{relatedPowder.name}</p>
                </button>
              )}
              {relatedNutrient && (
                <button
                  type="button"
                  onClick={() => onOpenModuleSub('vitalidade')}
                  className="p-3 rounded-lg border border-[#465346]/60 bg-[#141E16] text-left hover:border-[#D6B87A]"
                >
                  <p className="text-[#D6B87A] font-semibold">
                    Nutriente em foco · {user.entitlements.includes(EntitlementKey.VITALIDADE_MASCULINA) ? 'Plus' : 'Exclusivo Plus'}
                  </p>
                  <p className="text-[#F5F5F0] mt-0.5">{relatedNutrient.name}</p>
                </button>
              )}
              {relatedElixir && (
                <button
                  type="button"
                  onClick={() => onOpenModuleSub('elixires')}
                  className="p-3 rounded-lg border border-[#465346]/60 bg-[#141E16] text-left hover:border-[#D6B87A]"
                >
                  <p className="text-[#D6B87A] font-semibold">
                    Elixir Ancestral · {user.entitlements.includes(EntitlementKey.ELIXIRES_ANCESTRAIS) ? 'Liberado' : 'Módulo Adicional'}
                  </p>
                  <p className="text-[#F5F5F0] mt-0.5">{relatedElixir.name}</p>
                </button>
              )}
              {relatedTraining && (
                <button
                  type="button"
                  onClick={() => onOpenModuleSub('treinamento')}
                  className="p-3 rounded-lg border border-[#465346]/60 bg-[#141E16] text-left hover:border-[#D6B87A]"
                >
                  <p className="text-[#D6B87A] font-semibold">
                    Movimento sugerido · {user.entitlements.includes(EntitlementKey.TREINAMENTO_SELVAGEM) ? 'Liberado' : 'Módulo Adicional'}
                  </p>
                  <p className="text-[#F5F5F0] mt-0.5">{relatedTraining.name}</p>
                </button>
              )}
            </div>
          </section>

          {/* Checklist & Notes */}
          <section className="space-y-3">
            <h3 className="text-sm font-semibold text-[#F5F5F0]">Checklist de conclusão</h3>
            <div className="space-y-2">
              {dayObj.checklist.map((item) => (
                <label
                  key={item}
                  className="flex items-center gap-3 rounded-xl border border-[#465346]/60 bg-[#101310] px-4 py-3 text-sm text-[#F5F5F0] cursor-pointer"
                >
                  <input
                    type="checkbox"
                    checked={checklistState.includes(item)}
                    onChange={() => toggleChecklistItem(item)}
                    className="h-4 w-4 accent-[#D6B87A]"
                  />
                  <span>{item}</span>
                </label>
              ))}
            </div>

            <div>
              <label htmlFor={`notes-day-${selectedDay}`} className="block text-xs font-medium text-[#BFC5BE] mb-1.5">
                Anotações pessoais do dia (opcional)
              </label>
              <textarea
                id={`notes-day-${selectedDay}`}
                rows={3}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Como foi sua energia, substituições usadas ou adaptações de rotina..."
                className="w-full rounded-xl border border-[#465346] bg-[#101310] p-3.5 text-sm text-[#F5F5F0] placeholder-[#BFC5BE]/40 focus:border-[#D6B87A] focus:outline-none"
              />
            </div>

            {statusFeedback && (
              <p className="text-xs font-medium text-[#D6B87A]" role="status">
                {statusFeedback}
              </p>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
              <button
                type="button"
                disabled={saving}
                onClick={() => handleCompleteDay(Boolean(saved?.completed))}
                className="min-h-[44px] rounded-xl border border-[#465346] px-4 text-sm font-medium text-[#BFC5BE] hover:text-[#F5F5F0]"
              >
                Salvar rascunho
              </button>

              <button
                type="button"
                disabled={saving}
                onClick={() => handleCompleteDay(true)}
                className="min-h-[48px] inline-flex items-center gap-2 rounded-xl bg-[#D6B87A] px-6 text-sm font-bold text-[#101310] hover:bg-[#C6A568] disabled:opacity-60 transition-colors"
              >
                <CheckCircle2 className="w-4 h-4" />
                {saved?.completed ? 'Atualizar dia concluído' : 'Concluir meu dia'}
              </button>
            </div>
          </section>
        </div>
      </article>
    </div>
  );
};
