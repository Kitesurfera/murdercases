import { useEffect } from 'react';
import { match, usePath } from './lib/router';
import { useLocal } from './lib/storage';
import { STRINGS } from './i18n/strings';
import { Home } from './screens/Home';
import { Room } from './screens/Room';
import { Tv } from './screens/Tv';

export function App() {
  const path = usePath();
  const { profile } = useLocal();

  useEffect(() => {
    document.documentElement.lang = profile.lang;
    document.title = STRINGS[profile.lang].brand;
  }, [profile.lang]);

  let m: Record<string, string> | null;
  if ((m = match(path, '/join/:code')) || (m = match(path, '/room/:code'))) return <Room code={m.code.toUpperCase()} />;
  if ((m = match(path, '/tv/:code'))) return <Tv code={m.code.toUpperCase()} />;
  return <Home />;
}
