'use client';

import { useMutation, useQuery } from '@apollo/client';
import { useRouter } from 'next/navigation';
import { useCallback, useRef, useState } from 'react';
import { AlertTriangle, ArrowLeft, Check, FileText } from '@/components/icons';
import { Modal } from '@/components/ui/Modal';
import { useToast } from '@/components/ui/ToastProvider';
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
  const { toast } = useToast();

  const { data, loading, error } = useQuery<{ postmortem: PostmortemDetail | null }>(
    GET_POSTMORTEM,
    { variables: { incidentId } },
  );

  const postmortem = data?.postmortem;
  const isPublished = postmortem?.status === 'PUBLISHED';

  const [draftContent, setDraftContent] = useState<string | null>(null);
  const content = draftContent ?? postmortem?.contentMarkdown ?? '';

  const [preview, setPreview] = useState(false);
  const [publishOpen, setPublishOpen] = useState(false);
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
        setPublishOpen(false);
        toast({ variant: 'success', title: 'Postmortem publicado' });
      },
      onError: (err) => {
        toast({
          variant: 'error',
          title: 'No se pudo publicar',
          description: err.message,
        });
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

  const handleSaveNow = async () => {
    if (autoSaveRef.current) clearTimeout(autoSaveRef.current);
    try {
      await save({ variables: { incidentId, content } });
      toast({ variant: 'success', title: 'Cambios guardados' });
    } catch (err) {
      toast({
        variant: 'error',
        title: 'No se pudo guardar',
        description: err instanceof Error ? err.message : undefined,
      });
    }
  };

  if (loading && !data) return <p className="muted">Cargando postmortem…</p>;
  if (error) return <p className="error">Error al cargar: {error.message}</p>;
  if (!postmortem) {
    return (
      <section className="card">
        <p>No existe un postmortem para este incidente.</p>
        <button type="button" className="btn btn-secondary btn-sm" onClick={() => router.back()}>
          <ArrowLeft /> Volver
        </button>
      </section>
    );
  }

  return (
    <div className="stack">
      {postmortem.origin === 'MCP' && postmortem.status === 'DRAFT' && (
        <div className="draft-banner" role="status">
          <AlertTriangle />
          <span>
            Este borrador fue generado automáticamente. Revísalo y edítalo antes de publicar.
          </span>
        </div>
      )}

      <section className="card">
        <div className="postmortem-meta">
          <div className="postmortem-meta-left">
            <span
              className={`badge ${
                postmortem.status === 'PUBLISHED' ? 'status-resolved' : 'status-mitigating'
              }`}
            >
              <span className="badge-dot" aria-hidden="true" />
              {postmortem.status === 'PUBLISHED' ? 'Publicado' : 'Borrador'}
            </span>
            <span className="badge">
              <span className="badge-dot" aria-hidden="true" />
              {postmortem.origin === 'MCP' ? 'Automático (MCP)' : 'Escrito por humano'}
            </span>
          </div>
          <span className="postmortem-meta-time">
            Actualizado: {formatDate(postmortem.updatedAt)}
            {postmortem.updatedBy && ` por ${postmortem.updatedBy}`}
          </span>
        </div>
      </section>

      <section className="card">
        <div className="editor-toolbar">
          <div className="segmented" role="tablist" aria-label="Modo de edición">
            <button
              type="button"
              role="tab"
              aria-selected={!preview}
              className={`segmented-btn${!preview ? ' active' : ''}`}
              onClick={() => setPreview(false)}
            >
              Editar
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={preview}
              className={`segmented-btn${preview ? ' active' : ''}`}
              onClick={() => setPreview(true)}
            >
              Vista previa
            </button>
          </div>

          {!isPublished && (
            <div className="editor-toolbar-right">
              {lastSaved && (
                <span className="save-note">Guardado {formatDate(lastSaved.toISOString())}</span>
              )}
              {saveError && <span className="error">Error al guardar: {saveError}</span>}
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={handleSaveNow}
                disabled={saving}
              >
                <Check /> {saving ? 'Guardando…' : 'Guardar'}
              </button>
            </div>
          )}
        </div>

        {preview ? (
          <MarkdownPreview content={content} />
        ) : (
          <textarea
            className="textarea"
            value={content}
            onChange={(event) => handleChange(event.target.value)}
            disabled={isPublished}
            aria-label="Contenido del postmortem"
          />
        )}
      </section>

      {!isPublished && (
        <section className="card">
          <div className="publish-panel">
            <div>
              <h2 className="card-title">Publicar postmortem</h2>
              <p className="publish-note">
                Al publicar, el incidente pasará a estado POSTMORTEM y el documento quedará
                bloqueado.
              </p>
            </div>
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => setPublishOpen(true)}
            >
              <FileText /> Publicar postmortem
            </button>
          </div>
          {publishError && <p className="error inline-error">{publishError.message}</p>}
        </section>
      )}

      {isPublished && postmortem.publishedAt && (
        <p className="hint">Publicado el {formatDate(postmortem.publishedAt)}.</p>
      )}

      <Modal
        open={publishOpen}
        onClose={() => setPublishOpen(false)}
        title="Publicar postmortem"
        description="¿Confirmar la publicación? El incidente pasará a estado POSTMORTEM y el documento quedará bloqueado para edición."
        footer={
          <>
            <button
              type="button"
              className="btn btn-ghost"
              onClick={() => setPublishOpen(false)}
              disabled={publishing}
            >
              Cancelar
            </button>
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => publish().catch(() => undefined)}
              disabled={publishing}
            >
              {publishing ? (
                <>
                  <span className="spinner" /> Publicando…
                </>
              ) : (
                <>
                  <Check /> Sí, publicar
                </>
              )}
            </button>
          </>
        }
      />
    </div>
  );
}

function MarkdownPreview({ content }: { content: string }) {
  const lines = content.split('\n');
  return (
    <div className="markdown">
      {lines.map((line, idx) => {
        if (line.startsWith('# ')) {
          return (
            <h1 key={idx} className="md-h1">
              {line.slice(2)}
            </h1>
          );
        }
        if (line.startsWith('## ')) {
          return (
            <h2 key={idx} className="md-h2">
              {line.slice(3)}
            </h2>
          );
        }
        if (line.startsWith('### ')) {
          return (
            <h3 key={idx} className="md-h3">
              {line.slice(4)}
            </h3>
          );
        }
        if (line.startsWith('> ')) {
          return (
            <blockquote key={idx} className="md-quote">
              {line.slice(2)}
            </blockquote>
          );
        }
        if (line.startsWith('- [ ] ')) {
          return (
            <div key={idx} className="md-task">
              <span className="md-check" aria-hidden="true" />
              {line.slice(6)}
            </div>
          );
        }
        if (line.startsWith('- [x] ') || line.startsWith('- [X] ')) {
          return (
            <div key={idx} className="md-task">
              <span className="md-check checked" aria-hidden="true">
                <Check />
              </span>
              {line.slice(6)}
            </div>
          );
        }
        if (line.startsWith('- ')) {
          return (
            <div key={idx} className="md-li">
              <span className="md-bullet" aria-hidden="true" />
              {line.slice(2)}
            </div>
          );
        }
        if (line.trim() === '') {
          return <div key={idx} className="md-spacer" />;
        }
        return (
          <p key={idx} className="md-p">
            {line}
          </p>
        );
      })}
    </div>
  );
}
