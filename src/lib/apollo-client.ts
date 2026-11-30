import { ApolloClient, HttpLink, InMemoryCache, split } from '@apollo/client';
import { setContext } from '@apollo/client/link/context';
import { getMainDefinition } from '@apollo/client/utilities';
import { GraphQLWsLink } from '@apollo/client/link/subscriptions';
import { createClient } from 'graphql-ws';
import { getToken } from './auth';

export type LiveStatus = 'connecting' | 'live' | 'reconnecting';

function websocketUrl(graphqlUrl: string): string {
  const url = new URL(graphqlUrl, window.location.href);
  url.protocol = url.protocol === 'https:' ? 'wss:' : 'ws:';
  return url.toString();
}

export function makeClient(onLiveStatus: (status: LiveStatus) => void) {
  const httpLink = new HttpLink({
    uri: process.env.NEXT_PUBLIC_GRAPHQL_URL ?? '/graphql',
  });

  // The bearer token is read per request so logging in/out does not require
  // rebuilding the client.
  const authLink = setContext((_operation, { headers }) => {
    const token = getToken();
    if (!token) return { headers };
    return { headers: { ...headers, authorization: `Bearer ${token}` } };
  });
  const httpWithAuth = authLink.concat(httpLink);

  const link =
    typeof window === 'undefined'
      ? httpWithAuth
      : split(
          ({ query }) => {
            const definition = getMainDefinition(query);
            return (
              definition.kind === 'OperationDefinition' &&
              definition.operation === 'subscription'
            );
          },
          new GraphQLWsLink(
            createClient({
              url: websocketUrl(process.env.NEXT_PUBLIC_GRAPHQL_URL ?? '/graphql'),
              // Subscriptions authenticate through graphql-ws connectionParams.
              connectionParams: () => {
                const token = getToken();
                return token ? { authorization: `Bearer ${token}` } : {};
              },
              retryAttempts: Infinity,
              retryWait: async (retries) => {
                await new Promise((resolve) =>
                  setTimeout(resolve, Math.min(1000 * 2 ** retries, 30_000)),
                );
              },
              on: {
                connected: () => onLiveStatus('live'),
                closed: () => onLiveStatus('reconnecting'),
                error: () => onLiveStatus('reconnecting'),
              },
            }),
          ),
          httpWithAuth,
        );

  return new ApolloClient({
    ssrMode: typeof window === 'undefined',
    link,
    cache: new InMemoryCache(),
  });
}
