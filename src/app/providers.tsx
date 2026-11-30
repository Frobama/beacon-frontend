'use client';

import { ApolloProvider } from '@apollo/client';
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { ToastProvider } from '@/components/ui/ToastProvider';
import { makeClient, type LiveStatus } from '@/lib/apollo-client';
import { AuthGate, AuthProvider } from '@/lib/auth-context';

const LiveStatusContext = createContext<LiveStatus>('connecting');

export function useLiveStatus() {
  return useContext(LiveStatusContext);
}

export function Providers({ children }: { children: ReactNode }) {
  const [liveStatus, setLiveStatus] = useState<LiveStatus>('connecting');
  const [client] = useState(() => makeClient(setLiveStatus));

  useEffect(() => () => client.stop(), [client]);

  return (
    <ApolloProvider client={client}>
      <LiveStatusContext.Provider value={liveStatus}>
        <AuthProvider>
          <ToastProvider>
            <AuthGate>{children}</AuthGate>
          </ToastProvider>
        </AuthProvider>
      </LiveStatusContext.Provider>
    </ApolloProvider>
  );
}
