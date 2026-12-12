import { Link, usePage } from '@inertiajs/react';
import type { ReactNode } from 'react';
import FloodMap, { type MapArea } from './FloodMap';

export default function AppLayout({ children }: { children: ReactNode }) {
  const page = usePage();
  const areas = (page.props.areas as MapArea[] | undefined) ?? [];
  const onMap = page.url.startsWith('/map');

  const item = (href: string, label: string) => (
    <Link href={href} className={page.url.startsWith(href) ? 'active' : ''}>
      {label}
    </Link>
  );

  return (
    <>
      <div className={`map-bg ${onMap ? 'interactive' : ''}`}>
        <FloodMap areas={areas} />
      </div>

      <div className={`layout ${onMap ? 'on-map' : ''}`}>
        <aside className="sidebar">
          <div className="brand">
            <img src="/assets/image/tab_icon.png" alt="" />
            ANTABAY
          </div>
          {item('/map', 'Flood map')}
          {item('/dashboard', 'Dashboard')}
          {item('/alerts', 'Alerts')}
        </aside>

        <main className="main">{children}</main>
      </div>
    </>
  );
}