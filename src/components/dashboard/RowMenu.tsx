'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { Copy, ExternalLink, MoreVertical } from '@/components/icons';
import { useToast } from '@/components/ui/ToastProvider';
import type { IncidentSummary } from '@/graphql/operations';

const MENU_WIDTH = 190;
const MENU_HEIGHT = 88;

export function RowMenu({ incident }: { incident: IncidentSummary }) {
  const { toast } = useToast();
  const buttonRef = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  const [coords, setCoords] = useState({ top: 0, left: 0 });

  useEffect(() => {
    if (!open) return;

    const onPointerDown = (event: MouseEvent) => {
      if (event.target instanceof Element && event.target.closest('.row-menu')) return;
      setOpen(false);
    };
    const onDismiss = () => setOpen(false);

    document.addEventListener('mousedown', onPointerDown);
    window.addEventListener('scroll', onDismiss, true);
    window.addEventListener('resize', onDismiss);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      window.removeEventListener('scroll', onDismiss, true);
      window.removeEventListener('resize', onDismiss);
    };
  }, [open]);

  function toggle() {
    if (!open && buttonRef.current) {
      const rect = buttonRef.current.getBoundingClientRect();
      const left = Math.min(
        Math.max(8, rect.right - MENU_WIDTH),
        window.innerWidth - MENU_WIDTH - 8,
      );
      const top = Math.min(rect.bottom + 6, window.innerHeight - MENU_HEIGHT - 8);
      setCoords({ top, left });
    }
    setOpen((value) => !value);
  }

  async function copyId() {
    try {
      await navigator.clipboard.writeText(incident.id);
      toast({ variant: 'success', title: 'ID copiado', description: incident.id });
    } catch {
      toast({ variant: 'error', title: 'No se pudo copiar el ID' });
    }
    setOpen(false);
  }

  return (
    <div className="row-menu">
      <button
        type="button"
        ref={buttonRef}
        className="row-menu-btn"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={`Acciones para ${incident.title}`}
        onClick={toggle}
      >
        <MoreVertical />
      </button>
      {open && (
        <div className="row-menu-list" role="menu" style={{ top: coords.top, left: coords.left }}>
          <Link
            href={`/incidents/${incident.id}`}
            className="row-menu-item"
            role="menuitem"
            onClick={() => setOpen(false)}
          >
            <ExternalLink /> Ver detalle
          </Link>
          <button type="button" className="row-menu-item" role="menuitem" onClick={copyId}>
            <Copy /> Copiar ID
          </button>
        </div>
      )}
    </div>
  );
}
