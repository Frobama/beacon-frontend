'use client';

import { useLiveStatus } from './providers';

export function LiveConnectionIndicator() {
  const status = useLiveStatus();
  const connected = status === 'live';

  return (
    <span className={`connection-status${connected ? ' connected' : ''}`} role="status">
      <span aria-hidden="true" className="connection-dot" />
      {connected ? 'En vivo' : 'Reconectando…'}
    </span>
  );
}
