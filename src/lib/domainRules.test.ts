import test from 'node:test';
import assert from 'node:assert/strict';
import {
  aggregateRecipesToShoppingList,
  calculateStreakDays,
  canPurchaseProduct,
  canUseAiMentor,
  classifyIngredientCategory,
  DEFAULT_PRODUCTS,
  evaluateAchievements,
  mapCaktoEventToStatus,
  mapCaktoPayloadToProductSlug,
  resolveAccessFromPurchases,
  verifyCaktoSecret,
} from './domainRules';
import { EntitlementKey, PlanTier, Recipe, RecipeCategory, ReviewStatus, ShoppingCategory } from '../types/domain';

test('Essencial purchase grants base entitlements and 5 AI credits without Plus modules', () => {
  const result = resolveAccessFromPurchases([{ productId: 'prod_essencial', status: 'approved' }]);
  assert.equal(result.plan, PlanTier.ESSENCIAL);
  assert.equal(result.aiCreditsTotal, 5);
  assert.equal(result.hasActiveAccess, true);
  assert.ok(result.entitlements.includes(EntitlementKey.JORNADA_30_DIAS));
  assert.ok(!result.entitlements.includes(EntitlementKey.VITALIDADE_MASCULINA));
  assert.ok(!result.entitlements.includes(EntitlementKey.POS_SELVAGENS));
});

test('Essencial + Order Bump unlocks specific module without granting full Plus', () => {
  const result = resolveAccessFromPurchases([
    { productId: 'prod_essencial', status: 'approved' },
    { productId: 'prod_pos', status: 'approved' },
  ]);
  assert.equal(result.plan, PlanTier.ESSENCIAL);
  assert.ok(result.entitlements.includes(EntitlementKey.POS_SELVAGENS));
  assert.ok(!result.entitlements.includes(EntitlementKey.VITALIDADE_MASCULINA));
  assert.ok(!result.entitlements.includes(EntitlementKey.TREINAMENTO_SELVAGEM));
});

test('Plus purchase grants all modules and 90 AI credits', () => {
  const result = resolveAccessFromPurchases([{ productId: 'prod_plus', status: 'approved' }]);
  assert.equal(result.plan, PlanTier.PLUS);
  assert.equal(result.aiCreditsTotal, 90);
  assert.ok(result.entitlements.includes(EntitlementKey.VITALIDADE_MASCULINA));
  assert.ok(result.entitlements.includes(EntitlementKey.ANALISE_FOTOS_IA));
  assert.ok(result.entitlements.includes(EntitlementKey.RELATORIOS_SEMANAIS));
});

test('Refund or chargeback revokes access when no other approved base purchase exists', () => {
  const result = resolveAccessFromPurchases([
    { productId: 'prod_plus', status: 'refunded' },
    { productId: 'prod_pos', status: 'chargeback' },
  ]);
  assert.equal(result.plan, PlanTier.NONE);
  assert.equal(result.hasActiveAccess, false);
  assert.equal(result.entitlements.length, 0);
  assert.equal(result.aiCreditsTotal, 0);
});

test('Duplicate purchase guard prevents buying already-owned modules or downgrades', () => {
  const plusCheck = canPurchaseProduct('pos_selvagens', [EntitlementKey.POS_SELVAGENS], PlanTier.PLUS);
  assert.equal(plusCheck.allowed, false);

  const essCheck = canPurchaseProduct('pos_selvagens', [EntitlementKey.POS_SELVAGENS], PlanTier.ESSENCIAL);
  assert.equal(essCheck.allowed, false);

  const upgradeCheck = canPurchaseProduct('treinamento_selvagem', [EntitlementKey.POS_SELVAGENS], PlanTier.ESSENCIAL);
  assert.equal(upgradeCheck.allowed, true);
});

test('AI Mentor enforces credit limits and Plus-only photo analysis', () => {
  const essPhoto = canUseAiMentor({
    aiCreditsTotal: 5,
    aiCreditsUsed: 0,
    hasPhotoAttachment: true,
    entitlements: [EntitlementKey.WEB_APP],
  });
  assert.equal(essPhoto.allowed, false);

  const essText = canUseAiMentor({
    aiCreditsTotal: 5,
    aiCreditsUsed: 4,
    hasPhotoAttachment: false,
    entitlements: [EntitlementKey.WEB_APP],
  });
  assert.equal(essText.allowed, true);
  assert.equal(essText.remaining, 1);

  const exhausted = canUseAiMentor({
    aiCreditsTotal: 5,
    aiCreditsUsed: 5,
    hasPhotoAttachment: false,
    entitlements: [EntitlementKey.WEB_APP],
  });
  assert.equal(exhausted.allowed, false);
  assert.equal(exhausted.remaining, 0);
});

test('Cakto webhook secret validation and payload mapping behave accurately', () => {
  assert.equal(verifyCaktoSecret('sec-123', 'sec-123'), true);
  assert.equal(verifyCaktoSecret('sec-124', 'sec-123'), false);
  assert.equal(verifyCaktoSecret(undefined, 'sec-123'), false);

  assert.equal(mapCaktoEventToStatus('purchase_approved'), 'approved');
  assert.equal(mapCaktoEventToStatus('refund'), 'refunded');
  assert.equal(mapCaktoEventToStatus('chargeback'), 'chargeback');
  assert.equal(mapCaktoEventToStatus('purchase_refused'), 'refused');

  const mappedPlus = mapCaktoPayloadToProductSlug(
    {
      event: 'purchase_approved',
      data: { id: 'ord_1', amount: 49.9, offer: { name: 'Dieta Selvagem Plus' } },
    },
    DEFAULT_PRODUCTS
  );
  assert.equal(mappedPlus?.slug, 'plus');

  const mappedBump = mapCaktoPayloadToProductSlug(
    {
      event: 'purchase_approved',
      data: { id: 'ord_2', offer_type: 'order_bump', amount: 12.9, offer: { name: 'Treinamento Selvagem' } },
    },
    DEFAULT_PRODUCTS
  );
  assert.equal(mappedBump?.slug, 'treinamento_selvagem');
});

test('Smart Shopping List aggregates ingredients and classifies categories automatically', () => {
  assert.equal(classifyIngredientCategory('Peito de frango'), ShoppingCategory.CARNES);
  assert.equal(classifyIngredientCategory('Ovos inteiros'), ShoppingCategory.OVOS);
  assert.equal(classifyIngredientCategory('Arroz integral'), ShoppingCategory.GRAOS);

  const sampleRecipes: Recipe[] = [
    {
      id: 'rec_1',
      dayNumber: 1,
      category: RecipeCategory.ALMOCO,
      name: 'Prato Teste 1',
      image: '',
      prepTimeMinutes: 20,
      servings: '1 porção',
      isEconomic: true,
      isQuick: true,
      isHighProtein: true,
      ingredients: [
        { name: 'Ovos inteiros', quantity: '3 unidades', category: ShoppingCategory.OVOS },
        { name: 'Arroz branco', quantity: '4 colheres de sopa', category: ShoppingCategory.GRAOS },
      ],
      steps: ['Preparar'],
      nutritionEstimate: {
        caloriesApprox: '450 kcal',
        proteinApprox: '25g',
        carbsApprox: '40g',
        fatApprox: '18g',
        sourceNote: 'Estimativa TBCA',
      },
      allergens: ['Ovos'],
      economicSubstitutions: [],
      reviewStatus: ReviewStatus.APPROVED,
    },
    {
      id: 'rec_2',
      dayNumber: 2,
      category: RecipeCategory.JANTAR,
      name: 'Prato Teste 2',
      image: '',
      prepTimeMinutes: 15,
      servings: '1 porção',
      isEconomic: true,
      isQuick: true,
      isHighProtein: true,
      ingredients: [{ name: 'Ovos inteiros', quantity: '2 unidades', category: ShoppingCategory.OVOS }],
      steps: ['Preparar'],
      nutritionEstimate: {
        caloriesApprox: '300 kcal',
        proteinApprox: '14g',
        carbsApprox: '2g',
        fatApprox: '10g',
        sourceNote: 'Estimativa TBCA',
      },
      allergens: ['Ovos'],
      economicSubstitutions: [],
      reviewStatus: ReviewStatus.APPROVED,
    },
  ];

  const items = aggregateRecipesToShoppingList(sampleRecipes);
  assert.equal(items.length, 2);
  const ovos = items.find((i) => i.name === 'Ovos inteiros');
  assert.ok(ovos?.quantity.includes('3 unidades'));
  assert.ok(ovos?.quantity.includes('2 unidades'));
});

test('Achievements and streak calculation reflect completed days accurately', () => {
  assert.equal(evaluateAchievements(0).length, 0);
  assert.equal(evaluateAchievements(1).length, 1);
  assert.equal(evaluateAchievements(7).length, 2);
  assert.equal(evaluateAchievements(15).length, 3);
  assert.equal(evaluateAchievements(21).length, 4);
  assert.equal(evaluateAchievements(30).length, 5);

  assert.equal(calculateStreakDays([1, 2, 3, 5, 6]), 3);
  assert.equal(calculateStreakDays([]), 0);
});
