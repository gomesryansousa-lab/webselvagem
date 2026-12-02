import crypto from 'node:crypto';
import { db } from './db';
import {
  mapCaktoEventToStatus,
  mapCaktoPayloadToProductSlug,
  resolveAccessFromPurchases,
  verifyCaktoSecret,
} from '../src/lib/domainRules';
import { CaktoWebhookPayload, EntitlementKey, ProductConfig } from '../src/types/domain';

export function getCatalogFromDb(): ProductConfig[] {
  const rows = db.prepare('SELECT * FROM products').all() as Record<string, unknown>[];
  return rows.map((r) => ({
    id: String(r.id),
    caktoProductId: String(r.cakto_product_id),
    slug: r.slug as ProductConfig['slug'],
    name: String(r.name),
    priceCents: Number(r.price_cents),
    isBasePlan: Boolean(r.is_base_plan),
    aiCreditsGranted: Number(r.ai_credits_granted),
    entitlements: JSON.parse(String(r.entitlements_json || '[]')) as EntitlementKey[],
    checkoutUrl: String(r.checkout_url || ''),
    active: Boolean(r.active),
  }));
}

export function recalculateUserAccess(userId: string) {
  const catalog = getCatalogFromDb();
  const purchases = db
    .prepare('SELECT id, product_id, status, amount_cents FROM purchases WHERE user_id = ?')
    .all(userId) as { id: string; product_id: string; status: 'approved' | 'refunded' | 'chargeback' | 'refused'; amount_cents: number }[];

  const resolved = resolveAccessFromPurchases(
    purchases.map((p) => ({ productId: p.product_id, status: p.status, amountCents: p.amount_cents })),
    catalog
  );

  db.prepare(`
    UPDATE profiles
    SET plan = ?, ai_credits_total = ?, updated_at = datetime('now')
    WHERE id = ?
  `).run(resolved.plan, resolved.aiCreditsTotal, userId);

  // Sync entitlements atomically: revoke all first, then grant active
  db.prepare("UPDATE entitlements SET revoked_at = datetime('now') WHERE user_id = ?").run(userId);
  const upsertEnt = db.prepare(`
    INSERT INTO entitlements (id, user_id, entitlement_key, granted_at, revoked_at)
    VALUES (?, ?, ?, datetime('now'), NULL)
    ON CONFLICT(user_id, entitlement_key) DO UPDATE SET revoked_at = NULL, granted_at = datetime('now')
  `);
  for (const ent of resolved.entitlements) {
    upsertEnt.run(`ent_${crypto.randomUUID().slice(0, 12)}`, userId, ent);
  }

  return resolved;
}

export function processCaktoWebhook(
  payload: CaktoWebhookPayload,
  options: { skipSecretCheck?: boolean } = {}
): { ok: boolean; status: number; message: string; duplicate?: boolean; access?: ReturnType<typeof recalculateUserAccess> } {
  const expectedSecret = process.env.CAKTO_WEBHOOK_SECRET;
  if (!options.skipSecretCheck) {
    if (!expectedSecret) {
      return { ok: false, status: 503, message: 'CAKTO_WEBHOOK_SECRET não configurado no servidor.' };
    }
    if (!verifyCaktoSecret(payload.secret, expectedSecret)) {
      return { ok: false, status: 401, message: 'Assinatura/secret do webhook Cakto inválido.' };
    }
  }

  const event = payload.event;
  const orderId = payload.data?.id;
  const buyerEmail = payload.data?.customer?.email?.trim().toLowerCase();
  const buyerName = payload.data?.customer?.name?.trim() || 'Membro Selvagem';

  if (!event || !orderId) {
    return { ok: false, status: 400, message: 'Payload incompleto: event e data.id são obrigatórios.' };
  }

  const idempotencyKey = `${event}:${orderId}`;
  const alreadyProcessed = db
    .prepare('SELECT id FROM webhook_events WHERE idempotency_key = ?')
    .get(idempotencyKey);

  if (alreadyProcessed) {
    return { ok: true, status: 200, message: 'Evento já processado anteriormente (idempotente).', duplicate: true };
  }

  const mappedStatus = mapCaktoEventToStatus(event);
  db.prepare(
    'INSERT INTO webhook_events (id, provider, event_type, external_order_id, idempotency_key, payload_json) VALUES (?, ?, ?, ?, ?, ?)'
  ).run(`wh_${crypto.randomUUID().slice(0, 12)}`, 'cakto', event, orderId, idempotencyKey, JSON.stringify(payload));

  if (mappedStatus === 'ignored') {
    return { ok: true, status: 200, message: `Evento informativo registrado: ${event}.` };
  }

  if (!buyerEmail) {
    return { ok: false, status: 400, message: 'E-mail do comprador ausente no payload Cakto.' };
  }

  // Ensure profile exists without resetting existing onboarding/progress
  let profile = db.prepare('SELECT id FROM profiles WHERE LOWER(email) = ?').get(buyerEmail) as { id: string } | undefined;
  if (!profile) {
    const newId = `usr_${crypto.randomUUID().slice(0, 12)}`;
    db.prepare('INSERT INTO profiles (id, email, name) VALUES (?, ?, ?)').run(newId, buyerEmail, buyerName);
    profile = { id: newId };
  }

  const catalog = getCatalogFromDb();
  const product = mapCaktoPayloadToProductSlug(payload, catalog);
  if (!product) {
    return { ok: false, status: 422, message: 'Produto Cakto não mapeado no catálogo.' };
  }

  const amountCents = Math.round(Number(payload.data?.amount ?? product.priceCents / 100) * 100);
  const existingPurchase = db.prepare('SELECT id FROM purchases WHERE cakto_order_id = ?').get(orderId) as
    | { id: string }
    | undefined;

  if (existingPurchase) {
    db.prepare("UPDATE purchases SET status = ?, updated_at = datetime('now') WHERE id = ?").run(
      mappedStatus,
      existingPurchase.id
    );
  } else {
    const purchaseId = `pur_${crypto.randomUUID().slice(0, 12)}`;
    db.prepare(`
      INSERT INTO purchases (id, user_id, buyer_email, cakto_order_id, parent_order_id, offer_type, product_id, status, amount_cents, payment_method)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      purchaseId,
      profile.id,
      buyerEmail,
      orderId,
      payload.data?.parent_order || null,
      payload.data?.offer_type || 'main',
      product.id,
      mappedStatus,
      amountCents,
      payload.data?.paymentMethod || 'unknown'
    );

    db.prepare(
      'INSERT INTO purchase_items (id, purchase_id, product_id, quantity, unit_price_cents) VALUES (?, ?, ?, 1, ?)'
    ).run(`pi_${crypto.randomUUID().slice(0, 12)}`, purchaseId, product.id, amountCents);
  }

  const access = recalculateUserAccess(profile.id);
  return {
    ok: true,
    status: 200,
    message: `Compra ${orderId} processada (${mappedStatus}) para ${buyerEmail}.`,
    access,
  };
}
