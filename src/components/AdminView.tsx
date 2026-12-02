import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Bot,
  LifeBuoy,
  Lock,
  Package,
  RefreshCw,
  ShieldCheck,
  Store,
  Users,
  Webhook,
} from 'lucide-react';
import { apiFetch, setInMemoryToken } from '../lib/apiClient';
import { AffiliateProduct, EntitlementKey, ProductConfig, UserProfile } from '../types/domain';

interface AdminViewProps {
  currentUser: UserProfile | null;
  onAuthenticated: (user: UserProfile) => void;
  onBack: () => void;
}

interface AdminOverviewData {
  users: Array<{
    id: string;
    email: string;
    name: string;
    plan: string;
    ai_credits_total: number;
    ai_credits_used: number;
    is_demo: number;
  }>;
  purchases: Array<{
    id: string;
    user_id: string;
    product_id: string;
    cakto_order_id: string;
    status: string;
    amount_cents: number;
    created_at: string;
  }>;
  webhookEvents: Array<{
    id: string;
    event_type: string;
    external_order_id: string;
    processed_at: string;
  }>;
  products: ProductConfig[];
  affiliateProducts: Array<Record<string, unknown>>;
  affiliateClicks: Array<{ id: string; name: string; clicks: number }>;
  aiMetrics: {
    total_calls: number;
    total_tokens: number;
    total_cost_usd: number;
    failed_calls: number;
  };
  supportTickets: Array<{
    id: string;
    email: string;
    name: string;
    subject: string;
    message: string;
    status: string;
    created_at: string;
  }>;
}

type AdminTab = 'users' | 'cakto' | 'products' | 'emporio' | 'support';

export const AdminView: React.FC<AdminViewProps> = ({ currentUser, onAuthenticated, onBack }) => {
  const [configured, setConfigured] = useState<boolean | null>(null);
  const [email, setEmail] = useState('');
  const [passcode, setPasscode] = useState('');
  const [authError, setAuthError] = useState('');
  const [authLoading, setAuthLoading] = useState(false);

  const [tab, setTab] = useState<AdminTab>('users');
  const [overview, setOverview] = useState<AdminOverviewData | null>(null);
  const [statusMsg, setStatusMsg] = useState('');

  // Cakto simulator form state
  const [simEmail, setSimEmail] = useState('cliente@exemplo.com');
  const [simEvent, setSimEvent] = useState('purchase_approved');
  const [simProductId, setSimProductId] = useState('cakto_plus_4990');
  const [simOfferType, setSimOfferType] = useState<'main' | 'order_bump'>('main');
  const [simOrderId, setSimOrderId] = useState(`ord_${Date.now()}`);

  const isAdmin = Boolean(currentUser?.isAdmin);

  const loadOverview = async () => {
    const data = await apiFetch<AdminOverviewData>('/api/admin/overview');
    setOverview(data);
  };

  useEffect(() => {
    apiFetch<{ configured: boolean }>('/api/admin/status')
      .then((res) => setConfigured(res.configured))
      .catch(() => setConfigured(true));
  }, []);

  useEffect(() => {
    if (isAdmin) {
      loadOverview().catch(() => {});
    }
  }, [isAdmin]);

  const handleAdminAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    setAuthLoading(true);
    try {
      const endpoint = configured ? '/api/admin/login' : '/api/admin/claim';
      const res = await apiFetch<{ ok: boolean; user: UserProfile; token: string }>(endpoint, {
        method: 'POST',
        body: JSON.stringify({ email, passcode }),
      });
      setInMemoryToken(res.token);
      onAuthenticated(res.user);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Falha na autenticação administrativa.');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleSimulateCakto = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatusMsg('');
    const selectedProd = overview?.products.find((p) => p.caktoProductId === simProductId);
    const res = await apiFetch<{ ok: boolean; message: string }>('/api/admin/simulate-cakto', {
      method: 'POST',
      body: JSON.stringify({
        event: simEvent,
        data: {
          id: simOrderId,
          status: simEvent === 'purchase_approved' ? 'paid' : simEvent,
          offer_type: simOfferType,
          amount: selectedProd ? selectedProd.priceCents / 100 : 49.9,
          paymentMethod: 'pix',
          product: { id: simProductId, name: selectedProd?.name || 'Dieta Selvagem' },
          offer: { id: simProductId, name: selectedProd?.name || 'Dieta Selvagem' },
          customer: { name: 'Cliente Simulado', email: simEmail },
        },
      }),
    });
    setStatusMsg(`Simulação Cakto: ${res.message}`);
    setSimOrderId(`ord_${Date.now()}`);
    await loadOverview();
  };

  const handleToggleEntitlement = async (userId: string, entitlementKey: EntitlementKey, grant: boolean) => {
    await apiFetch(`/api/admin/users/${userId}/entitlements`, {
      method: 'POST',
      body: JSON.stringify({ entitlementKey, grant }),
    });
    setStatusMsg(`Permissão ${entitlementKey} ${grant ? 'concedida' : 'revogada'}.`);
    await loadOverview();
  };

  const handleUpdateProduct = async (prod: ProductConfig, patch: Partial<ProductConfig>) => {
    await apiFetch(`/api/admin/products/${prod.id}`, {
      method: 'PATCH',
      body: JSON.stringify(patch),
    });
    setStatusMsg(`Produto "${prod.name}" atualizado.`);
    await loadOverview();
  };

  const handleUpdateAffiliate = async (id: string, patch: Record<string, unknown>) => {
    await apiFetch(`/api/admin/affiliate-products/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(patch),
    });
    setStatusMsg('Link/configuração do Empório atualizado.');
    await loadOverview();
  };

  const handleResolveTicket = async (id: string, status: string) => {
    await apiFetch(`/api/admin/support/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    });
    await loadOverview();
  };

  if (!isAdmin) {
    return (
      <div className="min-h-screen bg-[#101310] text-[#F5F5F0] flex items-center justify-center p-4">
        <div className="w-full max-w-md rounded-2xl border border-[#465346] bg-[#141E16] p-6 sm:p-8 space-y-5 shadow-2xl">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#D6B87A] hover:underline"
          >
            <ArrowLeft className="w-4 h-4" />
            Voltar ao aplicativo
          </button>

          <div className="space-y-1">
            <div className="flex items-center gap-2 text-xs font-semibold text-[#D6B87A]">
              <Lock className="w-4 h-4" />
              <span>{configured ? 'Acesso Administrativo Protegido' : 'Configuração Inicial Única do Administrador'}</span>
            </div>
            <h1 className="font-display text-3xl font-bold text-[#F5F5F0]">
              {configured ? 'LOGIN ADMINISTRATIVO' : 'DEFINIR ADMINISTRADOR'}
            </h1>
            <p className="text-xs text-[#BFC5BE]">
              {configured
                ? 'Informe o e-mail e a senha administrativa validada no servidor.'
                : 'Nenhuma credencial administrativa foi configurada ainda. Defina o e-mail e senha mestre (mín. 8 caracteres) para proteger o painel.'}
            </p>
          </div>

          <form onSubmit={handleAdminAuth} className="space-y-4">
            <div>
              <label htmlFor="adm-email" className="block text-xs text-[#BFC5BE] mb-1">E-mail administrativo</label>
              <input
                id="adm-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="admin@dietaselvagem.com"
                className="w-full min-h-[44px] rounded-xl border border-[#465346] bg-[#101310] px-3.5 text-sm text-[#F5F5F0]"
              />
            </div>

            <div>
              <label htmlFor="adm-pass" className="block text-xs text-[#BFC5BE] mb-1">Senha administrativa</label>
              <input
                id="adm-pass"
                type="password"
                required
                minLength={8}
                value={passcode}
                onChange={(e) => setPasscode(e.target.value)}
                placeholder="••••••••"
                className="w-full min-h-[44px] rounded-xl border border-[#465346] bg-[#101310] px-3.5 text-sm text-[#F5F5F0]"
              />
            </div>

            {authError && (
              <p role="alert" className="rounded-xl border border-red-500/40 bg-red-950/30 p-3 text-xs text-red-300">
                {authError}
              </p>
            )}

            <button
              type="submit"
              disabled={authLoading}
              className="w-full min-h-[46px] rounded-xl bg-[#D6B87A] text-sm font-bold text-[#101310] hover:bg-[#C6A568] disabled:opacity-60"
            >
              {authLoading ? 'Autenticando...' : configured ? 'ENTRAR NO PAINEL' : 'CRIAR E ENTRAR'}
            </button>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#101310] text-[#F5F5F0] p-4 sm:p-8">
      <div className="max-w-6xl mx-auto space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#465346]/60 pb-4">
          <div>
            <button
              type="button"
              onClick={onBack}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#D6B87A] hover:underline mb-1"
            >
              <ArrowLeft className="w-4 h-4" />
              Voltar ao aplicativo
            </button>
            <h1 className="font-display text-3xl font-bold text-[#F5F5F0]">
              PAINEL ADMINISTRATIVO · DIETA SELVAGEM
            </h1>
          </div>

          <button
            type="button"
            onClick={() => loadOverview()}
            className="min-h-[40px] inline-flex items-center gap-1.5 rounded-xl border border-[#465346] bg-[#141E16] px-4 text-xs font-semibold text-[#D6B87A]"
          >
            <RefreshCw className="w-4 h-4" />
            Atualizar dados
          </button>
        </div>

        {/* AI & Business KPIs */}
        {overview && (
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 font-mono-num tabular-nums">
            <div className="rounded-xl border border-[#465346] bg-[#141E16] p-4">
              <p className="text-xs text-[#BFC5BE]">Usuários cadastrados</p>
              <p className="text-2xl font-bold text-[#F5F5F0] mt-1">{overview.users.length}</p>
            </div>
            <div className="rounded-xl border border-[#465346] bg-[#141E16] p-4">
              <p className="text-xs text-[#BFC5BE]">Pedidos registrados</p>
              <p className="text-2xl font-bold text-[#D6B87A] mt-1">{overview.purchases.length}</p>
            </div>
            <div className="rounded-xl border border-[#465346] bg-[#141E16] p-4">
              <p className="text-xs text-[#BFC5BE]">Chamadas Mentor IA</p>
              <p className="text-2xl font-bold text-[#F5F5F0] mt-1">{overview.aiMetrics.total_calls}</p>
            </div>
            <div className="rounded-xl border border-[#465346] bg-[#141E16] p-4">
              <p className="text-xs text-[#BFC5BE]">Custo estimado IA (USD)</p>
              <p className="text-2xl font-bold text-[#D6B87A] mt-1">
                ${Number(overview.aiMetrics.total_cost_usd || 0).toFixed(4)}
              </p>
            </div>
          </div>
        )}

        {statusMsg && (
          <div role="status" className="rounded-xl border border-[#D6B87A]/40 bg-[#253328] px-4 py-2.5 text-xs font-semibold text-[#D6B87A]">
            {statusMsg}
          </div>
        )}

        {/* Navigation Tabs */}
        <div className="flex flex-wrap gap-2">
          {[
            { id: 'users', label: 'Usuários & Permissões', icon: Users },
            { id: 'cakto', label: 'Webhooks & Simulador Cakto', icon: Webhook },
            { id: 'products', label: 'Preços, Links & IA', icon: Package },
            { id: 'emporio', label: 'Empório & Cliques', icon: Store },
            { id: 'support', label: 'Suporte & Chamados', icon: LifeBuoy },
          ].map((t) => {
            const Icon = t.icon;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id as AdminTab)}
                className={`min-h-[42px] inline-flex items-center gap-2 rounded-xl px-4 text-xs font-semibold transition-colors ${
                  tab === t.id
                    ? 'bg-[#D6B87A] text-[#101310]'
                    : 'border border-[#465346] bg-[#141E16] text-[#BFC5BE] hover:text-[#F5F5F0]'
                }`}
              >
                <Icon className="w-4 h-4" />
                {t.label}
              </button>
            );
          })}
        </div>

        {overview && tab === 'users' && (
          <section className="rounded-2xl border border-[#465346] bg-[#141E16] p-5 space-y-4 overflow-x-auto">
            <h2 className="text-sm font-bold text-[#D6B87A]">Usuários e controle manual de permissões</h2>
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-[#465346] text-[#BFC5BE]">
                  <th className="py-2 pr-3">E-mail</th>
                  <th className="py-2 pr-3">Plano</th>
                  <th className="py-2 pr-3">Créditos IA</th>
                  <th className="py-2">Ações rápidas de módulos</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#465346]/40">
                {overview.users.map((u) => (
                  <tr key={u.id}>
                    <td className="py-3 pr-3">
                      <p className="font-semibold text-[#F5F5F0]">{u.email}</p>
                      <p className="text-[#BFC5BE]">{u.name} {u.is_demo ? '(Demo)' : ''}</p>
                    </td>
                    <td className="py-3 pr-3 uppercase font-bold text-[#D6B87A]">{u.plan}</td>
                    <td className="py-3 pr-3 font-mono-num">
                      {u.ai_credits_used}/{u.ai_credits_total}
                    </td>
                    <td className="py-3 flex flex-wrap gap-1.5">
                      <button
                        type="button"
                        onClick={() => handleToggleEntitlement(u.id, EntitlementKey.POS_SELVAGENS, true)}
                        className="rounded border border-[#465346] px-2 py-1 hover:border-[#D6B87A]"
                      >
                        + Pós
                      </button>
                      <button
                        type="button"
                        onClick={() => handleToggleEntitlement(u.id, EntitlementKey.ELIXIRES_ANCESTRAIS, true)}
                        className="rounded border border-[#465346] px-2 py-1 hover:border-[#D6B87A]"
                      >
                        + Elixires
                      </button>
                      <button
                        type="button"
                        onClick={() => handleToggleEntitlement(u.id, EntitlementKey.TREINAMENTO_SELVAGEM, true)}
                        className="rounded border border-[#465346] px-2 py-1 hover:border-[#D6B87A]"
                      >
                        + Treino
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        )}

        {overview && tab === 'cakto' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <form onSubmit={handleSimulateCakto} className="lg:col-span-5 rounded-2xl border border-[#465346] bg-[#141E16] p-5 space-y-3">
              <h2 className="text-sm font-bold text-[#D6B87A]">Simulador de Webhook Oficial Cakto</h2>
              <p className="text-xs text-[#BFC5BE]">
                Teste compra aprovada, order bump, reembolso ou chargeback recalculando permissões em tempo real.
              </p>

              <div>
                <label className="block text-xs text-[#BFC5BE] mb-1">E-mail do comprador</label>
                <input
                  type="email"
                  required
                  value={simEmail}
                  onChange={(e) => setSimEmail(e.target.value)}
                  className="w-full min-h-[40px] rounded-xl border border-[#465346] bg-[#101310] px-3 text-xs text-[#F5F5F0]"
                />
              </div>

              <div>
                <label className="block text-xs text-[#BFC5BE] mb-1">Evento Cakto</label>
                <select
                  value={simEvent}
                  onChange={(e) => setSimEvent(e.target.value)}
                  className="w-full min-h-[40px] rounded-xl border border-[#465346] bg-[#101310] px-3 text-xs text-[#F5F5F0]"
                >
                  <option value="purchase_approved">purchase_approved (Compra Aprovada)</option>
                  <option value="refund">refund (Reembolso)</option>
                  <option value="chargeback">chargeback (Contestação)</option>
                  <option value="purchase_refused">purchase_refused (Recusada)</option>
                </select>
              </div>

              <div>
                <label className="block text-xs text-[#BFC5BE] mb-1">Oferta / Produto</label>
                <select
                  value={simProductId}
                  onChange={(e) => setSimProductId(e.target.value)}
                  className="w-full min-h-[40px] rounded-xl border border-[#465346] bg-[#101310] px-3 text-xs text-[#F5F5F0]"
                >
                  {overview.products.map((p) => (
                    <option key={p.id} value={p.caktoProductId}>
                      {p.name} (R$ {(p.priceCents / 100).toFixed(2)})
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-xs text-[#BFC5BE] mb-1">Tipo</label>
                  <select
                    value={simOfferType}
                    onChange={(e) => setSimOfferType(e.target.value as 'main' | 'order_bump')}
                    className="w-full min-h-[40px] rounded-xl border border-[#465346] bg-[#101310] px-2 text-xs text-[#F5F5F0]"
                  >
                    <option value="main">Principal</option>
                    <option value="order_bump">Order Bump</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs text-[#BFC5BE] mb-1">ID do Pedido</label>
                  <input
                    type="text"
                    value={simOrderId}
                    onChange={(e) => setSimOrderId(e.target.value)}
                    className="w-full min-h-[40px] rounded-xl border border-[#465346] bg-[#101310] px-2 text-xs font-mono-num text-[#F5F5F0]"
                  />
                </div>
              </div>

              <button
                type="submit"
                className="w-full min-h-[44px] rounded-xl bg-[#D6B87A] text-xs font-bold text-[#101310] hover:bg-[#C6A568]"
              >
                Disparar Evento Cakto
              </button>
            </form>

            <section className="lg:col-span-7 rounded-2xl border border-[#465346] bg-[#141E16] p-5 space-y-3">
              <h2 className="text-sm font-bold text-[#D6B87A]">Últimos webhooks e pedidos</h2>
              <div className="space-y-2 max-h-80 overflow-y-auto text-xs">
                {overview.webhookEvents.map((ev) => (
                  <div key={ev.id} className="rounded-xl border border-[#465346]/60 bg-[#101310] p-3 flex justify-between">
                    <span className="font-semibold text-[#F5F5F0]">{ev.event_type}</span>
                    <span className="font-mono-num text-[#D6B87A]">{ev.external_order_id}</span>
                  </div>
                ))}
              </div>
            </section>
          </div>
        )}

        {overview && tab === 'products' && (
          <section className="space-y-4">
            {overview.products.map((prod) => (
              <div key={prod.id} className="rounded-2xl border border-[#465346] bg-[#141E16] p-5 grid grid-cols-1 md:grid-cols-12 gap-3 items-end text-xs">
                <div className="md:col-span-3">
                  <p className="font-bold text-sm text-[#F5F5F0]">{prod.name}</p>
                  <p className="text-[#BFC5BE]">ID Cakto: {prod.caktoProductId}</p>
                </div>
                <div className="md:col-span-2">
                  <label className="block text-[#BFC5BE] mb-1">Preço (centavos)</label>
                  <input
                    type="number"
                    defaultValue={prod.priceCents}
                    onBlur={(e) => handleUpdateProduct(prod, { priceCents: Number(e.target.value) })}
                    className="w-full min-h-[38px] rounded-lg border border-[#465346] bg-[#101310] px-2.5 text-[#F5F5F0] font-mono-num"
                  />
                </div>
                <div className="md:col-span-2">
                  <label className="block text-[#BFC5BE] mb-1">Créditos IA</label>
                  <input
                    type="number"
                    defaultValue={prod.aiCreditsGranted}
                    onBlur={(e) => handleUpdateProduct(prod, { aiCreditsGranted: Number(e.target.value) })}
                    className="w-full min-h-[38px] rounded-lg border border-[#465346] bg-[#101310] px-2.5 text-[#F5F5F0] font-mono-num"
                  />
                </div>
                <div className="md:col-span-5">
                  <label className="block text-[#BFC5BE] mb-1">URL de Checkout Cakto</label>
                  <input
                    type="url"
                    defaultValue={prod.checkoutUrl}
                    placeholder="https://pay.cakto.com.br/..."
                    onBlur={(e) => handleUpdateProduct(prod, { checkoutUrl: e.target.value })}
                    className="w-full min-h-[38px] rounded-lg border border-[#465346] bg-[#101310] px-2.5 text-[#F5F5F0]"
                  />
                </div>
              </div>
            ))}
          </section>
        )}

        {overview && tab === 'emporio' && (
          <section className="space-y-3">
            {overview.affiliateProducts.map((ap) => {
              const id = String(ap.id);
              const clicks = overview.affiliateClicks.find((c) => c.id === id)?.clicks || 0;
              return (
                <div key={id} className="rounded-2xl border border-[#465346] bg-[#141E16] p-4 grid grid-cols-1 md:grid-cols-12 gap-3 items-end text-xs">
                  <div className="md:col-span-4">
                    <p className="font-bold text-sm text-[#F5F5F0]">{String(ap.name)}</p>
                    <p className="text-[#D6B87A] font-mono-num">{clicks} cliques registrados</p>
                  </div>
                  <div className="md:col-span-5">
                    <label className="block text-[#BFC5BE] mb-1">Link de Afiliado Oficial</label>
                    <input
                      type="url"
                      defaultValue={String(ap.affiliate_url || '')}
                      placeholder="https://..."
                      onBlur={(e) => handleUpdateAffiliate(id, { affiliateUrl: e.target.value })}
                      className="w-full min-h-[38px] rounded-lg border border-[#465346] bg-[#101310] px-2.5 text-[#F5F5F0]"
                    />
                  </div>
                  <div className="md:col-span-3 flex items-center gap-3">
                    <label className="flex items-center gap-1.5 text-[#BFC5BE] cursor-pointer">
                      <input
                        type="checkbox"
                        defaultChecked={Boolean(ap.requires_regulatory_check)}
                        onChange={(e) => handleUpdateAffiliate(id, { requiresRegulatoryCheck: e.target.checked })}
                        className="accent-[#D6B87A]"
                      />
                      Bloqueio regulatório
                    </label>
                  </div>
                </div>
              );
            })}
          </section>
        )}

        {overview && tab === 'support' && (
          <section className="space-y-3">
            {overview.supportTickets.length === 0 ? (
              <p className="text-xs text-[#BFC5BE]">Nenhum chamado registrado até o momento.</p>
            ) : (
              overview.supportTickets.map((t) => (
                <div key={t.id} className="rounded-2xl border border-[#465346] bg-[#141E16] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
                  <div className="space-y-1">
                    <p className="font-bold text-[#F5F5F0]">{t.subject} · {t.email}</p>
                    <p className="text-[#BFC5BE]">{t.message}</p>
                    <p className="text-[#D6B87A]">Status: {t.status}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleResolveTicket(t.id, t.status === 'resolved' ? 'open' : 'resolved')}
                    className="min-h-[36px] rounded-lg border border-[#D6B87A] px-3 font-semibold text-[#D6B87A]"
                  >
                    {t.status === 'resolved' ? 'Reabrir' : 'Marcar resolvido'}
                  </button>
                </div>
              ))
            )}
          </section>
        )}
      </div>
    </div>
  );
};
