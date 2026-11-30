'use client';

import { useQuery } from '@apollo/client';
import Link from 'next/link';
import { ExternalLink, FileText } from '@/components/icons';
import { EmptyState } from '@/components/ui/EmptyState';
import { Skeleton } from '@/components/ui/Skeleton';
import { LIST_POSTMORTEMS, type PostmortemSummary } from '@/graphql/operations';
import { formatDate } from '@/lib/format';

export default function PostmortemsPage() {
  const { data, loading, error } = useQuery<{ postmortems: PostmortemSummary[] }>(
    LIST_POSTMORTEMS,
  );

  const postmortems = data?.postmortems ?? [];

  return (
    <>
      <div className="page-header">
        <div>
          <h1 className="page-title">Postmortems</h1>
          <p className="page-subtitle">
            Documenta lo ocurrido, las causas y las acciones de seguimiento.
          </p>
        </div>
      </div>

      <section className="card">
        <div className="toolbar">
          <div className="toolbar-left">
            <h2 className="card-title">Documentos</h2>
            {!loading && <span className="result-count">{postmortems.length} resultados</span>}
          </div>
        </div>

        {error && <p className="error inline-error">No se pudieron cargar: {error.message}</p>}

        {loading && !data && (
          <div className="table-wrap" aria-hidden="true">
            {Array.from({ length: 4 }).map((_, index) => (
              <div className="skeleton-row" key={index}>
                {Array.from({ length: 6 }).map((__, cell) => (
                  <Skeleton key={cell} />
                ))}
              </div>
            ))}
          </div>
        )}

        {!loading && !error && postmortems.length === 0 && (
          <EmptyState
            icon={<FileText />}
            title="Aún no hay postmortems"
            description="Resuelve un incidente y genera su postmortem para documentar la respuesta."
          />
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
                  <th aria-label="Acción" />
                </tr>
              </thead>
              <tbody>
                {postmortems.map((pm) => (
                  <tr key={pm.incidentId}>
                    <td className="cell-title">
                      <Link href={`/incidents/${pm.incidentId}`} className="cell-link">
                        {pm.incidentTitle || pm.incidentId}
                      </Link>
                    </td>
                    <td className="cell-muted">{pm.service ?? '-'}</td>
                    <td>
                      <span
                        className={`badge ${
                          pm.status === 'PUBLISHED' ? 'status-resolved' : 'status-mitigating'
                        }`}
                      >
                        <span className="badge-dot" aria-hidden="true" />
                        {pm.status === 'PUBLISHED' ? 'Publicado' : 'Borrador'}
                      </span>
                    </td>
                    <td className="cell-muted">
                      {pm.origin === 'MCP' ? 'Automático (MCP)' : 'Humano'}
                    </td>
                    <td className="cell-muted">{formatDate(pm.updatedAt)}</td>
                    <td className="cell-actions">
                      <Link
                        href={`/postmortems/${pm.incidentId}`}
                        className="btn btn-ghost btn-sm"
                      >
                        {pm.status === 'PUBLISHED' ? <ExternalLink /> : <FileText />}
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
    </>
  );
}
