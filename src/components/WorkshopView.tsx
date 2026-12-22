import { useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, Expand, X } from 'lucide-react';
import { WORKSHOP_PHOTOS, WORKSHOP_TIMELINE } from '../data/showroomData';

interface WorkshopViewProps {
  onLightboxChange?: (isOpen: boolean) => void;
}

export function WorkshopView({ onLightboxChange }: WorkshopViewProps) {
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);

  const openLightbox = (idx: number) => {
    setLightboxIndex(idx);
    onLightboxChange?.(true);
  };

  const closeLightbox = () => {
    setLightboxIndex(null);
    onLightboxChange?.(false);
  };

  useEffect(() => {
    if (lightboxIndex === null) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        closeLightbox();
      } else if (e.key === 'ArrowLeft') {
        setLightboxIndex((prev) =>
          prev === null ? null : (prev - 1 + WORKSHOP_PHOTOS.length) % WORKSHOP_PHOTOS.length
        );
      } else if (e.key === 'ArrowRight') {
        setLightboxIndex((prev) =>
          prev === null ? null : (prev + 1) % WORKSHOP_PHOTOS.length
        );
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [lightboxIndex]);

  const activePhoto = lightboxIndex !== null ? WORKSHOP_PHOTOS[lightboxIndex] : null;

  return (
    <section className="mx-auto flex min-h-[calc(100dvh-76px)] w-full max-w-[1280px] flex-col justify-center px-5 sm:px-10 md:px-20 lg:px-24 pt-8 pb-24">
      {/* Cabeçalho da seção */}
      <div className="max-w-2xl">
        <span className="text-[11px] font-bold tracking-[0.14em] text-[#FF6B00] uppercase">
          NOSSA ESTRUTURA
        </span>
        <h1 className="mt-2 font-display text-3xl sm:text-4xl lg:text-[42px] font-extrabold tracking-[-0.02em] text-[#111317]">
          A OFICINA
        </h1>
        <div className="mt-3.5 h-[3px] w-11 rounded-full bg-[#FF6B00]" />
        <p className="mt-4 text-sm sm:text-[15px] leading-relaxed text-[#5C6470]">
          Estrutura equipada, organização de padrão concessionária e transparência total em cada etapa da revisão.
        </p>
      </div>

      {/* Bento Grid: 5 fotos com loading="lazy" e zoom suave no hover */}
      <div className="mt-7 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-12 lg:grid-rows-2">
        {WORKSHOP_PHOTOS.map((photo, index) => {
          const gridSpanClass =
            index === 0
              ? 'sm:col-span-2 lg:col-span-6 lg:row-span-2 min-h-[240px] lg:min-h-[380px]'
              : 'lg:col-span-3 min-h-[180px]';

          return (
            <button
              key={photo.id}
              type="button"
              onClick={() => openLightbox(index)}
              className={`group relative overflow-hidden rounded-2xl border border-[#E4E7EC] bg-white text-left shadow-[0_4px_16px_rgba(17,19,23,0.05)] focus:outline-none cursor-pointer ${gridSpanClass}`}
            >
              <img
                src={photo.src}
                alt={`${photo.title} — Strong Performance Centro Automotivo na Ilha do Governador`}
                width={800}
                height={533}
                loading="lazy"
                decoding="async"
                className="h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-105"
              />
              <div
                className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#111317]/75 via-[#111317]/10 to-transparent"
                aria-hidden="true"
              />
              <div className="absolute top-3 right-3 flex h-8 w-8 items-center justify-center rounded-full bg-white/90 text-[#111317] opacity-0 shadow-sm transition-opacity duration-200 group-hover:opacity-100">
                <Expand className="h-3.5 w-3.5" />
              </div>
              <div className="absolute bottom-3.5 left-3.5 right-3.5">
                <span className="inline-block rounded-lg bg-white/95 px-3 py-1.5 text-[11px] font-bold tracking-[0.04em] text-[#111317] shadow-sm">
                  {photo.title}
                </span>
              </div>
            </button>
          );
        })}
      </div>

      {/* Linha do Tempo compacta: Como Trabalhamos */}
      <div className="mt-8 rounded-2xl border border-[#E4E7EC] bg-white p-5 sm:p-6 shadow-[0_4px_16px_rgba(17,19,23,0.04)]">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-display text-sm sm:text-base font-extrabold tracking-[0.06em] text-[#111317] uppercase">
            Como Trabalhamos
          </h2>
          <span className="text-[11px] font-semibold text-[#FF6B00]">
            Transparência em 4 etapas
          </span>
        </div>
        <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {WORKSHOP_TIMELINE.map((item) => (
            <div
              key={item.step}
              className="rounded-xl border border-[#E4E7EC] bg-[#F7F8FA] p-3.5"
            >
              <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-[#FF6B00] text-[10px] font-extrabold text-white">
                {item.step}
              </span>
              <h3 className="mt-2 text-xs font-bold text-[#111317]">{item.title}</h3>
              <p className="mt-1 text-[11.5px] leading-relaxed text-[#5C6470]">
                {item.description}
              </p>
            </div>
          ))}
        </div>
      </div>

      {/* Lightbox em tela cheia */}
      {activePhoto && lightboxIndex !== null && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={activePhoto.title}
          className="fixed inset-0 z-[60] flex items-center justify-center bg-[#111317]/90 p-4 sm:p-8"
          onClick={closeLightbox}
        >
          <button
            type="button"
            onClick={closeLightbox}
            aria-label="Fechar galeria"
            className="absolute top-4 right-4 flex h-10 w-10 items-center justify-center rounded-full bg-white/10 text-white hover:bg-white/20 transition-colors cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setLightboxIndex(
                (lightboxIndex - 1 + WORKSHOP_PHOTOS.length) % WORKSHOP_PHOTOS.length
              );
            }}
            aria-label="Foto anterior"
            className="absolute left-3 sm:left-6 flex h-11 w-11 items-center justify-center rounded-full bg-white/10 text-white hover:bg-[#FF6B00] transition-colors cursor-pointer"
          >
            <ChevronLeft className="h-5 w-5" />
          </button>

          <div
            className="relative max-h-[85vh] max-w-5xl overflow-hidden rounded-2xl bg-white shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <img
              src={activePhoto.src}
              alt={activePhoto.title}
              className="max-h-[72vh] w-full object-contain bg-[#111317]"
            />
            <div className="flex items-center justify-between gap-4 bg-white px-5 py-3.5">
              <div>
                <h2 className="text-sm font-bold text-[#111317]">{activePhoto.title}</h2>
                <p className="text-xs text-[#5C6470]">{activePhoto.subtitle}</p>
              </div>
              <span className="text-xs font-semibold tabular-nums text-[#5C6470]">
                0{lightboxIndex + 1} / 0{WORKSHOP_PHOTOS.length}
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setLightboxIndex((lightboxIndex + 1) % WORKSHOP_PHOTOS.length);
            }}
            aria-label="Próxima foto"
            className="absolute right-3 sm:right-6 flex h-11 w-11 items-center justify-center rounded-full bg-white/10 text-white hover:bg-[#FF6B00] transition-colors cursor-pointer"
          >
            <ChevronRight className="h-5 w-5" />
          </button>
        </div>
      )}
    </section>
  );
}
