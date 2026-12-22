import { Globe, Instagram, MapPin, MessageCircle, Navigation } from 'lucide-react';
import { CONTACT_INFO, getWorkshopOpenStatus, WHATSAPP_URL } from '../data/showroomData';

interface LinksViewProps {
  onOpenSite: () => void;
  onOpenBooking: () => void;
}

export function LinksView({ onOpenSite, onOpenBooking }: LinksViewProps) {
  const status = getWorkshopOpenStatus();

  return (
    <div className="min-h-screen w-full bg-[#F7F8FA] text-[#111317] flex flex-col">
      {/* Assinatura no topo extremo: 3 faixas */}
      <div className="flex h-1 w-full" aria-hidden="true">
        <div className="h-full flex-1 bg-[#0066B1]" />
        <div className="h-full flex-1 bg-[#002855]" />
        <div className="h-full flex-1 bg-[#E60012]" />
      </div>

      <main className="mx-auto flex w-full max-w-md flex-1 flex-col items-center justify-center px-5 py-10">
        <img
          src="/assets/logo.png"
          alt="Strong Performance Centro Automotivo"
          width={210}
          height={42}
          className="h-[42px] w-auto object-contain"
        />

        <h1 className="mt-3 font-display text-lg font-extrabold tracking-tight text-[#111317] text-center">
          Strong Performance Centro Automotivo
        </h1>
        <p className="mt-1 text-xs text-[#5C6470] text-center">
          Bancários, Ilha do Governador — Rio de Janeiro, RJ
        </p>

        {/* Status em tempo real */}
        <div className="mt-4 inline-flex items-center gap-2 rounded-full border border-[#E4E7EC] bg-white px-3.5 py-1.5 text-xs font-semibold shadow-sm">
          <span
            className={`h-2 w-2 rounded-full ${
              status.isOpen ? 'bg-emerald-500' : 'bg-amber-500'
            }`}
          />
          <span className="text-[#111317]">{status.label}</span>
          <span className="text-[#5C6470]">• {status.detail}</span>
        </div>

        {/* Botões rápidos */}
        <div className="mt-7 flex w-full flex-col gap-3">
          <button
            type="button"
            onClick={onOpenBooking}
            className="flex w-full items-center justify-center gap-2.5 rounded-xl bg-[#FF6B00] px-5 py-3.5 text-xs font-extrabold tracking-[0.06em] text-white shadow-[0_8px_20px_rgba(255,107,0,0.28)] transition-colors hover:bg-[#e05e00] cursor-pointer"
          >
            <MessageCircle className="h-4 w-4" />
            <span>AGENDAR REVISÃO NO WHATSAPP</span>
          </button>

          <a
            href={WHATSAPP_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="flex w-full items-center justify-center gap-2.5 rounded-xl border border-[#E4E7EC] bg-white px-5 py-3.5 text-xs font-bold tracking-[0.06em] text-[#111317] shadow-sm transition-colors hover:border-[#FF6B00] hover:text-[#FF6B00]"
          >
            <MessageCircle className="h-4 w-4 text-[#25D366]" />
            <span>ATENDIMENTO DIRETO ({CONTACT_INFO.phoneDisplay})</span>
          </a>

          <button
            type="button"
            onClick={onOpenSite}
            className="flex w-full items-center justify-center gap-2.5 rounded-xl border border-[#E4E7EC] bg-white px-5 py-3.5 text-xs font-bold tracking-[0.06em] text-[#111317] shadow-sm transition-colors hover:border-[#FF6B00] hover:text-[#FF6B00] cursor-pointer"
          >
            <Globe className="h-4 w-4 text-[#FF6B00]" />
            <span>CONHECER O SITE COMPLETO</span>
          </button>

          <div className="grid grid-cols-2 gap-3">
            <a
              href={CONTACT_INFO.googleMapsUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center justify-center gap-2 rounded-xl border border-[#E4E7EC] bg-white px-4 py-3 text-xs font-bold text-[#111317] shadow-sm transition-colors hover:border-[#FF6B00] hover:text-[#FF6B00]"
            >
              <MapPin className="h-4 w-4 text-[#FF6B00]" />
              <span>Google Maps</span>
            </a>
            <a
              href={CONTACT_INFO.wazeUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center justify-center gap-2 rounded-xl border border-[#E4E7EC] bg-white px-4 py-3 text-xs font-bold text-[#111317] shadow-sm transition-colors hover:border-[#FF6B00] hover:text-[#FF6B00]"
            >
              <Navigation className="h-4 w-4 text-[#0066B1]" />
              <span>Abrir no Waze</span>
            </a>
          </div>

          <a
            href={CONTACT_INFO.instagramUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="flex w-full items-center justify-center gap-2.5 rounded-xl border border-[#E4E7EC] bg-white px-5 py-3.5 text-xs font-bold tracking-[0.06em] text-[#111317] shadow-sm transition-colors hover:border-[#FF6B00] hover:text-[#FF6B00]"
          >
            <Instagram className="h-4 w-4 text-[#FF6B00]" />
            <span>{CONTACT_INFO.instagramHandle}</span>
          </a>
        </div>

        <p className="mt-8 text-center text-[11px] text-[#5C6470]">
          {CONTACT_INFO.address}
        </p>
      </main>
    </div>
  );
}
