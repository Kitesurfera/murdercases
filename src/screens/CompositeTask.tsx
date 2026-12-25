// Retrato robot (fase 28): el testigo describe cuatro rasgos (pelo, ojos, nariz y un detalle) y el interrogador arma el
// montaje. La cara se dibuja con el mismo motor que las fichas policiales (faceOf/Head), así que, bien armado, el retrato
// se parece a la ficha del culpable. En automático (Novato/Detective) la app apunta el rasgo que dijo el testigo; en
// manual (Inspector/Leyenda) hay que sacarlo de la declaración. El montaje se ve como un dibujo a lápiz sobre papel.
import { useId, useMemo } from 'react';
import { applyComposite } from '../game/composite';
import type { CompositeSlot, CompositeTask } from '../game/types';
import { useT } from '../i18n';
import { useDraft } from '../lib/draft';
import { HeadBack, Head } from '../ui/Head';
import { useSubmit } from './BallisticsTask';
import { feedback } from '../ui/Kit';

type Picks = Partial<Record<CompositeSlot, string>>;

/** Rasgos neutros mientras no se elige ninguno: el montaje arranca sin parecerse a nadie. */
const NEUTRAL: Record<CompositeSlot, string> = { hair: 'short', eyes: 'almond', nose: 'straight', extra: 'none' };

function answerPicks(task: CompositeTask): Picks {
  const p: Picks = {};
  task.slots.forEach((sl) => (p[sl.key] = sl.answer));
  return p;
}

/** Trozo de la cara que enseña cada tira del juego de montaje. */
const CROP: Record<CompositeSlot, string> = { hair: '26 13 48 34', eyes: '33 41 34 11', nose: '41 45 18 17', extra: '31 39 38 34' };

/** Una tira del montaje: el rasgo solo, a lápiz. */
function Strip({ base, slot, value }: { base: CompositeTask['base']; slot: CompositeSlot; value: string }) {
  const uid = useId().replace(/[^a-zA-Z0-9-]/g, '');
  const face = useMemo(() => applyComposite(base, { ...NEUTRAL, [slot]: value }), [base, slot, value]);
  return (
    <svg viewBox={CROP[slot]} className={`cmp-strip ${slot}`} aria-hidden>
      <HeadBack f={face} />
      <Head f={face} uid={`st${uid}`} />
    </svg>
  );
}

export function CompositeKit({ task, solved, onSubmit }: { task: CompositeTask; solved: boolean; onSubmit: (a: string) => Promise<boolean> }) {
  const { s } = useT();
  const T = s.composite;
  const auto = task.calc === 'auto';
  const uid = useId().replace(/[^a-zA-Z0-9-]/g, '');

  // En automático y cuando ya está resuelta, el montaje arranca con los rasgos que dijo el testigo.
  const [picks, setPicks] = useDraft<Picks>('cpicks', solved || auto ? answerPicks(task) : {}, !solved);
  const { busy, shake, send } = useSubmit(onSubmit);

  const render = useMemo(() => {
    const keys = {} as Record<CompositeSlot, string>;
    task.slots.forEach((sl) => (keys[sl.key] = picks[sl.key] ?? NEUTRAL[sl.key]));
    return applyComposite(task.base, keys);
  }, [task.base, task.slots, picks]);

  const fid = `cmp${uid}`;
  // Número de la hoja: estable para cada tarea (solo decorativo).
  const ref = useMemo(() => {
    let h = 7;
    for (const ch of task.id + task.statement) h = (h * 31 + ch.charCodeAt(0)) % 9973;
    return String(h).padStart(4, '0');
  }, [task.id, task.statement]);
  const neckW = render.female ? 5.6 : 7.2;
  const face = (u: string) => (
    <g transform="translate(50 60) scale(1.3) translate(-50 -60)">
      <HeadBack f={render} />
      <path d={`M${50 - neckW} 58 C${50 - neckW} 66 ${50 - neckW - 0.6} 74 ${50 - neckW - 1.8} 82 L${50 + neckW + 1.8} 82 C${50 + neckW} 74 ${50 + neckW} 66 ${50 + neckW} 58 Z`} fill={render.skin} />
      <Head f={render} uid={u} />
    </g>
  );

  const ready = task.slots.every((sl) => picks[sl.key]);
  const code = task.slots.map((sl) => picks[sl.key] ?? '').join('|');
  const set = (key: CompositeSlot, v: string) => setPicks((p) => ({ ...p, [key]: v }));

  return (
    <div className={`bpa composite ${shake ? 'shake' : ''}`}>
      <p className="lock-prompt">{task.prompt}</p>
      <blockquote className="cmp-witness">🗣️ {task.statement}</blockquote>

      <div className="cmp-top">
      <div className="cmp-sketch" data-code={solved ? task.answer : code}>
        <svg viewBox="0 0 100 112" role="img" aria-label={T.sketch}>
          <defs>
            {/* Papel de dibujo con grano */}
            <filter id={`${fid}-paper`} x="0" y="0" width="100%" height="100%">
              <feTurbulence type="fractalNoise" baseFrequency="1.1" numOctaves="3" seed={9} result="n" />
              <feColorMatrix in="n" type="matrix" values="0 0 0 0 0.35  0 0 0 0 0.32  0 0 0 0 0.26  0.36 0 0 0 -0.13" />
            </filter>
            {/* Grafito: la cara en grises, más clara y contrastada, con el trazo algo tembloroso y el grano del papel
                asomando entre el lápiz */}
            <filter id={`${fid}-graphite`} x="-5%" y="-5%" width="110%" height="110%" colorInterpolationFilters="sRGB">
              <feColorMatrix type="saturate" values="0" result="g" />
              <feComponentTransfer in="g" result="lift">
                <feFuncR type="gamma" amplitude="1" exponent="0.55" offset="0" />
                <feFuncG type="gamma" amplitude="1" exponent="0.55" offset="0" />
                <feFuncB type="gamma" amplitude="1" exponent="0.58" offset="0" />
              </feComponentTransfer>
              <feComponentTransfer in="lift" result="c">
                <feFuncR type="linear" slope="1.15" intercept="-0.06" />
                <feFuncG type="linear" slope="1.15" intercept="-0.06" />
                <feFuncB type="linear" slope="1.12" intercept="-0.06" />
              </feComponentTransfer>
              <feTurbulence type="fractalNoise" baseFrequency="1.6" numOctaves="2" seed={3} result="n" />
              <feDisplacementMap in="c" in2="n" scale="0.8" xChannelSelector="R" yChannelSelector="G" result="d" />
              <feColorMatrix in="n" type="matrix" values="0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  0 0 0 -1.1 1.3" result="speck" />
              <feComposite in="d" in2="speck" operator="in" />
            </filter>
            {/* Sombreado a lápiz: rayas en diagonal donde la cara es oscura */}
            <pattern id={`${fid}-hatch`} width="1.5" height="1.5" patternUnits="userSpaceOnUse" patternTransform="rotate(-38)">
              <line x1={0} y1={0} x2={0} y2={1.5} stroke="#2a2724" strokeWidth={0.32} />
            </pattern>
            <filter id={`${fid}-inv`} colorInterpolationFilters="sRGB">
              <feColorMatrix type="matrix" values="-0.3 -0.59 -0.11 0 1  -0.3 -0.59 -0.11 0 1  -0.3 -0.59 -0.11 0 1  0 0 0 1 0" />
              <feComponentTransfer>
                <feFuncR type="linear" slope="2.4" intercept="-1.1" />
                <feFuncG type="linear" slope="2.4" intercept="-1.1" />
                <feFuncB type="linear" slope="2.4" intercept="-1.1" />
              </feComponentTransfer>
            </filter>
            {/* El dibujo se desvanece en el cuello, como en los retratos a mano */}
            <linearGradient id={`${fid}-fadeg`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0.6" stopColor="#fff" />
              <stop offset="0.8" stopColor="#000" />
            </linearGradient>
            <mask id={`${fid}-fade`} maskUnits="userSpaceOnUse" x={0} y={0} width={100} height={112}>
              <rect x={0} y={0} width={100} height={112} fill={`url(#${fid}-fadeg)`} />
            </mask>
            <mask id={`${fid}-shade`}>
              <g filter={`url(#${fid}-inv)`}>{face(`cmp-${uid}-m`)}</g>
            </mask>
          </defs>
          <rect className="cmp-paper" x={0} y={0} width={100} height={112} />
          <rect x={0} y={0} width={100} height={112} filter={`url(#${fid}-paper)`} />
          <g mask={`url(#${fid}-fade)`}>
            <g filter={`url(#${fid}-graphite)`}>{face(`cmp-${uid}`)}</g>
            <rect x={0} y={0} width={100} height={112} fill={`url(#${fid}-hatch)`} mask={`url(#${fid}-shade)`} opacity={0.5} />
          </g>
          {/* Marcas de registro de las tiras del montaje (pelo · ojos · nariz · boca), en los márgenes */}
          <g className="cmp-reg">
            {[35.3, 48.3, 59.4].map((y) => (
              <g key={y}>
                <line x1={2} x2={7} y1={y} y2={y} />
                <line x1={93} x2={98} y1={y} y2={y} />
              </g>
            ))}
          </g>
          <line x1={6} x2={94} y1={101} y2={101} className="cmp-rule" />
          <text x={94} y={107.5} className="cmp-ref">
            #{ref}
          </text>
        </svg>
      </div>
      </div>

      <p className="muted small">{T.help}</p>
      {task.slots.map((sl) => (
        <div key={sl.key} className="cmp-slot">
          <fieldset className="bpa-q" data-q={sl.key}>
            <legend>{sl.title}</legend>
            <div className={`cmp-strips ${sl.key}`}>
              {sl.options.map((o) => (
                <button key={o.id} type="button" className={picks[sl.key] === o.id ? 'on' : ''} aria-pressed={picks[sl.key] === o.id} disabled={solved} data-opt={o.id} onClick={() => (feedback('tap', 6), set(sl.key, o.id))}>
                  <Strip base={task.base} slot={sl.key} value={o.id} />
                  <span>{o.label}</span>
                </button>
              ))}
            </div>
          </fieldset>
          {auto && !solved && (
            <p className="cmp-saw" data-saw={sl.answer}>
              👁️ {T.saw}: {sl.options.find((o) => o.id === sl.answer)?.label}
            </p>
          )}
        </div>
      ))}

      {!solved && (
        <button className="btn btn-primary btn-block" data-act="check" disabled={busy || !ready} onClick={() => ready && send(code)}>
          ✍️ {s.bpa.submit}
        </button>
      )}
    </div>
  );
}
