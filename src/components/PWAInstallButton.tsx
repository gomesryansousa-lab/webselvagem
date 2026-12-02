import React, { useState } from 'react';
import { Download, Smartphone, WifiOff, X } from 'lucide-react';
import { useOnlineStatus, usePWAInstall } from '../hooks/usePWAInstall';

export const PWAInstallButton: React.FC<{ compact?: boolean }> = ({ compact = false }) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) return null;

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={install}
        className={`inline-flex items-center justify-center gap-2 rounded-xl border border-[#D6B87A]/50 bg-[#253328] text-[#D6B87A] font-semibold transition-colors hover:bg-[#D6B87A] hover:text-[#101310] whitespace-nowrap shrink-0 ${
          compact ? 'px-3 py-2 text-xs min-h-[40px]' : 'px-4 py-2.5 text-sm min-h-[44px]'
        }`}
      >
        <Download className="w-4 h-4" />
        Instalar Aplicativo
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          className={`inline-flex items-center justify-center gap-2 rounded-xl border border-[#465346] bg-[#141E16] text-[#F5F5F0] font-medium transition-colors hover:border-[#D6B87A] whitespace-nowrap shrink-0 ${
            compact ? 'px-3 py-2 text-xs min-h-[40px]' : 'px-4 py-2.5 text-sm min-h-[44px]'
          }`}
        >
          <Smartphone className="w-4 h-4 text-[#D6B87A]" />
          Adicionar à Tela Inicial
        </button>

        {showIOSGuide && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
            <div className="w-full max-w-sm rounded-2xl border border-[#465346] bg-[#141E16] p-6 shadow-2xl">
              <div className="flex items-center justify-between">
                <h3 className="font-display text-2xl font-bold tracking-wide text-[#D6B87A]">
                  INSTALAR NO IPHONE
                </h3>
                <button
                  type="button"
                  aria-label="Fechar instruções"
                  onClick={() => setShowIOSGuide(false)}
                  className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-[#BFC5BE] hover:text-[#F5F5F0]"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <ol className="mt-4 space-y-3 text-sm text-[#BFC5BE] leading-relaxed">
                <li>1. Toque no ícone <strong className="text-[#F5F5F0]">Compartilhar</strong> na barra inferior do Safari.</li>
                <li>2. Role até encontrar <strong className="text-[#F5F5F0]">Adicionar à Tela de Início</strong>.</li>
                <li>3. Toque em <strong className="text-[#D6B87A]">Adicionar</strong> para usar como aplicativo nativo.</li>
              </ol>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="mt-6 w-full min-h-[44px] rounded-xl bg-[#D6B87A] text-[#101310] font-semibold text-sm hover:bg-[#C6A568] transition-colors"
              >
                Entendi
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
};

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();
  if (isOnline) return null;

  return (
    <div
      role="status"
      className="fixed top-4 right-4 z-50 flex items-center gap-2 rounded-xl border border-[#D6B87A]/40 bg-[#141E16] px-3.5 py-2 text-xs font-medium text-[#D6B87A] shadow-xl"
    >
      <WifiOff className="w-4 h-4" />
      <span>Modo offline — conteúdos em cache disponíveis</span>
    </div>
  );
};
