import { useEffect, useState } from 'react';
import { CalendarClock, Car, CheckCircle2, MessageCircle, X } from 'lucide-react';
import { BOOKING_SERVICE_OPTIONS, CONTACT_INFO } from '../data/showroomData';

interface BookingModalProps {
  isOpen: boolean;
  initialService?: string | null;
  onClose: () => void;
}

export function BookingModal({ isOpen, initialService, onClose }: BookingModalProps) {
  const [selectedService, setSelectedService] = useState<string>(
    BOOKING_SERVICE_OPTIONS[0].label
  );
  const [vehicle, setVehicle] = useState('');
  const [shift, setShift] = useState<'Manhã' | 'Tarde'>('Manhã');

  useEffect(() => {
    if (!isOpen) return;
    if (initialService) {
      setSelectedService(initialService);
    }
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [initialService, isOpen, onClose]);

  if (!isOpen) return null;

  const matchedOption = BOOKING_SERVICE_OPTIONS.find(
    (opt) => opt.label === selectedService
  );
  const estimateText =
    matchedOption?.estimate ?? 'Avaliação técnica personalizada na recepção';

  const handleSendWhatsApp = () => {
    const vehicleText = vehicle.trim() ? vehicle.trim() : 'Não informado';
    const message = [
      'Olá! Gostaria de pré-agendar um atendimento na Strong Performance:',
      `• Serviço / Sintoma: ${selectedService}`,
      `• Veículo: ${vehicleText}`,
      `• Turno preferido: ${shift}`,
    ].join('\n');

    const url = `https://wa.me/${CONTACT_INFO.whatsappNumber}?text=${encodeURIComponent(
      message
    )}`;
    window.open(url, '_blank', 'noopener,noreferrer');
    onClose();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="booking-modal-title"
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#111317]/65 p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg rounded-2xl border border-[#E4E7EC] bg-white p-5 sm:p-6 shadow-[0_24px_60px_rgba(17,19,23,0.22)]"
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <span className="text-[10.5px] font-bold tracking-[0.14em] text-[#FF6B00] uppercase">
              Pré-Agendamento Inteligente
            </span>
            <h2
              id="booking-modal-title"
              className="mt-1 font-display text-xl sm:text-2xl font-extrabold tracking-tight text-[#111317]"
            >
              Agendar Revisão Rápida
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar modal de agendamento"
            className="flex h-9 w-9 items-center justify-center rounded-full border border-[#E4E7EC] bg-[#F7F8FA] text-[#111317] hover:border-[#FF6B00] hover:text-[#FF6B00] transition-colors cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* 1. Tipo de atendimento ou sintoma */}
        <div className="mt-5">
          <label className="block text-xs font-bold tracking-[0.06em] text-[#111317] uppercase">
            1. Tipo de atendimento ou sintoma
          </label>
          <div className="mt-2.5 flex flex-wrap gap-2">
            {BOOKING_SERVICE_OPTIONS.map((option) => {
              const active = selectedService === option.label;
              return (
                <button
                  key={option.id}
                  type="button"
                  onClick={() => setSelectedService(option.label)}
                  className={`rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                    active
                      ? 'border-[#FF6B00] bg-[#FF6B00] text-white shadow-sm'
                      : 'border-[#E4E7EC] bg-[#F7F8FA] text-[#111317] hover:border-[#FF6B00]/50'
                  }`}
                >
                  {option.label}
                </button>
              );
            })}
            {!matchedOption && selectedService && (
              <span className="rounded-full border border-[#FF6B00] bg-[#FF6B00] px-3.5 py-1.5 text-xs font-semibold text-white shadow-sm">
                {selectedService}
              </span>
            )}
          </div>
        </div>

        {/* 2. Veículo (opcional) */}
        <div className="mt-4">
          <label
            htmlFor="booking-vehicle-input"
            className="flex items-center gap-1.5 text-xs font-bold tracking-[0.06em] text-[#111317] uppercase"
          >
            <Car className="h-3.5 w-3.5 text-[#FF6B00]" />
            <span>2. Veículo (opcional)</span>
          </label>
          <input
            id="booking-vehicle-input"
            type="text"
            value={vehicle}
            onChange={(e) => setVehicle(e.target.value)}
            placeholder="Ex.: BMW 320i 2022 ou Honda Civic 2020"
            className="mt-2 w-full rounded-xl border border-[#E4E7EC] bg-[#F7F8FA] px-3.5 py-2.5 text-sm text-[#111317] placeholder:text-[#5C6470]/70 focus:border-[#FF6B00] focus:bg-white focus:outline-none"
          />
        </div>

        {/* 3. Turno preferido */}
        <div className="mt-4">
          <span className="flex items-center gap-1.5 text-xs font-bold tracking-[0.06em] text-[#111317] uppercase">
            <CalendarClock className="h-3.5 w-3.5 text-[#FF6B00]" />
            <span>3. Turno preferido</span>
          </span>
          <div className="mt-2 grid grid-cols-2 gap-2.5">
            {(['Manhã', 'Tarde'] as const).map((option) => {
              const active = shift === option;
              return (
                <button
                  key={option}
                  type="button"
                  onClick={() => setShift(option)}
                  className={`rounded-xl border px-3 py-2.5 text-xs font-bold tracking-[0.04em] transition-colors cursor-pointer ${
                    active
                      ? 'border-[#111317] bg-[#111317] text-white'
                      : 'border-[#E4E7EC] bg-white text-[#5C6470] hover:border-[#111317]/40 hover:text-[#111317]'
                  }`}
                >
                  {option === 'Manhã' ? 'Manhã (08:00 – 12:00)' : 'Tarde (13:00 – 18:00)'}
                </button>
              );
            })}
          </div>
        </div>

        {/* Estimativa informativa */}
        <div className="mt-4 flex items-start gap-2.5 rounded-xl border border-[#E4E7EC] bg-[#F7F8FA] px-3.5 py-2.5">
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#FF6B00]" />
          <div className="text-xs text-[#5C6470]">
            <span className="font-semibold text-[#111317]">Estimativa informativa: </span>
            {estimateText}
          </div>
        </div>

        <button
          type="button"
          onClick={handleSendWhatsApp}
          className="mt-5 flex w-full items-center justify-center gap-2 rounded-xl bg-[#FF6B00] px-5 py-3.5 text-xs font-extrabold tracking-[0.08em] text-white shadow-[0_8px_20px_rgba(255,107,0,0.28)] transition-colors hover:bg-[#e05e00] cursor-pointer"
        >
          <MessageCircle className="h-4 w-4" />
          <span>ENVIAR NO WHATSAPP</span>
        </button>
      </div>
    </div>
  );
}
