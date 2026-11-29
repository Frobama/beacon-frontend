'use client';

import { useQuery } from '@apollo/client';
import Link from 'next/link';
import { LIST_POSTMORTEMS, type PostmortemSummary } from '@/graphql/operations';
import { formatDate } from '@/lib/format';

export default function PostmortemsPage() {
  const { data, loading, error } = useQuery<{ postmortems: PostmortemSummary[] }>(
    LIST_POSTMORTEMS,
  );

  const postmortems = data?.postmortems ?? [];

  return (
    <section className="card">
      <div className="toolbar">
        <h2>Postmortems</h2>
      </div>

      {loading && !data && <p className="muted">Cargando postmortems…</p>}
      {error && <p className="error">No se pudieron cargar: {error.message}</p>}
      {!loading && !error && postmortems.length === 0 && (
        <p className="muted">
          Aún no hay postmortems generados. Resuelve un incidente para generar uno.
        </p>
      )}

      {postmortems.length > 0 && (
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Incidente</th>
                <th>Servicio</th>
                <th>Estado</th>
                <th>Origen</th>
                <th>Actualizado</th>
                <th>Acción</th>
              </tr>
            </thead>
            <tbody>
              {postmortems.map((pm) => (
                <tr key={pm.incidentId}>
                  <td>
                    <Link href={`/incidents/${pm.incidentId}`}>
                      {pm.incidentTitle || pm.incidentId}
                    </Link>
                  </td>
                  <td>{pm.service ?? '-'}</td>
                  <td>
                    <span
                      className={`badge ${
                        pm.status === 'PUBLISHED' ? 'status-resolved' : 'status-mitigating'
                      }`}
                    >
                      {pm.status === 'PUBLISHED' ? 'Publicado' : 'Borrador'}
                    </span>
                  </td>
                  <td>{pm.origin === 'MCP' ? 'Automático (MCP)' : 'Humano'}</td>
                  <td>{formatDate(pm.updatedAt)}</td>
                  <td>
                    <Link href={`/postmortems/${pm.incidentId}`}>
                      {pm.status === 'PUBLISHED' ? 'Ver' : 'Editar'}
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
