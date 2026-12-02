import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import { createServer as createViteServer } from 'vite';
import { db, initDatabase } from './server/db';
import {
  AuthenticatedRequest,
  clearSessionCookie,
  getOptionalSession,
  getUserProfileWithEntitlements,
  hashPasswordScrypt,
  requestPasswordlessOtp,
  requireAdmin,
  requireAuth,
  requireEntitlement,
  setSessionCookie,
  signSessionToken,
  verifyMagicLinkToken,
  verifyPasswordlessOtp,
  verifyPasswordScrypt,
} from './server/auth';
import { getCatalogFromDb, processCaktoWebhook, recalculateUserAccess } from './server/cakto';
import { generateRecordedWeeklyReport, invokeMentorAi } from './server/gemini';
import { evaluateAchievements } from './src/lib/domainRules';
import { EntitlementKey, PlanTier } from './src/types/domain';
import { GUIDE_CHAPTERS } from './src/data/guideChapters';
import { JOURNEY_30_DAYS } from './src/data/journey30Days';
import { RECIPES_120 } from './src/data/recipes120';
import { POWDERS_10 } from './src/data/powders10';
import { NUTRIENTS_13, VITALITY_CHAPTERS } from './src/data/nutrients13';
import { ALL_ELIXIRS_30 } from './src/data/elixirs30';
import { TRAINING_30_DAY_TRACK, TRAINING_EXERCISES } from './src/data/trainingModules';

initDatabase();

const app = express();
app.set('trust proxy', 1);
app.use(express.json({ limit: '6mb' }));

function getRequestOrigin(req: express.Request): string {
  const proto = req.headers['x-forwarded-proto'] || req.protocol || 'http';
  const host = req.headers['x-forwarded-host'] || req.headers.host || 'localhost:3000';
  return `${proto}://${host}`;
}

// ---------- HEALTH ----------
app.get('/api/health', (_req, res) => {
  res.json({ ok: true, service: 'dieta-selvagem' });
});

// ---------- PASSWORDLESS AUTH (OTP / MAGIC LINK / DEMO) ----------
app.post('/api/auth/request-otp', async (req, res) => {
  const { email } = req.body as { email?: string };
  if (!email) return res.status(400).json({ error: 'E-mail é obrigatório.' });
  const result = await requestPasswordlessOtp(email, getRequestOrigin(req));
  if (!result.ok) {
    return res.status(result.status || 400).json({ error: result.error });
  }
  return res.json(result);
});

app.post('/api/auth/verify-otp', async (req, res) => {
  const { email, code } = req.body as { email?: string; code?: string };
  if (!email || !code) return res.status(400).json({ error: 'E-mail e código de 6 dígitos são obrigatórios.' });
  const result = await verifyPasswordlessOtp(email, code);
  if (!result.ok || !result.profile) {
    return res.status(result.status || 401).json({ error: result.error });
  }
  const token = signSessionToken({
    userId: result.profile.id,
    email: result.profile.email,
    isDemo: Boolean(result.profile.isDemo),
    isAdmin: Boolean(result.profile.isAdmin),
  });
  setSessionCookie(res, token);
  return res.json({ user: result.profile, token });
});

app.post('/api/auth/verify-magic-link', (req, res) => {
  const { email, magicToken } = req.body as { email?: string; magicToken?: string };
  if (!email || !magicToken) return res.status(400).json({ error: 'Parâmetros inválidos.' });
  const result = verifyMagicLinkToken(email, magicToken);
  if (!result.ok || !result.profile) {
    return res.status(result.status || 401).json({ error: result.error });
  }
  const token = signSessionToken({
    userId: result.profile.id,
    email: result.profile.email,
    isDemo: Boolean(result.profile.isDemo),
    isAdmin: Boolean(result.profile.isAdmin),
  });
  setSessionCookie(res, token);
  return res.json({ user: result.profile, token });
});

app.post('/api/auth/demo', (_req, res) => {
  const demo = getUserProfileWithEntitlements('user_demo_selvagem');
  if (!demo) return res.status(500).json({ error: 'Conta de demonstração indisponível.' });
  const token = signSessionToken({
    userId: demo.id,
    email: demo.email,
    isDemo: true,
    isAdmin: false,
  });
  setSessionCookie(res, token);
  return res.json({ user: demo, token });
});

app.post('/api/auth/logout', (_req, res) => {
  clearSessionCookie(res);
  return res.json({ ok: true });
});

app.get('/api/auth/session', (req, res) => {
  const session = getOptionalSession(req);
  if (!session) {
    return res.json({ authenticated: false, user: null });
  }
  const profile = getUserProfileWithEntitlements(session.userId);
  if (!profile || (profile.plan === PlanTier.NONE && !profile.isAdmin)) {
    return res.json({ authenticated: false, user: null });
  }
  return res.json({ authenticated: true, user: profile });
});

app.get('/api/auth/me', requireAuth, (req: AuthenticatedRequest, res) => {
  const profile = getUserProfileWithEntitlements(req.session!.userId);
  if (!profile) return res.status(404).json({ error: 'Perfil não encontrado.' });
  if (profile.plan === PlanTier.NONE && !profile.isAdmin) {
    return res.status(403).json({ error: 'Acesso não ativo no momento.' });
  }
  return res.json({ user: profile });
});

// ---------- SUPPORT (PUBLIC & AUTHENTICATED) ----------
app.post('/api/support', (req, res) => {
  const { email, name, subject, message } = req.body as {
    email?: string;
    name?: string;
    subject?: string;
    message?: string;
  };
  if (!email || !message) {
    return res.status(400).json({ error: 'Informe seu e-mail e descreva sua solicitação.' });
  }
  const id = `sup_${crypto.randomUUID().slice(0, 12)}`;
  db.prepare('INSERT INTO support_tickets (id, email, name, subject, message) VALUES (?, ?, ?, ?, ?)').run(
    id,
    email.trim().toLowerCase(),
    (name || '').trim(),
    (subject || 'Dúvida de acesso / suporte').trim(),
    message.trim()
  );
  return res.json({ ok: true, ticketId: id, message: 'Solicitação registrada. Nossa equipe responderá por e-mail.' });
});

// ---------- CAKTO OFFICIAL WEBHOOK ----------
app.post('/api/webhooks/cakto', (req, res) => {
  const result = processCaktoWebhook(req.body);
  return res.status(result.status).json(result);
});

// ---------- PUBLIC EMPÓRIO ROUTE & CATALOG ----------
app.get('/api/public/emporio', (_req, res) => {
  const products = db
    .prepare('SELECT * FROM affiliate_products WHERE active = 1 ORDER BY category, name')
    .all() as Record<string, unknown>[];
  res.json({
    products: products.map((p) => ({
      id: p.id,
      name: p.name,
      category: p.category,
      description: p.description,
      image: p.image_url,
      packaging: p.packaging,
      manufacturerOrSeller: p.manufacturer_or_seller,
      platform: p.platform,
      affiliateUrl: p.affiliate_url,
      alternativeUrl: p.alternative_url,
      active: Boolean(p.active),
      requiresRegulatoryCheck: Boolean(p.requires_regulatory_check),
      lastVerifiedAt: p.last_verified_at,
      safetyNotes: p.safety_notes,
    })),
    disclosure:
      'Transparência: Alguns links do Empório Selvagem são links de afiliados e a plataforma pode receber uma comissão sem custo adicional para você. Todas as orientações educativas permanecem independentes, e fontes alimentares acessíveis de supermercado são sempre priorizadas.',
  });
});

app.post('/api/emporio/click', (req: AuthenticatedRequest, res) => {
  const { productId, sourceContext } = req.body as { productId?: string; sourceContext?: string };
  if (!productId) return res.status(400).json({ error: 'Produto inválido.' });
  const exists = db.prepare('SELECT id FROM affiliate_products WHERE id = ?').get(productId);
  if (!exists) return res.status(404).json({ error: 'Produto não encontrado.' });

  db.prepare('INSERT INTO affiliate_clicks (id, affiliate_product_id, user_id, source_context) VALUES (?, ?, ?, ?)').run(
    `clk_${crypto.randomUUID().slice(0, 12)}`,
    productId,
    req.session?.userId || null,
    sourceContext || 'emporio'
  );
  return res.json({ ok: true });
});

// ---------- PROFILE & ONBOARDING ----------
app.post('/api/profile/onboarding', requireAuth, (req: AuthenticatedRequest, res) => {
  const { name, objective, mealPrepAvailability, lgpdAiConsent, lgpdPhotoConsent } = req.body as {
    name?: string;
    objective?: string;
    mealPrepAvailability?: string;
    lgpdAiConsent?: boolean;
    lgpdPhotoConsent?: boolean;
  };
  db.prepare(`
    UPDATE profiles
    SET name = COALESCE(NULLIF(?, ''), name),
        objective = ?,
        meal_prep_availability = ?,
        onboarding_completed = 1,
        lgpd_ai_consent = ?,
        lgpd_photo_consent = ?,
        updated_at = datetime('now')
    WHERE id = ?
  `).run(
    (name || '').trim(),
    objective || 'Melhorar minha alimentação',
    mealPrepAvailability || '15 a 30 minutos por dia',
    lgpdAiConsent ? 1 : 0,
    lgpdPhotoConsent ? 1 : 0,
    req.session!.userId
  );

  return res.json({ user: getUserProfileWithEntitlements(req.session!.userId) });
});

app.patch('/api/profile', requireAuth, (req: AuthenticatedRequest, res) => {
  const { name, dailyWaterGoalMl, notificationsEnabled, lgpdAiConsent, lgpdPhotoConsent, avatarUrl } = req.body as {
    name?: string;
    dailyWaterGoalMl?: number;
    notificationsEnabled?: boolean;
    lgpdAiConsent?: boolean;
    lgpdPhotoConsent?: boolean;
    avatarUrl?: string;
  };
  const safeGoal = dailyWaterGoalMl ? Math.min(6000, Math.max(800, Number(dailyWaterGoalMl))) : undefined;
  db.prepare(`
    UPDATE profiles
    SET name = COALESCE(NULLIF(?, ''), name),
        daily_water_goal_ml = COALESCE(?, daily_water_goal_ml),
        notifications_enabled = COALESCE(?, notifications_enabled),
        lgpd_ai_consent = COALESCE(?, lgpd_ai_consent),
        lgpd_photo_consent = COALESCE(?, lgpd_photo_consent),
        avatar_url = COALESCE(?, avatar_url),
        updated_at = datetime('now')
    WHERE id = ?
  `).run(
    name?.trim() ?? null,
    safeGoal ?? null,
    typeof notificationsEnabled === 'boolean' ? (notificationsEnabled ? 1 : 0) : null,
    typeof lgpdAiConsent === 'boolean' ? (lgpdAiConsent ? 1 : 0) : null,
    typeof lgpdPhotoConsent === 'boolean' ? (lgpdPhotoConsent ? 1 : 0) : null,
    avatarUrl ?? null,
    req.session!.userId
  );

  return res.json({ user: getUserProfileWithEntitlements(req.session!.userId) });
});

app.get('/api/profile/purchases', requireAuth, (req: AuthenticatedRequest, res) => {
  const purchases = db
    .prepare(`
      SELECT p.*, pr.name as product_name
      FROM purchases p
      LEFT JOIN products pr ON pr.id = p.product_id
      WHERE p.user_id = ?
      ORDER BY p.created_at DESC
    `)
    .all(req.session!.userId);
  const catalog = getCatalogFromDb();
  res.json({ purchases, catalog });
});

app.get('/api/profile/export', requireAuth, (req: AuthenticatedRequest, res) => {
  const userId = req.session!.userId;
  const exportBundle = {
    exportedAt: new Date().toISOString(),
    profile: getUserProfileWithEntitlements(userId),
    dailyProgress: db.prepare('SELECT * FROM daily_progress WHERE user_id = ?').all(userId),
    lessonProgress: db.prepare('SELECT * FROM lesson_progress WHERE user_id = ?').all(userId),
    waterLogs: db.prepare('SELECT * FROM water_logs WHERE user_id = ?').all(userId),
    favorites: db.prepare('SELECT * FROM favorites WHERE user_id = ?').all(userId),
    shoppingLists: db.prepare('SELECT * FROM shopping_lists WHERE user_id = ?').all(userId),
    achievements: db.prepare('SELECT * FROM user_achievements WHERE user_id = ?').all(userId),
  };
  res.json(exportBundle);
});

app.delete('/api/profile/delete', requireAuth, (req: AuthenticatedRequest, res) => {
  if (req.session!.isDemo) {
    return res.status(400).json({ error: 'A conta de demonstração não pode ser excluída.' });
  }
  const userId = req.session!.userId;
  db.prepare('DELETE FROM profiles WHERE id = ?').run(userId);
  clearSessionCookie(res);
  return res.json({ ok: true, message: 'Todos os seus dados pessoais foram excluídos conforme a LGPD.' });
});

// ---------- CONTENT ROUTES (SERVER-ENFORCED ENTITLEMENTS) ----------
app.get('/api/content/core', requireAuth, (req: AuthenticatedRequest, res) => {
  const userId = req.session!.userId;
  const lessonRows = db.prepare('SELECT lesson_id, completed FROM lesson_progress WHERE user_id = ?').all(userId) as {
    lesson_id: string;
    completed: number;
  }[];
  const dailyRows = db.prepare('SELECT * FROM daily_progress WHERE user_id = ? ORDER BY day ASC').all(userId) as Record<
    string,
    unknown
  >[];
  const favRows = db.prepare('SELECT recipe_id FROM favorites WHERE user_id = ?').all(userId) as { recipe_id: string }[];
  const achRows = db
    .prepare('SELECT achievement_id, unlocked_at FROM user_achievements WHERE user_id = ?')
    .all(userId) as { achievement_id: string; unlocked_at: string }[];

  const overrides = db
    .prepare('SELECT entity_type, entity_id, payload_json, review_status, published FROM content_overrides')
    .all() as { entity_type: string; entity_id: string; payload_json: string; review_status: string; published: number }[];

  const journeyOverrides = new Map(
    overrides.filter((o) => o.entity_type === 'journey_day').map((o) => [o.entity_id, o])
  );
  const recipeOverrides = new Map(
    overrides.filter((o) => o.entity_type === 'recipe').map((o) => [o.entity_id, o])
  );

  const journeyDays = JOURNEY_30_DAYS.map((d) => {
    const ov = journeyOverrides.get(String(d.day));
    return ov ? { ...d, ...JSON.parse(ov.payload_json) } : d;
  });

  const recipes = RECIPES_120.filter((r) => {
    const ov = recipeOverrides.get(r.id);
    return !ov || ov.published === 1;
  }).map((r) => {
    const ov = recipeOverrides.get(r.id);
    return ov ? { ...r, ...JSON.parse(ov.payload_json) } : r;
  });

  res.json({
    guideChapters: GUIDE_CHAPTERS,
    journeyDays,
    recipes,
    completedLessons: lessonRows.filter((l) => l.completed === 1).map((l) => l.lesson_id),
    dailyProgress: dailyRows.map((d) => ({
      day: Number(d.day),
      completed: Boolean(d.completed),
      completedChecklist: JSON.parse(String(d.completed_checklist_json || '[]')),
      challengeCompleted: Boolean(d.challenge_completed),
      notes: String(d.notes || ''),
      skippedActivities: JSON.parse(String(d.skipped_activities_json || '[]')),
      completedAt: d.completed_at ? String(d.completed_at) : undefined,
    })),
    favoriteRecipeIds: favRows.map((f) => f.recipe_id),
    achievements: achRows,
    catalog: getCatalogFromDb(),
  });
});

app.get('/api/content/powders', requireAuth, requireEntitlement(EntitlementKey.POS_SELVAGENS), (_req, res) => {
  res.json({ powders: POWDERS_10 });
});

app.get('/api/content/vitality', requireAuth, requireEntitlement(EntitlementKey.VITALIDADE_MASCULINA), (_req, res) => {
  res.json({ nutrients: NUTRIENTS_13, chapters: VITALITY_CHAPTERS });
});

app.get('/api/content/elixirs', requireAuth, requireEntitlement(EntitlementKey.ELIXIRES_ANCESTRAIS), (_req, res) => {
  res.json({ elixirs: ALL_ELIXIRS_30 });
});

app.get('/api/content/training', requireAuth, requireEntitlement(EntitlementKey.TREINAMENTO_SELVAGEM), (_req, res) => {
  res.json({
    exercises: TRAINING_EXERCISES,
    schedule: TRAINING_30_DAY_TRACK,
    reviewNotice:
      'Módulo educativo com atividades adaptáveis. Conteúdo sinalizado como pendente de revisão presencial por profissional de educação física antes de uso avançado; interrompa em caso de dor ou desconforto.',
  });
});

// ---------- PROGRESS, FAVORITES, SHOPPING LIST, WATER, CERTIFICATE ----------
app.post('/api/progress/lesson', requireAuth, (req: AuthenticatedRequest, res) => {
  const { lessonId, completed } = req.body as { lessonId?: string; completed?: boolean };
  if (!lessonId) return res.status(400).json({ error: 'Capítulo inválido.' });
  db.prepare(`
    INSERT INTO lesson_progress (user_id, lesson_id, completed, completed_at)
    VALUES (?, ?, ?, CASE WHEN ? = 1 THEN datetime('now') ELSE NULL END)
    ON CONFLICT(user_id, lesson_id) DO UPDATE SET completed = excluded.completed, completed_at = excluded.completed_at
  `).run(req.session!.userId, lessonId, completed ? 1 : 0, completed ? 1 : 0);

  return res.json({ ok: true });
});

app.post('/api/progress/day', requireAuth, (req: AuthenticatedRequest, res) => {
  const { day, completed, completedChecklist, challengeCompleted, notes, skippedActivities } = req.body as {
    day: number;
    completed?: boolean;
    completedChecklist?: string[];
    challengeCompleted?: boolean;
    notes?: string;
    skippedActivities?: string[];
  };
  if (!day || day < 1 || day > 30) return res.status(400).json({ error: 'Dia inválido (1-30).' });

  const userId = req.session!.userId;
  db.prepare(`
    INSERT INTO daily_progress (user_id, day, completed, completed_checklist_json, challenge_completed, notes, skipped_activities_json, completed_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, CASE WHEN ? = 1 THEN datetime('now') ELSE NULL END)
    ON CONFLICT(user_id, day) DO UPDATE SET
      completed = excluded.completed,
      completed_checklist_json = excluded.completed_checklist_json,
      challenge_completed = excluded.challenge_completed,
      notes = excluded.notes,
      skipped_activities_json = excluded.skipped_activities_json,
      completed_at = COALESCE(daily_progress.completed_at, excluded.completed_at)
  `).run(
    userId,
    day,
    completed ? 1 : 0,
    JSON.stringify(completedChecklist || []),
    challengeCompleted ? 1 : 0,
    notes || '',
    JSON.stringify(skippedActivities || []),
    completed ? 1 : 0
  );

  // Evaluate achievements
  const countRow = db
    .prepare('SELECT COUNT(*) as cnt FROM daily_progress WHERE user_id = ? AND completed = 1')
    .get(userId) as { cnt: number };
  const unlocked = evaluateAchievements(countRow.cnt);
  const insAch = db.prepare('INSERT OR IGNORE INTO user_achievements (user_id, achievement_id) VALUES (?, ?)');
  for (const a of unlocked) {
    insAch.run(userId, a.id);
  }

  if (countRow.cnt >= 30) {
    const profile = getUserProfileWithEntitlements(userId);
    db.prepare('INSERT OR IGNORE INTO certificates (id, user_id, participant_name) VALUES (?, ?, ?)').run(
      `cert_${crypto.randomUUID().slice(0, 12)}`,
      userId,
      profile?.name || 'Participante Dieta Selvagem'
    );
  }

  const achRows = db
    .prepare('SELECT achievement_id, unlocked_at FROM user_achievements WHERE user_id = ?')
    .all(userId);
  return res.json({ ok: true, completedCount: countRow.cnt, achievements: achRows });
});

app.post('/api/favorites/toggle', requireAuth, (req: AuthenticatedRequest, res) => {
  const { recipeId } = req.body as { recipeId?: string };
  if (!recipeId) return res.status(400).json({ error: 'Receita inválida.' });
  const userId = req.session!.userId;
  const existing = db.prepare('SELECT 1 FROM favorites WHERE user_id = ? AND recipe_id = ?').get(userId, recipeId);
  if (existing) {
    db.prepare('DELETE FROM favorites WHERE user_id = ? AND recipe_id = ?').run(userId, recipeId);
    return res.json({ favorited: false });
  }
  db.prepare('INSERT INTO favorites (user_id, recipe_id) VALUES (?, ?)').run(userId, recipeId);
  return res.json({ favorited: true });
});

app.get('/api/shopping-lists', requireAuth, (req: AuthenticatedRequest, res) => {
  const lists = db
    .prepare('SELECT * FROM shopping_lists WHERE user_id = ? ORDER BY is_active DESC, created_at DESC')
    .all(req.session!.userId) as { id: string; title: string; is_active: number; items_json: string; created_at: string }[];
  res.json({
    lists: lists.map((l) => ({
      id: l.id,
      title: l.title,
      isActive: Boolean(l.is_active),
      items: JSON.parse(l.items_json || '[]'),
      createdAt: l.created_at,
    })),
  });
});

app.post('/api/shopping-lists/save', requireAuth, (req: AuthenticatedRequest, res) => {
  const { id, title, items, createNewSnapshot } = req.body as {
    id?: string;
    title?: string;
    items: unknown[];
    createNewSnapshot?: boolean;
  };
  const userId = req.session!.userId;

  if (createNewSnapshot || !id) {
    db.prepare('UPDATE shopping_lists SET is_active = 0 WHERE user_id = ?').run(userId);
    const newId = `sl_${crypto.randomUUID().slice(0, 12)}`;
    db.prepare('INSERT INTO shopping_lists (id, user_id, title, is_active, items_json) VALUES (?, ?, ?, 1, ?)').run(
      newId,
      userId,
      title || `Lista ${new Date().toLocaleDateString('pt-BR')}`,
      JSON.stringify(items || [])
    );
    return res.json({ id: newId });
  }

  db.prepare('UPDATE shopping_lists SET title = COALESCE(?, title), items_json = ? WHERE id = ? AND user_id = ?').run(
    title || null,
    JSON.stringify(items || []),
    id,
    userId
  );
  return res.json({ id });
});

app.get('/api/water', requireAuth, (req: AuthenticatedRequest, res) => {
  const userId = req.session!.userId;
  const today = new Date().toISOString().slice(0, 10);
  const logsToday = db
    .prepare('SELECT id, amount_ml, logged_date, created_at FROM water_logs WHERE user_id = ? AND logged_date = ? ORDER BY created_at DESC')
    .all(userId, today);
  const history = db
    .prepare('SELECT logged_date, SUM(amount_ml) as total_ml FROM water_logs WHERE user_id = ? GROUP BY logged_date ORDER BY logged_date DESC LIMIT 14')
    .all(userId);
  res.json({ logsToday, history, today });
});

app.post('/api/water', requireAuth, (req: AuthenticatedRequest, res) => {
  const { amountMl } = req.body as { amountMl?: number };
  const amount = Number(amountMl);
  if (!Number.isFinite(amount) || amount <= 0 || amount > 3000) {
    return res.status(400).json({ error: 'Informe uma quantidade válida entre 1ml e 3000ml.' });
  }
  const today = new Date().toISOString().slice(0, 10);
  const id = `wl_${crypto.randomUUID().slice(0, 12)}`;
  db.prepare('INSERT INTO water_logs (id, user_id, amount_ml, logged_date) VALUES (?, ?, ?, ?)').run(
    id,
    req.session!.userId,
    Math.round(amount),
    today
  );
  return res.json({ ok: true, id });
});

app.delete('/api/water/:id', requireAuth, (req: AuthenticatedRequest, res) => {
  db.prepare('DELETE FROM water_logs WHERE id = ? AND user_id = ?').run(req.params.id, req.session!.userId);
  return res.json({ ok: true });
});

app.get('/api/certificate', requireAuth, (req: AuthenticatedRequest, res) => {
  const userId = req.session!.userId;
  const countRow = db
    .prepare('SELECT COUNT(*) as cnt FROM daily_progress WHERE user_id = ? AND completed = 1')
    .get(userId) as { cnt: number };
  if (countRow.cnt < 30 && !req.session!.isAdmin) {
    return res.status(403).json({ error: 'Conclua os 30 dias da jornada para liberar o certificado simbólico.' });
  }
  const cert = db.prepare('SELECT * FROM certificates WHERE user_id = ?').get(userId);
  return res.json({ certificate: cert });
});

// ---------- MENTOR SELVAGEM IA ----------
app.get('/api/ai/conversations', requireAuth, (req: AuthenticatedRequest, res) => {
  const userId = req.session!.userId;
  const conversations = db
    .prepare('SELECT * FROM ai_conversations WHERE user_id = ? ORDER BY created_at DESC LIMIT 20')
    .all(userId);
  const reports = db
    .prepare('SELECT id, week_number, summary_json, created_at FROM weekly_reports WHERE user_id = ? ORDER BY created_at DESC LIMIT 10')
    .all(userId) as { id: string; week_number: number; summary_json: string; created_at: string }[];
  res.json({
    conversations,
    reports: reports.map((r) => ({ id: r.id, weekNumber: r.week_number, ...JSON.parse(r.summary_json), createdAt: r.created_at })),
  });
});

app.get('/api/ai/conversations/:id/messages', requireAuth, (req: AuthenticatedRequest, res) => {
  const messages = db
    .prepare('SELECT id, role, content, has_image, created_at FROM ai_messages WHERE conversation_id = ? AND user_id = ? ORDER BY created_at ASC')
    .all(req.params.id, req.session!.userId);
  res.json({ messages });
});

app.post('/api/ai/chat', requireAuth, async (req: AuthenticatedRequest, res) => {
  const profile = getUserProfileWithEntitlements(req.session!.userId);
  if (!profile) return res.status(404).json({ error: 'Perfil não encontrado.' });

  if (!profile.lgpdAiConsent) {
    return res.status(403).json({
      error: 'Autorize o processamento educativo de dados pelo Mentor IA nas opções de privacidade antes de continuar.',
    });
  }

  const { conversationId, message, imageBase64, imageMimeType, currentDayNumber } = req.body as {
    conversationId?: string;
    message?: string;
    imageBase64?: string;
    imageMimeType?: string;
    currentDayNumber?: number;
  };

  if (imageBase64 && !profile.lgpdPhotoConsent) {
    return res.status(403).json({
      error: 'Autorize a análise educativa de fotografias de refeições antes de enviar imagens.',
    });
  }

  const result = await invokeMentorAi({
    profile,
    conversationId,
    message: message || '',
    imageBase64,
    imageMimeType,
    currentDayNumber,
  });

  if (!result.ok) {
    return res.status(result.status || 400).json({ error: result.error });
  }
  return res.json(result);
});

app.post(
  '/api/ai/weekly-report',
  requireAuth,
  requireEntitlement(EntitlementKey.RELATORIOS_SEMANAIS),
  (req: AuthenticatedRequest, res) => {
    const profile = getUserProfileWithEntitlements(req.session!.userId);
    if (!profile) return res.status(404).json({ error: 'Perfil não encontrado.' });
    const report = generateRecordedWeeklyReport(profile);
    return res.json({ report });
  }
);

// ---------- ADMIN AUTHENTICATION & PROTECTED ADMIN PANEL ----------
app.get('/api/admin/status', (_req, res) => {
  const envConfigured = Boolean(process.env.ADMIN_PASSCODE);
  const claimed = Boolean(db.prepare('SELECT id FROM admin_credentials WHERE id = 1').get());
  res.json({ configured: envConfigured || claimed });
});

app.post('/api/admin/claim', (req, res) => {
  const envConfigured = Boolean(process.env.ADMIN_PASSCODE);
  if (envConfigured) {
    return res.status(409).json({ error: 'Credencial de administrador definida por variável de ambiente.' });
  }
  const existing = db.prepare('SELECT id FROM admin_credentials WHERE id = 1').get();
  if (existing) {
    return res.status(409).json({ error: 'Administrador já foi configurado.' });
  }
  const { email, passcode } = req.body as { email?: string; passcode?: string };
  if (!email || !passcode || passcode.length < 8) {
    return res.status(400).json({ error: 'Informe e-mail e senha administrativa com no mínimo 8 caracteres.' });
  }
  const cleanEmail = email.trim().toLowerCase();
  const hash = hashPasswordScrypt(passcode);
  db.prepare('INSERT INTO admin_credentials (id, email, password_hash) VALUES (1, ?, ?)').run(cleanEmail, hash);

  let profile = db.prepare('SELECT id FROM profiles WHERE LOWER(email) = ?').get(cleanEmail) as { id: string } | undefined;
  if (!profile) {
    const newId = `adm_${crypto.randomUUID().slice(0, 12)}`;
    db.prepare('INSERT INTO profiles (id, email, name, plan, is_admin, onboarding_completed) VALUES (?, ?, ?, ?, 1, 1)').run(
      newId,
      cleanEmail,
      'Administrador',
      PlanTier.PLUS
    );
    profile = { id: newId };
  } else {
    db.prepare('UPDATE profiles SET is_admin = 1 WHERE id = ?').run(profile.id);
  }

  const token = signSessionToken({ userId: profile.id, email: cleanEmail, isDemo: false, isAdmin: true });
  setSessionCookie(res, token);
  return res.json({ ok: true, user: getUserProfileWithEntitlements(profile.id), token });
});

app.post('/api/admin/login', (req, res) => {
  const { email, passcode } = req.body as { email?: string; passcode?: string };
  if (!email || !passcode) return res.status(400).json({ error: 'Informe e-mail e senha.' });
  const cleanEmail = email.trim().toLowerCase();

  const envPass = process.env.ADMIN_PASSCODE;
  const envEmail = (process.env.ADMIN_EMAIL || '').trim().toLowerCase();

  let verified = false;
  if (envPass) {
    const a = Buffer.from(passcode, 'utf8');
    const b = Buffer.from(envPass, 'utf8');
    verified = a.length === b.length && crypto.timingSafeEqual(a, b) && (!envEmail || envEmail === cleanEmail);
  } else {
    const stored = db.prepare('SELECT email, password_hash FROM admin_credentials WHERE id = 1').get() as
      | { email: string; password_hash: string }
      | undefined;
    if (stored && stored.email === cleanEmail) {
      verified = verifyPasswordScrypt(passcode, stored.password_hash);
    }
  }

  if (!verified) {
    return res.status(401).json({ error: 'Credenciais administrativas inválidas.' });
  }

  let profile = db.prepare('SELECT id FROM profiles WHERE LOWER(email) = ?').get(cleanEmail) as { id: string } | undefined;
  if (!profile) {
    const newId = `adm_${crypto.randomUUID().slice(0, 12)}`;
    db.prepare('INSERT INTO profiles (id, email, name, plan, is_admin, onboarding_completed) VALUES (?, ?, ?, ?, 1, 1)').run(
      newId,
      cleanEmail,
      'Administrador',
      PlanTier.PLUS
    );
    profile = { id: newId };
  } else {
    db.prepare('UPDATE profiles SET is_admin = 1 WHERE id = ?').run(profile.id);
  }

  const token = signSessionToken({ userId: profile.id, email: cleanEmail, isDemo: false, isAdmin: true });
  setSessionCookie(res, token);
  return res.json({ ok: true, user: getUserProfileWithEntitlements(profile.id), token });
});

app.get('/api/admin/overview', requireAdmin, (_req, res) => {
  const users = db.prepare('SELECT id, email, name, plan, ai_credits_total, ai_credits_used, onboarding_completed, is_demo, created_at FROM profiles ORDER BY created_at DESC LIMIT 100').all();
  const purchases = db.prepare('SELECT * FROM purchases ORDER BY created_at DESC LIMIT 100').all();
  const webhookEvents = db.prepare('SELECT id, event_type, external_order_id, processed_at FROM webhook_events ORDER BY processed_at DESC LIMIT 50').all();
  const products = getCatalogFromDb();
  const affiliateProducts = db.prepare('SELECT * FROM affiliate_products ORDER BY category, name').all();
  const affiliateClicks = db.prepare(`
    SELECT ap.id, ap.name, COUNT(ac.id) as clicks
    FROM affiliate_products ap
    LEFT JOIN affiliate_clicks ac ON ac.affiliate_product_id = ap.id
    GROUP BY ap.id
    ORDER BY clicks DESC
  `).all();
  const aiMetrics = db.prepare(`
    SELECT COUNT(*) as total_calls,
           COALESCE(SUM(estimated_tokens), 0) as total_tokens,
           COALESCE(SUM(estimated_cost_usd), 0) as total_cost_usd,
           SUM(CASE WHEN status = 'failed' THEN 1 ELSE 0 END) as failed_calls
    FROM ai_usage
  `).get();
  const supportTickets = db.prepare('SELECT * FROM support_tickets ORDER BY created_at DESC LIMIT 50').all();
  const contentOverrides = db.prepare('SELECT entity_type, entity_id, review_status, published, updated_at FROM content_overrides').all();

  res.json({
    users,
    purchases,
    webhookEvents,
    products,
    affiliateProducts,
    affiliateClicks,
    aiMetrics,
    supportTickets,
    contentOverrides,
  });
});

app.patch('/api/admin/products/:id', requireAdmin, (req: AuthenticatedRequest, res) => {
  const { priceCents, aiCreditsGranted, checkoutUrl, caktoProductId, active } = req.body as {
    priceCents?: number;
    aiCreditsGranted?: number;
    checkoutUrl?: string;
    caktoProductId?: string;
    active?: boolean;
  };
  db.prepare(`
    UPDATE products
    SET price_cents = COALESCE(?, price_cents),
        ai_credits_granted = COALESCE(?, ai_credits_granted),
        checkout_url = COALESCE(?, checkout_url),
        cakto_product_id = COALESCE(?, cakto_product_id),
        active = COALESCE(?, active),
        updated_at = datetime('now')
    WHERE id = ?
  `).run(
    priceCents ?? null,
    aiCreditsGranted ?? null,
    checkoutUrl ?? null,
    caktoProductId ?? null,
    typeof active === 'boolean' ? (active ? 1 : 0) : null,
    req.params.id
  );
  db.prepare('INSERT INTO admin_audit_logs (id, admin_email, action, target_type, target_id, details_json) VALUES (?, ?, ?, ?, ?, ?)')
    .run(`aud_${crypto.randomUUID().slice(0, 12)}`, req.session!.email, 'update_product', 'product', req.params.id, JSON.stringify(req.body));
  return res.json({ ok: true, products: getCatalogFromDb() });
});

app.patch('/api/admin/affiliate-products/:id', requireAdmin, (req: AuthenticatedRequest, res) => {
  const { affiliateUrl, alternativeUrl, active, packaging, requiresRegulatoryCheck } = req.body as {
    affiliateUrl?: string;
    alternativeUrl?: string;
    active?: boolean;
    packaging?: string;
    requiresRegulatoryCheck?: boolean;
  };
  db.prepare(`
    UPDATE affiliate_products
    SET affiliate_url = COALESCE(?, affiliate_url),
        alternative_url = COALESCE(?, alternative_url),
        active = COALESCE(?, active),
        packaging = COALESCE(?, packaging),
        requires_regulatory_check = COALESCE(?, requires_regulatory_check),
        last_verified_at = date('now')
    WHERE id = ?
  `).run(
    affiliateUrl ?? null,
    alternativeUrl ?? null,
    typeof active === 'boolean' ? (active ? 1 : 0) : null,
    packaging ?? null,
    typeof requiresRegulatoryCheck === 'boolean' ? (requiresRegulatoryCheck ? 1 : 0) : null,
    req.params.id
  );
  db.prepare('INSERT INTO admin_audit_logs (id, admin_email, action, target_type, target_id, details_json) VALUES (?, ?, ?, ?, ?, ?)')
    .run(`aud_${crypto.randomUUID().slice(0, 12)}`, req.session!.email, 'update_affiliate', 'affiliate_product', req.params.id, JSON.stringify(req.body));
  return res.json({ ok: true });
});

app.post('/api/admin/users/:userId/entitlements', requireAdmin, (req: AuthenticatedRequest, res) => {
  const { entitlementKey, grant } = req.body as { entitlementKey: EntitlementKey; grant: boolean };
  if (!entitlementKey) return res.status(400).json({ error: 'Permissão inválida.' });
  if (grant) {
    db.prepare(`
      INSERT INTO entitlements (id, user_id, entitlement_key, granted_at, revoked_at)
      VALUES (?, ?, ?, datetime('now'), NULL)
      ON CONFLICT(user_id, entitlement_key) DO UPDATE SET revoked_at = NULL
    `).run(`ent_${crypto.randomUUID().slice(0, 12)}`, req.params.userId, entitlementKey);
  } else {
    db.prepare("UPDATE entitlements SET revoked_at = datetime('now') WHERE user_id = ? AND entitlement_key = ?").run(
      req.params.userId,
      entitlementKey
    );
  }
  return res.json({ ok: true });
});

app.post('/api/admin/simulate-cakto', requireAdmin, (req: AuthenticatedRequest, res) => {
  const result = processCaktoWebhook(req.body, { skipSecretCheck: true });
  db.prepare('INSERT INTO admin_audit_logs (id, admin_email, action, target_type, target_id, details_json) VALUES (?, ?, ?, ?, ?, ?)')
    .run(`aud_${crypto.randomUUID().slice(0, 12)}`, req.session!.email, 'simulate_cakto_webhook', 'webhook', req.body?.data?.id || 'test', JSON.stringify(req.body));
  return res.status(result.status).json(result);
});

app.post('/api/admin/content-override', requireAdmin, (req: AuthenticatedRequest, res) => {
  const { entityType, entityId, payload, reviewStatus, published } = req.body as {
    entityType: string;
    entityId: string;
    payload: Record<string, unknown>;
    reviewStatus?: string;
    published?: boolean;
  };
  db.prepare(`
    INSERT INTO content_overrides (entity_type, entity_id, payload_json, review_status, published, updated_at)
    VALUES (?, ?, ?, ?, ?, datetime('now'))
    ON CONFLICT(entity_type, entity_id) DO UPDATE SET
      payload_json = excluded.payload_json,
      review_status = excluded.review_status,
      published = excluded.published,
      updated_at = datetime('now')
  `).run(entityType, entityId, JSON.stringify(payload || {}), reviewStatus || 'approved', published === false ? 0 : 1);
  return res.json({ ok: true });
});

app.patch('/api/admin/support/:id', requireAdmin, (req, res) => {
  const { status } = req.body as { status: string };
  db.prepare('UPDATE support_tickets SET status = ? WHERE id = ?').run(status || 'resolved', req.params.id);
  return res.json({ ok: true });
});

// ---------- VITE / STATIC SERVING ----------
async function startServer() {
  const PORT = Number(process.env.APP_PORT || 3000);
  const isProd = process.env.NODE_ENV === 'production' && fs.existsSync(path.resolve(process.cwd(), 'dist'));

  if (isProd) {
    const distPath = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  } else {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Dieta Selvagem server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
