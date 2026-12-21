import { useEffect } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { NAV_TABS, TabId } from '../data/showroomData';

interface ShowroomNavProps {
  activeTab: TabId;
  onSelectTab: (tab: TabId) => void;
  disableKeyboard?: boolean;
}

export function ShowroomNav({
  activeTab,
  onSelectTab,
  disableKeyboard = false,
}: ShowroomNavProps) {
  const currentIndex = NAV_TABS.findIndex((t) => t.id === activeTab);
  const prevTab = NAV_TABS[(currentIndex - 1 + NAV_TABS.length) % NAV_TABS.length];
  const nextTab = NAV_TABS[(currentIndex + 1) % NAV_TABS.length];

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

  return (
    <>
      {/* Seta Esquerda (Desktop / Tablet largo) */}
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

      {/* Seta Direita (Desktop / Tablet largo) */}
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

      {/* Indicador discreto de progresso na base (com setas integradas no mobile) */}
      <div className="fixed bottom-3 sm:bottom-4 left-1/2 -translate-x-1/2 z-30 flex flex-col items-center gap-1.5 pointer-events-auto">
        <div className="flex items-center gap-2.5 sm:gap-3 rounded-full bg-white/95 border border-[#E4E7EC] px-2.5 sm:px-4 py-1.5 shadow-sm">
          <button
            type="button"
            onClick={() => onSelectTab(prevTab.id)}
            aria-label={`Voltar para ${prevTab.label}`}
            className="flex md:hidden h-6 w-6 items-center justify-center rounded-full text-[#111317] hover:bg-[#F7F8FA] hover:text-[#FF6B00] cursor-pointer"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>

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
            {NAV_TABS[currentIndex].indexLabel}{' '}
            <span className="text-[#5C6470]">/ 0{NAV_TABS.length}</span>
          </span>

          <button
            type="button"
            onClick={() => onSelectTab(nextTab.id)}
            aria-label={`Avançar para ${nextTab.label}`}
            className="flex md:hidden h-6 w-6 items-center justify-center rounded-full text-[#111317] hover:bg-[#F7F8FA] hover:text-[#FF6B00] cursor-pointer"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </div>
    </>
  );
}
