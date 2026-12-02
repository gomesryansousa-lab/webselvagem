import React, { useEffect, useState } from 'react';
import { ArrowLeft, KeyRound, LifeBuoy, Mail, RefreshCw, ShieldCheck, Store } from 'lucide-react';
import { APP_IMAGES } from '../data/assets';
import { apiFetch, setInMemoryToken } from '../lib/apiClient';
import { UserProfile } from '../types/domain';
import { SupportModal } from './SupportModal';
import { PWAInstallButton } from './PWAInstallButton';

interface AuthScreenProps {
  onAuthenticated: (user: UserProfile) => void;
  onOpenPublicEmporio: () => void;
  onOpenAdminLogin: () => void;
}

export const AuthScreen: React.FC<AuthScreenProps> = ({
  onAuthenticated,
  onOpenPublicEmporio,
  onOpenAdminLogin,
}) => {
  const [step, setStep] = useState<'email' | 'otp'>('email');
  const [email, setEmail] = useState('');
  const [otpCode, setOtpCode] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [infoMessage, setInfoMessage] = useState('');
  const [otpProvider, setOtpProvider] = useState<'supabase' | 'local_otp' | ''>('');
  const [sandboxHint, setSandboxHint] = useState('');
  const [resendCooldown, setResendCooldown] = useState(0);
  const [showSupport, setShowSupport] = useState(false);

  // Handle Magic Link verification if query parameters are present
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const magicToken = params.get('magic_token');
    const magicEmail = params.get('email');
    if (magicToken && magicEmail) {
      setLoading(true);
      apiFetch<{ user: UserProfile; token: string }>('/api/auth/verify-magic-link', {
        method: 'POST',
        body: JSON.stringify({ email: magicEmail, magicToken }),
      })
        .then((res) => {
          setInMemoryToken(res.token);
          window.history.replaceState({}, '', '/');
          onAuthenticated(res.user);
        })
        .catch((err) => {
          setError(err instanceof Error ? err.message : 'Link de acesso inválido ou expirado.');
        })
        .finally(() => setLoading(false));
    }
  }, [onAuthenticated]);

  useEffect(() => {
    if (resendCooldown <= 0) return;
    const t = setTimeout(() => setResendCooldown((c) => c - 1), 1000);
    return () => clearTimeout(t);
  }, [resendCooldown]);

  const handleRequestOtp = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setError('');
    setInfoMessage('');
    setSandboxHint('');
    setLoading(true);
    try {
      const res = await apiFetch<{
        ok: boolean;
        provider?: 'supabase' | 'local_otp';
        message: string;
        sandboxOtpPreview?: string;
      }>('/api/auth/request-otp', {
        method: 'POST',
        body: JSON.stringify({ email }),
      });
      setStep('otp');
      setOtpProvider(res.provider || '');
      setInfoMessage(res.message);
      if (res.sandboxOtpPreview) {
        setSandboxHint(res.sandboxOtpPreview);
      }
      setResendCooldown(30);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Não foi possível enviar o código.');
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await apiFetch<{ user: UserProfile; token: string }>('/api/auth/verify-otp', {
        method: 'POST',
        body: JSON.stringify({ email, code: otpCode }),
      });
      setInMemoryToken(res.token);
      onAuthenticated(res.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Código inválido ou expirado.');
    } finally {
      setLoading(false);
    }
  };

  const handleEnterDemo = async () => {
    setError('');
    setLoading(true);
    try {
      const res = await apiFetch<{ user: UserProfile; token: string }>('/api/auth/demo', {
        method: 'POST',
      });
      setInMemoryToken(res.token);
      onAuthenticated(res.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Não foi possível iniciar o modo demonstração.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#101310] text-[#F5F5F0] flex flex-col lg:grid lg:grid-cols-12">
      {/* Left Hero Visual Column */}
      <div className="relative h-64 sm:h-80 lg:h-auto lg:col-span-7 overflow-hidden bg-[#141E16]">
        <img
          src={APP_IMAGES.heroAuth}
          alt="Alimentos naturais sobre mesa rústica de madeira — carne grelhada, ovos, abacate e ervas"
          referrerPolicy="no-referrer"
          className="h-full w-full object-cover object-center"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#101310] via-[#101310]/70 to-[#101310]/20 lg:bg-[linear-gradient(90deg,rgba(16,19,16,0.82)_0%,rgba(16,19,16,0.42)_45%,rgba(16,19,16,1)_100%),linear-gradient(0deg,rgba(16,19,16,0.92)_0%,rgba(16,19,16,0.45)_45%,transparent_100%)]" />

        <div className="absolute inset-0 flex flex-col justify-end p-6 sm:p-10 lg:p-14">
          <div className="max-w-xl">
            <h1 className="font-display text-4xl sm:text-5xl lg:text-6xl font-extrabold tracking-wider text-[#D6B87A] leading-none drop-shadow-lg">
              DIETA SELVAGEM
            </h1>
            <p className="mt-2.5 text-sm sm:text-base font-semibold tracking-[0.14em] text-[#F5F5F0] uppercase drop-shadow">
              ALIMENTE SUA FORÇA. DESPERTE SEU INSTINTO.
            </p>
            <p className="hidden sm:block mt-4 text-sm text-[#F5F5F0]/85 max-w-md leading-relaxed drop-shadow">
              Ecossistema completo de alimentação natural, jornada guiada de 30 dias, 120 receitas acessíveis e orientação educativa com inteligência artificial.
            </p>
          </div>
        </div>
      </div>

      {/* Right Passwordless Auth Column */}
      <div className="flex-1 lg:col-span-5 flex flex-col justify-center px-5 py-8 sm:px-10 lg:px-12 bg-[#101310]">
        <div className="w-full max-w-md mx-auto">
          <div className="rounded-2xl border border-[#465346] bg-[#141E16] p-6 sm:p-8 shadow-2xl">
            {step === 'email' ? (
              <>
                <div className="flex items-center gap-2 text-xs font-medium text-[#D6B87A] mb-3">
                  <ShieldCheck className="w-4 h-4" />
                  <span>Acesso seguro sem senha via código OTP</span>
                </div>

                <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-wide text-[#F5F5F0]">
                  ACESSE SUA CONTA
                </h2>

                <p className="mt-3 text-sm text-[#BFC5BE] leading-relaxed">
                  Bem-vindo à sua jornada! Informe o e-mail utilizado na compra para acessar o seu aplicativo.
                </p>

                <form onSubmit={handleRequestOtp} className="mt-6 space-y-4">
                  <div>
                    <label htmlFor="auth-email" className="block text-xs font-medium text-[#BFC5BE] mb-1.5">
                      E-mail da compra
                    </label>
                    <div className="relative">
                      <Mail className="w-4 h-4 text-[#BFC5BE] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        id="auth-email"
                        type="email"
                        required
                        autoComplete="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="seu@email.com"
                        className="w-full min-h-[48px] rounded-xl border border-[#465346] bg-[#101310] pl-10 pr-4 text-sm text-[#F5F5F0] placeholder-[#BFC5BE]/45 focus:border-[#D6B87A] focus:outline-none"
                      />
                    </div>
                  </div>

                  {error && (
                    <div role="alert" className="rounded-xl border border-red-500/40 bg-red-950/30 p-3 text-xs text-red-300 leading-relaxed">
                      {error}
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full min-h-[48px] rounded-xl bg-[#D6B87A] px-5 py-3 text-sm font-bold tracking-wide text-[#101310] hover:bg-[#C6A568] active:scale-[0.99] disabled:opacity-60 transition-all"
                  >
                    {loading ? 'VERIFICANDO COMPRA...' : 'ACESSAR MINHA JORNADA'}
                  </button>
                </form>
              </>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => {
                    setStep('email');
                    setOtpCode('');
                    setError('');
                  }}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-[#BFC5BE] hover:text-[#D6B87A] min-h-[36px]"
                >
                  <ArrowLeft className="w-4 h-4" />
                  Trocar e-mail informado
                </button>

                <h2 className="mt-3 font-display text-2xl font-bold tracking-wide text-[#F5F5F0]">
                  CONFIRME SEU CÓDIGO
                </h2>
                <p className="mt-2 text-sm text-[#BFC5BE] leading-relaxed">
                  {infoMessage || 'Enviamos um código de 6 dígitos para o seu e-mail.'}{' '}
                  <span className="text-[#F5F5F0] font-medium break-all">{email}</span>
                </p>

                {sandboxHint && (
                  <div className="mt-3 rounded-xl border border-[#D6B87A]/40 bg-[#253328] p-3 text-xs text-[#F5F5F0]">
                    Ambiente de homologação: utilize o código OTP <strong className="font-mono-num text-[#D6B87A]">{sandboxHint}</strong>
                  </div>
                )}

                {otpProvider === 'local_otp' && !sandboxHint && (
                  <div className="mt-3 rounded-xl border border-amber-500/40 bg-amber-950/25 p-3.5 text-xs text-amber-100 space-y-2">
                    <p className="font-semibold text-amber-300">
                      Envio de e-mail ainda não conectado neste ambiente
                    </p>
                    <p className="leading-relaxed text-amber-100/90">
                      As credenciais do Supabase Auth ainda não foram configuradas nos Segredos deste servidor, por isso nenhum e-mail foi disparado para sua caixa de entrada.
                    </p>
                    <button
                      type="button"
                      onClick={onOpenAdminLogin}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-amber-400/50 bg-[#101310] px-3 py-1.5 font-semibold text-[#D6B87A] hover:border-[#D6B87A] transition-colors"
                    >
                      Entrar via Administração (com senha mestre)
                    </button>
                  </div>
                )}

                <form onSubmit={handleVerifyOtp} className="mt-5 space-y-4">
                  <div>
                    <label htmlFor="auth-otp" className="block text-xs font-medium text-[#BFC5BE] mb-1.5">
                      Código de 6 dígitos
                    </label>
                    <div className="relative">
                      <KeyRound className="w-4 h-4 text-[#D6B87A] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        id="auth-otp"
                        type="text"
                        inputMode="numeric"
                        pattern="[0-9]{6}"
                        maxLength={6}
                        required
                        value={otpCode}
                        onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                        placeholder="000000"
                        className="w-full min-h-[50px] rounded-xl border border-[#465346] bg-[#101310] pl-10 pr-4 font-mono-num text-lg tracking-[0.35em] text-[#F5F5F0] placeholder-[#BFC5BE]/30 focus:border-[#D6B87A] focus:outline-none"
                      />
                    </div>
                  </div>

                  {error && (
                    <div role="alert" className="rounded-xl border border-red-500/40 bg-red-950/30 p-3 text-xs text-red-300">
                      {error}
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={loading || otpCode.length !== 6}
                    className="w-full min-h-[48px] rounded-xl bg-[#D6B87A] px-5 py-3 text-sm font-bold tracking-wide text-[#101310] hover:bg-[#C6A568] disabled:opacity-50 transition-all"
                  >
                    {loading ? 'VALIDANDO...' : 'VALIDAR CÓDIGO E ENTRAR'}
                  </button>
                </form>

                <div className="mt-4 flex items-center justify-between gap-2 text-xs">
                  <button
                    type="button"
                    disabled={resendCooldown > 0 || loading}
                    onClick={() => handleRequestOtp()}
                    className="inline-flex items-center gap-1.5 text-[#D6B87A] hover:underline disabled:text-[#BFC5BE]/50 min-h-[40px]"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    {resendCooldown > 0 ? `Reenviar em ${resendCooldown}s` : 'Reenviar código'}
                  </button>

                  <button
                    type="button"
                    onClick={() => setShowSupport(true)}
                    className="inline-flex items-center gap-1.5 text-[#BFC5BE] hover:text-[#F5F5F0] min-h-[40px]"
                  >
                    <LifeBuoy className="w-3.5 h-3.5" />
                    Suporte
                  </button>
                </div>
              </>
            )}

            <div className="mt-6 pt-5 border-t border-[#465346]/60 flex flex-col gap-3">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#BFC5BE]">
                <button
                  type="button"
                  onClick={() => setShowSupport(true)}
                  className="inline-flex items-center gap-1.5 hover:text-[#D6B87A] transition-colors min-h-[36px]"
                >
                  <LifeBuoy className="w-3.5 h-3.5 text-[#D6B87A]" />
                  Entrar em contato com o suporte
                </button>

                <button
                  type="button"
                  onClick={handleEnterDemo}
                  disabled={loading}
                  className="font-medium text-[#D6B87A] hover:underline min-h-[36px]"
                >
                  Explorar Modo Demonstração
                </button>
              </div>
            </div>
          </div>

          <div className="mt-5 flex flex-wrap items-center justify-between gap-3 px-1">
            <PWAInstallButton compact />
            <div className="flex items-center gap-4 text-xs text-[#BFC5BE]">
              <button
                type="button"
                onClick={onOpenPublicEmporio}
                className="inline-flex items-center gap-1.5 hover:text-[#D6B87A] transition-colors min-h-[36px]"
              >
                <Store className="w-3.5 h-3.5" />
                Empório Público
              </button>
              <button
                type="button"
                onClick={onOpenAdminLogin}
                className="hover:text-[#D6B87A] transition-colors min-h-[36px]"
              >
                Administração
              </button>
            </div>
          </div>
        </div>
      </div>

      <SupportModal
        isOpen={showSupport}
        onClose={() => setShowSupport(false)}
        defaultEmail={email}
      />
    </div>
  );
};
