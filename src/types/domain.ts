export enum PlanTier {
  NONE = 'none',
  ESSENCIAL = 'essencial',
  PLUS = 'plus',
}

export enum EntitlementKey {
  WEB_APP = 'web_app',
  GUIA_DEFINITIVO = 'guia_definitivo',
  JORNADA_30_DIAS = 'jornada_30_dias',
  RECEITAS_120 = 'receitas_120',
  LISTA_COMPRAS = 'lista_compras',
  HIDRATACAO = 'hidratacao',
  POS_SELVAGENS = 'pos_selvagens',
  VITALIDADE_MASCULINA = 'vitalidade_masculina',
  ELIXIRES_ANCESTRAIS = 'elixires_ancestrais',
  TREINAMENTO_SELVAGEM = 'treinamento_selvagem',
  MENTOR_IA_PLUS = 'mentor_ia_plus',
  ANALISE_FOTOS_IA = 'analise_fotos_ia',
  RELATORIOS_SEMANAIS = 'relatorios_semanais',
}

export enum RecipeCategory {
  CAFE = 'cafe_da_manha',
  ALMOCO = 'almoco',
  LANCHE = 'lanche',
  JANTAR = 'jantar',
}

export enum ShoppingCategory {
  CARNES = 'Carnes',
  OVOS = 'Ovos',
  FRUTAS = 'Frutas',
  VERDURAS = 'Verduras',
  LEGUMES = 'Legumes',
  GRAOS = 'Grãos e cereais',
  SEMENTES = 'Sementes e castanhas',
  TEMPEROS = 'Temperos',
  OUTROS = 'Outros ingredientes',
}

export enum ReviewStatus {
  APPROVED = 'approved',
  PENDING_REVIEW = 'pending_review',
}

export enum CaktoEventType {
  PURCHASE_APPROVED = 'purchase_approved',
  PURCHASE_REFUSED = 'purchase_refused',
  REFUND = 'refund',
  REFUND_REQUESTED = 'refund_requested',
  CHARGEBACK = 'chargeback',
  DISPUTE_DEFENSE_REQUESTED = 'dispute_defense_requested',
}

export interface ProductConfig {
  id: string;
  caktoProductId: string;
  slug: 'essencial' | 'plus' | 'pos_selvagens' | 'elixires_ancestrais' | 'treinamento_selvagem';
  name: string;
  priceCents: number;
  isBasePlan: boolean;
  aiCreditsGranted: number;
  entitlements: EntitlementKey[];
  checkoutUrl: string;
  active: boolean;
}

export interface UserProfile {
  id: string;
  email: string;
  name: string;
  avatarUrl?: string;
  plan: PlanTier;
  entitlements: EntitlementKey[];
  aiCreditsTotal: number;
  aiCreditsUsed: number;
  aiCreditsRemaining: number;
  onboardingCompleted: boolean;
  objective?: string;
  mealPrepAvailability?: string;
  dailyWaterGoalMl: number;
  lgpdAiConsent: boolean;
  lgpdPhotoConsent: boolean;
  notificationsEnabled: boolean;
  isDemo?: boolean;
  isAdmin?: boolean;
  createdAt: string;
}

export interface GuideChapter {
  id: number;
  slug: string;
  title: string;
  subtitle: string;
  image: string;
  readTimeMinutes: number;
  sections: { heading: string; body: string }[];
  practicalExample: string;
  keyTakeaways: string[];
  references: string[];
  reviewStatus: ReviewStatus;
}

export interface RecipeIngredient {
  name: string;
  quantity: string;
  amountValue?: number;
  unit?: string;
  category: ShoppingCategory;
  economicSwap?: string;
}

export interface Recipe {
  id: string;
  dayNumber: number;
  category: RecipeCategory;
  name: string;
  image: string;
  prepTimeMinutes: number;
  servings: string;
  isEconomic: boolean;
  isQuick: boolean;
  isHighProtein: boolean;
  ingredients: RecipeIngredient[];
  steps: string[];
  nutritionEstimate: {
    caloriesApprox: string;
    proteinApprox: string;
    carbsApprox: string;
    fatApprox: string;
    sourceNote: string;
  };
  allergens: string[];
  economicSubstitutions: string[];
  reviewStatus: ReviewStatus;
}

export interface JourneyDay {
  day: number;
  phaseNumber: 1 | 2 | 3 | 4 | 5;
  phaseName: string;
  title: string;
  image: string;
  motivationalMessage: string;
  educationalContent: string;
  mealIds: {
    cafe: string;
    almoco: string;
    lanche: string;
    jantar: string;
  };
  dailyChallenge: string;
  checklist: string[];
  relatedModules: {
    powderId?: string;
    nutrientId?: string;
    elixirId?: string;
    trainingId?: string;
  };
  reviewStatus: ReviewStatus;
}

export interface PowderIngredient {
  id: string;
  name: string;
  origin: string;
  image: string;
  whatIsIt: string;
  nutritionalProperties: string;
  potentialBenefits: string[];
  evidenceLevel: 'Moderada' | 'Preliminar' | 'Tradicional / Em estudo';
  traditionalVsProven: string;
  culinaryUses: string[];
  compatibleRecipeIds: string[];
  hasCaffeine: boolean;
  caffeineWarning?: string;
  precautions: string[];
  contraindications: string[];
  drugInteractions: string[];
  sources: string[];
  regulatoryBuyVerified: boolean;
  affiliateProductId: string;
  reviewStatus: ReviewStatus;
}

export interface NutrientInfo {
  id: string;
  name: string;
  classification: 'Vitamina' | 'Mineral' | 'Ácido Graxo';
  image: string;
  whatIsIt: string;
  bodyFunction: string;
  nutritionalImportance: string;
  maleHealthRelation: string;
  foodSources: string[];
  mealExamples: string[];
  adequacyVsSupplementation: string;
  deficiencyInfo: string;
  excessRisks: string;
  drugInteractions: string[];
  references: string[];
  affiliateProductId: string;
  reviewStatus: ReviewStatus;
}

export interface ElixirRecipe {
  id: string;
  name: string;
  category:
    | 'Vitaminas de frutas'
    | 'Shakes nutritivos'
    | 'Bebidas sem cafeína'
    | 'Bebidas para acompanhar a rotina de treino'
    | 'Bebidas econômicas'
    | 'Bebidas rápidas';
  image: string;
  ingredients: { name: string; quantity: string }[];
  steps: string[];
  servings: string;
  prepTimeMinutes: number;
  nutritionalProfile: string;
  substitutions: string[];
  allergensAndCare: string[];
  hasCaffeine: boolean;
  caffeineNote?: string;
  linkedPowderIds?: string[];
  linkedNutrientIds?: string[];
  reviewStatus: ReviewStatus;
}

export interface TrainingExercise {
  id: string;
  name: string;
  level: 'Iniciante' | 'Intermediário';
  category:
    | 'Exercícios em casa'
    | 'Exercícios com peso corporal'
    | 'Caminhada'
    | 'Mobilidade'
    | 'Alongamentos'
    | 'Fortalecimento'
    | 'Recuperação e descanso';
  image: string;
  execution: string[];
  muscleGroups: string[];
  intensityGuidance: string;
  beginnerAdaptations: string;
  commonMistakes: string[];
  safetyNotes: string[];
  reviewStatus: ReviewStatus;
}

export interface AffiliateProduct {
  id: string;
  name: string;
  category: 'Pó Natural' | 'Vitamina' | 'Mineral' | 'Ômega 3' | 'Equipamento';
  description: string;
  image: string;
  packaging: string;
  manufacturerOrSeller: string;
  platform: string;
  affiliateUrl: string;
  alternativeUrl: string;
  active: boolean;
  requiresRegulatoryCheck: boolean;
  lastVerifiedAt: string;
  safetyNotes: string;
}

export interface AchievementDefinition {
  id: string;
  title: string;
  description: string;
  requiredDays: number;
  badgeLabel: string;
}

export interface ShoppingListItem {
  id: string;
  name: string;
  quantity: string;
  category: ShoppingCategory;
  checked: boolean;
  economicSwap?: string;
  fromRecipeId?: string;
}

export interface DailyProgressRecord {
  day: number;
  completed: boolean;
  completedChecklist: string[];
  challengeCompleted: boolean;
  notes: string;
  skippedActivities: string[];
  completedAt?: string;
}

export interface CaktoWebhookPayload {
  secret?: string;
  event: string;
  data: {
    id: string;
    status?: string;
    offer_type?: string;
    parent_order?: string;
    amount?: number;
    paymentMethod?: string;
    product?: { id?: string; name?: string };
    offer?: { id?: string; name?: string };
    customer?: { name?: string; email?: string };
  };
}
