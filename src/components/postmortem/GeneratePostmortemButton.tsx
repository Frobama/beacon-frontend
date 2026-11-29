'use client';

import { useMutation } from '@apollo/client';
import { useRouter } from 'next/navigation';
import { GENERATE_POSTMORTEM } from '@/graphql/operations';

interface Props {
  incidentId: string;
  disabled?: boolean;
}

export function GeneratePostmortemButton({ incidentId, disabled }: Props) {
  const router = useRouter();
  const [generate, { loading, error }] = useMutation(GENERATE_POSTMORTEM, {
    variables: { incidentId },
    onCompleted: () => {
      router.push(`/postmortems/${incidentId}`);
    },
  });

  return (
    <div>
      <button
        onClick={() => generate().catch(() => undefined)}
        disabled={disabled || loading}
        title={disabled ? 'Solo disponible cuando el incidente está resuelto' : undefined}
      >
        {loading ? 'Generando…' : 'Generar postmortem'}
      </button>
      {loading && (
        <p className="muted" style={{ fontSize: '0.82rem', margin: '4px 0 0' }}>
          Esto puede tardar unos segundos.
        </p>
      )}
      {error && (
        <p className="error" style={{ fontSize: '0.82rem', margin: '4px 0 0' }}>
          {error.message}
        </p>
      )}
    </div>
  );
}
