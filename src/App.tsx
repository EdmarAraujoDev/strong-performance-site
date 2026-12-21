import { useState } from 'react';
import { MessageCircle } from 'lucide-react';
import { Navbar } from './components/Navbar';
import { ShowroomNav } from './components/ShowroomNav';
import { Hero3DView } from './components/Hero3DView';
import { ServiceDetailView } from './components/ServiceDetailView';
import { WorkshopView } from './components/WorkshopView';
import { ContactView } from './components/ContactView';
import { SERVICE_VIEWS, TabId, WHATSAPP_URL } from './data/showroomData';

export function App() {
  const [activeTab, setActiveTab] = useState<TabId>('inicio');
  const [lightboxOpen, setLightboxOpen] = useState(false);

  const handleSelectTab = (tab: TabId) => {
    setActiveTab(tab);
    setLightboxOpen(false);
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  };

  return (
    <div className="min-h-screen w-full overflow-x-hidden bg-[#F7F8FA] text-[#111317]">
      <Navbar activeTab={activeTab} onSelectTab={handleSelectTab} />

      <main className="pt-[67.5px] md:pt-[75.5px]">
        {/* Banner rápido de WhatsApp no Mobile (conforme referência) */}
        <div className="md:hidden px-4 pt-3">
          <a
            href={WHATSAPP_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="flex flex-col items-center justify-center rounded-xl bg-gradient-to-r from-[#111317] via-[#2c190c] to-[#FF6B00] px-4 py-2.5 text-center text-white shadow-[0_6px_18px_rgba(255,107,0,0.22)] active:scale-[0.99] transition-transform"
          >
            <span className="flex items-center gap-1.5 text-[11px] font-extrabold tracking-[0.06em] uppercase">
              <MessageCircle className="h-3.5 w-3.5 text-[#25D366]" />
              <span>⚡ AGENDAR REVISÃO RÁPIDA (WHATSAPP)</span>
            </span>
            <span className="mt-1 rounded-full bg-white/15 px-3 py-0.5 text-[10px] font-medium text-white/95">
              Agende online em 1 min
            </span>
          </a>
        </div>

        <div key={activeTab} className="animate-view-enter">
          {activeTab === 'inicio' && <Hero3DView />}
          {activeTab === 'motor' && (
            <ServiceDetailView data={SERVICE_VIEWS.motor} />
          )}
          {activeTab === 'suspensao' && (
            <ServiceDetailView data={SERVICE_VIEWS.suspensao} />
          )}
          {activeTab === 'eletrica' && (
            <ServiceDetailView data={SERVICE_VIEWS.eletrica} />
          )}
          {activeTab === 'oficina' && (
            <WorkshopView onLightboxChange={setLightboxOpen} />
          )}
          {activeTab === 'contato' && <ContactView />}
        </div>
      </main>

      <ShowroomNav
        activeTab={activeTab}
        onSelectTab={handleSelectTab}
        disableKeyboard={lightboxOpen}
      />
    </div>
  );
}

export default App;
