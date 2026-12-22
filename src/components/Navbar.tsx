import { useState } from 'react';
import { Menu, Search, X } from 'lucide-react';
import { NAV_TABS, TabId } from '../data/showroomData';

interface NavbarProps {
  activeTab: TabId;
  onSelectTab: (tab: TabId) => void;
  onOpenSearch: () => void;
  onOpenBooking: () => void;
}

export function Navbar({
  activeTab,
  onSelectTab,
  onOpenSearch,
  onOpenBooking,
}: NavbarProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [logoError, setLogoError] = useState(false);

  const handleSelect = (id: TabId) => {
    onSelectTab(id);
    setMobileMenuOpen(false);
  };

  return (
    <header className="fixed top-0 left-0 right-0 z-40">
      {/* Assinatura no topo extremo: 3 faixas de cor da identidade visual */}
      <div className="flex h-[3.5px] w-full" aria-hidden="true">
        <div className="h-full flex-1 bg-[#0066B1]" />
        <div className="h-full flex-1 bg-[#002855]" />
        <div className="h-full flex-1 bg-[#E60012]" />
      </div>

      {/* Navbar principal branca */}
      <nav
        aria-label="Navegação principal"
        className="bg-white border-b border-[#E4E7EC] shadow-[0_1px_3px_rgba(17,19,23,0.03)]"
      >
        <div className="mx-auto flex h-[64px] md:h-[76px] max-w-[1440px] items-center justify-between px-4 sm:px-6 lg:px-10">
          {/* Esquerda: Logo oficial + Oficina Especializada */}
          <button
            type="button"
            onClick={() => handleSelect('inicio')}
            className="flex flex-col items-start text-left focus:outline-none cursor-pointer"
            aria-label="Strong Performance - Ir para Início"
          >
            {!logoError ? (
              <img
                src="/assets/logo.png"
                alt="Strong Performance Centro Automotivo — Oficina Especializada na Ilha do Governador"
                width={210}
                height={42}
                decoding="async"
                onError={() => setLogoError(true)}
                className="h-[32px] md:h-[42px] w-auto object-contain"
              />
            ) : (
              <div className="flex items-center gap-2.5 select-none">
                <div className="flex items-center gap-[3px] -skew-x-12" aria-hidden="true">
                  <span className="block h-5 md:h-6 w-1.5 bg-[#0066B1] rounded-[1px]" />
                  <span className="block h-5 md:h-6 w-1.5 bg-[#002855] rounded-[1px]" />
                  <span className="block h-5 md:h-6 w-1.5 bg-[#E60012] rounded-[1px]" />
                </div>
                <div className="leading-none">
                  <span className="block font-display text-[15px] md:text-[18px] font-extrabold italic tracking-tight text-[#111317]">
                    STRONG
                  </span>
                  <span className="block font-display text-[9px] md:text-[10.5px] font-bold italic tracking-[0.16em] text-[#5C6470]">
                    PERFORMANCE
                  </span>
                </div>
              </div>
            )}
            <span className="mt-0.5 text-[8px] md:text-[9px] font-semibold tracking-[0.22em] text-[#5C6470] uppercase">
              OFICINA ESPECIALIZADA
            </span>
          </button>

          {/* Centro: Links Desktop */}
          <ul className="hidden lg:flex items-center gap-7 xl:gap-9">
            {NAV_TABS.map((tab) => {
              const isActive = activeTab === tab.id;
              return (
                <li key={tab.id}>
                  <button
                    type="button"
                    onClick={() => handleSelect(tab.id)}
                    aria-current={isActive ? 'page' : undefined}
                    className={`relative py-2 text-[12px] font-semibold tracking-[0.1em] transition-colors cursor-pointer ${
                      isActive
                        ? 'text-[#FF6B00]'
                        : 'text-[#5C6470] hover:text-[#111317]'
                    }`}
                  >
                    {tab.label}
                    {isActive && (
                      <span
                        className="absolute bottom-0 left-0 right-0 flex flex-col items-center"
                        aria-hidden="true"
                      >
                        <span className="h-[2px] w-full bg-[#FF6B00] rounded-full" />
                      </span>
                    )}
                  </button>
                </li>
              );
            })}
          </ul>

          {/* Direita: Busca rápida (Ctrl + K) + CTA Agendar Revisão + Hamburger Mobile */}
          <div className="flex items-center gap-2 sm:gap-3">
            <button
              type="button"
              onClick={onOpenSearch}
              aria-label="Busca rápida de serviços (Ctrl + K)"
              title="Busca rápida (Ctrl + K)"
              className="inline-flex items-center gap-2 rounded-lg border border-[#E4E7EC] bg-[#F7F8FA] px-2.5 py-2 text-[#5C6470] transition-colors hover:border-[#FF6B00] hover:text-[#111317] cursor-pointer"
            >
              <Search className="h-4 w-4" />
              <span className="hidden xl:inline text-[10px] font-semibold tracking-[0.06em] text-[#5C6470]">
                Ctrl+K
              </span>
            </button>

            <button
              type="button"
              onClick={onOpenBooking}
              aria-label="Abrir pré-agendamento de revisão"
              className="hidden sm:inline-flex items-center justify-center rounded-lg bg-[#111317] px-5 py-2.5 text-[11px] font-bold tracking-[0.08em] text-white transition-colors hover:bg-[#FF6B00] cursor-pointer"
            >
              AGENDAR REVISÃO
            </button>

            <button
              type="button"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              className="inline-flex lg:hidden items-center justify-center rounded-lg border border-[#E4E7EC] bg-white p-2 text-[#111317] hover:bg-[#F7F8FA] transition-colors cursor-pointer"
              aria-label={mobileMenuOpen ? 'Fechar menu' : 'Abrir menu'}
              aria-expanded={mobileMenuOpen}
            >
              {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>

        {/* Menu Mobile */}
        {mobileMenuOpen && (
          <div className="lg:hidden border-t border-[#E4E7EC] bg-white px-4 py-4 shadow-lg">
            <ul className="flex flex-col gap-1">
              {NAV_TABS.map((tab) => {
                const isActive = activeTab === tab.id;
                return (
                  <li key={tab.id}>
                    <button
                      type="button"
                      onClick={() => handleSelect(tab.id)}
                      className={`flex w-full items-center justify-between rounded-lg px-3.5 py-2.5 text-left text-xs font-semibold tracking-[0.08em] transition-colors cursor-pointer ${
                        isActive
                          ? 'bg-[#FF6B00]/10 text-[#FF6B00]'
                          : 'text-[#111317] hover:bg-[#F7F8FA]'
                      }`}
                    >
                      <span>{tab.label}</span>
                      <span className="text-[11px] font-mono opacity-60">
                        {tab.indexLabel}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
            <div className="mt-3 pt-3 border-t border-[#E4E7EC]">
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  onOpenBooking();
                }}
                className="flex w-full items-center justify-center rounded-lg bg-[#FF6B00] px-4 py-3 text-xs font-bold tracking-[0.08em] text-white transition-colors hover:bg-[#e05e00] cursor-pointer"
              >
                AGENDAR REVISÃO
              </button>
            </div>
          </div>
        )}
      </nav>
    </header>
  );
}
