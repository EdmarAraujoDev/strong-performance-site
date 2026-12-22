import { useEffect } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { NAV_TABS, TabId } from '../data/showroomData';

interface ShowroomNavProps {
  activeTab: TabId;
  onSelectTab: (tab: TabId) => void;
  disableKeyboard?: boolean;
  hidden?: boolean;
}

export function ShowroomNav({
  activeTab,
  onSelectTab,
  disableKeyboard = false,
  hidden = false,
}: ShowroomNavProps) {
  const currentIndex = NAV_TABS.findIndex((t) => t.id === activeTab);
  const prevTab = NAV_TABS[(currentIndex - 1 + NAV_TABS.length) % NAV_TABS.length];
  const nextTab = NAV_TABS[(currentIndex + 1) % NAV_TABS.length];
  const currentTab = NAV_TABS[currentIndex];

  useEffect(() => {
    if (disableKeyboard) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement
      ) {
        return;
      }
      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        onSelectTab(prevTab.id);
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        onSelectTab(nextTab.id);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [disableKeyboard, nextTab.id, onSelectTab, prevTab.id]);

  if (hidden) return null;

  return (
    <>
      {/* Setas Laterais Desktop */}
      <button
        type="button"
        onClick={() => onSelectTab(prevTab.id)}
        aria-label={`Voltar para ${prevTab.label}`}
        className="hidden md:flex fixed left-3 lg:left-6 top-1/2 -translate-y-1/2 z-30 group flex-col items-center gap-1.5 focus:outline-none cursor-pointer"
      >
        <span className="flex h-10 w-10 lg:h-11 lg:w-11 items-center justify-center rounded-full bg-white/95 border border-[#E4E7EC] text-[#111317] shadow-sm transition-all group-hover:border-[#FF6B00] group-hover:text-[#FF6B00] group-hover:scale-105">
          <ChevronLeft className="h-5 w-5" />
        </span>
        <span className="text-[10px] font-semibold tracking-[0.12em] text-[#5C6470] group-hover:text-[#111317] transition-colors">
          {prevTab.shortLabel}
        </span>
      </button>

      <button
        type="button"
        onClick={() => onSelectTab(nextTab.id)}
        aria-label={`Avançar para ${nextTab.label}`}
        className="hidden md:flex fixed right-3 lg:right-6 top-1/2 -translate-y-1/2 z-30 group flex-col items-center gap-1.5 focus:outline-none cursor-pointer"
      >
        <span className="flex h-10 w-10 lg:h-11 lg:w-11 items-center justify-center rounded-full bg-white/95 border border-[#E4E7EC] text-[#111317] shadow-sm transition-all group-hover:border-[#FF6B00] group-hover:text-[#FF6B00] group-hover:scale-105">
          <ChevronRight className="h-5 w-5" />
        </span>
        <span className="text-[10px] font-semibold tracking-[0.12em] text-[#5C6470] group-hover:text-[#111317] transition-colors">
          {nextTab.shortLabel}
        </span>
      </button>

      {/* Indicador discreto Desktop na base */}
      <div className="hidden md:flex fixed bottom-4 left-1/2 -translate-x-1/2 z-30 flex-col items-center gap-1.5">
        <div className="flex items-center gap-3 rounded-full bg-white/95 border border-[#E4E7EC] px-4 py-1.5 shadow-sm">
          <div className="flex items-center gap-1.5">
            {NAV_TABS.map((tab) => {
              const isActive = tab.id === activeTab;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => onSelectTab(tab.id)}
                  aria-label={`Ir para ${tab.label}`}
                  className={`h-1.5 rounded-full transition-all cursor-pointer ${
                    isActive
                      ? 'w-5 bg-[#FF6B00]'
                      : 'w-1.5 bg-[#D0D5DD] hover:bg-[#5C6470]'
                  }`}
                />
              );
            })}
          </div>
          <span className="text-[11px] font-semibold tracking-[0.1em] text-[#111317] tabular-nums">
            {currentTab.indexLabel}{' '}
            <span className="text-[#5C6470]">/ 0{NAV_TABS.length}</span>
            <span className="mx-1.5 text-[#D0D5DD]">•</span>
            <span className="text-[#5C6470]">ESTÚDIO AUTOMOTIVO ESPECIALIZADO</span>
          </span>
        </div>
      </div>

      {/* Barra de Navegação Mobile estilo referência */}
      <div className="md:hidden fixed bottom-3 left-3 right-3 z-30 flex flex-col items-center gap-2 pointer-events-none">
        {activeTab === 'inicio' && (
          <div className="rounded-full border border-[#E4E7EC] bg-white/95 px-3.5 py-1 text-[10px] font-bold tracking-[0.06em] text-[#111317] shadow-sm">
            👉 TOQUE NAS SETAS PARA NAVEGAR
          </div>
        )}

        <div className="pointer-events-auto flex w-full max-w-[400px] items-center justify-between gap-2 rounded-full border border-[#E4E7EC] bg-white/95 p-1.5 shadow-[0_8px_24px_rgba(17,19,23,0.1)]">
          {/* Botão VOLTAR */}
          <button
            type="button"
            onClick={() => onSelectTab(prevTab.id)}
            aria-label={`Voltar para ${prevTab.label}`}
            className="flex items-center justify-center gap-1 rounded-full border-[1.5px] border-[#FF6B00] bg-white px-3.5 py-2 text-[11px] font-extrabold tracking-[0.06em] text-[#111317] active:scale-95 transition-transform cursor-pointer"
          >
            <span className="text-[10px]">◀</span>
            <span>VOLTAR</span>
          </button>

          {/* Centro: 01 / 06 • INÍCIO + dots */}
          <div className="flex flex-col items-center justify-center px-1">
            <div className="rounded-full bg-[#F2F4F7] px-2.5 py-0.5 text-[10px] font-bold tracking-[0.06em] text-[#111317] tabular-nums">
              {currentTab.indexLabel} / 0{NAV_TABS.length} • {currentTab.shortLabel}
            </div>
            <div className="mt-1 flex items-center gap-1">
              {NAV_TABS.map((tab) => (
                <span
                  key={tab.id}
                  className={`h-1 rounded-full transition-all ${
                    tab.id === activeTab ? 'w-3 bg-[#FF6B00]' : 'w-1 bg-[#D0D5DD]'
                  }`}
                />
              ))}
            </div>
          </div>

          {/* Botão AVANÇAR */}
          <button
            type="button"
            onClick={() => onSelectTab(nextTab.id)}
            aria-label={`Avançar para ${nextTab.label}`}
            className="flex flex-col items-center justify-center rounded-full bg-[#FF6B00] px-4 py-1.5 text-white shadow-[0_4px_12px_rgba(255,107,0,0.3)] active:scale-95 transition-transform cursor-pointer"
          >
            <span className="flex items-center gap-1 text-[11px] font-extrabold leading-tight tracking-[0.06em]">
              <span>AVANÇAR</span>
              <span className="text-[10px]">▶</span>
            </span>
            <span className="text-[8.5px] font-semibold tracking-[0.08em] text-white/90">
              VER {nextTab.shortLabel}
            </span>
          </button>
        </div>
      </div>
    </>
  );
}
