import { render } from 'preact';
import { useEffect, useState } from 'preact/hooks';
import '@fontsource/ibm-plex-sans-hebrew/hebrew-400.css';
import '@fontsource/ibm-plex-sans-hebrew/hebrew-500.css';
import '@fontsource/ibm-plex-sans-hebrew/hebrew-600.css';
import './latin.css';
import './style.css';
import { backend } from '#backend';
import { ApiError } from './backend.ts';
import { openTicker, useRoute } from './route.ts';
import { app, start, useStore, watch } from './store.ts';
import { errorText, Overlays } from './ui/bits.tsx';
import { Home } from './ui/Home.tsx';
import { Prefs } from './ui/Prefs.tsx';
import { Space } from './ui/Space.tsx';
import { Stock } from './ui/Stock.tsx';
import { World } from './ui/World.tsx';

function Login() {
  const [err, setErr] = useState(''), [busy, setBusy] = useState(false);
  return (
    <main class="login"><form onSubmit={async (e) => {
      e.preventDefault();
      setBusy(true); setErr('');
      try { await backend.login((e.currentTarget.elements.namedItem('password') as HTMLInputElement).value); await start(); }
      catch (x) { setErr(errorText(x instanceof ApiError ? x.code : null)); }
      setBusy(false);
    }}>
      <h1>המניות שלי</h1>
      <input type="text" name="username" autocomplete="username" value="me" hidden readOnly />
      <label class="field">סיסמה<input id="password" name="password" type="password" dir="ltr" autocomplete="current-password" required autofocus /></label>
      {err && <p class="warn" role="alert">{err}</p>}
      <button class="btn main" disabled={busy}>{busy ? 'נכנס' : 'כניסה'}</button>
    </form></main>
  );
}

function App() {
  useStore();
  const r = useRoute();
  useEffect(() => { start(); watch(openTicker); }, []);
  return (
    <>
      <Space />
      {app.phase === 'login' ? <Login />
        : app.phase === 'offline' ? <main class="login"><div><h1>{app.why === 'no_store' ? 'צריך להיכנס לחשבון' : 'אין חיבור'}</h1><p class="soft">{app.why === 'no_store' ? 'המניות שלך נשמרות בחשבון Claude שלך. כדאי לפתוח את העמוד מתוך האפליקציה או מ-claude.ai כשהחשבון מחובר.' : 'לא הצלחתי להגיע לנתונים שלך. מה שכתבת ועוד לא נשלח שמור במכשיר הזה.'}</p><button class="btn main" onClick={start}>לנסות שוב</button></div></main>
        : app.phase === 'loading' ? <main class="login"><p class="soft">טוען את המניות</p></main>
        : r.startsWith('s-') ? <Stock key={r} ticker={r.slice(2)} /> : r === 'prefs' ? <Prefs /> : r === 'world' && backend.world ? <World /> : <Home />}
      <Overlays />
    </>
  );
}
render(<App />, document.getElementById('app')!);
