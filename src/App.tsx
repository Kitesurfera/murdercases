import { lazy, Suspense, useEffect } from 'react';
import { match, usePath } from './lib/router';
import { useSession } from './lib/account';
import { useLocal } from './lib/storage';
import { STRINGS } from './i18n/strings';
import { Auth } from './screens/Auth';
import { Home } from './screens/Home';
import { Room, Shell } from './screens/Room';
import { ScreenGate } from './ui/ScreenChoice';
import { Tv, TvEnter } from './screens/Tv';
import { CardSheet } from './screens/CardSheet';
import { NotesFab } from './ui/Notes';
import { useCaseDicts } from './lib/caseDicts';

const Gallery = import.meta.env.DEV ? lazy(() => import('./dev/Gallery')) : null;

export function App() {
  const { profile } = useLocal();
  // Al llegar traducciones de casos (cambio de idioma), se vuelve a montar todo con los textos nuevos.
  const dicts = useCaseDicts(profile.lang);
  return <Routes key={dicts} />;
}

function Routes() {
  const path = usePath();
  const { profile } = useLocal();
  const session = useSession();

  useEffect(() => {
    document.documentElement.lang = profile.lang;
    document.title = STRINGS[profile.lang].brand;
  }, [profile.lang]);

  if (Gallery && path.split('?')[0] === '/dev/gallery')
    return (
      <Suspense>
        <Gallery />
      </Suspense>
    );
  let m: Record<string, string> | null;
  // La tele es una pantalla compartida: no pide cuenta.
  if ((m = match(path, '/tv/:code'))) return <Tv code={m.code.toUpperCase()} />;
  if (path.split('?')[0].replace(/\/$/, '') === '/tv') return <TvEnter />;
  // La hoja de tarjetas impresas tampoco: se puede abrir en la tele o en otro aparato.
  if (path.split('?')[0] === '/cards') return <CardSheet />;
  const roomCode = (match(path, '/join/:code') ?? match(path, '/room/:code'))?.code.toUpperCase();
  // Registro o inicio de sesión antes de nada (también al entrar por un QR: después sigue a la sala).
  const auth = !session.token && !session.guest;
  // Un iPad o una tableta que entra en una sala: ¿pantalla del tablón para todos o de jugador?
  if (roomCode)
    return (
      <ScreenGate key={roomCode} code={roomCode} shell={(c) => <Shell>{c}</Shell>}>
        {auth ? (
          <>
            <Auth />
            <NotesFab />
          </>
        ) : (
          <Room code={roomCode} />
        )}
      </ScreenGate>
    );
  if (auth)
    return (
      <>
        <Auth />
        <NotesFab />
      </>
    );
  return (
    <>
      <Home />
      <NotesFab />
    </>
  );
}
