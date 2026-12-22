import { useState } from 'react';
import {
  Check,
  Clock,
  Copy,
  Instagram,
  Mail,
  MapPin,
  MessageCircle,
  Navigation,
  Phone,
} from 'lucide-react';
import { CONTACT_INFO, getWorkshopOpenStatus } from '../data/showroomData';

interface ContactViewProps {
  onOpenBooking: () => void;
}

export function ContactView({ onOpenBooking }: ContactViewProps) {
  const [copiedToast, setCopiedToast] = useState<string | null>(null);
  const status = getWorkshopOpenStatus();

  const handleCopy = async (label: string, value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
        navigator.vibrate(15);
      }
      setCopiedToast(label);
      window.setTimeout(() => {
        setCopiedToast((prev) => (prev === label ? null : prev));
      }, 2000);
    } catch {
      // Clipboard indisponível
    }
  };

  return (
    <section className="mx-auto flex min-h-[calc(100dvh-80px)] w-full max-w-[1280px] items-center px-5 sm:px-10 md:px-20 lg:px-24 pt-8 pb-24">
      <div className="w-full">
        <div className="flex flex-wrap items-center gap-3">
          <span className="text-[11px] font-bold tracking-[0.14em] text-[#FF6B00] uppercase">
            ATENDIMENTO ESPECIALIZADO
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[#E4E7EC] bg-white px-3 py-1 text-[11px] font-semibold shadow-sm">
            <span
              className={`h-2 w-2 rounded-full ${
                status.isOpen ? 'bg-emerald-500' : 'bg-amber-500'
              }`}
            />
            <span className="text-[#111317]">{status.label}</span>
            <span className="text-[#5C6470]">• {status.detail}</span>
          </span>
        </div>

        <h1 className="mt-2 font-display text-3xl sm:text-4xl lg:text-[42px] font-extrabold tracking-[-0.02em] text-[#111317]">
          CONTATO & AGENDAMENTO
        </h1>
        <div className="mt-3.5 h-[3px] w-11 rounded-full bg-[#FF6B00]" />
        <p className="mt-4 text-sm sm:text-[15px] leading-relaxed text-[#5C6470] max-w-2xl">
          Fale com nossa equipe técnica e agende a manutenção do seu veículo na Ilha do Governador, RJ.
        </p>

        <div className="mt-7 grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-stretch">
          {/* Coluna Esquerda: Cards brancos limpos + Botões de Rota + CTA WhatsApp */}
          <div className="lg:col-span-6 flex flex-col gap-3.5">
            {/* Endereço com copiar 1-toque */}
            <div className="rounded-xl border border-[#E4E7EC] bg-white p-4 shadow-[0_2px_10px_rgba(17,19,23,0.03)]">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-start gap-3">
                  <MapPin className="mt-0.5 h-4 w-4 text-[#FF6B00] shrink-0" />
                  <div>
                    <h2 className="text-xs font-bold tracking-[0.08em] text-[#111317] uppercase">
                      Endereço
                    </h2>
                    <p className="mt-1 text-sm text-[#5C6470] leading-relaxed">
                      {CONTACT_INFO.address}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => handleCopy('Endereço', CONTACT_INFO.address)}
                  aria-label="Copiar endereço"
                  className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-[#E4E7EC] bg-[#F7F8FA] px-2.5 py-1.5 text-[11px] font-semibold text-[#5C6470] hover:border-[#FF6B00] hover:text-[#111317] cursor-pointer"
                >
                  {copiedToast === 'Endereço' ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-emerald-600" />
                      <span className="text-emerald-700">Copiado!</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" />
                      <span>Copiar</span>
                    </>
                  )}
                </button>
              </div>
            </div>

            {/* Horário de Atendimento */}
            <div className="rounded-xl border border-[#E4E7EC] bg-white p-4 shadow-[0_2px_10px_rgba(17,19,23,0.03)]">
              <div className="flex items-start gap-3">
                <Clock className="mt-0.5 h-4 w-4 text-[#FF6B00] shrink-0" />
                <div>
                  <h2 className="text-xs font-bold tracking-[0.08em] text-[#111317] uppercase">
                    Horário de Atendimento
                  </h2>
                  <p className="mt-1 text-sm text-[#5C6470]">
                    {CONTACT_INFO.hoursSummary}
                  </p>
                </div>
              </div>
            </div>

            {/* Telefone e Instagram */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div className="rounded-xl border border-[#E4E7EC] bg-white p-4 shadow-[0_2px_10px_rgba(17,19,23,0.03)]">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-start gap-3">
                    <Phone className="mt-0.5 h-4 w-4 text-[#FF6B00] shrink-0" />
                    <div>
                      <h2 className="text-xs font-bold tracking-[0.08em] text-[#111317] uppercase">
                        Telefone & WhatsApp
                      </h2>
                      <a
                        href={CONTACT_INFO.phoneHref}
                        className="mt-1 inline-block text-sm font-semibold text-[#111317] hover:text-[#FF6B00] transition-colors"
                      >
                        {CONTACT_INFO.phoneDisplay}
                      </a>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleCopy('Telefone', CONTACT_INFO.phoneDisplay)}
                    aria-label="Copiar telefone"
                    className="rounded-lg border border-[#E4E7EC] bg-[#F7F8FA] p-1.5 text-[#5C6470] hover:border-[#FF6B00] hover:text-[#111317] cursor-pointer"
                  >
                    {copiedToast === 'Telefone' ? (
                      <Check className="h-3.5 w-3.5 text-emerald-600" />
                    ) : (
                      <Copy className="h-3.5 w-3.5" />
                    )}
                  </button>
                </div>
              </div>

              <div className="rounded-xl border border-[#E4E7EC] bg-white p-4 shadow-[0_2px_10px_rgba(17,19,23,0.03)]">
                <div className="flex items-start gap-3">
                  <Instagram className="mt-0.5 h-4 w-4 text-[#FF6B00] shrink-0" />
                  <div>
                    <h2 className="text-xs font-bold tracking-[0.08em] text-[#111317] uppercase">
                      Instagram
                    </h2>
                    <a
                      href={CONTACT_INFO.instagramUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label="Instagram oficial @centroautomotivo_strong da Strong Performance"
                      className="mt-1 inline-block text-sm font-medium text-[#5C6470] hover:text-[#FF6B00] transition-colors break-all"
                    >
                      {CONTACT_INFO.instagramHandle}
                    </a>
                  </div>
                </div>
              </div>
            </div>

            {/* E-mail com copiar 1-toque */}
            <div className="rounded-xl border border-[#E4E7EC] bg-white p-4 shadow-[0_2px_10px_rgba(17,19,23,0.03)]">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-start gap-3">
                  <Mail className="mt-0.5 h-4 w-4 text-[#FF6B00] shrink-0" />
                  <div>
                    <h2 className="text-xs font-bold tracking-[0.08em] text-[#111317] uppercase">
                      E-mail
                    </h2>
                    <a
                      href={`mailto:${CONTACT_INFO.email}`}
                      className="mt-1 inline-block text-[13px] sm:text-sm text-[#5C6470] hover:text-[#FF6B00] transition-colors break-all"
                    >
                      {CONTACT_INFO.email}
                    </a>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => handleCopy('E-mail', CONTACT_INFO.email)}
                  aria-label="Copiar e-mail"
                  className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-[#E4E7EC] bg-[#F7F8FA] px-2.5 py-1.5 text-[11px] font-semibold text-[#5C6470] hover:border-[#FF6B00] hover:text-[#111317] cursor-pointer"
                >
                  {copiedToast === 'E-mail' ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-emerald-600" />
                      <span className="text-emerald-700">Copiado!</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" />
                      <span>Copiar</span>
                    </>
                  )}
                </button>
              </div>
            </div>

            {/* Botões de Rota Rápida (Waze & Google Maps) */}
            <div className="grid grid-cols-2 gap-3">
              <a
                href={CONTACT_INFO.wazeUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center justify-center gap-2 rounded-xl border border-[#E4E7EC] bg-white px-4 py-3 text-xs font-bold text-[#111317] shadow-sm transition-colors hover:border-[#FF6B00] hover:text-[#FF6B00]"
              >
                <Navigation className="h-4 w-4 text-[#0066B1]" />
                <span>Abrir no Waze</span>
              </a>
              <a
                href={CONTACT_INFO.googleMapsUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center justify-center gap-2 rounded-xl border border-[#E4E7EC] bg-white px-4 py-3 text-xs font-bold text-[#111317] shadow-sm transition-colors hover:border-[#FF6B00] hover:text-[#FF6B00]"
              >
                <MapPin className="h-4 w-4 text-[#FF6B00]" />
                <span>Google Maps</span>
              </a>
            </div>

            {/* Botão Principal WhatsApp (abre Modal Inteligente) */}
            <button
              type="button"
              onClick={onOpenBooking}
              aria-label="Agendar revisão pelo WhatsApp da Strong Performance"
              className="mt-1 flex items-center justify-center gap-2.5 rounded-xl bg-[#16A34A] px-6 py-4 text-xs sm:text-sm font-bold tracking-[0.08em] text-white shadow-[0_8px_20px_rgba(22,163,74,0.22)] transition-all hover:bg-[#15803D] cursor-pointer"
            >
              <MessageCircle className="h-5 w-5" />
              <span>AGENDAR PELO WHATSAPP</span>
            </button>
          </div>

          {/* Coluna Direita: Mapa integrado */}
          <div className="lg:col-span-6 min-h-[320px] lg:min-h-[420px] rounded-2xl border border-[#E4E7EC] bg-white p-2 shadow-[0_8px_24px_rgba(17,19,23,0.06)]">
            <iframe
              src="https://www.google.com/maps/embed?pb=!1m18!1m12!1m3!1d917.5!2d-43.2160!3d-22.8080!2m3!1f0!2f0!3f0!3m2!1i1024!2i768!4f13.1!3m3!1m2!1s0x0%3A0x0!2zMjLCsDQ4JzI4LjgiUyA0M8KwMTInNTcuNiJX!5e0!3m2!1spt-BR!2sbr!4v1700000000000!5m2!1spt-BR!2sbr"
              title="Localização Strong Performance - Rua Costa Dória, 43"
              loading="lazy"
              referrerPolicy="no-referrer-when-downgrade"
              className="w-full h-full min-h-[304px] border-0 rounded-2xl"
            />
          </div>
        </div>
      </div>

      {/* Toast flutuante Copiado! */}
      {copiedToast && (
        <div
          role="status"
          className="fixed bottom-20 md:bottom-6 right-6 z-50 flex items-center gap-2 rounded-full bg-[#111317] px-4 py-2 text-xs font-bold text-white shadow-lg"
        >
          <Check className="h-3.5 w-3.5 text-emerald-400" />
          <span>{copiedToast} copiado!</span>
        </div>
      )}
    </section>
  );
}
