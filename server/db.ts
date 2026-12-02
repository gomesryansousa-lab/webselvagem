import Database from 'better-sqlite3';
import fs from 'node:fs';
import path from 'node:path';
import { createClient, SupabaseClient } from '@supabase/supabase-js';
import { DEFAULT_PRODUCTS } from '../src/lib/domainRules';
import { DEFAULT_AFFILIATE_PRODUCTS } from '../src/data/emporioCatalog';
import { EntitlementKey, PlanTier } from '../src/types/domain';

const DB_DIR = path.resolve(process.cwd(), 'data');
if (!fs.existsSync(DB_DIR)) {
  fs.mkdirSync(DB_DIR, { recursive: true });
}

export const db = new Database(path.join(DB_DIR, 'dieta_selvagem.db'));
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

let supabaseAdminClient: SupabaseClient | null = null;
export function getSupabaseAdmin(): SupabaseClient | null {
  if (supabaseAdminClient) return supabaseAdminClient;
  const url = process.env.VITE_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.VITE_SUPABASE_ANON_KEY;
  if (url && key) {
    supabaseAdminClient = createClient(url, key, {
      auth: { autoRefreshToken: false, persistSession: false },
    });
  }
  return supabaseAdminClient;
}

export function initDatabase() {
  db.exec(`
    CREATE TABLE IF NOT EXISTS profiles (
      id TEXT PRIMARY KEY,
      email TEXT UNIQUE NOT NULL,
      name TEXT NOT NULL DEFAULT 'Membro Selvagem',
      avatar_url TEXT,
      plan TEXT NOT NULL DEFAULT 'none',
      ai_credits_total INTEGER NOT NULL DEFAULT 0,
      ai_credits_used INTEGER NOT NULL DEFAULT 0,
      onboarding_completed INTEGER NOT NULL DEFAULT 0,
      objective TEXT,
      meal_prep_availability TEXT,
      daily_water_goal_ml INTEGER NOT NULL DEFAULT 2500,
      lgpd_ai_consent INTEGER NOT NULL DEFAULT 0,
      lgpd_photo_consent INTEGER NOT NULL DEFAULT 0,
      notifications_enabled INTEGER NOT NULL DEFAULT 1,
      is_demo INTEGER NOT NULL DEFAULT 0,
      is_admin INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS products (
      id TEXT PRIMARY KEY,
      cakto_product_id TEXT UNIQUE NOT NULL,
      slug TEXT UNIQUE NOT NULL,
      name TEXT NOT NULL,
      price_cents INTEGER NOT NULL,
      is_base_plan INTEGER NOT NULL DEFAULT 0,
      ai_credits_granted INTEGER NOT NULL DEFAULT 0,
      entitlements_json TEXT NOT NULL,
      checkout_url TEXT DEFAULT '',
      active INTEGER NOT NULL DEFAULT 1,
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS purchases (
      id TEXT PRIMARY KEY,
      user_id TEXT REFERENCES profiles(id) ON DELETE CASCADE,
      buyer_email TEXT NOT NULL,
      cakto_order_id TEXT UNIQUE NOT NULL,
      parent_order_id TEXT,
      offer_type TEXT NOT NULL DEFAULT 'main',
      product_id TEXT NOT NULL,
      status TEXT NOT NULL,
      amount_cents INTEGER NOT NULL DEFAULT 0,
      payment_method TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS purchase_items (
      id TEXT PRIMARY KEY,
      purchase_id TEXT NOT NULL REFERENCES purchases(id) ON DELETE CASCADE,
      product_id TEXT NOT NULL REFERENCES products(id),
      quantity INTEGER NOT NULL DEFAULT 1,
      unit_price_cents INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS entitlements (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
      entitlement_key TEXT NOT NULL,
      source_purchase_id TEXT,
      granted_at TEXT NOT NULL DEFAULT (datetime('now')),
      revoked_at TEXT,
      UNIQUE(user_id, entitlement_key)
    );

    CREATE TABLE IF NOT EXISTS otp_challenges (
      id TEXT PRIMARY KEY,
      email TEXT NOT NULL,
      code_hash TEXT NOT NULL,
      magic_token_hash TEXT NOT NULL,
      attempts INTEGER NOT NULL DEFAULT 0,
      expires_at INTEGER NOT NULL,
      used INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS admin_credentials (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      email TEXT NOT NULL,
      password_hash TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS lesson_progress (
      user_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
      lesson_id TEXT NOT NULL,
      completed INTEGER NOT NULL DEFAULT 0,
      completed_at TEXT,
      PRIMARY KEY (user_id, lesson_id)
    );

    CREATE TABLE IF NOT EXISTS daily_progress (
      user_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
      day INTEGER NOT NULL,
      completed INTEGER NOT NULL DEFAULT 0,
      completed_checklist_json TEXT NOT NULL DEFAULT '[]',
      challenge_completed INTEGER NOT NULL DEFAULT 0,
      notes TEXT DEFAULT '',
      skipped_activities_json TEXT NOT NULL DEFAULT '[]',
      completed_at TEXT,
      PRIMARY KEY (user_id, day)
    );

    CREATE TABLE IF NOT EXISTS favorites (
      user_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
      recipe_id TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      PRIMARY KEY (user_id, recipe_id)
    );

    CREATE TABLE IF NOT EXISTS shopping_lists (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
      title TEXT NOT NULL,
      is_active INTEGER NOT NULL DEFAULT 1,
      items_json TEXT NOT NULL DEFAULT '[]',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS water_logs (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
      amount_ml INTEGER NOT NULL,
      logged_date TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS user_achievements (
      user_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
      achievement_id TEXT NOT NULL,
      unlocked_at TEXT NOT NULL DEFAULT (datetime('now')),
      PRIMARY KEY (user_id, achievement_id)
    );

    CREATE TABLE IF NOT EXISTS affiliate_products (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      category TEXT NOT NULL,
      description TEXT NOT NULL,
      image_url TEXT NOT NULL,
      packaging TEXT NOT NULL,
      manufacturer_or_seller TEXT NOT NULL,
      platform TEXT NOT NULL,
      affiliate_url TEXT NOT NULL DEFAULT '',
      alternative_url TEXT NOT NULL DEFAULT '',
      active INTEGER NOT NULL DEFAULT 1,
      requires_regulatory_check INTEGER NOT NULL DEFAULT 0,
      last_verified_at TEXT NOT NULL,
      safety_notes TEXT NOT NULL DEFAULT ''
    );

    CREATE TABLE IF NOT EXISTS affiliate_clicks (
      id TEXT PRIMARY KEY,
      affiliate_product_id TEXT NOT NULL REFERENCES affiliate_products(id) ON DELETE CASCADE,
      user_id TEXT,
      source_context TEXT NOT NULL DEFAULT 'app',
      clicked_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS ai_conversations (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
      title TEXT NOT NULL DEFAULT 'Nova conversa',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS ai_messages (
      id TEXT PRIMARY KEY,
      conversation_id TEXT NOT NULL REFERENCES ai_conversations(id) ON DELETE CASCADE,
      user_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
      role TEXT NOT NULL,
      content TEXT NOT NULL,
      has_image INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS ai_usage (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
      model_name TEXT NOT NULL,
      has_image INTEGER NOT NULL DEFAULT 0,
      estimated_tokens INTEGER NOT NULL DEFAULT 0,
      estimated_cost_usd REAL NOT NULL DEFAULT 0,
      status TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS weekly_reports (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
      week_number INTEGER NOT NULL,
      summary_json TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS certificates (
      id TEXT PRIMARY KEY,
      user_id TEXT UNIQUE NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
      participant_name TEXT NOT NULL,
      completed_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS webhook_events (
      id TEXT PRIMARY KEY,
      provider TEXT NOT NULL DEFAULT 'cakto',
      event_type TEXT NOT NULL,
      external_order_id TEXT NOT NULL,
      idempotency_key TEXT UNIQUE NOT NULL,
      payload_json TEXT NOT NULL,
      processed_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS support_tickets (
      id TEXT PRIMARY KEY,
      email TEXT NOT NULL,
      name TEXT NOT NULL DEFAULT '',
      subject TEXT NOT NULL,
      message TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'open',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS content_overrides (
      entity_type TEXT NOT NULL,
      entity_id TEXT NOT NULL,
      payload_json TEXT NOT NULL,
      review_status TEXT NOT NULL DEFAULT 'approved',
      published INTEGER NOT NULL DEFAULT 1,
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      PRIMARY KEY (entity_type, entity_id)
    );

    CREATE TABLE IF NOT EXISTS admin_audit_logs (
      id TEXT PRIMARY KEY,
      admin_email TEXT NOT NULL,
      action TEXT NOT NULL,
      target_type TEXT NOT NULL,
      target_id TEXT,
      details_json TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
  `);

  // Seed products
  const insertProduct = db.prepare(`
    INSERT OR IGNORE INTO products (id, cakto_product_id, slug, name, price_cents, is_base_plan, ai_credits_granted, entitlements_json, checkout_url, active)
    VALUES (@id, @caktoProductId, @slug, @name, @priceCents, @isBasePlan, @aiCreditsGranted, @entitlementsJson, @checkoutUrl, @active)
  `);
  for (const p of DEFAULT_PRODUCTS) {
    insertProduct.run({
      id: p.id,
      caktoProductId: p.caktoProductId,
      slug: p.slug,
      name: p.name,
      priceCents: p.priceCents,
      isBasePlan: p.isBasePlan ? 1 : 0,
      aiCreditsGranted: p.aiCreditsGranted,
      entitlementsJson: JSON.stringify(p.entitlements),
      checkoutUrl: p.checkoutUrl,
      active: p.active ? 1 : 0,
    });
  }

  // Seed affiliate products
  const insertAff = db.prepare(`
    INSERT OR IGNORE INTO affiliate_products (
      id, name, category, description, image_url, packaging, manufacturer_or_seller,
      platform, affiliate_url, alternative_url, active, requires_regulatory_check, last_verified_at, safety_notes
    ) VALUES (
      @id, @name, @category, @description, @image, @packaging, @manufacturerOrSeller,
      @platform, @affiliateUrl, @alternativeUrl, @active, @requiresRegulatoryCheck, @lastVerifiedAt, @safetyNotes
    )
  `);
  for (const aff of DEFAULT_AFFILIATE_PRODUCTS) {
    insertAff.run({
      ...aff,
      active: aff.active ? 1 : 0,
      requiresRegulatoryCheck: aff.requiresRegulatoryCheck ? 1 : 0,
    });
  }

  // Seed isolated Demo User (explicitly flagged is_demo = 1, fictional demo progress)
  const demoId = 'user_demo_selvagem';
  const existingDemo = db.prepare('SELECT id FROM profiles WHERE id = ?').get(demoId);
  if (!existingDemo) {
    db.prepare(`
      INSERT INTO profiles (id, email, name, plan, ai_credits_total, ai_credits_used, onboarding_completed, objective, meal_prep_availability, daily_water_goal_ml, lgpd_ai_consent, lgpd_photo_consent, is_demo)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)
    `).run(
      demoId,
      'demo@dietaselvagem.app',
      'Visitante Demonstração',
      PlanTier.PLUS,
      90,
      2,
      1,
      'Energia e disposição',
      '15 a 30 minutos por dia',
      2500,
      1,
      1
    );

    const plusEnts = Object.values(EntitlementKey);
    const insEnt = db.prepare('INSERT OR IGNORE INTO entitlements (id, user_id, entitlement_key) VALUES (?, ?, ?)');
    for (const ent of plusEnts) {
      insEnt.run(`ent_demo_${ent}`, demoId, ent);
    }

    // Seed 2 completed demo days + water log so demo dashboard looks alive
    const today = new Date().toISOString().slice(0, 10);
    db.prepare('INSERT OR IGNORE INTO daily_progress (user_id, day, completed, completed_checklist_json, challenge_completed, notes, completed_at) VALUES (?, 1, 1, ?, 1, ?, datetime("now", "-2 days"))')
      .run(demoId, JSON.stringify(['Ler a mensagem do Dia 1', 'Adaptar ou preparar 2 refeições naturais hoje', 'Registrar sua hidratação ao longo do dia']), 'Organizei os ovos e frutas na geladeira.');
    db.prepare('INSERT OR IGNORE INTO daily_progress (user_id, day, completed, completed_checklist_json, challenge_completed, notes, completed_at) VALUES (?, 2, 1, ?, 1, ?, datetime("now", "-1 days"))')
      .run(demoId, JSON.stringify(['Ler rótulos de 2 itens na despensa', 'Incluir 1 legume ou verdura no almoço e no jantar', 'Concluir desafio de hidratação']), 'Troquei o biscoito da tarde por banana e ovos.');
    db.prepare('INSERT OR IGNORE INTO user_achievements (user_id, achievement_id) VALUES (?, ?)').run(demoId, 'ach_primeiro_passo');
    db.prepare('INSERT OR IGNORE INTO water_logs (id, user_id, amount_ml, logged_date) VALUES (?, ?, ?, ?)').run('w_demo_1', demoId, 500, today);
    db.prepare('INSERT OR IGNORE INTO water_logs (id, user_id, amount_ml, logged_date) VALUES (?, ?, ?, ?)').run('w_demo_2', demoId, 300, today);
    db.prepare('INSERT OR IGNORE INTO favorites (user_id, recipe_id) VALUES (?, ?)').run(demoId, 'rec_cafe_01');
    db.prepare('INSERT OR IGNORE INTO favorites (user_id, recipe_id) VALUES (?, ?)').run(demoId, 'rec_almoco_01');
  }

  // Provision owner access (gomesryansousa@gmail.com) with full Plus plan, entitlements, and admin flag
  // Authentication via OTP/Magic Link or Admin passcode is still strictly required.
  const ownerEmail = (process.env.OWNER_ACCESS_EMAIL || 'gomesryansousa@gmail.com').trim().toLowerCase();
  const existingOwner = db
    .prepare('SELECT id, ai_credits_total FROM profiles WHERE LOWER(email) = ?')
    .get(ownerEmail) as { id: string; ai_credits_total: number } | undefined;

  const ownerId = existingOwner?.id || 'user_owner_ryan';
  if (!existingOwner) {
    db.prepare(`
      INSERT INTO profiles (id, email, name, plan, ai_credits_total, ai_credits_used, onboarding_completed, daily_water_goal_ml, is_demo, is_admin)
      VALUES (?, ?, ?, ?, ?, 0, 0, 2500, 0, 1)
    `).run(ownerId, ownerEmail, 'Ryan Gomes', PlanTier.PLUS, 90);
  } else {
    db.prepare(`
      UPDATE profiles
      SET plan = ?,
          ai_credits_total = MAX(ai_credits_total, 90),
          is_admin = 1,
          updated_at = datetime('now')
      WHERE id = ?
    `).run(PlanTier.PLUS, ownerId);
  }

  db.prepare(`
    INSERT OR IGNORE INTO purchases (id, user_id, buyer_email, cakto_order_id, offer_type, product_id, status, amount_cents, payment_method)
    VALUES (?, ?, ?, ?, 'main', 'prod_plus', 'approved', 4990, 'owner_grant')
  `).run('pur_owner_plus_01', ownerId, ownerEmail, 'cakto_owner_ryan_plus');

  db.prepare(`
    INSERT OR IGNORE INTO purchase_items (id, purchase_id, product_id, quantity, unit_price_cents)
    VALUES (?, 'pur_owner_plus_01', 'prod_plus', 1, 4990)
  `).run('pi_owner_plus_01');

  const allEntitlements = Object.values(EntitlementKey);
  const upsertOwnerEnt = db.prepare(`
    INSERT INTO entitlements (id, user_id, entitlement_key, source_purchase_id, granted_at, revoked_at)
    VALUES (?, ?, ?, 'pur_owner_plus_01', datetime('now'), NULL)
    ON CONFLICT(user_id, entitlement_key) DO UPDATE SET revoked_at = NULL
  `);
  for (const ent of allEntitlements) {
    upsertOwnerEnt.run(`ent_owner_${ent}`, ownerId, ent);
  }
}
