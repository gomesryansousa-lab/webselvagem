import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  BookOpen,
  CheckCircle2,
  Clock,
  Coffee,
  Dumbbell,
  ExternalLink,
  FlaskConical,
  HeartPulse,
  Lock,
  ShieldAlert,
  Sparkles,
  Store,
} from 'lucide-react';
import { apiFetch } from '../lib/apiClient';
import {
  AffiliateProduct,
  ElixirRecipe,
  EntitlementKey,
  NutrientInfo,
  PlanTier,
  PowderIngredient,
  ProductConfig,
  TrainingExercise,
  UserProfile,
} from '../types/domain';
import { canPurchaseProduct } from '../lib/domainRules';
import { VitalityChapter } from '../data/nutrients13';
import { TrainingScheduleDay } from '../data/trainingModules';
import { AppRouteTab } from './DashboardView';
import { EmporioListCard } from './EmporioListCard';

export type ModuleSubView = 'hub' | 'pos' | 'vitalidade' | 'elixires' | 'treinamento' | 'emporio';

interface ModulesHubViewProps {
  user: UserProfile;
  catalog: ProductConfig[];
  initialSub?: ModuleSubView;
  completedLessons: string[];
  completedDaysCount: number;
  onNavigateTab: (tab: AppRouteTab) => void;
  onSelectRecipeId?: (recipeId: string) => void;
}

const ELIXIR_CATEGORIES: Array<'all' | ElixirRecipe['category']> = [
  'all',
  'Vitaminas de frutas',
  'Shakes nutritivos',
  'Bebidas sem cafeína',
  'Bebidas para acompanhar a rotina de treino',
  'Bebidas econômicas',
  'Bebidas rápidas',
];

const TRAINING_CATEGORIES: Array<'all' | TrainingExercise['category']> = [
  'all',
  'Exercícios em casa',
  'Exercícios com peso corporal',
  'Caminhada',
  'Mobilidade',
  'Alongamentos',
  'Fortalecimento',
  'Recuperação e descanso',
];

export const ModulesHubView: React.FC<ModulesHubViewProps> = ({
  user,
  catalog,
  initialSub = 'hub',
  completedLessons,
  completedDaysCount,
  onNavigateTab,
}) => {
  const [sub, setSub] = useState<ModuleSubView>(initialSub);
  const [loading, setLoading] = useState(false);
  const [fetchError, setFetchError] = useState('');

  // Module payloads fetched only when authorized on server
  const [powders, setPowders] = useState<PowderIngredient[]>([]);
  const [selectedPowder, setSelectedPowder] = useState<PowderIngredient | null>(null);

  const [nutrients, setNutrients] = useState<NutrientInfo[]>([]);
  const [vitalityChapters, setVitalityChapters] = useState<VitalityChapter[]>([]);
  const [selectedNutrient, setSelectedNutrient] = useState<NutrientInfo | null>(null);
  const [nutrientClassFilter, setNutrientClassFilter] = useState<'all' | NutrientInfo['classification']>('all');

  const [elixirs, setElixirs] = useState<ElixirRecipe[]>([]);
  const [elixirCat, setElixirCat] = useState<'all' | ElixirRecipe['category']>('all');
  const [onlyCaffeineFree, setOnlyCaffeineFree] = useState(false);
  const [selectedElixir, setSelectedElixir] = useState<ElixirRecipe | null>(null);

  const [exercises, setExercises] = useState<TrainingExercise[]>([]);
  const [trainingSchedule, setTrainingSchedule] = useState<TrainingScheduleDay[]>([]);
  const [trainingNotice, setTrainingNotice] = useState('');
  const [trainingLevel, setTrainingLevel] = useState<'all' | 'Iniciante' | 'Intermediário'>('all');
  const [trainingCat, setTrainingCat] = useState<'all' | TrainingExercise['category']>('all');
  const [skippedTrainingDays, setSkippedTrainingDays] = useState<number[]>([]);

  const [affiliateProducts, setAffiliateProducts] = useState<AffiliateProduct[]>([]);
  const [emporioDisclosure, setEmporioDisclosure] = useState('');

  useEffect(() => {
    setSub(initialSub);
  }, [initialSub]);

  // Fetch protected module data from backend whenever entering a module subview
  useEffect(() => {
    let active = true;
    setFetchError('');

    const loadEmporio = async () => {
      const res = await apiFetch<{ products: AffiliateProduct[]; disclosure: string }>('/api/public/emporio');
      if (active) {
        setAffiliateProducts(res.products);
        setEmporioDisclosure(res.disclosure);
      }
    };

    const load = async () => {
      if (sub === 'hub') return;
      setLoading(true);
      try {
        if (sub === 'pos' && user.entitlements.includes(EntitlementKey.POS_SELVAGENS)) {
          const [res] = await Promise.all([
            apiFetch<{ powders: PowderIngredient[] }>('/api/content/powders'),
            loadEmporio(),
          ]);
          if (active) setPowders(res.powders);
        } else if (sub === 'vitalidade' && user.entitlements.includes(EntitlementKey.VITALIDADE_MASCULINA)) {
          const [res] = await Promise.all([
            apiFetch<{ nutrients: NutrientInfo[]; chapters: VitalityChapter[] }>('/api/content/vitality'),
            loadEmporio(),
          ]);
          if (active) {
            setNutrients(res.nutrients);
            setVitalityChapters(res.chapters);
          }
        } else if (sub === 'elixires' && user.entitlements.includes(EntitlementKey.ELIXIRES_ANCESTRAIS)) {
          const res = await apiFetch<{ elixirs: ElixirRecipe[] }>('/api/content/elixires');
          if (active) setElixirs(res.elixirs);
        } else if (sub === 'treinamento' && user.entitlements.includes(EntitlementKey.TREINAMENTO_SELVAGEM)) {
          const res = await apiFetch<{
            exercises: TrainingExercise[];
            schedule: TrainingScheduleDay[];
            reviewNotice: string;
          }>('/api/content/training');
          if (active) {
            setExercises(res.exercises);
            setTrainingSchedule(res.schedule);
            setTrainingNotice(res.reviewNotice);
          }
        } else if (sub === 'emporio') {
          await loadEmporio();
        }
      } catch (err) {
        if (active) {
          setFetchError(err instanceof Error ? err.message : 'Acesso restrito a este módulo.');
        }
      } finally {
        if (active) setLoading(false);
      }
    };

    load();
    return () => {
      active = false;
    };
  }, [sub, user.entitlements]);

  const plusProduct = catalog.find((p) => p.slug === 'plus');
  const posProduct = catalog.find((p) => p.slug === 'pos_selvagens');
  const elixirProduct = catalog.find((p) => p.slug === 'elixires_ancestrais');
  const trainProduct = catalog.find((p) => p.slug === 'treinamento_selvagem');

  const formatBRL = (cents: number) => `R$ ${(cents / 100).toFixed(2).replace('.', ',')}`;

  const renderUpgradeWall = (
    title: string,
    description: string,
    bumpProduct?: ProductConfig,
    plusOnly = false
  ) => {
    const plusAllowed = plusProduct ? canPurchaseProduct('plus', user.entitlements, user.plan) : { allowed: false };
    const bumpAllowed = bumpProduct
      ? canPurchaseProduct(bumpProduct.slug, user.entitlements, user.plan)
      : { allowed: false };

    return (
      <div className="rounded-2xl border border-[#D6B87A]/40 bg-[#141E16] p-6 sm:p-8 space-y-5">
        <div className="flex items-center gap-3">
          <div className="h-12 w-12 rounded-xl bg-[#253328] border border-[#D6B87A]/40 flex items-center justify-center shrink-0">
            <Lock className="w-6 h-6 text-[#D6B87A]" />
          </div>
          <div>
            <p className="text-xs font-semibold text-[#D6B87A]">
              {plusOnly ? 'Exclusivo do Plano Plus' : 'Módulo Complementar'}
            </p>
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#F5F5F0]">{title}</h2>
          </div>
        </div>

        <p className="text-sm sm:text-base text-[#BFC5BE] leading-relaxed">{description}</p>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {!plusOnly && bumpProduct && (
            <div className="rounded-xl border border-[#465346] bg-[#101310] p-5 flex flex-col justify-between gap-4">
              <div>
                <p className="text-xs font-semibold text-[#D6B87A]">Desbloquear módulo avulso</p>
                <h3 className="text-lg font-bold text-[#F5F5F0] mt-0.5">{bumpProduct.name}</h3>
                <p className="font-mono-num text-2xl font-bold text-[#D6B87A] mt-2 tabular-nums">
                  {formatBRL(bumpProduct.priceCents)}
                </p>
              </div>
              {bumpAllowed.allowed ? (
                bumpProduct.checkoutUrl ? (
                  <a
                    href={bumpProduct.checkoutUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl border border-[#D6B87A] bg-[#253328] px-4 text-xs font-bold text-[#D6B87A] hover:bg-[#D6B87A] hover:text-[#101310] transition-colors"
                  >
                    Adquirir módulo
                    <ExternalLink className="w-4 h-4" />
                  </a>
                ) : (
                  <p className="text-xs text-[#BFC5BE]/80">
                    Checkout oficial Cakto configurável no Painel Administrativo.
                  </p>
                )
              ) : (
                <p className="text-xs text-[#D6B87A]">{bumpAllowed.reason}</p>
              )}
            </div>
          )}

          {plusProduct && (
            <div className="rounded-xl border border-[#D6B87A]/60 bg-[#253328] p-5 flex flex-col justify-between gap-4">
              <div>
                <p className="text-xs font-semibold text-[#D6B87A]">Experiência Completa</p>
                <h3 className="text-lg font-bold text-[#F5F5F0] mt-0.5">{plusProduct.name}</h3>
                <p className="font-mono-num text-2xl font-bold text-[#D6B87A] mt-2 tabular-nums">
                  {formatBRL(plusProduct.priceCents)}
                </p>
                <p className="text-xs text-[#BFC5BE] mt-1">
                  Libera todos os 4 módulos avançados, 90 interações do Mentor IA, análise de fotos e relatórios semanais.
                </p>
              </div>
              {plusAllowed.allowed ? (
                plusProduct.checkoutUrl ? (
                  <a
                    href={plusProduct.checkoutUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl bg-[#D6B87A] px-5 text-xs font-bold text-[#101310] hover:bg-[#C6A568] transition-colors"
                  >
                    Migrar para o Plano Plus
                    <ExternalLink className="w-4 h-4" />
                  </a>
                ) : (
                  <p className="text-xs text-[#F5F5F0]/80">
                    Link de upgrade Plus Cakto disponível assim que configurado pelo administrador.
                  </p>
                )
              ) : (
                <p className="text-xs text-[#D6B87A]">{plusAllowed.reason}</p>
              )}
            </div>
          )}
        </div>
      </div>
    );
  };

  if (sub === 'hub') {
    const trailSteps = [
      {
        order: 1,
        title: 'Guia Definitivo Dieta Selvagem',
        subtitle: `8 capítulos de base natural · ${completedLessons.length}/8 concluídos`,
        unlocked: true,
        action: () => onNavigateTab('guia'),
      },
      {
        order: 2,
        title: 'Jornada de 30 Dias + 120 Receitas',
        subtitle: `5 fases guiadas · ${completedDaysCount}/30 dias concluídos`,
        unlocked: true,
        action: () => onNavigateTab('jornada'),
      },
      {
        order: 3,
        title: 'Lista de Compras Inteligente & Hidratação',
        subtitle: 'Organização prática de supermercado e metas pessoais',
        unlocked: true,
        action: () => onNavigateTab('compras'),
      },
      {
        order: 4,
        title: 'Os 10 Pós Selvagens',
        subtitle: 'Maca, cacau, guaraná, beterraba, matcha e mais com nível de evidência',
        unlocked: user.entitlements.includes(EntitlementKey.POS_SELVAGENS),
        action: () => setSub('pos'),
      },
      {
        order: 5,
        title: 'Código da Vitalidade Masculina',
        subtitle: '13 nutrientes classificados e 6 capítulos educativos sem promessas irreais',
        unlocked: user.entitlements.includes(EntitlementKey.VITALIDADE_MASCULINA),
        action: () => setSub('vitalidade'),
      },
      {
        order: 6,
        title: 'Elixires Ancestrais',
        subtitle: '30 bebidas naturais divididas em 6 categorias práticas',
        unlocked: user.entitlements.includes(EntitlementKey.ELIXIRES_ANCESTRAIS),
        action: () => setSub('elixires'),
      },
      {
        order: 7,
        title: 'Treinamento Selvagem',
        subtitle: 'Rotina opcional e adaptável de 30 dias em casa ou caminhadas',
        unlocked: user.entitlements.includes(EntitlementKey.TREINAMENTO_SELVAGEM),
        action: () => setSub('treinamento'),
      },
      {
        order: 8,
        title: 'Empório Selvagem & Mentor IA',
        subtitle: 'Curadoria transparente de ingredientes + assistente educativo',
        unlocked: true,
        action: () => setSub('emporio'),
      },
    ];

    return (
      <div className="space-y-6">
        <div>
          <p className="text-xs font-medium text-[#D6B87A]">Trilha de Aprendizagem Recomendada</p>
          <h1 className="font-display text-3xl sm:text-4xl font-bold text-[#F5F5F0] mt-1">
            MÓDULOS E TRILHA SELVAGEM
          </h1>
          <p className="text-xs sm:text-sm text-[#BFC5BE] mt-1 max-w-2xl">
            Siga a ordem sugerida abaixo ou pule atividades sempre que precisar — seu ritmo é respeitado sem penalizações.
          </p>
        </div>

        {/* Guided Trail 1-8 */}
        <section className="rounded-2xl border border-[#465346] bg-[#141E16] divide-y divide-[#465346]/60">
          {trailSteps.map((step) => (
            <button
              key={step.order}
              type="button"
              onClick={step.action}
              className="w-full p-4 sm:p-5 flex items-center justify-between gap-4 text-left hover:bg-[#253328]/50 transition-colors first:rounded-t-2xl last:rounded-b-2xl"
            >
              <div className="flex items-start gap-3.5 min-w-0">
                <span
                  className={`font-mono-num h-8 w-8 rounded-lg flex items-center justify-center text-xs font-bold shrink-0 ${
                    step.unlocked
                      ? 'bg-[#253328] border border-[#D6B87A]/50 text-[#D6B87A]'
                      : 'bg-[#101310] border border-[#465346] text-[#BFC5BE]/60'
                  }`}
                >
                  {step.order}
                </span>
                <div className="min-w-0">
                  <p className="text-sm sm:text-base font-semibold text-[#F5F5F0]">{step.title}</p>
                  <p className="text-xs text-[#BFC5BE] mt-0.5">{step.subtitle}</p>
                </div>
              </div>

              <span
                className={`text-xs font-semibold whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 ${
                  step.unlocked ? 'text-[#D6B87A]' : 'text-[#BFC5BE]/70'
                }`}
              >
                {step.unlocked ? (
                  'Abrir'
                ) : (
                  <>
                    <Lock className="w-3.5 h-3.5" />
                    Ver oferta
                  </>
                )}
              </span>
            </button>
          ))}
        </section>

        {/* Direct Quick Module Grid */}
        <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          <button
            type="button"
            onClick={() => setSub('pos')}
            className="rounded-2xl border border-[#465346] bg-[#141E16] p-5 text-left hover:border-[#D6B87A] transition-colors space-y-2"
          >
            <FlaskConical className="w-5 h-5 text-[#D6B87A]" />
            <h2 className="font-display text-xl font-bold text-[#F5F5F0]">OS 10 PÓS SELVAGENS</h2>
            <p className="text-xs text-[#BFC5BE]">Níveis de evidência, alertas de cafeína e interações medicamentosas.</p>
          </button>

          <button
            type="button"
            onClick={() => setSub('vitalidade')}
            className="rounded-2xl border border-[#465346] bg-[#141E16] p-5 text-left hover:border-[#D6B87A] transition-colors space-y-2"
          >
            <HeartPulse className="w-5 h-5 text-[#D6B87A]" />
            <h2 className="font-display text-xl font-bold text-[#F5F5F0]">VITALIDADE MASCULINA</h2>
            <p className="text-xs text-[#BFC5BE]">13 nutrientes essenciais, 6 capítulos educativos e ciência responsável.</p>
          </button>

          <button
            type="button"
            onClick={() => setSub('elixires')}
            className="rounded-2xl border border-[#465346] bg-[#141E16] p-5 text-left hover:border-[#D6B87A] transition-colors space-y-2"
          >
            <Coffee className="w-5 h-5 text-[#D6B87A]" />
            <h2 className="font-display text-xl font-bold text-[#F5F5F0]">ELIXIRES ANCESTRAIS</h2>
            <p className="text-xs text-[#BFC5BE]">30 receitas de vitaminas, shakes e infusões naturais do dia a dia.</p>
          </button>

          <button
            type="button"
            onClick={() => setSub('treinamento')}
            className="rounded-2xl border border-[#465346] bg-[#141E16] p-5 text-left hover:border-[#D6B87A] transition-colors space-y-2"
          >
            <Dumbbell className="w-5 h-5 text-[#D6B87A]" />
            <h2 className="font-display text-xl font-bold text-[#F5F5F0]">TREINAMENTO SELVAGEM</h2>
            <p className="text-xs text-[#BFC5BE]">Movimentos em casa e caminhadas adaptados ao seu nível.</p>
          </button>

          <button
            type="button"
            onClick={() => setSub('emporio')}
            className="rounded-2xl border border-[#465346] bg-[#253328] p-5 text-left hover:border-[#D6B87A] transition-colors space-y-2"
          >
            <Store className="w-5 h-5 text-[#D6B87A]" />
            <h2 className="font-display text-xl font-bold text-[#F5F5F0]">EMPÓRIO SELVAGEM</h2>
            <p className="text-xs text-[#BFC5BE]">Curadoria opcional de pós, vitaminas e minerais com transparência.</p>
          </button>

          <button
            type="button"
            onClick={() => onNavigateTab('receitas')}
            className="rounded-2xl border border-[#465346] bg-[#141E16] p-5 text-left hover:border-[#D6B87A] transition-colors space-y-2"
          >
            <BookOpen className="w-5 h-5 text-[#D6B87A]" />
            <h2 className="font-display text-xl font-bold text-[#F5F5F0]">120 RECEITAS NATURAIS</h2>
            <p className="text-xs text-[#BFC5BE]">Café, almoço, lanche e jantar com substituições econômicas.</p>
          </button>
        </section>
      </div>
    );
  }

  const BackBar = ({ label }: { label: string }) => (
    <button
      type="button"
      onClick={() => {
        setSelectedPowder(null);
        setSelectedNutrient(null);
        setSelectedElixir(null);
        setSub('hub');
      }}
      className="min-h-[40px] inline-flex items-center gap-1.5 text-xs font-semibold text-[#D6B87A] hover:underline"
    >
      <ArrowLeft className="w-4 h-4" />
      Voltar para Módulos · {label}
    </button>
  );

  // ---------- 1. OS 10 PÓS SELVAGENS ----------
  if (sub === 'pos') {
    if (!user.entitlements.includes(EntitlementKey.POS_SELVAGENS)) {
      return (
        <div className="space-y-4">
          <BackBar label="Os 10 Pós Selvagens" />
          {renderUpgradeWall(
            'Os 10 Pós Selvagens',
            'Biblioteca completa sobre maca peruana, guaraná, beterraba, ginseng, cacau 100%, matcha, gengibre, semente de abóbora, proteína de soja e aveia — com nível de evidência científica, avisos de cafeína e interações medicamentosas.',
            posProduct
          )}
        </div>
      );
    }

    return (
      <div className="space-y-6">
        <BackBar label="Os 10 Pós Selvagens" />
        <div>
          <p className="text-xs font-medium text-[#D6B87A]">Módulo Especializado · Ciência & Uso Culinário</p>
          <h1 className="font-display text-3xl sm:text-4xl font-bold text-[#F5F5F0] mt-1">
            OS 10 PÓS SELVAGENS
          </h1>
        </div>

        {loading && <p className="text-sm text-[#BFC5BE]">Carregando biblioteca...</p>}
        {fetchError && <p className="text-sm text-red-400">{fetchError}</p>}

        {selectedPowder ? (
          <article className="rounded-2xl border border-[#465346] bg-[#141E16] p-6 space-y-5">
            <button
              type="button"
              onClick={() => setSelectedPowder(null)}
              className="text-xs font-semibold text-[#D6B87A] hover:underline inline-flex items-center gap-1"
            >
              <ArrowLeft className="w-3.5 h-3.5" /> Ver todos os 10 pós
            </button>

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#465346]/60 pb-4">
              <div>
                <p className="text-xs text-[#D6B87A]">
                  {selectedPowder.origin} · Evidência: {selectedPowder.evidenceLevel}
                </p>
                <h2 className="font-display text-3xl font-bold text-[#F5F5F0] mt-1">{selectedPowder.name}</h2>
              </div>
              {selectedPowder.hasCaffeine && (
                <span className="inline-flex items-center gap-1.5 text-xs font-bold text-amber-300">
                  <AlertTriangle className="w-4 h-4" /> Contém cafeína / estimulante
                </span>
              )}
            </div>

            {selectedPowder.caffeineWarning && (
              <div className="rounded-xl border border-amber-500/40 bg-amber-950/25 p-4 text-xs sm:text-sm text-amber-200">
                {selectedPowder.caffeineWarning}
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
              <div className="space-y-2">
                <h3 className="font-semibold text-[#D6B87A]">O que é e propriedades</h3>
                <p className="text-[#BFC5BE] leading-relaxed">{selectedPowder.whatIsIt}</p>
                <p className="text-[#F5F5F0]/90 text-xs">{selectedPowder.nutritionalProperties}</p>
              </div>
              <div className="space-y-2">
                <h3 className="font-semibold text-[#D6B87A]">Uso tradicional vs. evidência científica</h3>
                <p className="text-[#BFC5BE] leading-relaxed">{selectedPowder.traditionalVsProven}</p>
                <ul className="space-y-1 text-xs text-[#F5F5F0]">
                  {selectedPowder.potentialBenefits.map((b) => (
                    <li key={b}>• {b}</li>
                  ))}
                </ul>
              </div>
            </div>

            <div className="rounded-xl border border-[#465346] bg-[#101310] p-4 space-y-2">
              <h3 className="text-xs font-bold uppercase tracking-wider text-[#D6B87A]">
                Formas práticas de uso na alimentação
              </h3>
              <ul className="text-sm text-[#F5F5F0] space-y-1">
                {selectedPowder.culinaryUses.map((u) => (
                  <li key={u}>• {u}</li>
                ))}
              </ul>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
              <div className="rounded-xl border border-[#465346]/60 bg-[#101310] p-3.5 space-y-1">
                <p className="font-bold text-[#D6B87A]">Precauções</p>
                {selectedPowder.precautions.map((p) => (
                  <p key={p} className="text-[#BFC5BE]">• {p}</p>
                ))}
              </div>
              <div className="rounded-xl border border-[#465346]/60 bg-[#101310] p-3.5 space-y-1">
                <p className="font-bold text-[#D6B87A]">Contraindicações</p>
                {selectedPowder.contraindications.map((c) => (
                  <p key={c} className="text-[#BFC5BE]">• {c}</p>
                ))}
              </div>
              <div className="rounded-xl border border-[#465346]/60 bg-[#101310] p-3.5 space-y-1">
                <p className="font-bold text-[#D6B87A]">Interações medicamentosas</p>
                {selectedPowder.drugInteractions.map((d) => (
                  <p key={d} className="text-[#BFC5BE]">• {d}</p>
                ))}
              </div>
            </div>

            {(() => {
              const aff = affiliateProducts.find((a) => a.id === selectedPowder.affiliateProductId);
              return aff ? (
                <div className="pt-2 border-t border-[#465346]/60">
                  <p className="text-xs font-semibold text-[#D6B87A] mb-2">Opção de compra no Empório Selvagem</p>
                  <EmporioListCard
                    product={{ ...aff, requiresRegulatoryCheck: !selectedPowder.regulatoryBuyVerified }}
                    sourceContext="pos_selvagens"
                  />
                </div>
              ) : null;
            })()}
          </article>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {powders.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => setSelectedPowder(p)}
                className="rounded-2xl border border-[#465346] bg-[#141E16] p-5 text-left hover:border-[#D6B87A] transition-colors flex flex-col justify-between gap-3"
              >
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="text-[#D6B87A] font-medium">Evidência {p.evidenceLevel}</span>
                    {p.hasCaffeine && <span className="text-amber-300 font-semibold">Contém cafeína</span>}
                  </div>
                  <h2 className="font-display text-2xl font-bold text-[#F5F5F0]">{p.name}</h2>
                  <p className="text-xs text-[#BFC5BE] line-clamp-2">{p.whatIsIt}</p>
                </div>
                <span className="text-xs font-semibold text-[#D6B87A]">Ver ficha completa e cuidados →</span>
              </button>
            ))}
          </div>
        )}
      </div>
    );
  }

  // ---------- 2. CÓDIGO DA VITALIDADE MASCULINA ----------
  if (sub === 'vitalidade') {
    if (!user.entitlements.includes(EntitlementKey.VITALIDADE_MASCULINA)) {
      return (
        <div className="space-y-4">
          <BackBar label="Código da Vitalidade Masculina" />
          {renderUpgradeWall(
            'Código da Vitalidade Masculina',
            'Módulo exclusivo do Plano Plus com 6 capítulos sobre fisiologia hormonal masculina, sono, estresse e 13 micronutrientes classificados (vitaminas, minerais e ômega 3), priorizando comida real e alertando contra megadoses e interações.',
            undefined,
            true
          )}
        </div>
      );
    }

    const filteredNutrients = nutrients.filter(
      (n) => nutrientClassFilter === 'all' || n.classification === nutrientClassFilter
    );

    return (
      <div className="space-y-6">
        <BackBar label="Código da Vitalidade Masculina" />
        <div>
          <p className="text-xs font-medium text-[#D6B87A]">Exclusivo Plano Plus · Educação Baseada em Evidências</p>
          <h1 className="font-display text-3xl sm:text-4xl font-bold text-[#F5F5F0] mt-1">
            CÓDIGO DA VITALIDADE MASCULINA
          </h1>
          <p className="text-xs text-[#BFC5BE] mt-1 max-w-2xl">
            Conteúdo educativo sem promessas irreais de elevação hormonal. A suficiência nutricional corrige carências; megadoses sem exame trazem riscos.
          </p>
        </div>

        {/* 6 Educational Chapters */}
        <section className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {vitalityChapters.map((cap, idx) => (
            <article key={cap.id} className="rounded-2xl border border-[#465346] bg-[#141E16] p-5 space-y-2.5">
              <p className="text-xs font-semibold text-[#D6B87A]">Capítulo {idx + 1} · {cap.summary}</p>
              <h2 className="font-display text-xl font-bold text-[#F5F5F0]">{cap.title}</h2>
              {cap.paragraphs.map((p, i) => (
                <p key={i} className="text-xs sm:text-sm text-[#BFC5BE] leading-relaxed">{p}</p>
              ))}
              <p className="text-[11px] text-[#BFC5BE]/70 pt-1">Fonte: {cap.references.join(' ')}</p>
            </article>
          ))}
        </section>

        {/* 13 Classified Nutrients */}
        <section className="space-y-4 pt-2">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-display text-2xl font-bold text-[#F5F5F0]">13 NUTRIENTES ESSENCIAIS</h2>
            <div className="flex gap-2">
              {(['all', 'Vitamina', 'Mineral', 'Ácido Graxo'] as const).map((cls) => (
                <button
                  key={cls}
                  type="button"
                  onClick={() => setNutrientClassFilter(cls)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold min-h-[36px] ${
                    nutrientClassFilter === cls
                      ? 'bg-[#D6B87A] text-[#101310]'
                      : 'border border-[#465346] bg-[#141E16] text-[#BFC5BE]'
                  }`}
                >
                  {cls === 'all' ? 'Todos (13)' : cls}
                </button>
              ))}
            </div>
          </div>

          {selectedNutrient ? (
            <article className="rounded-2xl border border-[#465346] bg-[#141E16] p-6 space-y-4">
              <button
                type="button"
                onClick={() => setSelectedNutrient(null)}
                className="text-xs font-semibold text-[#D6B87A] hover:underline inline-flex items-center gap-1"
              >
                <ArrowLeft className="w-3.5 h-3.5" /> Voltar para os 13 nutrientes
              </button>
              <div>
                <p className="text-xs text-[#D6B87A]">{selectedNutrient.classification}</p>
                <h3 className="font-display text-3xl font-bold text-[#F5F5F0]">{selectedNutrient.name}</h3>
              </div>
              <p className="text-sm text-[#BFC5BE] leading-relaxed">{selectedNutrient.whatIsIt}</p>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
                <div className="rounded-xl border border-[#465346]/60 bg-[#101310] p-4 space-y-1.5">
                  <p className="font-semibold text-[#D6B87A]">Papel no organismo e saúde masculina</p>
                  <p className="text-xs text-[#BFC5BE] leading-relaxed">{selectedNutrient.bodyFunction}</p>
                  <p className="text-xs text-[#F5F5F0] leading-relaxed pt-1">{selectedNutrient.maleHealthRelation}</p>
                </div>
                <div className="rounded-xl border border-[#465346]/60 bg-[#101310] p-4 space-y-1.5">
                  <p className="font-semibold text-[#D6B87A]">Fontes alimentares econômicas</p>
                  <ul className="text-xs text-[#F5F5F0] space-y-1">
                    {selectedNutrient.foodSources.map((fs) => (
                      <li key={fs}>• {fs}</li>
                    ))}
                  </ul>
                  <p className="text-xs text-[#BFC5BE] pt-1">Exemplo: {selectedNutrient.mealExamples[0]}</p>
                </div>
              </div>
              <div className="rounded-xl border border-amber-500/35 bg-amber-950/20 p-4 space-y-1.5 text-xs">
                <p className="font-bold text-amber-200">Riscos do excesso e interações medicamentosas</p>
                <p className="text-[#F5F5F0]">{selectedNutrient.excessRisks}</p>
                <p className="text-[#BFC5BE]">Interações: {selectedNutrient.drugInteractions.join(' · ')}</p>
              </div>
            </article>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {filteredNutrients.map((nut) => (
                <button
                  key={nut.id}
                  type="button"
                  onClick={() => setSelectedNutrient(nut)}
                  className="rounded-2xl border border-[#465346] bg-[#141E16] p-5 text-left hover:border-[#D6B87A] transition-colors flex flex-col justify-between gap-3"
                >
                  <div>
                    <p className="text-[11px] font-semibold text-[#D6B87A]">{nut.classification}</p>
                    <h3 className="font-display text-xl font-bold text-[#F5F5F0] mt-0.5">{nut.name}</h3>
                    <p className="text-xs text-[#BFC5BE] mt-1.5 line-clamp-2">{nut.foodSources.slice(0, 3).join(', ')}</p>
                  </div>
                  <span className="text-xs font-semibold text-[#D6B87A]">Ver detalhes e cuidados →</span>
                </button>
              ))}
            </div>
          )}
        </section>
      </div>
    );
  }

  // ---------- 3. ELIXIRES ANCESTRAIS ----------
  if (sub === 'elixires') {
    if (!user.entitlements.includes(EntitlementKey.ELIXIRES_ANCESTRAIS)) {
      return (
        <div className="space-y-4">
          <BackBar label="Elixires Ancestrais" />
          {renderUpgradeWall(
            'Elixires Ancestrais',
            '30 receitas exclusivas de bebidas naturais, vitaminas de frutas, shakes econômicos, infusões sem cafeína e opções pré-treino práticas em 6 categorias.',
            elixirProduct
          )}
        </div>
      );
    }

    const visibleElixirs = elixirs.filter((e) => {
      if (elixirCat !== 'all' && e.category !== elixirCat) return false;
      if (onlyCaffeineFree && e.hasCaffeine) return false;
      return true;
    });

    return (
      <div className="space-y-6">
        <BackBar label="Elixires Ancestrais" />
        <div>
          <p className="text-xs font-medium text-[#D6B87A]">30 Bebidas Naturais · 6 Categorias</p>
          <h1 className="font-display text-3xl sm:text-4xl font-bold text-[#F5F5F0] mt-1">
            ELIXIRES ANCESTRAIS
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {ELIXIR_CATEGORIES.map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => setElixirCat(c)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold min-h-[36px] ${
                elixirCat === c
                  ? 'bg-[#D6B87A] text-[#101310]'
                  : 'border border-[#465346] bg-[#141E16] text-[#BFC5BE]'
              }`}
            >
              {c === 'all' ? 'Todos (30)' : c}
            </button>
          ))}
          <button
            type="button"
            onClick={() => setOnlyCaffeineFree((v) => !v)}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold min-h-[36px] ${
              onlyCaffeineFree
                ? 'border border-[#D6B87A] bg-[#253328] text-[#D6B87A]'
                : 'border border-[#465346] bg-[#101310] text-[#BFC5BE]'
            }`}
          >
            Somente sem cafeína
          </button>
        </div>

        {selectedElixir ? (
          <article className="rounded-2xl border border-[#465346] bg-[#141E16] p-6 space-y-4">
            <button
              type="button"
              onClick={() => setSelectedElixir(null)}
              className="text-xs font-semibold text-[#D6B87A] hover:underline inline-flex items-center gap-1"
            >
              <ArrowLeft className="w-3.5 h-3.5" /> Ver todos os elixires
            </button>
            <div>
              <p className="text-xs text-[#D6B87A]">
                {selectedElixir.category} · {selectedElixir.prepTimeMinutes} min · {selectedElixir.servings}
              </p>
              <h2 className="font-display text-3xl font-bold text-[#F5F5F0] mt-1">{selectedElixir.name}</h2>
            </div>
            {selectedElixir.hasCaffeine && (
              <div className="rounded-xl border border-amber-500/40 bg-amber-950/25 p-3 text-xs text-amber-200">
                {selectedElixir.caffeineNote || 'Contém cafeína natural. Prefira consumir pela manhã.'}
              </div>
            )}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
              <div className="rounded-xl border border-[#465346]/60 bg-[#101310] p-4 space-y-2">
                <h3 className="text-xs font-bold uppercase text-[#D6B87A]">Ingredientes</h3>
                {selectedElixir.ingredients.map((i) => (
                  <p key={i.name} className="text-xs text-[#F5F5F0] flex justify-between">
                    <span>{i.name}</span>
                    <span className="font-mono-num text-[#D6B87A]">{i.quantity}</span>
                  </p>
                ))}
              </div>
              <div className="rounded-xl border border-[#465346]/60 bg-[#101310] p-4 space-y-2">
                <h3 className="text-xs font-bold uppercase text-[#D6B87A]">Modo de preparo</h3>
                {selectedElixir.steps.map((s, idx) => (
                  <p key={idx} className="text-xs text-[#BFC5BE]">{idx + 1}. {s}</p>
                ))}
              </div>
            </div>
            <p className="text-xs text-[#BFC5BE]">Perfil nutricional: {selectedElixir.nutritionalProfile}</p>
            <p className="text-xs text-[#BFC5BE]/80">Cuidados e alergênicos: {selectedElixir.allergensAndCare.join(' ')}</p>
          </article>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {visibleElixirs.map((elx) => (
              <button
                key={elx.id}
                type="button"
                onClick={() => setSelectedElixir(elx)}
                className="rounded-2xl border border-[#465346] bg-[#141E16] p-4 text-left hover:border-[#D6B87A] transition-colors flex flex-col justify-between gap-2.5"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 text-[11px] text-[#D6B87A]">
                    <span>{elx.category}</span>
                    <span className="inline-flex items-center gap-1"><Clock className="w-3 h-3" /> {elx.prepTimeMinutes}m</span>
                  </div>
                  <h2 className="text-base font-bold text-[#F5F5F0] mt-1">{elx.name}</h2>
                  <p className="text-xs text-[#BFC5BE] mt-1 line-clamp-2">{elx.nutritionalProfile}</p>
                </div>
                <span className="text-[11px] font-semibold text-[#D6B87A]">
                  {elx.hasCaffeine ? 'Contém cafeína · Ver receita' : 'Sem cafeína · Ver receita'}
                </span>
              </button>
            ))}
          </div>
        )}
      </div>
    );
  }

  // ---------- 4. TREINAMENTO SELVAGEM ----------
  if (sub === 'treinamento') {
    if (!user.entitlements.includes(EntitlementKey.TREINAMENTO_SELVAGEM)) {
      return (
        <div className="space-y-4">
          <BackBar label="Treinamento Selvagem" />
          {renderUpgradeWall(
            'Treinamento Selvagem',
            'Exercícios funcionais em casa com peso corporal, caminhadas, mobilidade, alongamentos e rotina adaptável de 30 dias com opção de pausar ou adaptar dias sem penalização.',
            trainProduct
          )}
        </div>
      );
    }

    const filteredExercises = exercises.filter((ex) => {
      if (trainingLevel !== 'all' && ex.level !== trainingLevel) return false;
      if (trainingCat !== 'all' && ex.category !== trainingCat) return false;
      return true;
    });

    return (
      <div className="space-y-6">
        <BackBar label="Treinamento Selvagem" />
        <div>
          <p className="text-xs font-medium text-[#D6B87A]">Movimento Adaptável e Opcional</p>
          <h1 className="font-display text-3xl sm:text-4xl font-bold text-[#F5F5F0] mt-1">
            TREINAMENTO SELVAGEM
          </h1>
        </div>

        <div className="rounded-xl border border-amber-500/40 bg-amber-950/20 p-4 flex items-start gap-3 text-xs sm:text-sm text-amber-100">
          <ShieldAlert className="w-5 h-5 text-amber-300 shrink-0 mt-0.5" />
          <p>
            {trainingNotice ||
              'Conteúdo educativo marcado como pendente de revisão presencial por profissional de educação física. Respeite seus limites e interrompa em caso de dor.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {(['all', 'Iniciante', 'Intermediário'] as const).map((lvl) => (
            <button
              key={lvl}
              type="button"
              onClick={() => setTrainingLevel(lvl)}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold min-h-[36px] ${
                trainingLevel === lvl ? 'bg-[#D6B87A] text-[#101310]' : 'border border-[#465346] bg-[#141E16] text-[#BFC5BE]'
              }`}
            >
              {lvl === 'all' ? 'Todos os níveis' : lvl}
            </button>
          ))}
          <select
            value={trainingCat}
            onChange={(e) => setTrainingCat(e.target.value as 'all' | TrainingExercise['category'])}
            aria-label="Filtrar categoria de treino"
            className="min-h-[36px] rounded-lg border border-[#465346] bg-[#141E16] px-3 text-xs text-[#F5F5F0]"
          >
            {TRAINING_CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c === 'all' ? 'Todas as categorias' : c}
              </option>
            ))}
          </select>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filteredExercises.map((ex) => (
            <article key={ex.id} className="rounded-2xl border border-[#465346] bg-[#141E16] p-5 space-y-3">
              <div className="flex items-center justify-between gap-2 text-xs text-[#D6B87A]">
                <span>{ex.category} · {ex.level}</span>
                <span>Pendente de revisão profissional</span>
              </div>
              <h2 className="font-display text-2xl font-bold text-[#F5F5F0]">{ex.name}</h2>
              <p className="text-xs text-[#BFC5BE]">Músculos: {ex.muscleGroups.join(', ')}</p>
              <div className="space-y-1 text-xs text-[#F5F5F0]">
                {ex.execution.map((step, i) => (
                  <p key={i}>{i + 1}. {step}</p>
                ))}
              </div>
              <div className="rounded-xl border border-[#465346]/60 bg-[#101310] p-3 text-xs space-y-1">
                <p className="text-[#D6B87A] font-semibold">Intensidade: {ex.intensityGuidance}</p>
                <p className="text-[#BFC5BE]">Adaptação iniciante: {ex.beginnerAdaptations}</p>
                <p className="text-[#BFC5BE]/85">Segurança: {ex.safetyNotes.join(' ')}</p>
              </div>
            </article>
          ))}
        </div>

        {/* Optional 30-day schedule */}
        <section className="rounded-2xl border border-[#465346] bg-[#141E16] p-5 space-y-3">
          <h2 className="font-display text-2xl font-bold text-[#F5F5F0]">SUGESTÃO OPCIONAL DE 30 DIAS</h2>
          <p className="text-xs text-[#BFC5BE]">Você pode adaptar ou pular qualquer dia sem nenhuma penalização.</p>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {trainingSchedule.slice(0, 12).map((d) => {
              const isSkipped = skippedTrainingDays.includes(d.day);
              return (
                <div key={d.day} className="rounded-xl border border-[#465346]/60 bg-[#101310] p-3.5 space-y-2 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="font-mono-num font-bold text-[#D6B87A]">Dia {d.day}</span>
                    <button
                      type="button"
                      onClick={() =>
                        setSkippedTrainingDays((prev) =>
                          prev.includes(d.day) ? prev.filter((x) => x !== d.day) : [...prev, d.day]
                        )
                      }
                      className="text-[11px] text-[#BFC5BE] hover:text-[#D6B87A]"
                    >
                      {isSkipped ? 'Adaptado / Pulado' : 'Adaptar dia'}
                    </button>
                  </div>
                  <p className={`font-semibold ${isSkipped ? 'line-through text-[#BFC5BE]/50' : 'text-[#F5F5F0]'}`}>
                    {d.focus}
                  </p>
                </div>
              );
            })}
          </div>
        </section>
      </div>
    );
  }

  // ---------- 5. EMPÓRIO SELVAGEM ----------
  return (
    <div className="space-y-6">
      <BackBar label="Empório Selvagem" />
      <div>
        <p className="text-xs font-medium text-[#D6B87A]">Curadoria Opcional e Transparente</p>
        <h1 className="font-display text-3xl sm:text-4xl font-bold text-[#F5F5F0] mt-1">
          EMPÓRIO SELVAGEM
        </h1>
        {emporioDisclosure && (
          <p className="mt-2 rounded-xl border border-[#465346] bg-[#141E16] p-3.5 text-xs text-[#BFC5BE] leading-relaxed">
            {emporioDisclosure}
          </p>
        )}
      </div>

      {loading ? (
        <p className="text-sm text-[#BFC5BE]">Carregando catálogo...</p>
      ) : (
        <div className="rounded-2xl border border-[#465346] bg-[#141E16] px-5 sm:px-6">
          {affiliateProducts.map((product) => (
            <EmporioListCard key={product.id} product={product} sourceContext="emporio_modulo" />
          ))}
        </div>
      )}
    </div>
  );
};
