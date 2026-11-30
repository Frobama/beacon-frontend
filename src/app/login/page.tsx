'use client';

import { useMutation } from '@apollo/client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState, type FormEvent } from 'react';
import { ArrowLeft, ShieldCheck } from '@/components/icons';
import { useToast } from '@/components/ui/ToastProvider';
import { LOGIN, type LoginResult } from '@/graphql/operations';
import { useAuth } from '@/lib/auth-context';

export default function LoginPage() {
  const { enabled, session, login } = useAuth();
  const router = useRouter();
  const { toast } = useToast();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [formError, setFormError] = useState<string | null>(null);

  const [runLogin, { loading }] = useMutation<{ login: LoginResult }>(LOGIN);

  // A session already lives in localStorage: no need to log in again.
  useEffect(() => {
    if (session) {
      router.replace('/');
    }
  }, [session, router]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError(null);
    try {
      const { data } = await runLogin({
        variables: { input: { username: username.trim(), password } },
      });
      const result = data?.login;
      if (!result) {
        throw new Error('El servidor no devolvió una sesión');
      }
      login(result);
      toast({ variant: 'success', title: `Bienvenido, ${result.user.displayName}` });
      router.replace('/');
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'No se pudo iniciar sesión');
    }
  }

  if (enabled === false) {
    return (
      <div className="auth-wrap">
        <section className="card auth-card">
          <div className="auth-head">
            <span className="auth-mark">
              <ShieldCheck />
            </span>
            <h1 className="auth-title">No hace falta iniciar sesión</h1>
            <p className="auth-subtitle">
              La autenticación está desactivada en este entorno (modo demo). Todas las
              operaciones usan el usuario de demostración, que tiene todos los roles.
            </p>
          </div>
          <Link href="/" className="btn btn-primary">
            <ArrowLeft /> Volver al dashboard
          </Link>
        </section>
      </div>
    );
  }

  return (
    <div className="auth-wrap">
      <section className="card auth-card">
        <div className="auth-head">
          <span className="auth-mark">
            <ShieldCheck />
          </span>
          <h1 className="auth-title">Iniciar sesión</h1>
          <p className="auth-subtitle">
            Accede con tu usuario para diagnosticar, solicitar y aprobar runbooks.
          </p>
        </div>

        <form className="auth-form" onSubmit={handleSubmit}>
          <div className="field">
            <label className="field-label" htmlFor="login-username">
              Usuario
            </label>
            <input
              id="login-username"
              className="input"
              autoComplete="username"
              value={username}
              onChange={(event) => setUsername(event.target.value)}
              required
              autoFocus
            />
          </div>
          <div className="field">
            <label className="field-label" htmlFor="login-password">
              Contraseña
            </label>
            <input
              id="login-password"
              className="input"
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              required
            />
          </div>

          {formError && <p className="error inline-error">{formError}</p>}

          <button
            type="submit"
            className="btn btn-primary auth-submit"
            disabled={loading || enabled === null}
          >
            {loading ? (
              <>
                <span className="spinner" /> Entrando…
              </>
            ) : (
              <>
                <ShieldCheck /> Entrar
              </>
            )}
          </button>
        </form>

        {enabled === null && <p className="hint auth-loading">Comprobando autenticación…</p>}
      </section>
    </div>
  );
}
