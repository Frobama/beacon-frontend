'use client';

import { useMutation } from '@apollo/client';
import { useState, type FormEvent } from 'react';
import { AlertTriangle, ChevronDown, Flame, Plus, Server } from '@/components/icons';
import { useToast } from '@/components/ui/ToastProvider';
import { CREATE_INCIDENT, LIST_INCIDENTS, SEVERITIES, type Severity } from '@/graphql/operations';
import { SEVERITY_LABEL } from './Badges';

export function CreateIncidentForm() {
  const [title, setTitle] = useState('');
  const [service, setService] = useState('');
  const [severity, setSeverity] = useState<Severity>('MEDIUM');
  const { toast } = useToast();

  const [createIncident, { loading, error }] = useMutation(CREATE_INCIDENT, {
    refetchQueries: [LIST_INCIDENTS],
  });

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    try {
      await createIncident({ variables: { input: { title, service, severity } } });
      toast({
        variant: 'success',
        title: 'Incidente creado',
        description: `"${title}" fue registrado correctamente.`,
      });
      setTitle('');
      setService('');
    } catch (err) {
      toast({
        variant: 'error',
        title: 'No se pudo crear el incidente',
        description: err instanceof Error ? err.message : undefined,
      });
    }
  }

  return (
    <form className="card" onSubmit={onSubmit}>
      <div className="card-head">
        <div>
          <h2 className="card-title">Nuevo incidente</h2>
          <p className="card-subtitle">
            Registra un incidente manualmente para iniciar el flujo de respuesta.
          </p>
        </div>
      </div>

      <div className="form-grid">
        <label className="field">
          <span className="field-label">Título</span>
          <div className="input-wrap">
            <AlertTriangle className="input-icon" />
            <input
              className="input"
              placeholder="Ej. Latencia elevada en checkout"
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              required
            />
          </div>
        </label>

        <label className="field">
          <span className="field-label">Servicio</span>
          <div className="input-wrap">
            <Server className="input-icon" />
            <input
              className="input"
              placeholder="Ej. checkout-api"
              value={service}
              onChange={(event) => setService(event.target.value)}
              required
            />
          </div>
        </label>

        <label className="field">
          <span className="field-label">Severidad</span>
          <div className="input-wrap">
            <Flame className="input-icon" />
            <select
              className="select"
              value={severity}
              onChange={(event) => setSeverity(event.target.value as Severity)}
            >
              {SEVERITIES.map((option) => (
                <option key={option} value={option}>
                  {SEVERITY_LABEL[option]}
                </option>
              ))}
            </select>
            <ChevronDown className="select-chevron" />
          </div>
        </label>

        <div className="field field-action">
          <button type="submit" className="btn btn-primary" disabled={loading}>
            {loading ? (
              <>
                <span className="spinner" /> Creando…
              </>
            ) : (
              <>
                <Plus /> Crear incidente
              </>
            )}
          </button>
        </div>
      </div>

      {error && <p className="error inline-error">{error.message}</p>}
    </form>
  );
}
