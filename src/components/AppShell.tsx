import React, { useState } from 'react';
import {
  BookOpen,
  Bot,
  Compass,
  Droplets,
  Home,
  LayoutGrid,
  ShoppingCart,
  User,
  Utensils,
  WifiOff,
} from 'lucide-react';
import { UserProfile } from '../types/domain';
import { AppRouteTab } from './DashboardView';
import { PWAInstallButton } from './PWAInstallButton';

interface AppShellProps {
  user: UserProfile;
  activeTab: AppRouteTab;
  isOnline: boolean;
  onSelectTab: (tab: AppRouteTab) => void;
  onExitDemoOrLogout: () => void;
  children: React.ReactNode;
}

const MOBILE_PRIMARY_TABS: { id: AppRouteTab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'inicio', label: 'Início', icon: Home },
  { id: 'jornada', label: 'Jornada', icon: Compass },
  { id: 'modulos', label: 'Módulos', icon: LayoutGrid },
  { id: 'mentor', label: 'Mentor IA', icon: Bot },
  { id: 'perfil', label: 'Perfil', icon: User },
];

const DESKTOP_SECONDARY_TABS: { id: AppRouteTab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'guia', label: 'Guia Definitivo', icon: BookOpen },
  { id: 'receitas', label: '120 Receitas', icon: Utensils },
  { id: 'compras', label: 'Lista de Compras', icon: ShoppingCart },
  { id: 'hidratacao', label: 'Hidratação', icon: Droplets },
];

export const AppShell: React.FC<AppShellProps> = ({
  user,
  activeTab,
  isOnline,
  onSelectTab,
  onExitDemoOrLogout,
  children,
}) => {
  const [showDemoNotice] = useState(Boolean(user.isDemo));

  return (
    <div className="min-h-screen bg-[#101310] text-[#F5F5F0] flex flex-col lg:flex-row">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 border-r border-[#465346] bg-[#141E16] z-30">
        <div className="px-6 py-5 border-b border-[#465346]/60">
          <p className="font-display text-2xl font-extrabold tracking-wider text-[#D6B87A]">DIETA SELVAGEM</p>
          <p className="text-[10px] tracking-[0.12em] uppercase text-[#BFC5BE] mt-0.5">
            Alimente sua força
          </p>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-6" aria-label="Navegação principal">
          <div className="space-y-1">
            {MOBILE_PRIMARY_TABS.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelectTab(item.id)}
                  className={`w-full min-h-[44px] flex items-center gap-3 rounded-xl px-3.5 text-sm font-semibold transition-colors ${
                    active
                      ? 'bg-[#253328] text-[#D6B87A] border border-[#D6B87A]/40'
                      : 'text-[#BFC5BE] hover:bg-[#101310] hover:text-[#F5F5F0]'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </div>

          <div className="pt-4 border-t border-[#465346]/50 space-y-1">
            <p className="px-3.5 pb-1 text-[10px] font-bold uppercase tracking-wider text-[#BFC5BE]/60">
              Ferramentas Diárias
            </p>
            {DESKTOP_SECONDARY_TABS.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelectTab(item.id)}
                  className={`w-full min-h-[40px] flex items-center gap-3 rounded-xl px-3.5 text-xs font-medium transition-colors ${
                    active
                      ? 'bg-[#253328] text-[#D6B87A]'
                      : 'text-[#BFC5BE] hover:bg-[#101310] hover:text-[#F5F5F0]'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </div>
        </nav>

        <div className="p-4 border-t border-[#465346]/60 space-y-2.5">
          <PWAInstallButton compact />
          {!isOnline && (
            <div className="flex items-center gap-2 text-[11px] text-amber-300">
              <WifiOff className="w-3.5 h-3.5" />
              <span>Modo offline (conteúdo em cache)</span>
            </div>
          )}
        </div>
      </aside>

      {/* Mobile Compact Header */}
      <header className="lg:hidden sticky top-0 z-30 h-14 border-b border-[#465346] bg-[#141E16]/95 backdrop-blur-md px-4 flex items-center justify-between">
        <span className="font-display text-xl font-extrabold tracking-wider text-[#D6B87A]">
          DIETA SELVAGEM
        </span>
        <div className="flex items-center gap-2">
          {!isOnline && <WifiOff className="w-4 h-4 text-amber-300" aria-label="Offline" />}
          {showDemoNotice && (
            <button
              type="button"
              onClick={onExitDemoOrLogout}
              className="text-[11px] font-semibold text-[#D6B87A] border border-[#D6B87A]/40 rounded-lg px-2.5 py-1"
            >
              Sair Demo
            </button>
          )}
        </div>
      </header>

      {/* Main Content Area */}
      <main className="flex-1 lg:pl-64 pb-24 lg:pb-12">
        {showDemoNotice && (
          <div className="border-b border-[#D6B87A]/30 bg-[#253328] px-4 py-2 text-xs text-[#F5F5F0] flex flex-wrap items-center justify-between gap-2">
            <span>
              <strong className="text-[#D6B87A]">MODO DEMONSTRAÇÃO:</strong> Dados ilustrativos isolados para explorar o aplicativo.
            </span>
            <button
              type="button"
              onClick={onExitDemoOrLogout}
              className="font-semibold text-[#D6B87A] hover:underline"
            >
              Acessar com meu e-mail de compra
            </button>
          </div>
        )}

        <div className="max-w-6xl mx-auto px-4 py-5 sm:px-6 lg:px-10 lg:py-8">
          {children}
        </div>
      </main>

      {/* Mobile Bottom Navigation Bar (5 core tabs) */}
      <nav
        aria-label="Navegação móvel"
        className="lg:hidden fixed bottom-0 inset-x-0 z-30 h-16 border-t border-[#465346] bg-[#141E16]/95 backdrop-blur-md grid grid-cols-5"
      >
        {MOBILE_PRIMARY_TABS.map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectTab(item.id)}
              className={`flex flex-col items-center justify-center gap-1 text-[10px] font-semibold transition-colors ${
                active ? 'text-[#D6B87A]' : 'text-[#BFC5BE]'
              }`}
            >
              <Icon className="w-5 h-5" />
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>
    </div>
  );
};
