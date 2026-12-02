import {
  AchievementDefinition,
  CaktoEventType,
  CaktoWebhookPayload,
  EntitlementKey,
  PlanTier,
  ProductConfig,
  Recipe,
  ShoppingCategory,
  ShoppingListItem,
} from '../types/domain';

function readEnv(key: string): string | undefined {
  return typeof process !== 'undefined' && process.env ? process.env[key] : undefined;
}

export const ESSENCIAL_ENTITLEMENTS: EntitlementKey[] = [
  EntitlementKey.WEB_APP,
  EntitlementKey.GUIA_DEFINITIVO,
  EntitlementKey.JORNADA_30_DIAS,
  EntitlementKey.RECEITAS_120,
  EntitlementKey.LISTA_COMPRAS,
  EntitlementKey.HIDRATACAO,
];

export const PLUS_EXCLUSIVE_ENTITLEMENTS: EntitlementKey[] = [
  EntitlementKey.POS_SELVAGENS,
  EntitlementKey.VITALIDADE_MASCULINA,
  EntitlementKey.ELIXIRES_ANCESTRAIS,
  EntitlementKey.TREINAMENTO_SELVAGEM,
  EntitlementKey.MENTOR_IA_PLUS,
  EntitlementKey.ANALISE_FOTOS_IA,
  EntitlementKey.RELATORIOS_SEMANAIS,
];

export const DEFAULT_PRODUCTS: ProductConfig[] = [
  {
    id: 'prod_essencial',
    caktoProductId: readEnv('CAKTO_PRODUCT_ID_ESSENCIAL') || 'cakto_essencial_2790',
    slug: 'essencial',
    name: 'Dieta Selvagem Essencial',
    priceCents: 2790,
    isBasePlan: true,
    aiCreditsGranted: 5,
    entitlements: ESSENCIAL_ENTITLEMENTS,
    checkoutUrl: readEnv('CAKTO_CHECKOUT_ESSENCIAL_URL') || '',
    active: true,
  },
  {
    id: 'prod_plus',
    caktoProductId: readEnv('CAKTO_PRODUCT_ID_PLUS') || 'cakto_plus_4990',
    slug: 'plus',
    name: 'Dieta Selvagem Plus',
    priceCents: 4990,
    isBasePlan: true,
    aiCreditsGranted: 90,
    entitlements: [...ESSENCIAL_ENTITLEMENTS, ...PLUS_EXCLUSIVE_ENTITLEMENTS],
    checkoutUrl: readEnv('CAKTO_CHECKOUT_PLUS_URL') || '',
    active: true,
  },
  {
    id: 'prod_pos',
    caktoProductId: readEnv('CAKTO_PRODUCT_ID_POS') || 'cakto_bump_pos_990',
    slug: 'pos_selvagens',
    name: 'Os 10 Pós Selvagens',
    priceCents: 990,
    isBasePlan: false,
    aiCreditsGranted: 0,
    entitlements: [EntitlementKey.POS_SELVAGENS],
    checkoutUrl: readEnv('CAKTO_CHECKOUT_POS_URL') || '',
    active: true,
  },
  {
    id: 'prod_elixires',
    caktoProductId: readEnv('CAKTO_PRODUCT_ID_ELIXIRES') || 'cakto_bump_elixires_990',
    slug: 'elixires_ancestrais',
    name: 'Elixires Ancestrais',
    priceCents: 990,
    isBasePlan: false,
    aiCreditsGranted: 0,
    entitlements: [EntitlementKey.ELIXIRES_ANCESTRAIS],
    checkoutUrl: readEnv('CAKTO_CHECKOUT_ELIXIRES_URL') || '',
    active: true,
  },
  {
    id: 'prod_treinamento',
    caktoProductId: readEnv('CAKTO_PRODUCT_ID_TREINAMENTO') || 'cakto_bump_treinamento_1290',
    slug: 'treinamento_selvagem',
    name: 'Treinamento Selvagem',
    priceCents: 1290,
    isBasePlan: false,
    aiCreditsGranted: 0,
    entitlements: [EntitlementKey.TREINAMENTO_SELVAGEM],
    checkoutUrl: readEnv('CAKTO_CHECKOUT_TREINAMENTO_URL') || '',
    active: true,
  },
];

export const ACHIEVEMENT_DEFINITIONS: AchievementDefinition[] = [
  {
    id: 'ach_primeiro_passo',
    title: 'Primeiro Passo',
    description: 'Você concluiu o primeiro dia da sua jornada natural.',
    requiredDays: 1,
    badgeLabel: 'Dia 1',
  },
  {
    id: 'ach_instinto_desperto',
    title: 'Instinto Desperto',
    description: 'Sete dias completos construindo hábitos consistentes.',
    requiredDays: 7,
    badgeLabel: '7 Dias',
  },
  {
    id: 'ach_disciplina_selvagem',
    title: 'Disciplina Selvagem',
    description: 'Metade da jornada concluída com foco e constância.',
    requiredDays: 15,
    badgeLabel: '15 Dias',
  },
  {
    id: 'ach_forca_ancestral',
    title: 'Força Ancestral',
    description: 'Vinte e um dias de escolhas naturais e energia estável.',
    requiredDays: 21,
    badgeLabel: '21 Dias',
  },
  {
    id: 'ach_mestre_instinto',
    title: 'Mestre do Instinto',
    description: 'Jornada de 30 dias concluída. Certificado simbólico liberado.',
    requiredDays: 30,
    badgeLabel: '30 Dias',
  },
];

export interface PurchaseRecordInput {
  productId: string;
  status: 'approved' | 'refunded' | 'chargeback' | 'refused';
  amountCents?: number;
}

export function resolveAccessFromPurchases(
  purchases: PurchaseRecordInput[],
  catalog: ProductConfig[] = DEFAULT_PRODUCTS
): {
  plan: PlanTier;
  entitlements: EntitlementKey[];
  aiCreditsTotal: number;
  hasActiveAccess: boolean;
} {
  const activePurchases = purchases.filter((p) => p.status === 'approved');
  if (activePurchases.length === 0) {
    return {
      plan: PlanTier.NONE,
      entitlements: [],
      aiCreditsTotal: 0,
      hasActiveAccess: false,
    };
  }

  const entitlementSet = new Set<EntitlementKey>();
  let plan: PlanTier = PlanTier.NONE;
  let aiCreditsTotal = 0;

  for (const purchase of activePurchases) {
    const product = catalog.find(
      (c) => c.id === purchase.productId || c.caktoProductId === purchase.productId || c.slug === purchase.productId
    );
    if (!product) continue;

    for (const ent of product.entitlements) {
      entitlementSet.add(ent);
    }

    if (product.slug === 'plus') {
      plan = PlanTier.PLUS;
      aiCreditsTotal = Math.max(aiCreditsTotal, product.aiCreditsGranted);
    } else if (product.slug === 'essencial' && plan !== PlanTier.PLUS) {
      plan = PlanTier.ESSENCIAL;
      aiCreditsTotal = Math.max(aiCreditsTotal, product.aiCreditsGranted);
    }
  }

  return {
    plan,
    entitlements: Array.from(entitlementSet),
    aiCreditsTotal,
    hasActiveAccess: entitlementSet.has(EntitlementKey.WEB_APP) || entitlementSet.size > 0,
  };
}

export function canPurchaseProduct(
  productSlug: ProductConfig['slug'],
  currentEntitlements: EntitlementKey[],
  currentPlan: PlanTier
): { allowed: boolean; reason?: string } {
  if (currentPlan === PlanTier.PLUS) {
    return { allowed: false, reason: 'Você já possui o Plano Plus com acesso completo.' };
  }
  if (productSlug === 'essencial' && currentPlan === PlanTier.ESSENCIAL) {
    return { allowed: false, reason: 'Você já possui o Plano Essencial.' };
  }
  if (productSlug === 'pos_selvagens' && currentEntitlements.includes(EntitlementKey.POS_SELVAGENS)) {
    return { allowed: false, reason: 'O módulo Os 10 Pós Selvagens já está liberado na sua conta.' };
  }
  if (productSlug === 'elixires_ancestrais' && currentEntitlements.includes(EntitlementKey.ELIXIRES_ANCESTRAIS)) {
    return { allowed: false, reason: 'O módulo Elixires Ancestrais já está liberado na sua conta.' };
  }
  if (productSlug === 'treinamento_selvagem' && currentEntitlements.includes(EntitlementKey.TREINAMENTO_SELVAGEM)) {
    return { allowed: false, reason: 'O módulo Treinamento Selvagem já está liberado na sua conta.' };
  }
  return { allowed: true };
}

export function canUseAiMentor(params: {
  aiCreditsTotal: number;
  aiCreditsUsed: number;
  hasPhotoAttachment: boolean;
  entitlements: EntitlementKey[];
}): { allowed: boolean; remaining: number; reason?: string } {
  const remaining = Math.max(0, params.aiCreditsTotal - params.aiCreditsUsed);
  if (remaining <= 0) {
    return {
      allowed: false,
      remaining: 0,
      reason: 'Você atingiu o limite de interações de IA do seu plano atual.',
    };
  }
  if (params.hasPhotoAttachment && !params.entitlements.includes(EntitlementKey.ANALISE_FOTOS_IA)) {
    return {
      allowed: false,
      remaining,
      reason: 'A análise de fotografias de refeições faz parte do Plano Plus.',
    };
  }
  return { allowed: true, remaining };
}

export function verifyCaktoSecret(providedSecret: string | undefined, expectedSecret: string | undefined): boolean {
  if (!expectedSecret || !providedSecret) return false;
  if (providedSecret.length !== expectedSecret.length) return false;
  let diff = 0;
  for (let i = 0; i < providedSecret.length; i++) {
    diff |= providedSecret.charCodeAt(i) ^ expectedSecret.charCodeAt(i);
  }
  return diff === 0;
}

export function mapCaktoPayloadToProductSlug(
  payload: CaktoWebhookPayload,
  catalog: ProductConfig[] = DEFAULT_PRODUCTS
): ProductConfig | undefined {
  const productId = payload.data?.product?.id || '';
  const offerName = (payload.data?.offer?.name || payload.data?.product?.name || '').toLowerCase();
  const amount = Number(payload.data?.amount ?? 0);

  const byCaktoId = catalog.find((p) => p.caktoProductId === productId || p.id === productId);
  if (byCaktoId) return byCaktoId;

  if (offerName.includes('plus') || Math.abs(amount - 49.9) < 0.5) {
    return catalog.find((p) => p.slug === 'plus');
  }
  if (offerName.includes('essencial') || Math.abs(amount - 27.9) < 0.5) {
    return catalog.find((p) => p.slug === 'essencial');
  }
  if (offerName.includes('pós') || offerName.includes('pos')) {
    return catalog.find((p) => p.slug === 'pos_selvagens');
  }
  if (offerName.includes('elixir')) {
    return catalog.find((p) => p.slug === 'elixires_ancestrais');
  }
  if (offerName.includes('treinamento') || Math.abs(amount - 12.9) < 0.5) {
    return catalog.find((p) => p.slug === 'treinamento_selvagem');
  }
  return undefined;
}

export function mapCaktoEventToStatus(event: string): 'approved' | 'refunded' | 'chargeback' | 'refused' | 'ignored' {
  switch (event) {
    case CaktoEventType.PURCHASE_APPROVED:
      return 'approved';
    case CaktoEventType.REFUND:
      return 'refunded';
    case CaktoEventType.CHARGEBACK:
      return 'chargeback';
    case CaktoEventType.PURCHASE_REFUSED:
      return 'refused';
    default:
      return 'ignored';
  }
}

export function classifyIngredientCategory(name: string): ShoppingCategory {
  const n = name.toLowerCase();
  if (/(ovo|ovos|clara|gema)/.test(n)) return ShoppingCategory.OVOS;
  if (/(frango|patinho|carne|bife|peixe|tilápia|sardinha|atum|salmão|lombo|coxão|acém|fígado)/.test(n)) {
    return ShoppingCategory.CARNES;
  }
  if (/(banana|maçã|mamão|abacate|limão|laranja|morango|melancia|uva|manga|abacaxi|maracujá)/.test(n)) {
    return ShoppingCategory.FRUTAS;
  }
  if (/(alface|rúcula|couve|espinafre|agrião|cheiro-verde|salsinha|cebolinha|hortelã|repolho)/.test(n)) {
    return ShoppingCategory.VERDURAS;
  }
  if (/(tomate|cenoura|abobrinha|batata|mandioca|inhame|chuchu|beterraba|cebola|brócolis|quiabo|pimentão|abóbora)/.test(n)) {
    return ShoppingCategory.LEGUMES;
  }
  if (/(arroz|feijão|aveia|lentilha|grão-de-bico|tapioca|cuscuz|milho|macarrão|farinha)/.test(n)) {
    return ShoppingCategory.GRAOS;
  }
  if (/(castanha|amendoim|nozes|chia|linhaça|gergelim|semente|girassol|abóbora torrada)/.test(n)) {
    return ShoppingCategory.SEMENTES;
  }
  if (/(sal|pimenta|alho|azeite|cúrcuma|açafrão|orégano|cominho|canela|gengibre|alecrim|louro|vinagre)/.test(n)) {
    return ShoppingCategory.TEMPEROS;
  }
  return ShoppingCategory.OUTROS;
}

export function aggregateRecipesToShoppingList(
  recipes: Recipe[],
  existingItems: ShoppingListItem[] = []
): ShoppingListItem[] {
  const map = new Map<string, ShoppingListItem>();

  for (const item of existingItems) {
    const key = `${item.category}::${item.name.trim().toLowerCase()}`;
    map.set(key, { ...item });
  }

  for (const recipe of recipes) {
    for (const ing of recipe.ingredients) {
      const normalizedName = ing.name.trim();
      const category = ing.category || classifyIngredientCategory(normalizedName);
      const key = `${category}::${normalizedName.toLowerCase()}`;
      const existing = map.get(key);
      if (existing) {
        if (!existing.quantity.includes(ing.quantity)) {
          existing.quantity = `${existing.quantity} + ${ing.quantity}`;
        }
      } else {
        let hash = 2166136261;
        for (let i = 0; i < key.length; i++) {
          hash ^= key.charCodeAt(i);
          hash = Math.imul(hash, 16777619);
        }
        const hexId = (hash >>> 0).toString(16).padStart(8, '0');
        map.set(key, {
          id: `shop_${hexId}`,
          name: normalizedName,
          quantity: ing.quantity,
          category,
          checked: false,
          economicSwap: ing.economicSwap,
          fromRecipeId: recipe.id,
        });
      }
    }
  }

  return Array.from(map.values()).sort((a, b) => a.category.localeCompare(b.category, 'pt-BR'));
}

export function evaluateAchievements(completedDaysCount: number): AchievementDefinition[] {
  return ACHIEVEMENT_DEFINITIONS.filter((ach) => completedDaysCount >= ach.requiredDays);
}

export function calculateStreakDays(completedDayNumbers: number[]): number {
  if (completedDayNumbers.length === 0) return 0;
  const sorted = Array.from(new Set(completedDayNumbers)).sort((a, b) => a - b);
  let maxStreak = 1;
  let current = 1;
  for (let i = 1; i < sorted.length; i++) {
    if (sorted[i] === sorted[i - 1] + 1) {
      current += 1;
      if (current > maxStreak) maxStreak = current;
    } else {
      current = 1;
    }
  }
  return maxStreak;
}
