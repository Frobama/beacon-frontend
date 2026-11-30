'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Activity, FileText, ShieldCheck, Users } from '@/components/icons';
import { LiveConnectionIndicator } from '@/app/live-connection-indicator';
import { useAuth } from '@/lib/auth-context';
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
  const { enabled, user, hasRole, logout } = useAuth();

  const links = [...LINKS];
  // Only approvers need the queue; the backend enforces the role regardless.
  if (hasRole('approver')) {
    links.push({ href: '/approvals', label: 'Aprobaciones', icon: <ShieldCheck /> });
  }

  return (
    <header className="topbar">
      <div className="topbar-inner">
        <BeaconLogo />
        <nav className="nav" aria-label="Navegación principal">
          {links.map((link) => {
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

          {enabled === false && <span className="topbar-demo">Modo demo</span>}

          {enabled === true && user && (
            <div className="topbar-user">
              <div className="topbar-user-info">
                <span className="topbar-user-name">{user.displayName}</span>
                <span className="role-chips">
                  {user.roles.map((role) => (
                    <span className="role-chip" key={role}>
                      {role}
                    </span>
                  ))}
                </span>
              </div>
              <button type="button" className="btn btn-ghost btn-sm" onClick={logout}>
                Salir
              </button>
            </div>
          )}

          {enabled === true && !user && (
            <Link href="/login" className="btn btn-secondary btn-sm">
              Iniciar sesión
            </Link>
          )}
        </div>
      </div>
    </header>
  );
}
