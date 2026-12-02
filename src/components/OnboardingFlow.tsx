import React, { useState } from 'react';
import { ArrowRight, Check, ShieldAlert, Sparkles } from 'lucide-react';
import { apiFetch } from '../lib/apiClient';
import { EntitlementKey, PlanTier, UserProfile } from '../types/domain';
import { APP_IMAGES } from '../data/assets';

interface OnboardingFlowProps {
  user: UserProfile;
  onComplete: (updatedUser: UserProfile) => void;
}

const OBJECTIVES = [
  'Melhorar minha alimentação',
  'Energia e disposição',
  'Organização da rotina',
  'Força e desempenho físico',
  'Vitalidade masculina',
];

const AVAILABILITY_OPTIONS = [
  'Até 15 minutos por refeição (praticidade máxima)',
  '15 a 30 minutos por dia',
  'Prefiro cozinhar em lote 2x na semana (marmitas)',
  'Tenho tempo flexível para preparar minhas refeições',
];

export const OnboardingFlow: React.FC<OnboardingFlowProps> = ({ user, onComplete }) => {
  const [step, setStep] = useState(1);
  const [name, setName] = useState(user.name === 'Membro Selvagem' ? '' : user.name);
  const [objective, setObjective] = useState(user.objective || OBJECTIVES[0]);
  const [availability, setAvailability] = useState(user.mealPrepAvailability || AVAILABILITY_OPTIONS[1]);
  const [lgpdAiConsent, setLgpdAiConsent] = useState(true);
  const [lgpdPhotoConsent, setLgpdPhotoConsent] = useState(user.entitlements.includes(EntitlementKey.ANALISE_FOTOS_IA));
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const handleFinish = async () => {
    setError('');
    setSubmitting(true);
    try {
      const res = await apiFetch<{ user: UserProfile }>('/api/profile/onboarding', {
        method: 'POST',
        body: JSON.stringify({
          name: name.trim() || 'Membro Selvagem',
          objective,
          mealPrepAvailability: availability,
          lgpdAiConsent,
          lgpdPhotoConsent,
        }),
      });
      onComplete(res.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao salvar suas preferências.');
    } finally {
      setSubmitting(false);
    }
  };

  const moduleLabels = [
    { label: 'Guia Definitivo de Alimentação Natural (8 capítulos)', owned: true },
    { label: 'Jornada Completa de 30 Dias + 120 Receitas Naturais', owned: true },
    { label: 'Os 10 Pós Selvagens', owned: user.entitlements.includes(EntitlementKey.POS_SELVAGENS) },
    { label: 'Código da Vitalidade Masculina', owned: user.entitlements.includes(EntitlementKey.VITALIDADE_MASCULINA) },
    { label: 'Elixires Ancestrais (30 Bebidas)', owned: user.entitlements.includes(EntitlementKey.ELIXIRES_ANCESTRAIS) },
    { label: 'Treinamento Selvagem', owned: user.entitlements.includes(EntitlementKey.TREINAMENTO_SELVAGEM) },
  ];

  return (
    <div className="min-h-screen bg-[#101310] text-[#F5F5F0] flex items-center justify-center p-4 sm:p-6">
      <div className="w-full max-w-2xl rounded-2xl border border-[#465346] bg-[#141E16] overflow-hidden shadow-2xl">
        {/* Progress Header */}
        <div className="px-6 pt-6 pb-4 border-b border-[#465346]/60 flex items-center justify-between gap-4">
          <div>
            <span className="text-xs font-medium text-[#D6B87A]">
              Apresentação Guiada · Etapa {step} de 5
            </span>
            <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-wide text-[#F5F5F0]">
              DIETA SELVAGEM
            </h1>
          </div>
          <div className="flex gap-1.5" aria-hidden="true">
            {[1, 2, 3, 4, 5].map((n) => (
              <span
                key={n}
                className={`h-1.5 w-6 rounded-full transition-colors ${
                  n <= step ? 'bg-[#D6B87A]' : 'bg-[#465346]'
                }`}
              />
            ))}
          </div>
        </div>

        <div className="p-6 sm:p-8">
          {step === 1 && (
            <div className="space-y-5">
              <div className="h-44 rounded-xl overflow-hidden border border-[#465346]/60">
                <img
                  src={APP_IMAGES.guideOrigins}
                  alt="Ingredientes naturais brasileiros"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              </div>
              <h2 className="font-display text-3xl font-bold text-[#D6B87A]">
                Bem-vindo à Dieta Selvagem
              </h2>
              <p className="text-sm sm:text-base text-[#BFC5BE] leading-relaxed">
                Você está prestes a construir hábitos alimentares naturais, equilibrados e econômicos — usando ingredientes reais encontrados em qualquer mercado do Brasil, sem dietas extremas ou complicação.
              </p>
              <div>
                <label htmlFor="onb-name" className="block text-xs font-medium text-[#BFC5BE] mb-1.5">
                  Como prefere ser chamado?
                </label>
                <input
                  id="onb-name"
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Seu primeiro nome"
                  className="w-full min-h-[46px] rounded-xl border border-[#465346] bg-[#101310] px-4 text-sm text-[#F5F5F0] placeholder-[#BFC5BE]/40 focus:border-[#D6B87A] focus:outline-none"
                />
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-4">
              <h2 className="font-display text-3xl font-bold text-[#F5F5F0]">
                Qual é seu principal objetivo?
              </h2>
              <p className="text-sm text-[#BFC5BE]">
                Usaremos sua escolha para destacar recomendações e receitas alinhadas ao seu momento.
              </p>
              <div className="space-y-2.5 pt-2">
                {OBJECTIVES.map((item) => {
                  const active = objective === item;
                  return (
                    <button
                      key={item}
                      type="button"
                      onClick={() => setObjective(item)}
                      className={`w-full min-h-[48px] flex items-center justify-between rounded-xl border px-4 py-3 text-left text-sm font-medium transition-colors ${
                        active
                          ? 'border-[#D6B87A] bg-[#253328] text-[#F5F5F0]'
                          : 'border-[#465346] bg-[#101310] text-[#BFC5BE] hover:border-[#D6B87A]/50'
                      }`}
                    >
                      <span>{item}</span>
                      {active && <Check className="w-4 h-4 text-[#D6B87A]" />}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {step === 3 && (
            <div className="space-y-4">
              <h2 className="font-display text-3xl font-bold text-[#F5F5F0]">
                Qual é sua disponibilidade para preparar refeições?
              </h2>
              <p className="text-sm text-[#BFC5BE]">
                As 120 receitas incluem opções rápidas de 5 a 15 minutos e preparos para marmitas econômicas.
              </p>
              <div className="space-y-2.5 pt-2">
                {AVAILABILITY_OPTIONS.map((item) => {
                  const active = availability === item;
                  return (
                    <button
                      key={item}
                      type="button"
                      onClick={() => setAvailability(item)}
                      className={`w-full min-h-[48px] flex items-center justify-between rounded-xl border px-4 py-3 text-left text-sm font-medium transition-colors ${
                        active
                          ? 'border-[#D6B87A] bg-[#253328] text-[#F5F5F0]'
                          : 'border-[#465346] bg-[#101310] text-[#BFC5BE] hover:border-[#D6B87A]/50'
                      }`}
                    >
                      <span>{item}</span>
                      {active && <Check className="w-4 h-4 text-[#D6B87A]" />}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {step === 4 && (
            <div className="space-y-4">
              <h2 className="font-display text-3xl font-bold text-[#D6B87A]">
                Seus módulos e sequência recomendada
              </h2>
              <p className="text-sm text-[#BFC5BE] leading-relaxed">
                Seu plano atual: <strong className="text-[#F5F5F0]">{user.plan === PlanTier.PLUS ? 'Plano Plus' : 'Plano Essencial'}</strong> · {user.aiCreditsTotal} interações disponíveis com o Mentor Selvagem IA. Recomendamos começar pelo <strong className="text-[#F5F5F0]">Guia Definitivo</strong> e seguir progressivamente pelos 30 dias.
              </p>

              <div className="divide-y divide-[#465346]/50 rounded-xl border border-[#465346] bg-[#101310]">
                {moduleLabels.map((m, idx) => (
                  <div key={m.label} className="flex items-center justify-between gap-3 px-4 py-3 text-sm">
                    <span className={m.owned ? 'text-[#F5F5F0]' : 'text-[#BFC5BE]/60'}>
                      {idx + 1}. {m.label}
                    </span>
                    <span className={`text-xs font-semibold whitespace-nowrap ${m.owned ? 'text-[#D6B87A]' : 'text-[#BFC5BE]/50'}`}>
                      {m.owned ? 'Liberado' : 'Adicional'}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {step === 5 && (
            <div className="space-y-4">
              <div className="flex items-center gap-2.5 text-[#D6B87A]">
                <ShieldAlert className="w-6 h-6" />
                <h2 className="font-display text-3xl font-bold text-[#F5F5F0]">
                  Aviso Educativo e Privacidade (LGPD)
                </h2>
              </div>
              <p className="text-sm text-[#BFC5BE] leading-relaxed">
                O aplicativo <strong className="text-[#F5F5F0]">Dieta Selvagem</strong> oferece conteúdo estritamente educativo sobre alimentação natural e rotina saudável. Ele <strong className="text-[#F5F5F0]">não realiza diagnóstico, tratamento médico ou prescrição nutricional individualizada</strong>. Em caso de sintomas, condições de saúde ou uso de medicações contínuas, procure um médico ou nutricionista.
              </p>

              <div className="space-y-3 rounded-xl border border-[#465346] bg-[#101310] p-4">
                <label className="flex items-start gap-3 text-xs text-[#BFC5BE] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={lgpdAiConsent}
                    onChange={(e) => setLgpdAiConsent(e.target.checked)}
                    className="mt-0.5 h-4 w-4 accent-[#D6B87A]"
                  />
                  <span>
                    Autorizo o uso contextual do meu progresso e objetivos pelo assistente automatizado Mentor Selvagem IA (processado via Google Gemini sem venda de dados para publicidade).
                  </span>
                </label>

                <label className="flex items-start gap-3 text-xs text-[#BFC5BE] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={lgpdPhotoConsent}
                    onChange={(e) => setLgpdPhotoConsent(e.target.checked)}
                    className="mt-0.5 h-4 w-4 accent-[#D6B87A]"
                  />
                  <span>
                    Autorizo opcionalmente o envio de fotografias das minhas refeições para análise educativa visual (quando disponível no meu plano).
                  </span>
                </label>
              </div>

              {error && <p className="text-xs text-red-400">{error}</p>}
            </div>
          )}

          <div className="mt-8 flex items-center justify-between gap-3">
            {step > 1 ? (
              <button
                type="button"
                onClick={() => setStep((s) => s - 1)}
                className="min-h-[46px] rounded-xl border border-[#465346] px-5 text-sm font-medium text-[#BFC5BE] hover:text-[#F5F5F0] transition-colors"
              >
                Voltar
              </button>
            ) : (
              <div />
            )}

            {step < 5 ? (
              <button
                type="button"
                onClick={() => setStep((s) => s + 1)}
                className="min-h-[46px] inline-flex items-center gap-2 rounded-xl bg-[#D6B87A] px-6 text-sm font-bold text-[#101310] hover:bg-[#C6A568] transition-colors"
              >
                Continuar
                <ArrowRight className="w-4 h-4" />
              </button>
            ) : (
              <button
                type="button"
                disabled={submitting}
                onClick={handleFinish}
                className="min-h-[48px] inline-flex items-center gap-2 rounded-xl bg-[#D6B87A] px-6 text-sm font-bold tracking-wide text-[#101310] hover:bg-[#C6A568] disabled:opacity-60 transition-colors"
              >
                <Sparkles className="w-4 h-4" />
                {submitting ? 'INICIANDO...' : 'INICIAR MINHA JORNADA'}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
