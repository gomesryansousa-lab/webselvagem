import crypto from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';
import { db, getSupabaseAdmin } from './db';
import { EntitlementKey, PlanTier, UserProfile } from '../src/types/domain';

const SESSION_SECRET = process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');
const COOKIE_NAME = 'ds_session';
const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000; // 30 days persistent session

export interface SessionPayload {
  userId: string;
  email: string;
  isDemo: boolean;
  isAdmin: boolean;
  exp: number;
}

export interface AuthenticatedRequest extends Request {
  session?: SessionPayload;
}

function hashValue(val: string): string {
  return crypto.createHash('sha256').update(`${SESSION_SECRET}:${val}`).digest('hex');
}

export function signSessionToken(payload: Omit<SessionPayload, 'exp'>): string {
  const full: SessionPayload = { ...payload, exp: Date.now() + SESSION_TTL_MS };
  const body = Buffer.from(JSON.stringify(full)).toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(body).digest('base64url');
  return `${body}.${sig}`;
}

export function verifySessionToken(token: string | undefined): SessionPayload | null {
  if (!token) return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [body, sig] = parts;
  const expectedSig = crypto.createHmac('sha256', SESSION_SECRET).update(body).digest('base64url');
  const a = Buffer.from(sig, 'utf8');
  const b = Buffer.from(expectedSig, 'utf8');
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  try {
    const parsed = JSON.parse(Buffer.from(body, 'base64url').toString('utf8')) as SessionPayload;
    if (!parsed.exp || parsed.exp < Date.now()) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function setSessionCookie(res: Response, token: string) {
  res.cookie(COOKIE_NAME, token, {
    httpOnly: true,
    secure: true,
    sameSite: 'none',
    partitioned: true,
    maxAge: SESSION_TTL_MS,
    path: '/',
  });
}

export function clearSessionCookie(res: Response) {
  res.clearCookie(COOKIE_NAME, {
    httpOnly: true,
    secure: true,
    sameSite: 'none',
    partitioned: true,
    path: '/',
  });
}

function extractToken(req: Request): string | undefined {
  const authHeader = req.headers.authorization;
  if (authHeader?.startsWith('Bearer ')) {
    return authHeader.slice(7).trim();
  }
  const rawCookie = req.headers.cookie;
  if (rawCookie) {
    for (const part of rawCookie.split(';')) {
      const [k, ...v] = part.trim().split('=');
      if (k === COOKIE_NAME) {
        return decodeURIComponent(v.join('='));
      }
    }
  }
  return undefined;
}

export function getOptionalSession(req: Request) {
  const token = extractToken(req);
  return verifySessionToken(token);
}

export function requireAuth(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  const token = extractToken(req);
  const session = verifySessionToken(token);
  if (!session) {
    return res.status(401).json({ error: 'Sessão expirada ou não autenticada.' });
  }
  req.session = session;
  return next();
}

export function requireAdmin(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  const token = extractToken(req);
  const session = verifySessionToken(token);
  if (!session || !session.isAdmin) {
    return res.status(403).json({ error: 'Acesso restrito a administradores.' });
  }
  req.session = session;
  return next();
}

export function requireEntitlement(entitlement: EntitlementKey) {
  return (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    if (!req.session) {
      return res.status(401).json({ error: 'Não autenticado.' });
    }
    const row = db
      .prepare('SELECT 1 FROM entitlements WHERE user_id = ? AND entitlement_key = ? AND revoked_at IS NULL')
      .get(req.session.userId, entitlement);
    if (!row && !req.session.isAdmin) {
      return res.status(403).json({
        error: 'Conteúdo exclusivo não liberado no seu plano atual.',
        requiredEntitlement: entitlement,
      });
    }
    return next();
  };
}

export function getUserProfileWithEntitlements(userId: string): UserProfile | null {
  const row = db.prepare('SELECT * FROM profiles WHERE id = ?').get(userId) as Record<string, unknown> | undefined;
  if (!row) return null;

  const entRows = db
    .prepare('SELECT entitlement_key FROM entitlements WHERE user_id = ? AND revoked_at IS NULL')
    .all(userId) as { entitlement_key: EntitlementKey }[];

  const aiTotal = Number(row.ai_credits_total || 0);
  const aiUsed = Number(row.ai_credits_used || 0);

  return {
    id: String(row.id),
    email: String(row.email),
    name: String(row.name || 'Membro Selvagem'),
    avatarUrl: row.avatar_url ? String(row.avatar_url) : undefined,
    plan: (row.plan as PlanTier) || PlanTier.NONE,
    entitlements: entRows.map((e) => e.entitlement_key),
    aiCreditsTotal: aiTotal,
    aiCreditsUsed: aiUsed,
    aiCreditsRemaining: Math.max(0, aiTotal - aiUsed),
    onboardingCompleted: Boolean(row.onboarding_completed),
    objective: row.objective ? String(row.objective) : undefined,
    mealPrepAvailability: row.meal_prep_availability ? String(row.meal_prep_availability) : undefined,
    dailyWaterGoalMl: Number(row.daily_water_goal_ml || 2500),
    lgpdAiConsent: Boolean(row.lgpd_ai_consent),
    lgpdPhotoConsent: Boolean(row.lgpd_photo_consent),
    notificationsEnabled: Boolean(row.notifications_enabled),
    isDemo: Boolean(row.is_demo),
    isAdmin: Boolean(row.is_admin),
    createdAt: String(row.created_at),
  };
}

export async function requestPasswordlessOtp(emailRaw: string, appOrigin: string) {
  const email = emailRaw.trim().toLowerCase();
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return { ok: false, status: 400, error: 'Informe um e-mail válido.' };
  }

  // Check if user has an approved purchase OR is an existing profile with active access or admin
  const approvedPurchase = db
    .prepare("SELECT id FROM purchases WHERE LOWER(buyer_email) = ? AND status = 'approved' LIMIT 1")
    .get(email);
  const profile = db.prepare('SELECT id, is_admin, plan FROM profiles WHERE LOWER(email) = ?').get(email) as
    | { id: string; is_admin: number; plan: string }
    | undefined;

  const hasAccess = Boolean(approvedPurchase) || Boolean(profile && (profile.is_admin === 1 || profile.plan !== 'none'));
  if (!hasAccess) {
    return {
      ok: false,
      status: 404,
      error:
        'Não encontramos uma compra aprovada para este e-mail. Verifique se digitou o mesmo e-mail usado no checkout da Cakto ou fale com o suporte.',
    };
  }

  // Rate limit: max 1 OTP per 30 seconds per email
  const recent = db
    .prepare('SELECT created_at FROM otp_challenges WHERE email = ? ORDER BY created_at DESC LIMIT 1')
    .get(email) as { created_at: string } | undefined;
  if (recent) {
    const elapsedMs = Date.now() - new Date(recent.created_at + 'Z').getTime();
    if (elapsedMs >= 0 && elapsedMs < 25_000) {
      return {
        ok: false,
        status: 429,
        error: 'Aguarde alguns segundos antes de solicitar um novo código.',
      };
    }
  }

  // If Supabase is configured, trigger real Supabase OTP / Magic Link email
  const supabase = getSupabaseAdmin();
  if (supabase && process.env.VITE_SUPABASE_URL && process.env.VITE_SUPABASE_ANON_KEY) {
    const { error } = await supabase.auth.signInWithOtp({
      email,
      options: {
        shouldCreateUser: true,
        emailRedirectTo: `${appOrigin}/`,
      },
    });
    if (error) {
      return { ok: false, status: 502, error: `Erro ao enviar código pelo Supabase: ${error.message}` };
    }
    return {
      ok: true,
      provider: 'supabase',
      message: 'Enviamos um código de 6 dígitos e um link seguro de acesso para o seu e-mail.',
    };
  }

  // Server-backed 6-digit OTP + Magic Link challenge (never auto-logs in without verifying code)
  const code = String(crypto.randomInt(100000, 999999));
  const magicToken = crypto.randomBytes(24).toString('base64url');
  const id = `otp_${crypto.randomUUID()}`;
  const expiresAt = Date.now() + 10 * 60 * 1000;

  db.prepare(
    'INSERT INTO otp_challenges (id, email, code_hash, magic_token_hash, expires_at) VALUES (?, ?, ?, ?, ?)'
  ).run(id, email, hashValue(code), hashValue(magicToken), expiresAt);

  console.info(`[AUTH OTP] Código emitido para ${email} (expira em 10 min)`);

  const allowSandboxHint = process.env.SANDBOX_OTP_PREVIEW === 'true';

  return {
    ok: true,
    provider: 'local_otp',
    message: allowSandboxHint
      ? 'Modo de homologação ativo: utilize o código OTP de 6 dígitos exibido abaixo.'
      : 'Código de 6 dígitos gerado no servidor. Para recebê-lo por e-mail, configure as variáveis do Supabase Auth ou entre pela área Administração.',
    ...(allowSandboxHint
      ? {
          sandboxOtpPreview: code,
          sandboxMagicLink: `${appOrigin}/?magic_token=${encodeURIComponent(magicToken)}&email=${encodeURIComponent(email)}`,
        }
      : {}),
  };
}

export async function verifyPasswordlessOtp(emailRaw: string, codeRaw: string) {
  const email = emailRaw.trim().toLowerCase();
  const code = codeRaw.trim();
  if (!email || !/^\d{6}$/.test(code)) {
    return { ok: false, status: 400, error: 'Informe um código válido de 6 dígitos.' };
  }

  const supabase = getSupabaseAdmin();
  if (supabase && process.env.VITE_SUPABASE_URL && process.env.VITE_SUPABASE_ANON_KEY) {
    const { data, error } = await supabase.auth.verifyOtp({
      email,
      token: code,
      type: 'email',
    });
    if (error || !data.user) {
      return { ok: false, status: 401, error: 'Código inválido ou expirado.' };
    }
    const profile = ensureBuyerProfileLoaded(email);
    if (!profile) {
      return { ok: false, status: 403, error: 'Acesso não encontrado ou assinatura reembolsada.' };
    }
    return { ok: true, profile };
  }

  const challenge = db
    .prepare('SELECT * FROM otp_challenges WHERE email = ? AND used = 0 ORDER BY created_at DESC LIMIT 1')
    .get(email) as
    | { id: string; code_hash: string; attempts: number; expires_at: number }
    | undefined;

  if (!challenge) {
    return { ok: false, status: 401, error: 'Solicite um novo código de acesso para continuar.' };
  }
  if (challenge.expires_at < Date.now()) {
    return { ok: false, status: 401, error: 'Código expirado. Solicite um novo código.' };
  }
  if (challenge.attempts >= 5) {
    return { ok: false, status: 429, error: 'Muitas tentativas incorretas. Solicite um novo código.' };
  }

  const providedHash = hashValue(code);
  const a = Buffer.from(providedHash, 'utf8');
  const b = Buffer.from(challenge.code_hash, 'utf8');
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    db.prepare('UPDATE otp_challenges SET attempts = attempts + 1 WHERE id = ?').run(challenge.id);
    return { ok: false, status: 401, error: 'Código de 6 dígitos incorreto.' };
  }

  db.prepare('UPDATE otp_challenges SET used = 1 WHERE id = ?').run(challenge.id);
  const profile = ensureBuyerProfileLoaded(email);
  if (!profile) {
    return { ok: false, status: 403, error: 'Nenhuma compra ativa encontrada para este e-mail.' };
  }
  return { ok: true, profile };
}

export function verifyMagicLinkToken(emailRaw: string, tokenRaw: string) {
  const email = emailRaw.trim().toLowerCase();
  const token = tokenRaw.trim();
  if (!email || !token) return { ok: false, status: 400, error: 'Link inválido.' };

  const challenge = db
    .prepare('SELECT * FROM otp_challenges WHERE email = ? AND used = 0 ORDER BY created_at DESC LIMIT 1')
    .get(email) as { id: string; magic_token_hash: string; expires_at: number } | undefined;

  if (!challenge || challenge.expires_at < Date.now()) {
    return { ok: false, status: 401, error: 'Link expirado. Solicite um novo código.' };
  }

  const providedHash = hashValue(token);
  const a = Buffer.from(providedHash, 'utf8');
  const b = Buffer.from(challenge.magic_token_hash, 'utf8');
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return { ok: false, status: 401, error: 'Link inválido.' };
  }

  db.prepare('UPDATE otp_challenges SET used = 1 WHERE id = ?').run(challenge.id);
  const profile = ensureBuyerProfileLoaded(email);
  if (!profile) {
    return { ok: false, status: 403, error: 'Nenhuma compra ativa encontrada para este e-mail.' };
  }
  return { ok: true, profile };
}

function ensureBuyerProfileLoaded(email: string): UserProfile | null {
  const row = db.prepare('SELECT id, plan, is_admin FROM profiles WHERE LOWER(email) = ?').get(email) as
    | { id: string; plan: string; is_admin: number }
    | undefined;
  if (!row) return null;
  if (row.plan === 'none' && row.is_admin !== 1) return null;
  return getUserProfileWithEntitlements(row.id);
}

export function hashPasswordScrypt(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPasswordScrypt(password: string, stored: string): boolean {
  const [salt, hash] = stored.split(':');
  if (!salt || !hash) return false;
  const derived = crypto.scryptSync(password, salt, 64);
  const storedBuf = Buffer.from(hash, 'hex');
  if (derived.length !== storedBuf.length) return false;
  return crypto.timingSafeEqual(derived, storedBuf);
}
