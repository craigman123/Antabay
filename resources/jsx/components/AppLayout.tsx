import { Link, usePage } from '@inertiajs/react';
import {
  BellRing,
  Bookmark,
  Building2,
  Info,
  LayoutDashboard,
  MapPinned,
  MessageSquarePlus,
  Phone,
  PanelLeftClose,
  PanelLeftOpen,
  Settings,
  ShieldCheck,
  Sparkles,
  User,
  type LucideIcon,
} from 'lucide-react';
import type { ReactNode, RefObject } from 'react';
import { createContext, useContext, useEffect, useRef, useState } from 'react';
import FloodMap, { type MapArea } from './FloodMap';
import { MapControlsProvider } from '../MapControlsContext';
import { MapPanelsProvider } from '../MapPanelsContext';
import { readMapLayerState } from '../../ts/mapLayerPreference';
import type { SharedPageProps } from '../../ts/types';

type NavItem = {
  id: string;
  label: string;
  href: string;
  Icon: LucideIcon;
};

type NavSection = {
  id: string;
  label: string;
  items: NavItem[];
};

const navigationSections: NavSection[] = [
  {
    id: 'map-data',
    label: 'Map & Data',
    items: [
      { id: 'map', label: 'Map View', href: '/map', Icon: MapPinned },
      { id: 'dashboard', label: 'Dashboard', href: '/dashboard', Icon: LayoutDashboard },
      { id: 'alerts', label: 'Alerts', href: '/alerts', Icon: BellRing },
      { id: 'assistant', label: 'Sali • AI Assistant', href: '/assistant', Icon: Sparkles },
    ],
  },
  {
    id: 'safety',
    label: 'Safety',
    items: [
      { id: 'evacuation', label: 'Evacuation Centers', href: '/evacuation', Icon: Building2 },
      { id: 'contacts', label: 'Emergency Contacts', href: '/contacts', Icon: Phone },
      { id: 'safety-guide', label: 'Safety Guide', href: '/safety-guide', Icon: ShieldCheck },
    ],
  },
  {
    id: 'community',
    label: 'Community',
    items: [
      { id: 'report', label: 'Report a Flood', href: '/report', Icon: MessageSquarePlus },
      { id: 'saved-places', label: 'Saved Places', href: '/saved-places', Icon: Bookmark },
    ],
  },
  {
    id: 'more',
    label: 'More',
    items: [
      { id: 'about', label: 'About', href: '/about', Icon: Info },
    ],
  },
];

const footerItems: NavItem[] = [
  { id: 'settings', label: 'Settings', href: '/settings', Icon: Settings },
];

type MobileNavContextValue = {
  mobileMenuOpen: boolean;
  toggleMobileMenu: () => void;
  closeMobileMenu: (returnFocus?: boolean) => void;
  menuButtonRef: RefObject<HTMLButtonElement | null>;
  floodLayerEnabled: boolean;
  setFloodLayerEnabled: (enabled: boolean) => void;
  rainLayerEnabled: boolean;
  setRainLayerEnabled: (enabled: boolean) => void;
  rainLoading: boolean;
  setRainLoading: (loading: boolean) => void;
};

export const MobileNavContext = createContext<MobileNavContextValue | null>(null);

export function useMobileNav() {
  const context = useContext(MobileNavContext);
  if (!context) throw new Error('useMobileNav must be used within AppLayout');
  return context;
}

export default function AppLayout({ children }: { children: ReactNode }) {
  const page = usePage<SharedPageProps>();
  const areas = (page.props.areas as MapArea[] | undefined) ?? [];
  const onMap = page.url.startsWith('/map');
  const [sidebarCollapsed, setSidebarCollapsed] = useState(() => {
    try {
      return window.localStorage.getItem('antabay.sidebar') === 'collapsed';
    } catch {
      return false;
    }
  });
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [initialLayers] = useState(() => readMapLayerState().layers);
  const [floodLayerEnabled, setFloodLayerEnabled] = useState(() => initialLayers.includes('flood'));
  const [rainLayerEnabled, setRainLayerEnabled] = useState(() => initialLayers.includes('rain'));
  const [rainLoading, setRainLoading] = useState(false);
  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const authUser = page.props.auth?.user ?? null;
  const profileName = authUser?.name?.trim() || 'Guest';
  const initials = profileName === 'Guest'
    ? ''
    : profileName.split(/\s+/).slice(0, 2).map((part) => part[0]).join('').toUpperCase();
  const toggleSidebar = () => {
    if (window.matchMedia('(max-width: 800px)').matches) {
      setMobileMenuOpen(false);
    }
    setSidebarCollapsed((current) => {
      const next = !current;
      try {
        window.localStorage.setItem('antabay.sidebar', next ? 'collapsed' : 'expanded');
      } catch {
        // Storage may be unavailable; the in-memory state still works.
      }
      return next;
    });
  };

  const closeMobileMenu = (returnFocus = true) => {
    setMobileMenuOpen(false);
    if (returnFocus) {
      window.requestAnimationFrame(() => menuButtonRef.current?.focus());
    }
  };

  useEffect(() => {
    if (!mobileMenuOpen) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        closeMobileMenu();
        return;
      }
      if (event.key !== 'Tab' || !dropdownRef.current) return;

      const focusable = Array.from(
        dropdownRef.current.querySelectorAll<HTMLElement>(
          'a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])',
        ),
      ).filter((element) => !element.hasAttribute('hidden'));
      if (focusable.length === 0) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    window.requestAnimationFrame(() => dropdownRef.current?.querySelector<HTMLElement>('a[href], button')?.focus());
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [mobileMenuOpen]);

  const item = ({ id, href, label, Icon }: NavItem) => (
    <Link
      key={href}
      href={href}
      className={`icon-btn${page.url.startsWith(href) ? ' active' : ''}`}
      aria-current={page.url.startsWith(href) ? 'page' : undefined}
      aria-label={sidebarCollapsed ? label : undefined}
      title={sidebarCollapsed ? label : undefined}
      onClick={() => closeMobileMenu(false)}
    >
      <Icon
        className={`icon-anim nav-icon nav-icon-${id}`}
        size={20}
        strokeWidth={1.75}
        aria-hidden="true"
      />
      <span className="nav-label">{label}</span>
    </Link>
  );

  const mobileNavContext: MobileNavContextValue = {
    mobileMenuOpen,
    toggleMobileMenu: () => setMobileMenuOpen((open) => !open),
    closeMobileMenu,
    menuButtonRef,
    floodLayerEnabled,
    setFloodLayerEnabled,
    rainLayerEnabled,
    setRainLayerEnabled,
    rainLoading,
    setRainLoading,
  };

  return (
    <MapControlsProvider>
    <MapPanelsProvider>
    <MobileNavContext.Provider value={mobileNavContext}>
      <div className={`map-bg ${onMap ? 'interactive' : ''}`}>
        <FloodMap
          areas={areas}
          floodLayerEnabled={floodLayerEnabled}
          rainLayerEnabled={rainLayerEnabled}
        />
      </div>

      <div className={`layout ${onMap ? 'on-map' : ''}`}>
        <aside className={`sidebar${sidebarCollapsed ? ' sidebar-collapsed' : ''}${mobileMenuOpen ? ' sidebar-mobile-open' : ''}`}>
          <div className="sidebar-desktop-brand brand">
            <img src="/assets/image/tab_icon.png" alt="" />
            <span className="brand-name">ANTABAY</span>
          </div>
          <div
            id="nav-dropdown"
            ref={dropdownRef}
            className={`sidebar-panel${mobileMenuOpen ? ' sidebar-panel-open' : ''}`}
          >
            <nav className="sidebar-scroll" aria-label="Main">
              {navigationSections.map((section) => (
                <section className="sidebar-section" key={section.id} aria-labelledby={`sidebar-${section.id}`}>
                  <h2 className="sidebar-section-label" id={`sidebar-${section.id}`}>{section.label}</h2>
                  <div className="sidebar-nav">
                    {section.items.map((navItem) => item(navItem))}
                  </div>
                </section>
              ))}
            </nav>
            <nav className="sidebar-footer" aria-label="Utility">
              <Link
                href="/profile"
                className={`icon-btn sidebar-profile${page.url.startsWith('/profile') ? ' active' : ''}`}
                aria-current={page.url.startsWith('/profile') ? 'page' : undefined}
                aria-label={`Profile, ${profileName}`}
                title={sidebarCollapsed ? `Profile, ${profileName}` : undefined}
                onClick={() => closeMobileMenu(false)}
              >
                <span className="sidebar-profile-avatar" aria-hidden="true">
                  {authUser?.avatar ? (
                    <img src={authUser.avatar} alt="" />
                  ) : authUser ? (
                    <span className="sidebar-profile-initials">{initials}</span>
                  ) : (
                    <User className="icon-anim" size={20} strokeWidth={1.75} />
                  )}
                </span>
                <span className="sidebar-profile-copy">
                  <span className="sidebar-profile-name">{profileName}</span>
                  <span className="sidebar-profile-caption">View profile</span>
                </span>
              </Link>
              <div className="sidebar-footer-row">
                {footerItems.map((navItem) => item(navItem))}
                <button
                  type="button"
                  className="icon-btn sidebar-collapse-button"
                  aria-label={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
                  aria-expanded={!sidebarCollapsed}
                  title={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
                  onClick={toggleSidebar}
                >
                  {sidebarCollapsed
                    ? <PanelLeftOpen className="icon-anim" size={20} strokeWidth={1.75} aria-hidden="true" />
                    : <PanelLeftClose className="icon-anim" size={20} strokeWidth={1.75} aria-hidden="true" />}
                </button>
              </div>
            </nav>
          </div>
        </aside>
        {mobileMenuOpen && (
          <button
            type="button"
            className="sidebar-scrim"
            aria-label="Close navigation menu"
            tabIndex={-1}
            onClick={() => closeMobileMenu()}
          />
        )}
        <main className="main">{children}</main>
      </div>
    </MobileNavContext.Provider>
    </MapPanelsProvider>
    </MapControlsProvider>
  );
}