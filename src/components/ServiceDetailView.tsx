import { useEffect, useRef, useState } from 'react';
import {
  Activity,
  CheckCircle2,
  MousePointerClick,
  SearchCheck,
  Zap,
} from 'lucide-react';
import {
  ELECTRIC_TELEMETRY_ITEMS,
  MOTOR_MILEAGE_CHECKLIST,
  ServiceViewData,
  SUSPENSION_PROFILES,
} from '../data/showroomData';

interface ServiceDetailViewProps {
  data: ServiceViewData;
  highlightedHotspotId?: string | null;
  onOpenBooking?: (serviceLabel?: string) => void;
}

export function ServiceDetailView({
  data,
  highlightedHotspotId,
  onOpenBooking,
}: ServiceDetailViewProps) {
  const [activeHotspotId, setActiveHotspotId] = useState<string>(
    highlightedHotspotId ?? data.hotspots[0]?.id ?? ''
  );
  const [hoveredHotspotId, setHoveredHotspotId] = useState<string | null>(null);
  const [tilt, setTilt] = useState<{ rx: number; ry: number }>({ rx: 0, ry: 0 });

  // Motor: Lupa 2x + Checklist de Quilometragem
  const [loupeEnabled, setLoupeEnabled] = useState(false);
  const [loupePos, setLoupePos] = useState<{ x: number; y: number; active: boolean }>({
    x: 50,
    y: 50,
    active: false,
  });
  const [selectedKmIndex, setSelectedKmIndex] = useState(0);

  // Suspensão: Perfil de calibração
  const [selectedProfileId, setSelectedProfileId] = useState<
    'urbano' | 'estrada' | 'performance'
  >('urbano');

  // Elétrica: Simulação de Check Eletrônico
  const [isScanning, setIsScanning] = useState(false);
  const [scanDone, setScanDone] = useState(false);
  const scanTimersRef = useRef<number[]>([]);

  useEffect(() => {
    if (highlightedHotspotId) {
      setActiveHotspotId(highlightedHotspotId);
    } else {
      setActiveHotspotId(data.hotspots[0]?.id ?? '');
    }
  }, [data.hotspots, highlightedHotspotId]);

  useEffect(() => {
    return () => {
      scanTimersRef.current.forEach((id) => window.clearTimeout(id));
      scanTimersRef.current = [];
    };
  }, []);

  const currentHotspot =
    data.hotspots.find((h) => h.id === (hoveredHotspotId ?? activeHotspotId)) ??
    data.hotspots[0];

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const xPct = Math.max(0, Math.min(100, ((e.clientX - rect.left) / rect.width) * 100));
    const yPct = Math.max(0, Math.min(100, ((e.clientY - rect.top) / rect.height) * 100));

    if (data.id === 'motor' && loupeEnabled) {
      setLoupePos({ x: xPct, y: yPct, active: true });
    }

    if (window.innerWidth < 1024) return;
    const normX = (e.clientX - rect.left) / rect.width - 0.5;
    const normY = (e.clientY - rect.top) / rect.height - 0.5;
    setTilt({
      rx: Number((-normY * 4).toFixed(2)),
      ry: Number((normX * 5).toFixed(2)),
    });
  };

  const handleMouseLeave = () => {
    setTilt({ rx: 0, ry: 0 });
    setLoupePos((prev) => ({ ...prev, active: false }));
  };

  const handleRunElectricScan = () => {
    scanTimersRef.current.forEach((id) => window.clearTimeout(id));
    scanTimersRef.current = [];
    setIsScanning(true);
    setScanDone(false);

    data.hotspots.forEach((hotspot, idx) => {
      const tId = window.setTimeout(() => {
        setActiveHotspotId(hotspot.id);
      }, idx * 280);
      scanTimersRef.current.push(tId);
    });

    const endId = window.setTimeout(() => {
      setIsScanning(false);
      setScanDone(true);
    }, data.hotspots.length * 280 + 250);
    scanTimersRef.current.push(endId);
  };

  const activeChecklist = MOTOR_MILEAGE_CHECKLIST[selectedKmIndex];
  const activeProfile =
    SUSPENSION_PROFILES.find((p) => p.id === selectedProfileId) ??
    SUSPENSION_PROFILES[0];

  return (
    <section className="mx-auto flex min-h-[calc(100dvh-80px)] w-full max-w-[1280px] items-center px-5 sm:px-10 md:px-20 lg:px-24 pt-8 pb-24">
      <div className="grid w-full grid-cols-1 items-center gap-8 lg:grid-cols-12 lg:gap-12">
        {/* Coluna Esquerda: Textos, Tags e Interatividade Técnica */}
        <div className="lg:col-span-5 flex flex-col items-start">
          <span className="text-[11px] font-bold tracking-[0.14em] text-[#FF6B00] uppercase">
            {data.eyebrow}
          </span>

          <h1 className="mt-2.5 font-display text-3xl sm:text-4xl lg:text-[42px] font-extrabold leading-[1.08] tracking-[-0.02em] text-[#111317]">
            {data.title}
          </h1>

          <div className="mt-4 h-[3px] w-11 rounded-full bg-[#FF6B00]" />

          <p className="mt-4 text-sm sm:text-[15px] leading-relaxed text-[#5C6470] max-w-md">
            {data.subtitle}
          </p>

          <div className="mt-4 flex items-center gap-2 text-xs text-[#5C6470]">
            <MousePointerClick className="h-3.5 w-3.5 text-[#FF6B00] shrink-0" />
            <span>Passe o mouse ou toque nos pontos para explorar os componentes</span>
          </div>

          {/* Tags */}
          <div className="mt-5 flex flex-wrap gap-2">
            {data.tags.map((tag) => (
              <span
                key={tag}
                className="rounded-full border border-[#E4E7EC] bg-white px-3.5 py-1.5 text-xs font-medium text-[#111317] shadow-[0_1px_2px_rgba(17,19,23,0.03)]"
              >
                {tag}
              </span>
            ))}
          </div>

          {/* Interatividade específica de MOTOR: Checklist por Quilometragem */}
          {data.id === 'motor' && (
            <div className="mt-5 w-full rounded-xl border border-[#E4E7EC] bg-white p-4 shadow-[0_2px_8px_rgba(17,19,23,0.04)]">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-bold tracking-[0.08em] text-[#111317] uppercase">
                  Checklist de Revisão
                </span>
                <button
                  type="button"
                  onClick={() => setLoupeEnabled((v) => !v)}
                  className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[10.5px] font-bold transition-colors cursor-pointer ${
                    loupeEnabled
                      ? 'border-[#FF6B00] bg-[#FF6B00]/10 text-[#FF6B00]'
                      : 'border-[#E4E7EC] bg-[#F7F8FA] text-[#5C6470] hover:text-[#111317]'
                  }`}
                >
                  <SearchCheck className="h-3 w-3" />
                  <span>{loupeEnabled ? 'Lupa 2x Ativa' : 'Lupa 2x'}</span>
                </button>
              </div>

              <div className="mt-2.5 grid grid-cols-4 gap-1.5">
                {MOTOR_MILEAGE_CHECKLIST.map((item, idx) => (
                  <button
                    key={item.km}
                    type="button"
                    onClick={() => setSelectedKmIndex(idx)}
                    className={`rounded-lg px-2 py-1.5 text-[10.5px] font-bold transition-colors cursor-pointer ${
                      selectedKmIndex === idx
                        ? 'bg-[#111317] text-white'
                        : 'bg-[#F7F8FA] text-[#5C6470] hover:text-[#111317]'
                    }`}
                  >
                    {item.km}
                  </button>
                ))}
              </div>

              <p className="mt-3 text-xs font-bold text-[#111317]">
                {activeChecklist.title} ({activeChecklist.km})
              </p>
              <ul className="mt-1.5 space-y-1">
                {activeChecklist.items.map((line) => (
                  <li
                    key={line}
                    className="flex items-start gap-1.5 text-[11.5px] text-[#5C6470]"
                  >
                    <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#FF6B00]" />
                    <span>{line}</span>
                  </li>
                ))}
              </ul>

              <button
                type="button"
                onClick={() =>
                  onOpenBooking?.(`Revisão Preventiva (${activeChecklist.km})`)
                }
                className="mt-3 w-full rounded-lg bg-[#FF6B00] px-3 py-2 text-[11px] font-extrabold tracking-[0.06em] text-white transition-colors hover:bg-[#e05e00] cursor-pointer"
              >
                COTAR ESTA REVISÃO
              </button>
            </div>
          )}

          {/* Interatividade específica de SUSPENSÃO: Seletor de 3 Perfis */}
          {data.id === 'suspensao' && (
            <div className="mt-5 w-full rounded-xl border border-[#E4E7EC] bg-white p-4 shadow-[0_2px_8px_rgba(17,19,23,0.04)]">
              <span className="text-[11px] font-bold tracking-[0.08em] text-[#111317] uppercase">
                Perfil de Calibração
              </span>
              <div className="mt-2.5 grid grid-cols-3 gap-1.5 rounded-lg bg-[#F7F8FA] p-1">
                {SUSPENSION_PROFILES.map((profile) => {
                  const active = profile.id === selectedProfileId;
                  return (
                    <button
                      key={profile.id}
                      type="button"
                      onClick={() => setSelectedProfileId(profile.id)}
                      className={`rounded-md px-2 py-1.5 text-[11px] font-bold transition-colors cursor-pointer ${
                        active
                          ? 'bg-white text-[#FF6B00] shadow-sm'
                          : 'text-[#5C6470] hover:text-[#111317]'
                      }`}
                    >
                      {profile.label}
                    </button>
                  );
                })}
              </div>
              <p className="mt-2.5 text-[11.5px] leading-relaxed text-[#5C6470]">
                {activeProfile.summary}
              </p>
              <div className="mt-3 space-y-2">
                {[
                  { label: 'Conforto', val: activeProfile.metrics.conforto },
                  { label: 'Estabilidade', val: activeProfile.metrics.estabilidade },
                  { label: 'Alinhamento 3D', val: activeProfile.metrics.alinhamento3d },
                ].map((bar) => (
                  <div key={bar.label}>
                    <div className="flex justify-between text-[10.5px] font-semibold text-[#111317]">
                      <span>{bar.label}</span>
                      <span className="text-[#FF6B00]">{bar.val}%</span>
                    </div>
                    <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-[#F2F4F7]">
                      <div
                        className="h-full origin-left rounded-full bg-[#FF6B00] transition-transform duration-300 ease-out"
                        style={{ transform: `scaleX(${bar.val / 100})` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Interatividade específica de ELÉTRICA: Simular Check Eletrônico */}
          {data.id === 'eletrica' && (
            <div className="mt-5 w-full rounded-xl border border-[#E4E7EC] bg-white p-4 shadow-[0_2px_8px_rgba(17,19,23,0.04)]">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  <Activity className="h-4 w-4 text-[#FF6B00]" />
                  <span className="text-[11px] font-bold tracking-[0.08em] text-[#111317] uppercase">
                    Telemetria & Scanner
                  </span>
                </div>
                <button
                  type="button"
                  onClick={handleRunElectricScan}
                  disabled={isScanning}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#111317] px-3 py-1.5 text-[10.5px] font-extrabold tracking-[0.06em] text-white transition-colors hover:bg-[#FF6B00] disabled:opacity-60 cursor-pointer"
                >
                  <Zap className="h-3.5 w-3.5 text-[#FF6B00]" />
                  <span>{isScanning ? 'ESCANEANDO...' : 'SIMULAR CHECK ELETRÔNICO'}</span>
                </button>
              </div>

              <div className="mt-3 grid grid-cols-2 gap-2">
                {ELECTRIC_TELEMETRY_ITEMS.map((item) => (
                  <div
                    key={item.label}
                    className={`rounded-lg border px-3 py-2 transition-colors ${
                      scanDone
                        ? 'border-emerald-200 bg-emerald-50/50'
                        : 'border-[#E4E7EC] bg-[#F7F8FA]'
                    }`}
                  >
                    <div className="flex items-center justify-between text-[11px] font-bold">
                      <span className="text-[#111317]">{item.label}</span>
                      <span className={scanDone ? 'text-emerald-600' : 'text-[#FF6B00]'}>
                        {item.value}
                      </span>
                    </div>
                    <span className="mt-0.5 block text-[10px] text-[#5C6470]">
                      {item.detail}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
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

              {/* Lupa 2x circular no Motor */}
              {data.id === 'motor' && loupeEnabled && loupePos.active && (
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 z-10 overflow-hidden"
                  style={{
                    clipPath: `circle(78px at ${loupePos.x}% ${loupePos.y}%)`,
                  }}
                >
                  <img
                    src={data.imageSrc}
                    alt=""
                    className="h-full w-full max-h-[460px] object-contain"
                    style={{
                      transform: 'scale(2)',
                      transformOrigin: `${loupePos.x}% ${loupePos.y}%`,
                    }}
                  />
                </div>
              )}

              {/* Varredura luminosa na Elétrica */}
              {data.id === 'eletrica' && isScanning && (
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-y-0 left-0 z-10 w-24 bg-gradient-to-r from-transparent via-[#FF6B00]/35 to-transparent animate-scan-sweep"
                />
              )}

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

          {/* Mobile: Card fixo e limpo logo abaixo da imagem */}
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
