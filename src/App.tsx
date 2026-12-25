import { lazy, Suspense, useEffect } from 'react';
import { match, navigate, usePath } from './lib/router';
import { useSession } from './lib/account';
import { useLocal } from './lib/storage';
import { useT } from './i18n';
import { Splash, SplashOff } from './ui/Splash';
import { screens } from './screens';
import { ScreenGate } from './ui/ScreenChoice';
import { isTvDevice } from './lib/tvDevice';
import { useCaseDicts } from './lib/caseDicts';
import { Catch, FaultHost } from './ui/Fault';

const { Auth, CardSheet, Home, NotesFab, Room, Shell, Tv, TvEnter } = screens;

const Night = import.meta.env.DEV ? lazy(() => import('./dev/Night')) : null;
const Gallery = import.meta.env.DEV ? lazy(() => import('./dev/Gallery')) : null;

export function App() {
  const { profile } = useLocal();
  // Al llegar traducciones de casos (cambio de idioma), se vuelve a montar todo con los textos nuevos.
  const dicts = useCaseDicts(profile.lang);
  return (
    <Suspense fallback={<Splash />}>
      <Catch>
        <Routes key={dicts} />
      </Catch>
      <SplashOff />
      <FaultHost />
    </Suspense>
  );
}

/** Cambia de dirección sin dejar la anterior en el historial. */
function Go({ to }: { to: string }) {
  useEffect(() => navigate(to, true), [to]);
  return null;
}

function Routes() {
  const path = usePath();
  const { profile } = useLocal();
  const { s } = useT();
  const session = useSession();

  useEffect(() => {
    document.documentElement.lang = profile.lang;
    document.title = s.brand;
  }, [profile.lang]);

  if (Night && path.split('?')[0] === '/dev/night')
    return (
      <Suspense fallback={null}>
        <Night />
      </Suspense>
    );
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
  // Una tele no inicia sesión: hace de tablón. La portada lleva a /tv y el enlace (o QR) de una sala, a su tablón.
  if (isTvDevice()) return <Go to={roomCode ? `/tv/${roomCode}` : '/tv'} />;
  // Registro o inicio de sesión antes de nada (también al entrar por un QR: después sigue a la sala).
  const auth = !session.token && !session.guest;
  // Un iPad o una tableta que entra en una sala: ¿pantalla del tablón para todos o de jugador?
  if (roomCode)
    return (
      <ScreenGate key={roomCode} code={roomCode} shell={(c) => <Shell>{c}</Shell>}>
        {auth ? <Auth /> : <Room code={roomCode} />}
      </ScreenGate>
    );
  // Al iniciar sesión todavía no hay nada que apuntar: sin botón de Notas.
  if (auth) return <Auth />;
  return (
    <>
      <Home />
      <NotesFab />
    </>
  );
}
