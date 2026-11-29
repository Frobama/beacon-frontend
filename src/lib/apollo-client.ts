import { ApolloClient, HttpLink, InMemoryCache, split } from '@apollo/client';
import { getMainDefinition } from '@apollo/client/utilities';
import { GraphQLWsLink } from '@apollo/client/link/subscriptions';
import { createClient } from 'graphql-ws';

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

  const link =
    typeof window === 'undefined'
      ? httpLink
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
          httpLink,
        );

  return new ApolloClient({
    ssrMode: typeof window === 'undefined',
    link,
    cache: new InMemoryCache(),
  });
}
