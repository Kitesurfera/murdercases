// Marcas de herramienta (fases 34 y 72), sin calibre ni medidas:
//  1. La punta: se coge una herramienta requisada y se empuja dentro de la marca que quedó en la madera. O no cabe, o
//     baila, o encaja.
//  2. El plomo: se arrastra la herramienta por una plancha de plomo, justo debajo de la marca. Las mellas del filo van
//     dejando rayas.
//  3. Las rayas: con la buena, todas las de la marca siguen en el plomo. En automático la app las pinta en verde o en
//     rojo; en manual se comprueban pasando un hilo por encima.
import { useId, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { markTool, nickMatch, NICK_TOL } from '../game/toolmark';
import { TOOLMARK_TEXT } from '../game/toolmarkText';
import type { ToolKind, ToolRef, ToolmarkSpec, ToolmarkTask } from '../game/types';
import { useT } from '../i18n';
import { TOOLX } from '../i18n/toolx';
import { useDraft } from '../lib/draft';
import { svgPoint } from '../lib/svgPoint';
import { feedback } from '../ui/Kit';
import { useSubmit } from './BallisticsTask';

const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

const W = 320;
const H = 250;
const CX = W / 2;
/** Unidades del dibujo por milímetro. */
const SC = 12;
/** La marca en la madera: fondo y boca. */
const TOP = 58;
const MOUTH = 116;
/** Donde se junta la marca con la plancha de plomo. */
const SEAM = 104;

type Fit = 'wide' | 'loose' | 'fits';

export function ToolLab({ task, solved, onSubmit }: { task: ToolmarkTask; solved: boolean; onSubmit: (a: string) => Promise<boolean> }) {
  const { f, lang } = useT();
  const X = TOOLX[lang];
  const N = TOOLMARK_TEXT[lang];
  const d = task.toolmark;
  const auto = d.calc === 'auto' || solved;
  const mark = markTool(d);
  const [id, setId] = useDraft<string>('ttool', solved ? d.match : '', !solved);
  const [tried, setTried] = useDraft<Record<string, Fit>>('ttried', solved ? { [d.match]: 'fits' } : {}, !solved);
  const [made, setMade] = useDraft<string[]>('tmade', solved ? [d.match] : [], !solved);
  const [now, setNow] = useState<Fit | null>(null);
  const { busy, shake, send } = useSubmit(onSubmit);
  const root = useRef<HTMLDivElement>(null);
  /** En pantallas bajas, al elegir una ficha la madera puede quedar fuera de la vista. */
  const reveal = () =>
    requestAnimationFrame(() => {
      const v = root.current?.querySelector('.tmk-view');
      const b = v?.getBoundingClientRect();
      if (b && (b.top < 60 || b.bottom > window.innerHeight)) v!.scrollIntoView({ block: 'center' });
    });
  const tool = d.tools.find((t) => t.id === id) ?? null;
  const fit = tool ? tried[tool.id] : undefined;
  const isMade = !!tool && made.includes(tool.id);
  // En automático, la que baila queda descartada; en manual hay que darse cuenta.
  const onLead = !!tool && (fit === 'fits' || (fit === 'loose' && !auto));
  const m = tool ? nickMatch(d, tool.id) : { hit: 0, total: 0 };
  const all = m.hit === m.total;
  const out = (t: ToolRef) => tried[t.id] === 'wide' || (auto && tried[t.id] === 'loose') || (auto && made.includes(t.id) && nickMatch(d, t.id).hit < nickMatch(d, t.id).total);

  const entered = (t: ToolRef, v: Fit) => {
    setNow(v);
    feedback(v === 'fits' ? 'success' : v === 'loose' ? 'tap' : 'error', v === 'wide' ? [40, 30, 40] : 18);
    setTimeout(() => {
      setNow(null);
      setTried((x) => ({ ...x, [t.id]: v }));
    }, 850);
  };
  const shown = now ?? (fit === 'wide' || (fit === 'loose' && auto) ? fit : null);
  const verdict = shown ? (shown === 'wide' ? X.wide : auto ? (shown === 'loose' ? X.loose : X.fits) : X.enters) : null;

  return (
    <div ref={root} className={`bpa toolm ${shake ? 'shake' : ''}`} data-tool={id} data-fit={fit ?? ''} data-made={isMade ? 1 : 0}>
      <p className="lock-prompt">{task.prompt}</p>
      {!solved && <p className="fbx-do">{!tool ? X.choose : !onLead ? (fit ? X.choose : X.push) : !isMade ? X.scrape : auto ? '\u00a0' : X.thread}</p>}

      {onLead && tool ? (
        <Lines key={`l${tool.id}`} mark={mark} tool={tool} place={d.place} made={isMade} auto={auto} labels={[X.mark, X.lead]} hint={X.scrape} onMade={() => (feedback('stamp', 16), setMade((x) => (x.includes(tool.id) ? x : [...x, tool.id])))} />
      ) : (
        <Jamb key={`j${id}`} mark={mark} tool={tool} place={d.place} fit={fit} rattle={auto} label={X.push} onEnter={(v) => tool && entered(tool, v)} />
      )}
      <p className={`fbx-saw ${(isMade && auto && all) || shown === 'fits' || (shown === 'loose' && !auto) ? 'ok' : ''}`} role="status" data-hit={isMade ? m.hit : undefined} data-total={isMade ? m.total : undefined}>
        {onLead ? (isMade && auto ? (all ? X.all : f(X.hits, m)) : '\u00a0') : (verdict ?? '\u00a0')}
      </p>

      <div className="tmk-rack">
        {d.tools.map((t) => (
          <button
            key={t.id}
            type="button"
            data-card={t.id}
            data-out={out(t) ? 1 : 0}
            aria-pressed={t.id === id}
            disabled={solved || !!now}
            onClick={() => {
              setId(t.id);
              if (tried[t.id] === 'wide' || (auto && tried[t.id] === 'loose')) setTried(({ [t.id]: _, ...rest }) => rest);
              feedback('tap', 8);
              reveal();
            }}
          >
            <ToolPhoto t={t} />
            <b>{N.tools[t.tool]}</b>
            <span>{task.options.find((o) => o.id === t.id)?.label ?? t.id}</span>
          </button>
        ))}
      </div>

      {!solved && (
        <button className="btn btn-primary btn-block" data-act="tool-pick" data-pick={tool?.id ?? ''} disabled={busy || !isMade} onClick={() => tool && send(tool.id)}>
          🪛 {X.submit}
        </button>
      )}
    </div>
  );
}

// ================================================================ 1. La marca en la madera

function Jamb({ mark, tool, place, fit, rattle, label, onEnter }: { mark: ToolRef; tool: ToolRef | null; place: ToolmarkSpec['place']; fit?: Fit; rattle: boolean; label: string; onEnter: (v: Fit) => void }) {
  const svg = useRef<SVGSVGElement>(null);
  const [tip, setTip] = useState(fit === 'wide' ? MOUTH + 1 : fit ? TOP + 4 : 176);
  const live = useRef(tip);
  const drag = useRef<number | null>(null);
  const done = useRef(!!fit);
  const [state, setState] = useState<Fit | null>(fit ?? null);
  const wide = !!tool && tool.width > mark.width;
  const go = (y: number) => {
    live.current = clamp(y, wide ? MOUTH + 1 : TOP + 4, 210);
    setTip(live.current);
    if (done.current || !tool) return;
    const at = live.current;
    if (wide ? at <= MOUTH + 1 : at <= TOP + 12) {
      done.current = true;
      drag.current = null;
      live.current = wide ? MOUTH + 1 : TOP + 4;
      setTip(live.current);
      const v: Fit = wide ? 'wide' : tool.width < mark.width ? 'loose' : 'fits';
      setState(v);
      onEnter(v);
    }
  };
  return (
    <svg
      ref={svg}
      className={`fbx-scope tmk-view ${tool ? '' : 'still'}`}
      viewBox={`0 0 ${W} ${H}`}
      role={tool ? 'slider' : 'img'}
      tabIndex={tool ? 0 : undefined}
      aria-label={label}
      aria-valuemin={tool ? 0 : undefined}
      aria-valuemax={tool ? 100 : undefined}
      aria-valuenow={tool ? Math.round(((210 - tip) / (210 - TOP)) * 100) : undefined}
      data-view="jamb"
      data-tip={Math.round(tip)}
      onPointerDown={(e) => {
        if (!tool || done.current) return;
        e.preventDefault();
        e.currentTarget.setPointerCapture(e.pointerId);
        drag.current = svgPoint(svg.current!, e).y - live.current;
      }}
      onPointerMove={(e) => drag.current !== null && go(svgPoint(svg.current!, e).y - drag.current)}
      onPointerUp={() => (drag.current = null)}
      onPointerCancel={() => (drag.current = null)}
      onKeyDown={(e: KeyboardEvent) => {
        if (e.key !== 'ArrowUp' && e.key !== 'ArrowDown') return;
        e.preventDefault();
        go(live.current + (e.key === 'ArrowUp' ? -18 : 18));
      }}
    >
      <Wood place={place}>
        <Fitting place={place} />
        <Dent tool={mark} place={place} />
        {tool && (
          <g className={state === 'wide' ? 'tmk-stuck' : state === 'loose' && rattle ? 'tmk-rattle' : ''}>
            <g transform={`translate(${CX} ${tip})`}>
              <Blade t={tool} />
            </g>
          </g>
        )}
      </Wood>
      {tool && !state && tip > 150 && (
        <g className="fbx-way tmk-up" transform={`translate(${CX} ${MOUTH + 26})`}>
          <path d="M0 14 V-8 M-8 0 L0 -9 L8 0" />
        </g>
      )}
    </svg>
  );
}

// ================================================================ 2 y 3. El plomo y las rayas

function Lines({ mark, tool, place, made, auto, labels, hint, onMade }: { mark: ToolRef; tool: ToolRef; place: ToolmarkSpec['place']; made: boolean; auto: boolean; labels: [string, string]; hint: string; onMade: () => void }) {
  const svg = useRef<SVGSVGElement>(null);
  const END = H - 14;
  const [tip, setTip] = useState(made ? END : SEAM + 12);
  const [thread, setThread] = useState(CX);
  const live = useRef(tip);
  const drag = useRef<number | null>(null);
  const done = useRef(made);
  const go = (y: number) => {
    // El plomo ya rayado no se borra: solo se puede seguir bajando
    live.current = clamp(y, live.current, END);
    setTip(live.current);
    if (!done.current && live.current >= END - 4) {
      done.current = true;
      drag.current = null;
      setTimeout(onMade, 250);
    }
  };
  const w = tool.width * SC;
  const mw = mark.width * SC;
  const same = tool.width === mark.width;
  return (
    <svg
      ref={svg}
      className="fbx-scope tmk-view"
      viewBox={`0 0 ${W} ${H}`}
      role="slider"
      tabIndex={0}
      aria-label={hint}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={made ? Math.round((thread / W) * 100) : Math.round(((tip - SEAM - 12) / (END - SEAM - 12)) * 100)}
      data-view={made ? 'compare' : 'lead'}
      onPointerDown={(e) => {
        e.preventDefault();
        e.currentTarget.setPointerCapture(e.pointerId);
        const p = svgPoint(svg.current!, e);
        if (made) return setThread(clamp(p.x, 6, W - 6)), void (drag.current = 0);
        drag.current = p.y - live.current;
      }}
      onPointerMove={(e) => {
        if (drag.current === null) return;
        const p = svgPoint(svg.current!, e);
        if (made) setThread(clamp(p.x, 6, W - 6));
        else go(p.y - drag.current);
      }}
      onPointerUp={() => (drag.current = null)}
      onPointerCancel={() => (drag.current = null)}
      onKeyDown={(e: KeyboardEvent) => {
        if (!e.key.startsWith('Arrow')) return;
        e.preventDefault();
        if (!made) return go(live.current + 30);
        setThread((x) => clamp(x + (e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -4 : 4), 6, W - 6));
      }}
    >
      <Wood place={place} h={SEAM}>
        <Print tool={mark} x={CX - mw / 2} y={-8} h={SEAM + 8} tone={place} />
      </Wood>
      <LeadPlate y={SEAM} h={H - SEAM} />
      <g data-test-w={tool.width}>
        <Print tool={tool} x={CX - w / 2} y={SEAM} h={tip - SEAM} tone="lead" />
      </g>
      <path d={`M0 ${SEAM} H${W}`} stroke="#0b0c0e" strokeWidth="3" />
      <path d={`M0 ${SEAM - 1.4} H${W}`} stroke="#fff" strokeWidth=".7" opacity=".5" />
      {!made && (
        <g transform={`translate(${CX} ${tip})`}>
          <Blade t={tool} />
        </g>
      )}
      {!made && tip < SEAM + 30 && (
        <g className="fbx-way tmk-up" transform={`translate(${CX} ${SEAM + 74})`}>
          <path d="M0 -14 V8 M-8 0 L0 9 L8 0" />
        </g>
      )}
      {made && auto && same && (
        <g className="tmk-guides">
          {mark.nicks.map((n) => {
            const x = CX - mw / 2 + (n / 100) * mw;
            const ok = tool.nicks.some((k) => Math.abs(k - n) <= NICK_TOL);
            return (
              <g key={n} data-ok={ok ? 1 : 0}>
                <path d={`M${x} 26 V${ok ? H - 26 : SEAM}`} />
                <circle cx={x} cy={ok ? H - 24 : SEAM} r="5.5" />
                {!ok && <path d={`M${x - 2.4} ${SEAM - 2.4} l4.8 4.8 m0 -4.8 l-4.8 4.8`} className="x" />}
              </g>
            );
          })}
        </g>
      )}
      {made && !auto && (
        <g className="tmk-thread" transform={`translate(${thread} 0)`}>
          <path d={`M0 0 V${H}`} />
          <circle cy={H - 16} r="10" />
          <path d={`M-4.5 ${H - 16} h9 M-4.5 ${H - 16} l3 -3 m-3 3 l3 3 M4.5 ${H - 16} l-3 -3 m3 3 l-3 3`} className="grip" />
        </g>
      )}
      <g className="fbx-cap tmk-cap">
        <text x="8" y="17">
          {labels[0]}
        </text>
        <text x="8" y={SEAM + 19}>
          {labels[1]}
        </text>
      </g>
    </svg>
  );
}

// ================================================================ Dibujos

const WOODS: Record<ToolmarkSpec['place'], { base: string; vein: string; raw: string; dent: [string, string] }> = {
  door: { base: '#a8743f', vein: '#7d5128', raw: '#e2bd86', dent: ['#5d3817', '#a67443'] },
  window: { base: '#d9ddd5', vein: '#bcc2b8', raw: '#d9b27a', dent: ['#7a5128', '#c4965b'] },
  drawer: { base: '#6d3420', vein: '#4a2012', raw: '#c08455', dent: ['#35160b', '#84492d'] },
};

function Wood({ place, h = H, children }: { place: ToolmarkSpec['place']; h?: number; children: ReactNode }) {
  const id = `wd${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  const c = WOODS[place];
  return (
    <>
      <defs>
        <clipPath id={id}>
          <rect width={W} height={h} />
        </clipPath>
        <radialGradient id={`${id}l`} cx="38%" cy="30%" r="85%">
          <stop offset="0" stopColor="#fff" stopOpacity=".26" />
          <stop offset=".5" stopColor="#fff" stopOpacity="0" />
          <stop offset="1" stopColor="#000" stopOpacity=".55" />
        </radialGradient>
      </defs>
      <g clipPath={`url(#${id})`}>
        <rect width={W} height={H} fill={c.base} />
        <g fill="none" stroke={c.vein}>
          {Array.from({ length: 34 }, (_, i) => {
            const x = -6 + i * 10 + ((i * 7) % 6);
            const k = 5 + ((i * 11) % 9);
            return <path key={i} d={`M${x} -4 C ${x + k} 60, ${x - k} 130, ${x + ((i * 5) % 7)} 254`} strokeWidth={0.6 + (i % 4) * 0.5} opacity={0.35 + (i % 3) * 0.18} />;
          })}
          {place !== 'window' && <path d="M52 150 c 14 -16 22 10 8 22 c -14 8 -20 -10 -8 -22 M50 141 c 22 -22 36 16 12 40" strokeWidth="1.6" opacity=".6" />}
        </g>
        <rect width={W} height={H} fill={`url(#${id}l)`} />
        {children}
      </g>
    </>
  );
}

/** La cerradura que se forzó, encima de la marca. */
function Fitting({ place }: { place: ToolmarkSpec['place'] }) {
  const screw = (x: number, y: number, a: number) => (
    <g transform={`translate(${x} ${y}) rotate(${a})`}>
      <circle r="5.4" fill="#8f6d25" stroke="#4d3a10" strokeWidth=".8" />
      <circle r="4" fill="#dcb65a" />
      <path d="M-3.8 0 H3.8" stroke="#4d3a10" strokeWidth="1.5" />
    </g>
  );
  if (place === 'drawer')
    return (
      <g>
        <ellipse cx={CX} cy="21" rx="21" ry="26" fill="#0006" transform="translate(2 3)" />
        <ellipse cx={CX} cy="21" rx="21" ry="26" fill="#c79a3e" stroke="#6b4e14" strokeWidth="1.4" />
        <ellipse cx={CX - 4} cy="13" rx="11" ry="13" fill="#fff" opacity=".22" />
        <path d={`M${CX} 12 a6 6 0 0 1 3.4 11 L${CX + 5} 36 H${CX - 5} L${CX - 3.4} 23 A6 6 0 0 1 ${CX} 12 Z`} fill="#140d04" />
      </g>
    );
  if (place === 'window')
    return (
      <g>
        <rect x={CX - 62} y="9" width="124" height="27" rx="5" fill="#0005" transform="translate(2 3)" />
        <rect x={CX - 62} y="9" width="124" height="27" rx="5" fill="#9aa3aa" stroke="#4c545a" strokeWidth="1.2" />
        <path d={`M${CX - 58} 14 H${CX + 58}`} stroke="#fff" strokeWidth="2.4" opacity=".5" />
        <path d={`M${CX - 14} 18 h28 v30 q-14 7 -28 0 Z`} fill="#7e878e" stroke="#3c4348" strokeWidth="1.2" transform={`rotate(-13 ${CX} 22)`} />
        {screw(CX - 48, 23, 30)}
        {screw(CX + 48, 23, -50)}
      </g>
    );
  return (
    <g>
      <rect x={CX - 84} y="-8" width="168" height="50" rx="5" fill="#0006" transform="translate(2 4)" />
      <rect x={CX - 84} y="-8" width="168" height="50" rx="5" fill="#c79a3e" stroke="#6b4e14" strokeWidth="1.4" />
      <path d={`M${CX - 80} 36 H${CX + 80}`} stroke="#fff" strokeWidth="2" opacity=".3" />
      <rect x={CX - 34} y="3" width="68" height="25" rx="2" fill="#110b04" stroke="#5f4511" strokeWidth="1.6" />
      <path d={`M${CX + 34} 26 l16 13 M${CX + 28} 28 l6 13`} stroke="#5f4511" strokeWidth="1.3" />
      {screw(CX - 60, 17, 20)}
      {screw(CX + 60, 17, 75)}
    </g>
  );
}

/** La huella de la punta en la madera, con la boca astillada. */
function Dent({ tool, place }: { tool: ToolRef; place: ToolmarkSpec['place'] }) {
  const c = WOODS[place];
  const w = tool.width * SC;
  const x = CX - w / 2;
  const n = 14;
  const torn = Array.from({ length: n + 1 }, (_, i) => `${(x - 10 + ((w + 20) * i) / n).toFixed(1)},${(MOUTH + (i % 2 ? 3 : 10 + ((i * 7) % 9))).toFixed(1)}`).join(' ');
  return (
    <g>
      <polygon points={`${x - 5},${MOUTH - 16} ${x - 2},${TOP - 4} ${x + w + 2},${TOP - 5} ${x + w + 6},${MOUTH - 14} ${x + w + 10},${MOUTH} ${torn.split(' ').reverse().join(' ')} ${x - 10},${MOUTH}`} fill={c.raw} stroke="#0005" strokeWidth=".9" />
      {[0.14, 0.4, 0.66, 0.9].map((k, i) => (
        <path key={k} d={`M${x + w * k} ${MOUTH + 2} l${i % 2 ? 5 : -4} ${16 + i * 4} l${i % 2 ? 2 : 5} ${-15 - i * 3} Z`} fill={c.raw} stroke="#0006" strokeWidth=".6" />
      ))}
      <Print tool={tool} x={x} y={TOP} h={MOUTH - TOP} tone={place} />
      <path d={`M${x} ${MOUTH} V${TOP} H${x + w} V${MOUTH}`} fill="none" stroke="#000" strokeOpacity=".6" strokeWidth="2.4" />
      <path d={`M${x + 2} ${TOP + 3} H${x + w - 2}`} stroke="#000" strokeOpacity=".4" strokeWidth="5" />
    </g>
  );
}

/** Lo que deja la punta: un surco con una raya por cada mella del filo. */
function Print({ tool, x, y, h, tone }: { tool: ToolRef; x: number; y: number; h: number; tone: ToolmarkSpec['place'] | 'lead' }) {
  const id = `pr${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  if (h <= 0) return null;
  const w = tool.width * SC;
  const [a, b] = tone === 'lead' ? ['#c9d0d6', '#e4e9ed'] : WOODS[tone].dent;
  const light = tone === 'lead' ? '#ffffff' : '#ffe9c4';
  return (
    <g>
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor={a} />
          <stop offset=".5" stopColor={b} />
          <stop offset="1" stopColor={a} />
        </linearGradient>
      </defs>
      <rect x={x} y={y} width={w} height={h} fill={`url(#${id})`} />
      {Array.from({ length: Math.round(w / 4) }, (_, i) => {
        const u = x + 2 + i * 4 + ((i * 13) % 5) * 0.35;
        return u < x + w - 1 ? <path key={i} d={`M${u} ${y} V${y + h}`} stroke={i % 2 ? '#000' : light} strokeWidth=".7" opacity={0.1 + ((i * 7) % 5) * 0.03} /> : null;
      })}
      {tool.nicks.map((k) => {
        const u = x + (k / 100) * w;
        return (
          <g key={k} data-nick={k}>
            <path d={`M${u} ${y} V${y + h}`} stroke="#000" strokeWidth="6.4" opacity=".5" />
            <path d={`M${u - 0.6} ${y} V${y + h}`} stroke={light} strokeWidth="3" />
          </g>
        );
      })}
      <path d={`M${x} ${y} V${y + h}`} stroke="#000" strokeWidth="1.8" opacity=".45" />
      <path d={`M${x + w} ${y} V${y + h}`} stroke={light} strokeWidth="1.4" opacity=".6" />
    </g>
  );
}

function LeadPlate({ y, h }: { y: number; h: number }) {
  return (
    <g>
      <rect x="0" y={y} width={W} height={h} fill="#7d868d" />
      {Array.from({ length: 36 }, (_, i) => (
        <path key={i} d={`M${(i * 53) % W} ${y + ((i * 37) % h)} l${7 + (i % 6) * 4} ${((i * 3) % 7) - 3}`} stroke={i % 2 ? '#969fa6' : '#69727a'} strokeWidth={0.6 + (i % 3) * 0.4} opacity=".7" />
      ))}
      <path d={`M0 ${y + 4} H${W}`} stroke="#fff" strokeWidth="3" opacity=".16" />
      <path d={`M0 ${y + h - 3} H${W}`} stroke="#000" strokeWidth="6" opacity=".22" />
    </g>
  );
}

/** La herramienta de frente, al mismo tamaño que la marca: el filo arriba (y = 0), con sus mellas. */
function Blade({ t }: { t: ToolRef }) {
  const id = `bl${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  const w = t.width * SC;
  const l = -w / 2;
  const edge = [...t.nicks]
    .sort((a, b) => a - b)
    .map((n) => {
      const x = l + (n / 100) * w;
      return `L${(x - 3).toFixed(1)} 0 L${(x - 0.8).toFixed(1)} 5 L${(x + 1).toFixed(1)} 4.4 L${(x + 3).toFixed(1)} 0`;
    })
    .join(' ');
  const steel = (
    <linearGradient id={id} x1="0" x2="1" y1="0" y2="0">
      <stop offset="0" stopColor="#5d666d" />
      <stop offset=".22" stopColor="#d5dce1" />
      <stop offset=".45" stopColor="#9aa4ab" />
      <stop offset=".75" stopColor="#c3cbd1" />
      <stop offset="1" stopColor="#4c545b" />
    </linearGradient>
  );
  if (t.tool === 'crowbar')
    return (
      <g>
        <defs>
          {steel}
          <linearGradient id={`${id}b`} x1="0" x2="1" y1="0" y2="0">
            <stop offset="0" stopColor="#101c33" />
            <stop offset=".25" stopColor="#3f6296" />
            <stop offset=".55" stopColor="#24406c" />
            <stop offset="1" stopColor="#0b1424" />
          </linearGradient>
        </defs>
        <path d={`M${l} 0 ${edge} L${-l} 0 L${-l * 0.92} 60 C ${-l * 0.8} 110, 34 120, 32 220 H-32 C -34 120, ${l * 0.8} 110, ${l * 0.92} 60 Z`} fill="#0006" transform="translate(4 4)" />
        <path d={`M${l} 0 ${edge} L${-l} 0 L${-l * 0.92} 60 C ${-l * 0.8} 110, 34 120, 32 220 H-32 C -34 120, ${l * 0.8} 110, ${l * 0.92} 60 Z`} fill={`url(#${id}b)`} stroke="#060b14" strokeWidth="1.2" />
        <path d={`M${l} 0 ${edge} L${-l} 0 L${-l * 0.965} 26 l-14 5 l-12 -7 l-20 8 l-17 -6 ${w > 200 ? 'l-22 7 l-19 -8' : ''} L${l * 0.965} 28 Z`} fill={`url(#${id})`} stroke="#3c444a" strokeWidth=".8" />
        <path d={`M${l * 0.5} 48 l22 34 M${-l * 0.42} 60 l-14 26 M${l * 0.12} 70 l8 40`} stroke="#9fb0c4" strokeWidth="1.3" opacity=".55" />
      </g>
    );
  if (t.tool === 'chisel')
    return (
      <g>
        <defs>
          {steel}
          <linearGradient id={`${id}h`} x1="0" x2="1" y1="0" y2="0">
            <stop offset="0" stopColor="#5b2f12" />
            <stop offset=".35" stopColor="#d08a4a" />
            <stop offset="1" stopColor="#4a240c" />
          </linearGradient>
        </defs>
        <path d={`M${l} 0 ${edge} L${-l} 0 V84 L20 104 V122 H-20 V104 L${l} 84 Z`} fill="#0006" transform="translate(4 4)" />
        <path d={`M${l} 0 ${edge} L${-l} 0 V84 L20 104 V122 H-20 V104 L${l} 84 Z`} fill={`url(#${id})`} stroke="#3c444a" strokeWidth="1" />
        <path d={`M${l + 1} 1 ${edge} L${-l - 1} 1 V28 H${l + 1} Z`} fill="#eef3f6" opacity=".62" />
        <path d={`M${l} 28 H${-l}`} stroke="#59636b" strokeWidth="1.2" />
        <path d={`M${l + 8} 36 V80`} stroke="#fff" strokeWidth="2" opacity=".5" />
        <rect x="-25" y="118" width="50" height="17" rx="3" fill="#b98b2e" stroke="#5f4511" />
        <path d="M-27 135 H27 C 38 160, 36 200, 34 230 H-34 C -36 200, -38 160, -27 135 Z" fill={`url(#${id}h)`} stroke="#3a1c08" />
      </g>
    );
  const s = Math.max(15, w * 0.24);
  return (
    <g>
      <defs>{steel}</defs>
      <path d={`M${l} 0 ${edge} L${-l} 0 L${-l * 0.97} 22 C ${-l * 0.9} 54, ${s} 60, ${s} 92 V230 H${-s} V92 C ${-s} 60, ${l * 0.9} 54, ${l * 0.97} 22 Z`} fill="#0006" transform="translate(4 4)" />
      <path d={`M${l} 0 ${edge} L${-l} 0 L${-l * 0.97} 22 C ${-l * 0.9} 54, ${s} 60, ${s} 92 V230 H${-s} V92 C ${-s} 60, ${l * 0.9} 54, ${l * 0.97} 22 Z`} fill={`url(#${id})`} stroke="#3c444a" strokeWidth="1" />
      <path d={`M${l + 3} 4 L${-l - 3} 4 L${-l * 0.9} 22 C ${-l * 0.5} 34, ${l * 0.5} 34, ${l * 0.9} 22 Z`} fill="#fff" opacity=".28" />
      <path d={`M${-s + 5} 98 V230`} stroke="#fff" strokeWidth="3" opacity=".4" />
    </g>
  );
}

/** La herramienta entera, tumbada, para su ficha. */
function ToolPhoto({ t }: { t: ToolRef }) {
  const k = t.width / 22;
  const kind: ToolKind = t.tool;
  const h = 6 + k * 13;
  return (
    <svg viewBox="0 0 140 44" aria-hidden="true">
      <g transform="translate(2 24)" stroke="#0007" strokeWidth=".9" strokeLinejoin="round">
        {kind === 'screwdriver' && (
          <>
            <path d="M0 -10 C 6 -13, 44 -13, 50 -9 L58 -6 V6 L50 9 C 44 13, 6 13, 0 10 Z" fill="#b3202e" />
            <path d="M5 -7 H50 M5 0 H54 M5 7 H50" stroke="#fff" strokeWidth="1.6" opacity=".35" />
            <path d={`M58 -3.4 H112 C 120 -3.4, 120 ${-h / 2}, 128 ${-h / 2} H135 V${h / 2} H128 C 120 ${h / 2}, 120 3.4, 112 3.4 H58 Z`} fill="#aeb7bd" />
            <path d="M60 -1.6 H114" stroke="#fff" strokeWidth="1.2" opacity=".8" />
          </>
        )}
        {kind === 'chisel' && (
          <>
            <path d="M0 -8 C 10 -13, 40 -11, 50 -7 V7 C 40 11, 10 13, 0 8 Z" fill="#c07a3c" />
            <path d="M6 -5 C 20 -8, 36 -7, 48 -4" stroke="#fff" strokeWidth="1.6" fill="none" opacity=".45" />
            <rect x="50" y="-6" width="9" height="12" fill="#c79a3e" />
            <path d={`M59 -4 L72 ${-h / 2} H135 V${h / 2} H72 L59 4 Z`} fill="#b4bdc3" />
            <path d={`M122 ${-h / 2} H135 V${h / 2} H122 Z`} fill="#eef3f6" />
          </>
        )}
        {kind === 'crowbar' && (
          <>
            <path d={`M3 -14 C 6 -21, 18 -20, 21 -12 C 22 -7, 24 -4, 30 -4 H104 C 114 -4, 116 ${-h / 2}, 124 ${-h / 2} H136 V${h / 2} H124 C 116 ${h / 2}, 114 4, 104 4 H28 C 16 4, 13 -2, 12 -10 C 11 -13, 8 -13, 8 -9 L4 -8 Z`} fill="#2f5187" />
            <path d="M30 -2 H108" stroke="#fff" strokeWidth="1.4" opacity=".4" />
            <path d={`M126 ${-h / 2} H136 V${h / 2} H126 Z`} fill="#c2cad0" />
          </>
        )}
      </g>
    </svg>
  );
}

/** Tira de la marca para otras pantallas (el giro en la tele): alineada por la izquierda en x = 26. */
export function Cast({ tool, y }: { tool: ToolRef; y: number }) {
  return (
    <g data-cast-w={tool.width}>
      <rect x="12" y={y} width={W - 24} height="56" rx="5" fill={WOODS.door.base} />
      {Array.from({ length: 15 }, (_, i) => (
        <path key={i} d={`M12 ${y + 4 + i * 3.6} q 80 ${(i % 3) - 1} 150 0 t 146 0`} stroke={WOODS.door.vein} strokeWidth=".7" fill="none" opacity=".5" />
      ))}
      <Print tool={tool} x={26} y={y + 6} h={44} tone="door" />
    </g>
  );
}

export function Lead({ tool, y }: { tool: ToolRef; y: number }) {
  return (
    <g data-test-w={tool.width}>
      <rect x="12" y={y} width={W - 24} height="56" rx="4" fill="#7d868d" />
      <Print tool={tool} x={26} y={y + 6} h={44} tone="lead" />
    </g>
  );
}
