import { lazy, Suspense, useEffect, useState } from 'react';
import { MessageCircle } from 'lucide-react';
import { Navbar } from './components/Navbar';
import { ShowroomNav } from './components/ShowroomNav';
import { ServiceDetailView } from './components/ServiceDetailView';
import { WorkshopView } from './components/WorkshopView';
import { ContactView } from './components/ContactView';
import {
  NAV_TABS,
  SERVICE_VIEWS,
  SITE_ORIGIN,
  TabId,
  WHATSAPP_URL,
} from './data/showroomData';

const Hero3DView = lazy(() =>
  import('./components/Hero3DView').then((m) => ({ default: m.Hero3DView }))
);

function getTabFromPathname(pathname: string): TabId {
  const normalized = pathname.replace(/\/+$/, '') || '/';
  const match = NAV_TABS.find((t) => t.path === normalized);
  return match ? match.id : 'inicio';
}

export function App() {
  const [activeTab, setActiveTab] = useState<TabId>(() =>
    getTabFromPathname(window.location.pathname)
  );
  const [lightboxOpen, setLightboxOpen] = useState(false);

  // Atualiza URL real (pushState), <title>, <meta description> e <link canonical>
  useEffect(() => {
    const current = NAV_TABS.find((t) => t.id === activeTab) ?? NAV_TABS[0];
    document.title = current.seoTitle;

    const descMeta = document.querySelector('meta[name="description"]');
    if (descMeta) {
      descMeta.setAttribute('content', current.seoDescription);
    }

    const canonicalLink = document.querySelector('link[rel="canonical"]');
    const canonicalUrl =
      current.path === '/' ? `${SITE_ORIGIN}/` : `${SITE_ORIGIN}${current.path}`;
    if (canonicalLink) {
      canonicalLink.setAttribute('href', canonicalUrl);
    }
  }, [activeTab]);

  // Suporte ao botão voltar/avançar do navegador
  useEffect(() => {
    const onPopState = () => {
      setActiveTab(getTabFromPathname(window.location.pathname));
      setLightboxOpen(false);
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const handleSelectTab = (tab: TabId) => {
    const target = NAV_TABS.find((t) => t.id === tab) ?? NAV_TABS[0];
    if (window.location.pathname !== target.path) {
      window.history.pushState({}, '', target.path);
    }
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
            aria-label="Agendar revisão rápida pelo WhatsApp da Strong Performance"
            className="flex flex-col items-center justify-center rounded-xl bg-gradient-to-r from-[#111317] via-[#2c190c] to-[#FF6B00] px-4 py-2.5 text-center text-white shadow-[0_6px_18px_rgba(255,107,0,0.22)] active:scale-[0.99] transition-transform"
          >
            <span className="flex items-center gap-1.5 text-[11px] font-extrabold tracking-[0.06em] uppercase">
              <MessageCircle className="h-3.5 w-3.5 text-[#25D366]" aria-hidden="true" />
              <span>⚡ AGENDAR REVISÃO RÁPIDA (WHATSAPP)</span>
            </span>
            <span className="mt-1 rounded-full bg-white/15 px-3 py-0.5 text-[10px] font-medium text-white/95">
              Agende online em 1 min
            </span>
          </a>
        </div>

        <div key={activeTab} className="animate-view-enter">
          {activeTab === 'inicio' && (
            <Suspense
              fallback={
                <section className="relative flex min-h-[calc(100dvh-76px)] w-full flex-col items-center justify-center studio-spotlight pt-4 pb-16">
                  <h1
                    className="font-display font-extrabold uppercase tracking-[-0.03em] text-[#1D222B] text-center"
                    style={{
                      fontSize: 'clamp(2rem, 6.5vw, 5.8rem)',
                      lineHeight: 1,
                      paddingInline: '1.5rem',
                      maxWidth: '100%',
                    }}
                  >
                    STRONG
                    <br />
                    PERFORMANCE
                  </h1>
                </section>
              }
            >
              <Hero3DView />
            </Suspense>
          )}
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
