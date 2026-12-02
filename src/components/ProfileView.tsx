import React, { useEffect, useState } from 'react';
import {
  Award,
  Camera,
  Download,
  FileText,
  LifeBuoy,
  LogOut,
  Printer,
  ShieldCheck,
  ShoppingBag,
  Trash2,
  User,
} from 'lucide-react';
import { apiFetch } from '../lib/apiClient';
import { ACHIEVEMENT_DEFINITIONS } from '../lib/domainRules';
import { PlanTier, ProductConfig, UserProfile } from '../types/domain';
import { SupportModal } from './SupportModal';

interface PurchaseRow {
  id: string;
  product_name?: string;
  status: string;
  amount_cents: number;
  created_at: string;
}

interface ProfileViewProps {
  user: UserProfile;
  completedDaysCount: number;
  unlockedAchievements: { achievement_id: string; unlocked_at: string }[];
  onUserUpdated: (user: UserProfile) => void;
  onLogout: () => Promise<void>;
  onOpenAdmin: () => void;
}

export const ProfileView: React.FC<ProfileViewProps> = ({
  user,
  completedDaysCount,
  unlockedAchievements,
  onUserUpdated,
  onLogout,
  onOpenAdmin,
}) => {
  const [name, setName] = useState(user.name);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState('');
  const [purchases, setPurchases] = useState<PurchaseRow[]>([]);
  const [catalog, setCatalog] = useState<ProductConfig[]>([]);
  const [showSupport, setShowSupport] = useState(false);
  const [legalModal, setLegalModal] = useState<'terms' | 'privacy' | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [certificateDate, setCertificateDate] = useState<string>('');

  useEffect(() => {
    apiFetch<{ purchases: PurchaseRow[]; catalog: ProductConfig[] }>('/api/profile/purchases')
      .then((res) => {
        setPurchases(res.purchases);
        setCatalog(res.catalog);
      })
      .catch(() => {});

    if (completedDaysCount >= 30 || user.isAdmin) {
      apiFetch<{ certificate?: { issued_at: string } }>('/api/certificate')
        .then((res) => {
          if (res.certificate?.issued_at) {
            setCertificateDate(new Date(res.certificate.issued_at).toLocaleDateString('pt-BR'));
          }
        })
        .catch(() => {});
    }
  }, [completedDaysCount, user.isAdmin]);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setFeedback('');
    try {
      const res = await apiFetch<{ user: UserProfile }>('/api/profile', {
        method: 'PATCH',
        body: JSON.stringify({ name }),
      });
      onUserUpdated(res.user);
      setFeedback('Perfil atualizado com sucesso.');
      setTimeout(() => setFeedback(''), 2500);
    } finally {
      setSaving(false);
    }
  };

  const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = async () => {
        const canvas = document.createElement('canvas');
        canvas.width = 200;
        canvas.height = 200;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;
        ctx.drawImage(img, 0, 0, 200, 200);
        const avatarUrl = canvas.toDataURL('image/jpeg', 0.8);
        const res = await apiFetch<{ user: UserProfile }>('/api/profile', {
          method: 'PATCH',
          body: JSON.stringify({ avatarUrl }),
        });
        onUserUpdated(res.user);
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  };

  const handleExportLgpd = async () => {
    const data = await apiFetch<Record<string, unknown>>('/api/profile/export');
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `dieta-selvagem-dados-lgpd.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleDeleteAccount = async () => {
    await apiFetch('/api/profile/delete', { method: 'DELETE' });
    await onLogout();
  };

  const formatBRL = (cents: number) => `R$ ${(cents / 100).toFixed(2).replace('.', ',')}`;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-[#D6B87A]">
            {user.plan === PlanTier.PLUS ? 'Plano Plus Ativo' : 'Plano Essencial Ativo'} · {user.email}
          </p>
          <h1 className="font-display text-3xl sm:text-4xl font-bold text-[#F5F5F0] mt-1">
            MEU PERFIL & CONQUISTAS
          </h1>
        </div>

        <button
          type="button"
          onClick={onLogout}
          className="min-h-[42px] inline-flex items-center gap-2 rounded-xl border border-[#465346] bg-[#141E16] px-4 text-xs font-semibold text-[#BFC5BE] hover:text-red-300 hover:border-red-400/50 transition-colors"
        >
          <LogOut className="w-4 h-4" />
          Sair da conta
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left: Personal Info & Avatar */}
        <section className="lg:col-span-6 rounded-2xl border border-[#465346] bg-[#141E16] p-6 space-y-5">
          <div className="flex items-center gap-4">
            <div className="relative h-16 w-16 rounded-full border-2 border-[#D6B87A] bg-[#253328] overflow-hidden flex items-center justify-center shrink-0">
              {user.avatarUrl ? (
                <img src={user.avatarUrl} alt={user.name} className="h-full w-full object-cover" />
              ) : (
                <User className="w-7 h-7 text-[#D6B87A]" />
              )}
            </div>
            <div>
              <label className="min-h-[36px] inline-flex items-center gap-1.5 rounded-lg border border-[#465346] bg-[#101310] px-3 py-1.5 text-xs font-medium text-[#D6B87A] hover:border-[#D6B87A] cursor-pointer">
                <Camera className="w-3.5 h-3.5" />
                Alterar foto (opcional)
                <input type="file" accept="image/*" onChange={handleAvatarUpload} className="hidden" />
              </label>
              <p className="text-[11px] text-[#BFC5BE] mt-1">Objetivo: {user.objective || 'Alimentação natural'}</p>
            </div>
          </div>

          <form onSubmit={handleSaveProfile} className="space-y-4">
            <div>
              <label htmlFor="prof-name" className="block text-xs font-medium text-[#BFC5BE] mb-1">
                Nome exibido e para certificado
              </label>
              <input
                id="prof-name"
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full min-h-[44px] rounded-xl border border-[#465346] bg-[#101310] px-3.5 text-sm text-[#F5F5F0]"
              />
            </div>

            {feedback && <p className="text-xs text-[#D6B87A]">{feedback}</p>}

            <button
              type="submit"
              disabled={saving}
              className="min-h-[44px] rounded-xl bg-[#D6B87A] px-5 text-xs font-bold text-[#101310] hover:bg-[#C6A568]"
            >
              {saving ? 'Salvando...' : 'Salvar alterações'}
            </button>
          </form>

          <div className="pt-4 border-t border-[#465346]/60 grid grid-cols-2 gap-3 text-xs font-mono-num tabular-nums">
            <div className="rounded-xl border border-[#465346]/60 bg-[#101310] p-3">
              <p className="text-[#BFC5BE]">Créditos IA restantes</p>
              <p className="text-lg font-bold text-[#D6B87A] mt-0.5">
                {user.aiCreditsRemaining} / {user.aiCreditsTotal}
              </p>
            </div>
            <div className="rounded-xl border border-[#465346]/60 bg-[#101310] p-3">
              <p className="text-[#BFC5BE]">Dias concluídos</p>
              <p className="text-lg font-bold text-[#F5F5F0] mt-0.5">{completedDaysCount} / 30</p>
            </div>
          </div>
        </section>

        {/* Right: Purchases & Actions */}
        <section className="lg:col-span-6 space-y-5">
          <div className="rounded-2xl border border-[#465346] bg-[#141E16] p-6 space-y-3">
            <h2 className="flex items-center gap-2 text-sm font-bold text-[#D6B87A]">
              <ShoppingBag className="w-4 h-4" />
              Histórico de compras e plano
            </h2>
            {purchases.length === 0 ? (
              <p className="text-xs text-[#BFC5BE]">
                {user.isDemo
                  ? 'Modo Demonstração ativo com acesso ilustrativo ao Plano Plus.'
                  : 'Plano ativo via liberação direta.'}
              </p>
            ) : (
              <div className="divide-y divide-[#465346]/50 text-xs">
                {purchases.map((p) => (
                  <div key={p.id} className="py-2.5 flex items-center justify-between gap-2">
                    <div>
                      <p className="font-semibold text-[#F5F5F0]">{p.product_name || 'Produto Dieta Selvagem'}</p>
                      <p className="text-[#BFC5BE]">{new Date(p.created_at).toLocaleDateString('pt-BR')} · {p.status}</p>
                    </div>
                    <span className="font-mono-num font-bold text-[#D6B87A]">{formatBRL(p.amount_cents)}</span>
                  </div>
                ))}
              </div>
            )}

            {catalog.length > 0 && user.plan !== PlanTier.PLUS && (
              <p className="text-[11px] text-[#BFC5BE] pt-1">
                Para fazer upgrade para o Plano Plus ou adicionar módulos, acesse a aba <strong className="text-[#D6B87A]">Módulos</strong>.
              </p>
            )}
          </div>

          <div className="rounded-2xl border border-[#465346] bg-[#141E16] p-6 space-y-3">
            <h2 className="flex items-center gap-2 text-sm font-bold text-[#D6B87A]">
              <ShieldCheck className="w-4 h-4" />
              Privacidade (LGPD), Suporte e Documentos
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
              <button
                type="button"
                onClick={() => setShowSupport(true)}
                className="min-h-[42px] inline-flex items-center justify-center gap-2 rounded-xl border border-[#465346] bg-[#101310] text-[#F5F5F0] hover:border-[#D6B87A]"
              >
                <LifeBuoy className="w-4 h-4 text-[#D6B87A]" />
                Falar com Suporte
              </button>
              <button
                type="button"
                onClick={handleExportLgpd}
                className="min-h-[42px] inline-flex items-center justify-center gap-2 rounded-xl border border-[#465346] bg-[#101310] text-[#F5F5F0] hover:border-[#D6B87A]"
              >
                <Download className="w-4 h-4 text-[#D6B87A]" />
                Exportar meus dados (JSON)
              </button>
              <button
                type="button"
                onClick={() => setLegalModal('terms')}
                className="min-h-[42px] inline-flex items-center justify-center gap-2 rounded-xl border border-[#465346] bg-[#101310] text-[#BFC5BE] hover:text-[#F5F5F0]"
              >
                <FileText className="w-4 h-4" />
                Termos de Uso
              </button>
              <button
                type="button"
                onClick={() => setLegalModal('privacy')}
                className="min-h-[42px] inline-flex items-center justify-center gap-2 rounded-xl border border-[#465346] bg-[#101310] text-[#BFC5BE] hover:text-[#F5F5F0]"
              >
                <FileText className="w-4 h-4" />
                Política de Privacidade
              </button>
            </div>

            <div className="pt-2 flex flex-wrap items-center justify-between gap-2 text-xs">
              {!user.isDemo && (
                confirmDelete ? (
                  <div className="flex items-center gap-2">
                    <span className="text-red-300">Confirmar exclusão definitiva?</span>
                    <button
                      type="button"
                      onClick={handleDeleteAccount}
                      className="rounded-lg bg-red-600 px-3 py-1.5 font-bold text-white"
                    >
                      Excluir agora
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDelete(false)}
                      className="text-[#BFC5BE] underline"
                    >
                      Cancelar
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(true)}
                    className="inline-flex items-center gap-1.5 text-red-400 hover:underline"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Solicitar exclusão da conta (LGPD)
                  </button>
                )
              )}

              <button
                type="button"
                onClick={onOpenAdmin}
                className="text-[#BFC5BE]/70 hover:text-[#D6B87A]"
              >
                Painel Administrativo
              </button>
            </div>
          </div>
        </section>
      </div>

      {/* Achievements Gallery */}
      <section className="rounded-2xl border border-[#465346] bg-[#141E16] p-6 space-y-4">
        <h2 className="font-display text-2xl font-bold text-[#F5F5F0]">CONQUISTAS DA JORNADA</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          {ACHIEVEMENT_DEFINITIONS.map((ach) => {
            const unlocked = unlockedAchievements.some((u) => u.achievement_id === ach.id) || completedDaysCount >= ach.requiredDays;
            return (
              <div
                key={ach.id}
                className={`rounded-xl border p-4 space-y-1.5 ${
                  unlocked ? 'border-[#D6B87A] bg-[#253328]' : 'border-[#465346]/50 bg-[#101310] opacity-65'
                }`}
              >
                <Award className={`w-6 h-6 ${unlocked ? 'text-[#D6B87A]' : 'text-[#BFC5BE]/40'}`} />
                <p className="text-xs font-bold text-[#D6B87A]">{ach.badgeLabel}</p>
                <p className="text-sm font-bold text-[#F5F5F0]">{ach.title}</p>
                <p className="text-[11px] text-[#BFC5BE]">{ach.description}</p>
              </div>
            );
          })}
        </div>
      </section>

      {/* Symbolic 30-Day Completion Certificate */}
      <section className="rounded-2xl border-2 border-[#D6B87A]/70 bg-[#141E16] p-6 sm:p-10 text-center space-y-4">
        <p className="text-xs tracking-[0.25em] uppercase text-[#D6B87A] font-semibold">
          CERTIFICADO SIMBÓLICO DE CONCLUSÃO
        </p>
        <h2 className="font-display text-3xl sm:text-4xl font-extrabold text-[#D6B87A]">
          DIETA SELVAGEM · JORNADA DE 30 DIAS
        </h2>
        <p className="text-sm text-[#BFC5BE] max-w-xl mx-auto">
          Certificamos que <strong className="text-[#F5F5F0]">{user.name}</strong>{' '}
          {completedDaysCount >= 30
            ? `concluiu com constância os 30 dias da Jornada Dieta Selvagem em ${certificateDate || new Date().toLocaleDateString('pt-BR')}.`
            : `está no dia ${completedDaysCount} de 30 da jornada rumo à conclusão completa.`}
        </p>
        <p className="text-[11px] text-[#BFC5BE]/75 max-w-lg mx-auto">
          Certificado simbólico de participação educativa em hábitos naturais. Não possui caráter acadêmico, clínico ou habilitação profissional.
        </p>
        {completedDaysCount >= 30 || user.isAdmin ? (
          <button
            type="button"
            onClick={() => window.print()}
            className="min-h-[44px] inline-flex items-center gap-2 rounded-xl bg-[#D6B87A] px-6 text-xs font-bold text-[#101310] hover:bg-[#C6A568]"
          >
            <Printer className="w-4 h-4" />
            Gerar PDF / Imprimir Certificado
          </button>
        ) : (
          <p className="text-xs font-semibold text-[#D6B87A]">
            Faltam {Math.max(0, 30 - completedDaysCount)} dias concluídos para liberar a impressão.
          </p>
        )}
      </section>

      <SupportModal
        isOpen={showSupport}
        onClose={() => setShowSupport(false)}
        defaultEmail={user.email}
        defaultName={user.name}
      />

      {legalModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm">
          <div className="w-full max-w-lg rounded-2xl border border-[#465346] bg-[#141E16] p-6 space-y-4 max-h-[85vh] overflow-y-auto">
            <h2 className="font-display text-2xl font-bold text-[#D6B87A]">
              {legalModal === 'terms' ? 'Termos de Uso — Dieta Selvagem' : 'Política de Privacidade (LGPD)'}
            </h2>
            <p className="text-xs sm:text-sm text-[#BFC5BE] leading-relaxed">
              {legalModal === 'terms'
                ? 'O aplicativo Dieta Selvagem disponibiliza conteúdos educativos sobre alimentação natural, hidratação e atividade física adaptável. Não substitui consulta com médico ou nutricionista. As compras e reembolsos seguem o processamento oficial da plataforma Cakto e o prazo legal vigente no Brasil.'
                : 'Tratamos seu nome, e-mail de compra e registros de progresso estritamente para viabilizar o acesso autenticado ao aplicativo, calcular suas permissões de plano e personalizar o Mentor IA mediante seu consentimento. Você pode exportar seus dados em JSON ou solicitar exclusão definitiva diretamente nesta página conforme a Lei nº 13.709/2018 (LGPD).'}
            </p>
            <button
              type="button"
              onClick={() => setLegalModal(null)}
              className="w-full min-h-[42px] rounded-xl bg-[#D6B87A] text-xs font-bold text-[#101310]"
            >
              Fechar
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
