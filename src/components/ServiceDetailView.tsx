import { useState } from 'react';
import { MousePointerClick } from 'lucide-react';
import { ServiceViewData } from '../data/showroomData';

interface ServiceDetailViewProps {
  data: ServiceViewData;
}

export function ServiceDetailView({ data }: ServiceDetailViewProps) {
  const [activeHotspotId, setActiveHotspotId] = useState<string>(
    data.hotspots[0]?.id ?? ''
  );
  const [hoveredHotspotId, setHoveredHotspotId] = useState<string | null>(null);
  const [tilt, setTilt] = useState<{ rx: number; ry: number }>({ rx: 0, ry: 0 });

  const currentHotspot =
    data.hotspots.find((h) => h.id === (hoveredHotspotId ?? activeHotspotId)) ??
    data.hotspots[0];

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (window.innerWidth < 1024) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const normX = (e.clientX - rect.left) / rect.width - 0.5;
    const normY = (e.clientY - rect.top) / rect.height - 0.5;
    setTilt({
      rx: Number((-normY * 4).toFixed(2)),
      ry: Number((normX * 5).toFixed(2)),
    });
  };

  const handleMouseLeave = () => {
    setTilt({ rx: 0, ry: 0 });
  };

  return (
    <section className="mx-auto flex min-h-[calc(100dvh-76px)] w-full max-w-[1280px] items-center px-5 sm:px-10 md:px-20 lg:px-24 pt-8 pb-24">
      <div className="grid w-full grid-cols-1 items-center gap-8 lg:grid-cols-12 lg:gap-12">
        {/* Coluna Esquerda: Textos e Tags */}
        <div className="lg:col-span-5 flex flex-col items-start">
          <span className="text-[11px] font-bold tracking-[0.14em] text-[#FF6B00] uppercase">
            {data.eyebrow}
          </span>

          <h1 className="mt-2.5 font-display text-3xl sm:text-4xl lg:text-[42px] font-extrabold leading-[1.08] tracking-[-0.02em] text-[#111317]">
            {data.title}
          </h1>

          {/* Barra laranja curta abaixo do título */}
          <div className="mt-4 h-[3px] w-11 rounded-full bg-[#FF6B00]" />

          <p className="mt-4 text-sm sm:text-[15px] leading-relaxed text-[#5C6470] max-w-md">
            {data.subtitle}
          </p>

          <div className="mt-4 flex items-center gap-2 text-xs text-[#5C6470]">
            <MousePointerClick className="h-3.5 w-3.5 text-[#FF6B00] shrink-0" />
            <span>Passe o mouse ou toque nos pontos para explorar os componentes</span>
          </div>

          {/* Tags */}
          <div className="mt-6 flex flex-wrap gap-2">
            {data.tags.map((tag) => (
              <span
                key={tag}
                className="rounded-full border border-[#E4E7EC] bg-white px-3.5 py-1.5 text-xs font-medium text-[#111317] shadow-[0_1px_2px_rgba(17,19,23,0.03)]"
              >
                {tag}
              </span>
            ))}
          </div>

          {/* Card discreto de status técnico */}
          <div className="mt-6 w-full max-w-sm rounded-xl border border-[#E4E7EC] bg-white px-4 py-3 shadow-[0_2px_8px_rgba(17,19,23,0.04)]">
            <div className="flex items-center justify-between text-[11px] font-semibold tracking-[0.08em]">
              <span className="text-[#5C6470]">{data.statusLabel}</span>
              <span className="text-[#FF6B00]">[ {data.statusValue} ]</span>
            </div>
            <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-[#F2F4F7]">
              <div className="h-full w-full rounded-full bg-[#111317]" />
            </div>
          </div>
        </div>

        {/* Coluna Direita: Imagem HD + Tilt CSS leve + Hotspots */}
        <div className="lg:col-span-7 flex flex-col items-center">
          <div
            onMouseMove={handleMouseMove}
            onMouseLeave={handleMouseLeave}
            className="relative w-full max-w-[680px]"
            style={{ perspective: '1000px' }}
          >
            <div
              className={`relative w-full transition-transform duration-200 ease-out will-change-transform ${
                data.framedImage
                  ? 'overflow-hidden rounded-2xl border border-[#E4E7EC] bg-white shadow-[0_16px_40px_rgba(17,19,23,0.08)]'
                  : 'overflow-visible rounded-2xl'
              }`}
              style={{
                transform: `rotateX(${tilt.rx}deg) rotateY(${tilt.ry}deg)`,
              }}
            >
              <img
                src={data.imageSrc}
                alt={data.imageAlt}
                width={680}
                height={425}
                decoding="async"
                className={`w-full h-auto object-contain select-none ${
                  data.framedImage
                    ? 'aspect-[16/10] object-cover'
                    : 'max-h-[460px] mx-auto mix-blend-multiply'
                }`}
              />

              {/* Hotspots Interativos */}
              {data.hotspots.map((hotspot) => {
                const isSelected =
                  (hoveredHotspotId ?? activeHotspotId) === hotspot.id;

                const cardPositionClass =
                  hotspot.cardSide === 'left'
                    ? 'right-7 top-1/2 -translate-y-1/2'
                    : hotspot.cardSide === 'top'
                      ? 'bottom-7 left-1/2 -translate-x-1/2'
                      : hotspot.cardSide === 'bottom'
                        ? 'top-7 left-1/2 -translate-x-1/2'
                        : 'left-7 top-1/2 -translate-y-1/2';

                return (
                  <div
                    key={hotspot.id}
                    className="absolute z-20 -translate-x-1/2 -translate-y-1/2"
                    style={{ left: `${hotspot.x}%`, top: `${hotspot.y}%` }}
                  >
                    <button
                      type="button"
                      onMouseEnter={() => setHoveredHotspotId(hotspot.id)}
                      onMouseLeave={() => setHoveredHotspotId(null)}
                      onClick={() => setActiveHotspotId(hotspot.id)}
                      aria-label={`${hotspot.title}: ${hotspot.description}`}
                      aria-pressed={isSelected}
                      className="relative flex h-7 w-7 items-center justify-center focus:outline-none cursor-pointer"
                    >
                      <span
                        className="hotspot-ring absolute h-5 w-5 rounded-full bg-[#FF6B00]/50"
                        aria-hidden="true"
                      />
                      <span
                        className={`relative flex h-4 w-4 items-center justify-center rounded-full border-2 border-white shadow-md transition-transform ${
                          isSelected
                            ? 'scale-125 bg-[#FF6B00]'
                            : 'bg-[#FF6B00]/90 hover:scale-110'
                        }`}
                      />
                    </button>

                    {/* Card flutuante apenas no Desktop (md+) */}
                    <div
                      className={`hidden md:block pointer-events-none absolute ${cardPositionClass} w-56 rounded-xl border border-[#E4E7EC] bg-white/95 px-3.5 py-2.5 shadow-[0_8px_24px_rgba(17,19,23,0.1)] transition-all duration-150 ${
                        isSelected
                          ? 'opacity-100 scale-100'
                          : 'opacity-0 scale-95'
                      }`}
                    >
                      <p className="text-[11px] font-bold tracking-[0.06em] text-[#111317]">
                        {hotspot.title}
                      </p>
                      <p className="mt-0.5 text-[11px] leading-snug text-[#5C6470]">
                        {hotspot.description}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Mobile: Card fixo e limpo logo abaixo da imagem (nunca sobrepõe ou corta texto) */}
          {currentHotspot && (
            <div className="mt-4 w-full md:hidden rounded-xl border border-[#E4E7EC] bg-white p-4 shadow-[0_4px_14px_rgba(17,19,23,0.05)]">
              <div className="flex items-center gap-2">
                <span className="h-2.5 w-2.5 rounded-full bg-[#FF6B00] shrink-0" />
                <h2 className="text-xs font-bold tracking-[0.06em] text-[#111317]">
                  {currentHotspot.title}
                </h2>
              </div>
              <p className="mt-1.5 text-xs leading-relaxed text-[#5C6470]">
                {currentHotspot.description}
              </p>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
