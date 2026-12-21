import { Clock, Instagram, Mail, MapPin, MessageCircle, Phone } from 'lucide-react';
import { WHATSAPP_URL } from '../data/showroomData';

export function ContactView() {
  return (
    <section className="mx-auto flex min-h-[calc(100dvh-76px)] w-full max-w-[1280px] items-center px-5 sm:px-10 md:px-20 lg:px-24 pt-8 pb-24">
      <div className="w-full">
        <span className="text-[11px] font-bold tracking-[0.14em] text-[#FF6B00] uppercase">
          ATENDIMENTO ESPECIALIZADO
        </span>
        <h1 className="mt-2 font-display text-3xl sm:text-4xl lg:text-[42px] font-extrabold tracking-[-0.02em] text-[#111317]">
          CONTATO & AGENDAMENTO
        </h1>
        <div className="mt-3.5 h-[3px] w-11 rounded-full bg-[#FF6B00]" />
        <p className="mt-4 text-sm sm:text-[15px] leading-relaxed text-[#5C6470] max-w-2xl">
          Fale com nossa equipe técnica e agende a manutenção do seu veículo na Ilha do Governador, RJ.
        </p>

        <div className="mt-7 grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-stretch">
          {/* Coluna Esquerda: Cards brancos limpos + CTA WhatsApp */}
          <div className="lg:col-span-6 flex flex-col gap-3.5">
            {/* Endereço */}
            <div className="rounded-xl border border-[#E4E7EC] bg-white p-4 shadow-[0_2px_10px_rgba(17,19,23,0.03)]">
              <div className="flex items-start gap-3">
                <MapPin className="mt-0.5 h-4 w-4 text-[#FF6B00] shrink-0" />
                <div>
                  <h2 className="text-xs font-bold tracking-[0.08em] text-[#111317] uppercase">
                    Endereço
                  </h2>
                  <p className="mt-1 text-sm text-[#5C6470] leading-relaxed">
                    Rua Costa Dória, 43 — Bancários, Ilha do Governador — Rio de Janeiro, RJ — CEP: 21910-170
                  </p>
                </div>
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
                    Segunda a Sexta: 08:00 às 18:00 | Sábado: 08:00 às 13:00
                  </p>
                </div>
              </div>
            </div>

            {/* Telefone, E-mail e Instagram */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div className="rounded-xl border border-[#E4E7EC] bg-white p-4 shadow-[0_2px_10px_rgba(17,19,23,0.03)]">
                <div className="flex items-start gap-3">
                  <Phone className="mt-0.5 h-4 w-4 text-[#FF6B00] shrink-0" />
                  <div>
                    <h2 className="text-xs font-bold tracking-[0.08em] text-[#111317] uppercase">
                      Telefone & WhatsApp
                    </h2>
                    <a
                      href="tel:+5521979985459"
                      className="mt-1 inline-block text-sm font-semibold text-[#111317] hover:text-[#FF6B00] transition-colors"
                    >
                      (21) 97998-5459
                    </a>
                  </div>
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
                      href="https://www.instagram.com/centroautomotivo_strong/"
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label="Instagram oficial @centroautomotivo_strong da Strong Performance"
                      className="mt-1 inline-block text-sm font-medium text-[#5C6470] hover:text-[#FF6B00] transition-colors break-all"
                    >
                      @centroautomotivo_strong
                    </a>
                  </div>
                </div>
              </div>
            </div>

            {/* E-mail */}
            <div className="rounded-xl border border-[#E4E7EC] bg-white p-4 shadow-[0_2px_10px_rgba(17,19,23,0.03)]">
              <div className="flex items-start gap-3">
                <Mail className="mt-0.5 h-4 w-4 text-[#FF6B00] shrink-0" />
                <div>
                  <h2 className="text-xs font-bold tracking-[0.08em] text-[#111317] uppercase">
                    E-mail
                  </h2>
                  <a
                    href="mailto:atendimento@strongperformance.com.br"
                    className="mt-1 inline-block text-[13px] sm:text-sm text-[#5C6470] hover:text-[#FF6B00] transition-colors"
                  >
                    atendimento@strongperformance.com.br
                  </a>
                </div>
              </div>
            </div>

            {/* Botão Principal WhatsApp */}
            <a
              href={WHATSAPP_URL}
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Agendar revisão pelo WhatsApp da Strong Performance"
              className="mt-1 flex items-center justify-center gap-2.5 rounded-xl bg-[#16A34A] px-6 py-4 text-xs sm:text-sm font-bold tracking-[0.08em] text-white shadow-[0_8px_20px_rgba(22,163,74,0.22)] transition-all hover:bg-[#15803D]"
            >
              <MessageCircle className="h-5 w-5" />
              <span>AGENDAR PELO WHATSAPP</span>
            </a>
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
    </section>
  );
}
