// Pantalla de acceso: registro o inicio de sesión antes de jugar (o jugar sin cuenta).
import { useState } from 'react';
import { LANGS } from '../game/types';
import { useT } from '../i18n';
import { LANG_NAMES } from '../i18n/strings';
import { login, playAsGuest, register, useServerHealth } from '../lib/account';
import { local } from '../lib/storage';
import { Siren, Tape } from '../ui/Art';
import { feedback } from '../ui/Kit';
import { ensureCaseLang } from '../lib/caseDicts';
import { navigate } from '../lib/router';
import { isPhone, setTvDevice } from '../lib/tvDevice';

export function Auth() {
  const { s, lang } = useT();
  const health = useServerHealth();
  const [mode, setMode] = useState<'login' | 'register'>('register');
  const [user, setUser] = useState(local.get().profile.name);
  const [password, setPassword] = useState('');
  const [password2, setPassword2] = useState('');
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const noDb = health?.hosted && !health.persistent;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (mode === 'register' && password !== password2) {
      setError('mismatch');
      feedback('error');
      return;
    }
    setBusy(true);
    const r = await (mode === 'login' ? login(user, password) : register(user, password));
    setBusy(false);
    if (r.ok) feedback('success', [30, 40, 60]);
    else {
      setError(r.error ?? 'server');
      feedback('error', [120, 60, 120]);
    }
  };

  return (
    <div className="app auth">
      <header className="hero">
        <Siren />
        <h1 className="brand">{s.brand}</h1>
        <p className="tagline">{s.tagline}</p>
        <Tape text={s.brand.toUpperCase()} tilt={-2} />
      </header>
      <main className="page auth-page">
        {noDb && <p className="notice bad">⚠️ {s.auth.noDb}</p>}
        <form className="auth-card paper" onSubmit={submit}>
          <div className="auth-stamp" aria-hidden>{mode === 'login' ? 'ID' : 'NEW'}</div>
          <h2>{s.auth.title}</h2>
          <p className="small">{s.auth.intro}</p>
          <div className="seg auth-seg" role="tablist">
            {(['register', 'login'] as const).map((m) => (
              <button
                key={m}
                type="button"
                role="tab"
                aria-selected={mode === m}
                className={mode === m ? 'active' : ''}
                data-act={`mode-${m}`}
                onClick={() => {
                  setMode(m);
                  setError(null);
                }}
              >
                {m === 'login' ? s.auth.login : s.auth.register}
              </button>
            ))}
          </div>
          <label>
            {s.auth.user}
            <input name="username" autoComplete="username" autoCapitalize="words" value={user} maxLength={24} onChange={(e) => setUser(e.target.value)} required />
          </label>
          <label>
            {s.auth.password}
            <span className="pw">
              <input
                name="password"
                type={show ? 'text' : 'password'}
                autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
              <button type="button" className="pw-toggle" onClick={() => setShow((x) => !x)}>
                {show ? s.auth.hide : s.auth.show}
              </button>
            </span>
          </label>
          {mode === 'register' && (
            <label>
              {s.auth.password2}
              <input name="password2" type={show ? 'text' : 'password'} autoComplete="new-password" value={password2} onChange={(e) => setPassword2(e.target.value)} required />
            </label>
          )}
          {error && (
            <p className="auth-error" role="alert">
              {s.auth.errors[error] ?? s.auth.errors.server}
            </p>
          )}
          <button className="btn btn-primary btn-block" data-act="auth-submit" disabled={busy || !user.trim() || !password}>
            {busy ? '…' : mode === 'login' ? `🔑 ${s.auth.login}` : `🪪 ${s.auth.register}`}
          </button>
        </form>
        <button className="btn btn-ghost btn-block auth-guest" data-act="guest" onClick={playAsGuest}>
          {s.auth.guest}
        </button>
        <p className="muted small center">{s.auth.guestNote}</p>
        {!isPhone() && (
          <div className="auth-tv">
            <button
              className="btn btn-ghost btn-block"
              data-act="as-tv"
              onClick={() => {
                // Esta pantalla hace de tablón: sin cuenta, y la próxima vez entra directa.
                setTvDevice(true);
                const code = location.pathname.match(/^\/(?:join|room)\/([A-Za-z]{4})/)?.[1];
                navigate(code ? `/tv/${code.toUpperCase()}` : '/tv', true);
              }}
            >
              {s.auth.asTv}
            </button>
            <p className="muted small center">{s.auth.asTvHint}</p>
          </div>
        )}
        <div className="chips center auth-langs">
          {LANGS.map((l) => (
            <button key={l} className={`chip ${lang === l ? 'active' : ''}`} onClick={() => ensureCaseLang(l).then(() => local.setProfile({ lang: l }))}>
              {LANG_NAMES[l]}
            </button>
          ))}
        </div>
      </main>
    </div>
  );
}
