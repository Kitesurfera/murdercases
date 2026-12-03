// Cómo poner la partida en la tele: portátil por HDMI, navegador de la Smart TV, AirPlay y Chromecast.
// Lo enseñan la propia tele (botón «Cómo ponerla en la tele») y la sala de espera del móvil.
import { useT } from '../i18n';

const METHODS = [
  { id: 'hdmi', icon: '💻' },
  { id: 'smart', icon: '📺' },
  { id: 'airplay', icon: '🍎' },
  { id: 'cast', icon: '📡' },
] as const;

export function TvHelp({ code, big }: { code?: string; big?: boolean }) {
  const { s, f } = useT();
  const host = location.host;
  const url = code ? `${host}/tv/${code}` : `${host}/tv`;
  const vars = { url, short: `${host}/tv`, code: code ?? '····' };
  return (
    <div className={`tv-help ${big ? 'big' : ''}`} data-tv-help>
      <p className="tv-help-intro">{s.tvHelp.intro}</p>
      <div className="tv-help-grid">
        {METHODS.map((m) => {
          const t = s.tvHelp[m.id];
          return (
            <section key={m.id} className="tv-help-card" data-method={m.id}>
              <h3>
                <span aria-hidden>{m.icon}</span> {t.title}
              </h3>
              <ol>
                {t.steps.map((step, i) => (
                  <li key={i}>{f(step, vars)}</li>
                ))}
              </ol>
            </section>
          );
        })}
      </div>
    </div>
  );
}
