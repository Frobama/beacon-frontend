'use client';

import { useMutation } from '@apollo/client';
import { useRouter } from 'next/navigation';
import { FileText } from '@/components/icons';
import { useToast } from '@/components/ui/ToastProvider';
import { GENERATE_POSTMORTEM } from '@/graphql/operations';

interface Props {
  incidentId: string;
  disabled?: boolean;
}

export function GeneratePostmortemButton({ incidentId, disabled }: Props) {
  const router = useRouter();
  const { toast } = useToast();
  const [generate, { loading, error }] = useMutation(GENERATE_POSTMORTEM, {
    variables: { incidentId },
    onCompleted: () => {
      toast({ variant: 'success', title: 'Postmortem generado' });
      router.push(`/postmortems/${incidentId}`);
    },
    onError: (err) => {
      toast({
        variant: 'error',
        title: 'No se pudo generar el postmortem',
        description: err.message,
      });
    },
  });

  return (
    <div>
      <button
        type="button"
        className="btn btn-secondary"
        onClick={() => generate().catch(() => undefined)}
        disabled={disabled || loading}
        title={disabled ? 'Solo disponible cuando el incidente está resuelto' : undefined}
      >
        <FileText /> {loading ? 'Generando…' : 'Generar postmortem'}
      </button>
      {loading && (
        <p className="hint" style={{ marginTop: 6 }}>
          Esto puede tardar unos segundos.
        </p>
      )}
      {error && (
        <p className="error" style={{ marginTop: 6, fontSize: '0.8rem' }}>
          {error.message}
        </p>
      )}
    </div>
  );
}
