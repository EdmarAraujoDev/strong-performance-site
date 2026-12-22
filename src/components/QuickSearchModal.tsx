import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, Search, X } from 'lucide-react';
import { QUICK_SEARCH_ITEMS, QuickSearchItem, TabId } from '../data/showroomData';

interface QuickSearchModalProps {
  isOpen: boolean;
  onClose: () => void;
  onNavigate: (tab: TabId, hotspotId?: string) => void;
}

function normalizeText(value: string): string {
  return value
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

export function QuickSearchModal({
  isOpen,
  onClose,
  onNavigate,
}: QuickSearchModalProps) {
  const [query, setQuery] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const results = useMemo(() => {
    const q = normalizeText(query.trim());
    if (!q) return QUICK_SEARCH_ITEMS.slice(0, 7);
    return QUICK_SEARCH_ITEMS.filter((item) => {
      const haystack = normalizeText(
        `${item.title} ${item.category} ${item.keywords.join(' ')}`
      );
      return haystack.includes(q);
    });
  }, [query]);

  useEffect(() => {
    if (!isOpen) return;
    setQuery('');
    setSelectedIndex(0);
    const id = window.setTimeout(() => inputRef.current?.focus(), 20);
    return () => window.clearTimeout(id);
  }, [isOpen]);

  useEffect(() => {
    setSelectedIndex(0);
  }, [query]);

  const handleSelectItem = (item: QuickSearchItem) => {
    onNavigate(item.tab, item.hotspotId);
    onClose();
  };

  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        setSelectedIndex((prev) =>
          results.length > 0 ? (prev + 1) % results.length : 0
        );
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setSelectedIndex((prev) =>
          results.length > 0 ? (prev - 1 + results.length) % results.length : 0
        );
      } else if (e.key === 'Enter' && results[selectedIndex]) {
        e.preventDefault();
        handleSelectItem(results[selectedIndex]);
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  });

  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Busca rápida de serviços e sintomas"
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-start justify-center bg-[#111317]/60 px-4 pt-16 sm:pt-24"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-xl overflow-hidden rounded-2xl border border-[#E4E7EC] bg-white shadow-[0_24px_60px_rgba(17,19,23,0.22)]"
      >
        <div className="flex items-center gap-3 border-b border-[#E4E7EC] px-4 py-3.5">
          <Search className="h-4 w-4 shrink-0 text-[#FF6B00]" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Busque por serviço ou sintoma (ex: injeção, bucha, bateria, alinhamento, horário)..."
            className="w-full bg-transparent text-sm text-[#111317] placeholder:text-[#5C6470]/75 focus:outline-none"
          />
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar busca"
            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-[#E4E7EC] text-[#5C6470] hover:text-[#111317] cursor-pointer"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>

        <div className="max-h-[340px] overflow-y-auto p-2">
          {results.length === 0 ? (
            <div className="px-4 py-8 text-center text-sm text-[#5C6470]">
              Nenhum termo encontrado para &ldquo;{query}&rdquo;. Tente{' '}
              <span className="font-semibold text-[#111317]">injeção</span>,{' '}
              <span className="font-semibold text-[#111317]">bateria</span> ou{' '}
              <span className="font-semibold text-[#111317]">alinhamento</span>.
            </div>
          ) : (
            <ul className="space-y-1">
              {results.map((item, idx) => {
                const isSelected = idx === selectedIndex;
                return (
                  <li key={item.id}>
                    <button
                      type="button"
                      onClick={() => handleSelectItem(item)}
                      onMouseEnter={() => setSelectedIndex(idx)}
                      className={`flex w-full items-center justify-between rounded-xl px-3.5 py-2.5 text-left transition-colors cursor-pointer ${
                        isSelected
                          ? 'bg-[#FF6B00]/10 text-[#111317]'
                          : 'text-[#111317] hover:bg-[#F7F8FA]'
                      }`}
                    >
                      <div>
                        <span className="block text-sm font-semibold">
                          {item.title}
                        </span>
                        <span className="mt-0.5 block text-[11px] font-medium text-[#5C6470]">
                          Aba {item.category}
                          {item.hotspotId ? ' • Destaca componente' : ''}
                        </span>
                      </div>
                      <ArrowRight
                        className={`h-4 w-4 shrink-0 ${
                          isSelected ? 'text-[#FF6B00]' : 'text-[#5C6470]/60'
                        }`}
                      />
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        <div className="flex items-center justify-between border-t border-[#E4E7EC] bg-[#F7F8FA] px-4 py-2 text-[11px] text-[#5C6470]">
          <span>↑↓ para navegar • Enter para abrir</span>
          <span>ESC para fechar</span>
        </div>
      </div>
    </div>
  );
}
