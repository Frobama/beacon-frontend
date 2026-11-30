'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Activity, FileText, Users } from '@/components/icons';
import { LiveConnectionIndicator } from '@/app/live-connection-indicator';
import { BeaconLogo } from './BeaconLogo';

const LINKS = [
  { href: '/', label: 'Incidentes', icon: <Activity /> },
  { href: '/postmortems', label: 'Postmortems', icon: <FileText /> },
  { href: '/oncall', label: 'On-call', icon: <Users /> },
];

function isActive(pathname: string, href: string): boolean {
  return href === '/' ? pathname === '/' : pathname.startsWith(href);
}

export function NavBar() {
  const pathname = usePathname() ?? '/';

  return (
    <header className="topbar">
      <div className="topbar-inner">
        <BeaconLogo />
        <nav className="nav" aria-label="Navegación principal">
          {LINKS.map((link) => {
            const active = isActive(pathname, link.href);
            return (
              <Link
                key={link.href}
                href={link.href}
                className={`nav-link${active ? ' active' : ''}`}
                aria-current={active ? 'page' : undefined}
              >
                <span className="nav-icon">{link.icon}</span>
                <span>{link.label}</span>
              </Link>
            );
          })}
        </nav>
        <div className="topbar-right">
          <LiveConnectionIndicator />
        </div>
      </div>
    </header>
  );
}
