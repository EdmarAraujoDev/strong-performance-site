import { useState } from 'react';
import { Navbar } from './components/Navbar';
import { ShowroomNav } from './components/ShowroomNav';
import { Hero3DView } from './components/Hero3DView';
import { ServiceDetailView } from './components/ServiceDetailView';
import { WorkshopView } from './components/WorkshopView';
import { ContactView } from './components/ContactView';
import { SERVICE_VIEWS, TabId } from './data/showroomData';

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
