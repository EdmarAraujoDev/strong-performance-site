import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { MessageCircle } from 'lucide-react';
import { Navbar } from './components/Navbar';
import { ShowroomNav } from './components/ShowroomNav';
import { ServiceDetailView } from './components/ServiceDetailView';
import { WorkshopView } from './components/WorkshopView';
import { ContactView } from './components/ContactView';
import { BookingModal } from './components/BookingModal';
import { QuickSearchModal } from './components/QuickSearchModal';
import { LinksView } from './components/LinksView';
import {
  NAV_TABS,
  SERVICE_VIEWS,
  SITE_ORIGIN,
  TabId,
} from './data/showroomData';

const Hero3DView = lazy(() =>
  import('./components/Hero3DView').then((m) => ({ default: m.Hero3DView }))
);

function normalizePathname(pathname: string): string {
  return pathname.replace(/\/+$/, '') || '/';
}

function getTabFromPathname(pathname: string): TabId {
  const normalized = normalizePathname(pathname);
  const match = NAV_TABS.find((t) => t.path === normalized);
  return match ? match.id : 'inicio';
}

export function App() {
  const [isLinksRoute, setIsLinksRoute] = useState<boolean>(
    () => normalizePathname(window.location.pathname) === '/links'
  );
  const [activeTab, setActiveTab] = useState<TabId>(() =>
    getTabFromPathname(window.location.pathname)
  );
  const [highlightedHotspotId, setHighlightedHotspotId] = useState<string | null>(
    null
  );
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [bookingOpen, setBookingOpen] = useState(false);
  const [bookingInitialService, setBookingInitialService] = useState<string | null>(
    null
  );
  const [testDriveActive, setTestDriveActive] = useState(false);

  // Swipe horizontal no mobile fora do canvas 3D
  const touchStartRef = useRef<{ x: number; y: number; blocked: boolean } | null>(
    null
  );

  // Atualiza URL real (pushState), <title>, <meta description> e <link canonical>
  useEffect(() => {
    const descMeta = document.querySelector('meta[name="description"]');
    const canonicalLink = document.querySelector('link[rel="canonical"]');

    if (isLinksRoute) {
      document.title =
        'Links Oficiais | Strong Performance Centro Automotivo — Ilha do Governador, RJ';
      if (descMeta) {
        descMeta.setAttribute(
          'content',
          'Agende sua revisão pelo WhatsApp, acesse o mapa e conheça a Strong Performance Centro Automotivo na Ilha do Governador, RJ.'
        );
      }
      if (canonicalLink) {
        canonicalLink.setAttribute('href', `${SITE_ORIGIN}/links`);
      }
      return;
    }

    const current = NAV_TABS.find((t) => t.id === activeTab) ?? NAV_TABS[0];
    document.title = current.seoTitle;

    if (descMeta) {
      descMeta.setAttribute('content', current.seoDescription);
    }

    const canonicalUrl =
      current.path === '/' ? `${SITE_ORIGIN}/` : `${SITE_ORIGIN}${current.path}`;
    if (canonicalLink) {
      canonicalLink.setAttribute('href', canonicalUrl);
    }
  }, [activeTab, isLinksRoute]);

  // Suporte ao botão voltar/avançar do navegador
  useEffect(() => {
    const onPopState = () => {
      const norm = normalizePathname(window.location.pathname);
      setIsLinksRoute(norm === '/links');
      setActiveTab(getTabFromPathname(norm));
      setLightboxOpen(false);
      setHighlightedHotspotId(null);
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  // Atalho Ctrl + K / Cmd + K para Busca Rápida
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const handleSelectTab = useCallback((tab: TabId, hotspotId?: string) => {
    const target = NAV_TABS.find((t) => t.id === tab) ?? NAV_TABS[0];
    if (normalizePathname(window.location.pathname) !== target.path) {
      window.history.pushState({}, '', target.path);
    }
    setIsLinksRoute(false);
    setActiveTab(tab);
    setHighlightedHotspotId(hotspotId ?? null);
    setLightboxOpen(false);
    setTestDriveActive(false);
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  }, []);

  const handleOpenBooking = useCallback((serviceLabel?: string) => {
    setBookingInitialService(serviceLabel ?? null);
    setBookingOpen(true);
  }, []);

  const handleTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    if (
      window.innerWidth >= 768 ||
      lightboxOpen ||
      bookingOpen ||
      searchOpen ||
      testDriveActive
    ) {
      touchStartRef.current = null;
      return;
    }
    const target = e.target as HTMLElement | null;
    const blocked = Boolean(target?.closest('[data-no-swipe="true"]'));
    const touch = e.touches[0];
    touchStartRef.current = { x: touch.clientX, y: touch.clientY, blocked };
  };

  const handleTouchEnd = (e: React.TouchEvent<HTMLDivElement>) => {
    const start = touchStartRef.current;
    touchStartRef.current = null;
    if (!start || start.blocked) return;

    const touch = e.changedTouches[0];
    const dx = touch.clientX - start.x;
    const dy = touch.clientY - start.y;
    if (Math.abs(dx) < 60 || Math.abs(dx) < Math.abs(dy) * 1.35) return;

    const currentIndex = NAV_TABS.findIndex((t) => t.id === activeTab);
    if (dx < 0) {
      const next = NAV_TABS[(currentIndex + 1) % NAV_TABS.length];
      handleSelectTab(next.id);
    } else {
      const prev = NAV_TABS[(currentIndex - 1 + NAV_TABS.length) % NAV_TABS.length];
      handleSelectTab(prev.id);
    }
  };

  if (isLinksRoute) {
    return (
      <>
        <LinksView
          onOpenSite={() => handleSelectTab('inicio')}
          onOpenBooking={() => handleOpenBooking()}
        />
        <BookingModal
          isOpen={bookingOpen}
          initialService={bookingInitialService}
          onClose={() => setBookingOpen(false)}
        />
      </>
    );
  }

  return (
    <div
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
      className="min-h-screen w-full overflow-x-hidden bg-[#F7F8FA] text-[#111317]"
    >
      <Navbar
        activeTab={activeTab}
        onSelectTab={(tab) => handleSelectTab(tab)}
        onOpenSearch={() => setSearchOpen(true)}
        onOpenBooking={() => handleOpenBooking()}
      />

      <main className="pt-[67.5px] md:pt-[79.5px]">
        {/* Banner rápido de WhatsApp no Mobile (oculto no Test Drive) */}
        {!testDriveActive && (
          <div className="md:hidden px-4 pt-3">
            <button
              type="button"
              onClick={() => handleOpenBooking()}
              aria-label="Agendar revisão rápida pelo WhatsApp da Strong Performance"
              className="flex w-full flex-col items-center justify-center rounded-xl bg-gradient-to-r from-[#111317] via-[#2c190c] to-[#FF6B00] px-4 py-2.5 text-center text-white shadow-[0_6px_18px_rgba(255,107,0,0.22)] active:scale-[0.99] transition-transform cursor-pointer"
            >
              <span className="flex items-center gap-1.5 text-[11px] font-extrabold tracking-[0.06em] uppercase">
                <MessageCircle className="h-3.5 w-3.5 text-[#25D366]" aria-hidden="true" />
                <span>AGENDAR REVISÃO RÁPIDA (WHATSAPP)</span>
              </span>
              <span className="mt-1 rounded-full bg-white/15 px-3 py-0.5 text-[10px] font-medium text-white/95">
                Agende online em 1 min
              </span>
            </button>
          </div>
        )}

        <div key={activeTab} className="animate-view-enter">
          {activeTab === 'inicio' && (
            <Suspense
              fallback={
                <section className="relative flex min-h-[calc(100dvh-80px)] w-full flex-col items-center justify-center studio-spotlight pt-4 pb-16">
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
              <Hero3DView
                onNavigateTab={(tab) => handleSelectTab(tab)}
                onTestDriveModeChange={setTestDriveActive}
                onOpenBooking={() => handleOpenBooking('Revisão Pós-Test Drive')}
              />
            </Suspense>
          )}
          {activeTab === 'motor' && (
            <ServiceDetailView
              data={SERVICE_VIEWS.motor}
              highlightedHotspotId={highlightedHotspotId}
              onOpenBooking={handleOpenBooking}
            />
          )}
          {activeTab === 'suspensao' && (
            <ServiceDetailView
              data={SERVICE_VIEWS.suspensao}
              highlightedHotspotId={highlightedHotspotId}
              onOpenBooking={handleOpenBooking}
            />
          )}
          {activeTab === 'eletrica' && (
            <ServiceDetailView
              data={SERVICE_VIEWS.eletrica}
              highlightedHotspotId={highlightedHotspotId}
              onOpenBooking={handleOpenBooking}
            />
          )}
          {activeTab === 'oficina' && (
            <WorkshopView onLightboxChange={setLightboxOpen} />
          )}
          {activeTab === 'contato' && (
            <ContactView onOpenBooking={() => handleOpenBooking()} />
          )}
        </div>
      </main>

      <ShowroomNav
        activeTab={activeTab}
        onSelectTab={(tab) => handleSelectTab(tab)}
        disableKeyboard={lightboxOpen || searchOpen || bookingOpen || testDriveActive}
        hidden={testDriveActive}
      />

      <QuickSearchModal
        isOpen={searchOpen}
        onClose={() => setSearchOpen(false)}
        onNavigate={(tab, hotspotId) => handleSelectTab(tab, hotspotId)}
      />

      <BookingModal
        isOpen={bookingOpen}
        initialService={bookingInitialService}
        onClose={() => setBookingOpen(false)}
      />
    </div>
  );
}

export default App;
