'use client';

import { useLiveStatus } from './providers';

export function LiveConnectionIndicator() {
  const status = useLiveStatus();
  const connected = status === 'live';

  return (
    <span
      className={`connection-status${connected ? ' connected' : ''}`}
      role="status"
      title={connected ? 'Conectado en tiempo real' : 'Reconectando la conexión en tiempo real'}
    >
      <span aria-hidden="true" className="connection-dot" />
      <span className="connection-label">{connected ? 'En vivo' : 'Reconectando'}</span>
    </span>
  );
}
