'use client';

import { useMutation, useQuery } from '@apollo/client';
import { useRouter } from 'next/navigation';
import { useCallback, useRef, useState } from 'react';
import {
  GET_POSTMORTEM,
  PUBLISH_POSTMORTEM,
  UPDATE_POSTMORTEM,
  type PostmortemDetail,
} from '@/graphql/operations';
import { formatDate } from '@/lib/format';

interface Props {
  incidentId: string;
}

export function PostmortemEditor({ incidentId }: Props) {
  const router = useRouter();

  const { data, loading, error } = useQuery<{ postmortem: PostmortemDetail | null }>(
    GET_POSTMORTEM,
    { variables: { incidentId } },
  );

  const postmortem = data?.postmortem;
  const isPublished = postmortem?.status === 'PUBLISHED';

  const [draftContent, setDraftContent] = useState<string | null>(null);
  const content = draftContent ?? postmortem?.contentMarkdown ?? '';

  const [preview, setPreview] = useState(false);
  const [confirmPublish, setConfirmPublish] = useState(false);
  const autoSaveRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [lastSaved, setLastSaved] = useState<Date | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);

  const [save, { loading: saving }] = useMutation(UPDATE_POSTMORTEM, {
    onCompleted: () => {
      setLastSaved(new Date());
      setSaveError(null);
    },
    onError: (err) => {
      setSaveError(err.message);
    },
  });

  const [publish, { loading: publishing, error: publishError }] = useMutation(
    PUBLISH_POSTMORTEM,
    {
      variables: { incidentId },
      refetchQueries: [{ query: GET_POSTMORTEM, variables: { incidentId } }],
      onCompleted: () => {
        setConfirmPublish(false);
      },
    },
  );

  const handleChange = useCallback(
    (value: string) => {
      if (isPublished) return;
      setDraftContent(value);
      if (autoSaveRef.current) clearTimeout(autoSaveRef.current);
      autoSaveRef.current = setTimeout(() => {
        save({ variables: { incidentId, content: value } }).catch(() => undefined);
      }, 30_000);
    },
    [isPublished, incidentId, save],
  );

  const handleSaveNow = () => {
    if (autoSaveRef.current) clearTimeout(autoSaveRef.current);
    save({ variables: { incidentId, content } }).catch(() => undefined);
  };

  if (loading && !data) return <p className="muted">Cargando postmortem…</p>;
  if (error) return <p className="error">Error al cargar: {error.message}</p>;
  if (!postmortem) {
    return (
      <section className="card">
        <p>No existe un postmortem para este incidente.</p>
        <button className="secondary" onClick={() => router.back()}>
          ← Volver
        </button>
      </section>
    );
  }

  return (
    <div style={{ display: 'grid', gap: 16 }}>
      {/* Etiqueta visible: borrador automático */}
      {postmortem.origin === 'MCP' && postmortem.status === 'DRAFT' && (
        <div
          role="status"
          style={{
            padding: '10px 16px',
            borderRadius: 8,
            background: '#fef7c3',
            color: '#854a0e',
            border: '1px solid #fde272',
            fontWeight: 500,
            fontSize: '0.9rem',
          }}
        >
          ⚠️ Este borrador fue generado automáticamente. Revísalo y edítalo antes de publicar.
        </div>
      )}

      {/* Meta */}
      <section className="card">
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: 12,
            flexWrap: 'wrap',
          }}
        >
          <div>
            <span
              className={`badge ${
                postmortem.status === 'PUBLISHED' ? 'status-resolved' : 'status-mitigating'
              }`}
              style={{ marginRight: 8 }}
            >
              {postmortem.status === 'PUBLISHED' ? 'Publicado' : 'Borrador'}
            </span>
            <span className="badge">
              {postmortem.origin === 'MCP' ? 'Automático (MCP)' : 'Escrito por humano'}
            </span>
          </div>
          <span className="muted" style={{ fontSize: '0.85rem' }}>
            Actualizado: {formatDate(postmortem.updatedAt)}
            {postmortem.updatedBy && ` por ${postmortem.updatedBy}`}
          </span>
        </div>
      </section>

      {/* Editor / Vista previa */}
      <section className="card">
        <div
          style={{
            display: 'flex',
            gap: 8,
            marginBottom: 12,
            alignItems: 'center',
            flexWrap: 'wrap',
          }}
        >
          <button
            type="button"
            className={!preview ? undefined : 'secondary'}
            onClick={() => setPreview(false)}
            style={{ padding: '4px 12px', fontSize: '0.85rem' }}
          >
            Editar
          </button>
          <button
            type="button"
            className={preview ? undefined : 'secondary'}
            onClick={() => setPreview(true)}
            style={{ padding: '4px 12px', fontSize: '0.85rem' }}
          >
            Vista previa
          </button>
          {!isPublished && (
            <>
              <button
                type="button"
                className="secondary"
                onClick={handleSaveNow}
                disabled={saving}
                style={{ padding: '4px 12px', fontSize: '0.85rem', marginLeft: 'auto' }}
              >
                {saving ? 'Guardando…' : 'Guardar'}
              </button>
              {lastSaved && (
                <span className="muted" style={{ fontSize: '0.78rem' }}>
                  Guardado {formatDate(lastSaved.toISOString())}
                </span>
              )}
              {saveError && (
                <span className="error" style={{ fontSize: '0.78rem' }}>
                  Error al guardar: {saveError}
                </span>
              )}
            </>
          )}
        </div>

        {preview ? (
          <MarkdownPreview content={content} />
        ) : (
          <textarea
            value={content}
            onChange={(e) => handleChange(e.target.value)}
            disabled={isPublished}
            style={{
              width: '100%',
              minHeight: 480,
              fontFamily: 'monospace',
              fontSize: '0.88rem',
              padding: 12,
              borderRadius: 8,
              border: '1px solid var(--border)',
              background: isPublished ? 'var(--bg)' : 'var(--surface)',
              color: 'var(--text)',
              resize: 'vertical',
            }}
          />
        )}
      </section>

      {/* Publicar */}
      {!isPublished && (
        <section className="card">
          {!confirmPublish ? (
            <button type="button" onClick={() => setConfirmPublish(true)}>
              Publicar postmortem
            </button>
          ) : (
            <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
              <span style={{ fontWeight: 500 }}>
                ¿Confirmar publicación? El incidente pasará a estado POSTMORTEM.
              </span>
              <button
                type="button"
                onClick={() => publish().catch(() => undefined)}
                disabled={publishing}
              >
                {publishing ? 'Publicando…' : 'Sí, publicar'}
              </button>
              <button
                type="button"
                className="secondary"
                onClick={() => setConfirmPublish(false)}
              >
                Cancelar
              </button>
            </div>
          )}
          {publishError && (
            <p className="error" style={{ marginTop: 8 }}>
              {publishError.message}
            </p>
          )}
        </section>
      )}

      {isPublished && postmortem.publishedAt && (
        <p className="muted" style={{ fontSize: '0.85rem' }}>
          Publicado el {formatDate(postmortem.publishedAt)}.
        </p>
      )}
    </div>
  );
}

function MarkdownPreview({ content }: { content: string }) {
  const lines = content.split('\n');
  return (
    <div
      style={{
        minHeight: 480,
        padding: 16,
        borderRadius: 8,
        border: '1px solid var(--border)',
        background: 'var(--bg)',
        lineHeight: 1.65,
        fontSize: '0.92rem',
      }}
    >
      {lines.map((line, idx) => {
        if (line.startsWith('# ')) {
          return (
            <h1 key={idx} style={{ fontSize: '1.35rem', margin: '0.6em 0 0.3em' }}>
              {line.slice(2)}
            </h1>
          );
        }
        if (line.startsWith('## ')) {
          return (
            <h2 key={idx} style={{ fontSize: '1.1rem', margin: '1em 0 0.35em' }}>
              {line.slice(3)}
            </h2>
          );
        }
        if (line.startsWith('### ')) {
          return (
            <h3 key={idx} style={{ fontSize: '0.98rem', margin: '0.8em 0 0.25em' }}>
              {line.slice(4)}
            </h3>
          );
        }
        if (line.startsWith('> ')) {
          return (
            <blockquote
              key={idx}
              style={{
                margin: '0.4em 0',
                padding: '6px 12px',
                borderLeft: '3px solid var(--primary)',
                color: 'var(--muted)',
              }}
            >
              {line.slice(2)}
            </blockquote>
          );
        }
        if (line.startsWith('- [ ] ')) {
          return (
            <div key={idx} style={{ marginLeft: 8 }}>
              ☐ {line.slice(6)}
            </div>
          );
        }
        if (line.startsWith('- [x] ') || line.startsWith('- [X] ')) {
          return (
            <div key={idx} style={{ marginLeft: 8 }}>
              ☑ {line.slice(6)}
            </div>
          );
        }
        if (line.startsWith('- ')) {
          return (
            <div key={idx} style={{ marginLeft: 12 }}>
              • {line.slice(2)}
            </div>
          );
        }
        if (line.trim() === '') {
          return <div key={idx} style={{ height: 8 }} />;
        }
        return (
          <p key={idx} style={{ margin: '0.2em 0' }}>
            {line}
          </p>
        );
      })}
    </div>
  );
}
