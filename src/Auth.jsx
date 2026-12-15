// The screens shown before someone is signed in: the login form (with "forgot
// password") and the choose-a-password screen for reset and invitation links.
// Moved out of App.jsx unchanged.

import React, { useEffect, useState } from 'react';
import { getSupabase } from './supabaseClient';
import { FONT_DISPLAY, FONT_BODY } from './theme';

const AUTH_INPUT_STYLE = { background: '#12192E', color: '#F5F1E8', border: '1px solid #2A3355' };

function AuthCard({ onSubmit, children }) {
  return (
    <div
      className="min-h-screen w-full flex items-center justify-center px-5"
      style={{ background: '#12192E', fontFamily: FONT_BODY }}
    >
      <form
        onSubmit={onSubmit}
        className="w-full rounded-xl p-6"
        style={{ maxWidth: 340, background: '#1B2440', border: '1px solid #2A3355' }}
      >
        <h1
          className="text-center mb-5"
          style={{ fontFamily: FONT_DISPLAY, color: '#F5F1E8', fontSize: '1.3rem' }}
        >
          речи <span style={{ color: '#C41E3A', fontStyle: 'italic' }}>&amp;</span> слова
        </h1>
        {children}
      </form>
    </div>
  );
}

// When a Google sign-in fails (the person pressed "Cancel", or Google or
// Supabase refused), Supabase sends the browser back to the site with the
// reason in the address — `error_description=...`, after `?` or `#`. Returns
// that reason, or null when the address has none.
export function readSignInError(location) {
  for (const part of [location.search, location.hash]) {
    const params = new URLSearchParams(part.replace(/^[?#]/, ''));
    const reason = params.get('error_description') || params.get('error');
    if (reason) return reason.replace(/\+/g, ' ');
  }
  return null;
}

// Google's "G" mark, drawn inline so the button needs no image file.
function GoogleMark() {
  return (
    <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true">
      <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
      <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
      <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
      <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
    </svg>
  );
}

// Real Supabase Auth accounts, not a shared password — see CLAUDE.md's auth
// notes. Two ways in: email + password (accounts Kira created in the Supabase
// dashboard, with "forgot password"), or a Google account. Signing in with
// Google for the first time creates the account on the spot, if new sign-ups
// are allowed in Supabase. Success doesn't need to notify a parent — App()'s
// onAuthStateChange listener picks up the new session on its own and
// re-renders past this gate.
export function LoginGate() {
  const [mode, setMode] = useState('login'); // 'login' | 'forgot'
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState(() => readSignInError(window.location));
  const [info, setInfo] = useState(null);
  const [checking, setChecking] = useState(false);

  // Once a failed Google sign-in's reason is on screen, drop it from the
  // address so a reload doesn't show it again.
  useEffect(() => {
    if (readSignInError(window.location)) {
      window.history.replaceState(null, '', window.location.pathname);
    }
  }, []);

  const switchMode = (next) => {
    setMode(next);
    setError(null);
    setInfo(null);
  };

  const submit = async (e) => {
    e.preventDefault();
    if (!email || (mode === 'login' && !password) || checking) return;
    setChecking(true);
    setError(null);
    setInfo(null);
    try {
      const supabase = await getSupabase();
      if (mode === 'login') {
        const { error: signInError } = await supabase.auth.signInWithPassword({ email, password });
        if (signInError) setError(signInError.message);
      } else {
        const { error: resetError } = await supabase.auth.resetPasswordForEmail(email, {
          redirectTo: window.location.origin,
        });
        // Same message whether or not the address has an account, so this
        // form can't be used to find out who is registered.
        if (resetError) setError(resetError.message);
        else setInfo('Провери пошту — ако налог постоји, послали смо везу за нову лозинку.');
      }
    } catch (err) {
      setError('Нема везе са сервером — покушај поново');
    } finally {
      // Always runs, even if the call itself throws unexpectedly — the button
      // must never stay stuck on "Пријављивање…" with no way out.
      setChecking(false);
    }
  };

  // Leaves the site for Google's sign-in page; Google sends the person back to
  // this same address (so it works on every domain the app runs on, as long
  // as each is listed in Supabase's Redirect URLs), and the Supabase client
  // picks the new session out of the address by itself.
  const signInWithGoogle = async () => {
    if (checking) return;
    setChecking(true);
    setError(null);
    setInfo(null);
    try {
      const supabase = await getSupabase();
      const { error: oauthError } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: { redirectTo: window.location.origin },
      });
      // On success the browser is already on its way to Google, so the
      // button stays in its "busy" state; only a failure brings it back.
      if (oauthError) {
        setError(oauthError.message);
        setChecking(false);
      }
    } catch (err) {
      setError('Нема везе са сервером — покушај поново');
      setChecking(false);
    }
  };

  const linkStyle = { color: '#8892AE', background: 'none', border: 'none', cursor: 'pointer' };

  return (
    <AuthCard onSubmit={submit}>
      <input
        type="email"
        autoFocus
        value={email}
        onChange={(e) => {
          setEmail(e.target.value);
          setError(null);
        }}
        placeholder="имејл"
        autoComplete="username"
        className="w-full rounded-lg px-3 py-2.5 mb-2.5 outline-none"
        style={AUTH_INPUT_STYLE}
      />
      {mode === 'login' && (
        <input
          type="password"
          value={password}
          onChange={(e) => {
            setPassword(e.target.value);
            setError(null);
          }}
          placeholder="лозинка"
          autoComplete="current-password"
          className="w-full rounded-lg px-3 py-2.5 mb-3 outline-none"
          style={AUTH_INPUT_STYLE}
        />
      )}
      {error && (
        <div className="text-sm text-center mb-3" style={{ color: '#E8A0A8' }}>
          {error}
        </div>
      )}
      {info && (
        <div className="text-sm text-center mb-3" style={{ color: '#D4A54A' }}>
          {info}
        </div>
      )}
      <button
        type="submit"
        disabled={checking}
        className="w-full rounded-lg py-2.5 font-medium"
        style={{ background: '#C41E3A', color: '#F5F1E8', opacity: checking ? 0.7 : 1 }}
      >
        {mode === 'login'
          ? checking ? 'Пријављивање…' : 'Улаз'
          : checking ? 'Шаљем…' : 'Пошаљи везу'}
      </button>
      {mode === 'login' && (
        <>
          <div className="text-center my-3 text-xs" style={{ color: '#8892AE' }}>
            или
          </div>
          <button
            type="button"
            onClick={signInWithGoogle}
            disabled={checking}
            className="w-full rounded-lg py-2.5 font-medium flex items-center justify-center gap-2"
            style={{ background: '#F5F1E8', color: '#12192E', opacity: checking ? 0.7 : 1 }}
          >
            <GoogleMark />
            Настави са Google налогом
          </button>
        </>
      )}
      <div className="text-center mt-4 text-sm">
        {mode === 'login' ? (
          <button type="button" onClick={() => switchMode('forgot')} style={linkStyle}>
            Заборављена лозинка?
          </button>
        ) : (
          <button type="button" onClick={() => switchMode('login')} style={linkStyle}>
            ← Назад
          </button>
        )}
      </div>
    </AuthCard>
  );
}

// Shown after someone follows the link from a password-reset or invitation
// email: Supabase signs them in with a temporary session and App() flags it,
// and this form sets the password on that session. An invited account has no
// password at all until this is submitted.
export function NewPasswordGate({ onDone, invite = false }) {
  const [password, setPassword] = useState('');
  const [again, setAgain] = useState('');
  const [error, setError] = useState(null);
  const [saving, setSaving] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    if (saving) return;
    if (password.length < 6) return setError('Лозинка мора имати бар 6 знакова');
    if (password !== again) return setError('Лозинке се не поклапају');
    setSaving(true);
    setError(null);
    try {
      const supabase = await getSupabase();
      const { error: updateError } = await supabase.auth.updateUser({ password });
      if (updateError) setError(updateError.message);
      else onDone();
    } catch (err) {
      setError('Нема везе са сервером — покушај поново');
    } finally {
      setSaving(false);
    }
  };

  return (
    <AuthCard onSubmit={submit}>
      <div className="text-center mb-4 text-sm" style={{ color: '#8892AE' }}>
        {invite ? 'Добродошли! Изабери лозинку за свој налог' : 'Изабери нову лозинку'}
      </div>
      <input
        type="password"
        autoFocus
        value={password}
        onChange={(e) => {
          setPassword(e.target.value);
          setError(null);
        }}
        placeholder={invite ? 'лозинка' : 'нова лозинка'}
        autoComplete="new-password"
        className="w-full rounded-lg px-3 py-2.5 mb-2.5 outline-none"
        style={AUTH_INPUT_STYLE}
      />
      <input
        type="password"
        value={again}
        onChange={(e) => {
          setAgain(e.target.value);
          setError(null);
        }}
        placeholder="понови лозинку"
        autoComplete="new-password"
        className="w-full rounded-lg px-3 py-2.5 mb-3 outline-none"
        style={AUTH_INPUT_STYLE}
      />
      {error && (
        <div className="text-sm text-center mb-3" style={{ color: '#E8A0A8' }}>
          {error}
        </div>
      )}
      <button
        type="submit"
        disabled={saving}
        className="w-full rounded-lg py-2.5 font-medium"
        style={{ background: '#C41E3A', color: '#F5F1E8', opacity: saving ? 0.7 : 1 }}
      >
        {saving ? 'Чувам…' : 'Сачувај'}
      </button>
    </AuthCard>
  );
}
