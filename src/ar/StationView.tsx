// «Vuestra comisaría» en primera persona (fase 88): se anda por el despacho y se cogen los objetos de la vitrina (cada
// uno recuerda un caso), se mira la foto del equipo, los diplomas y las placas de las campañas.
import { useEffect, useRef, useState } from 'react';
import { courseOf } from '../game/diplomas';
import { avatarOf, lookOf } from '../game/dossier';
import { type Mate, nextPerk } from '../game/station';
import { campaignText, formatDuration, useT } from '../i18n';
import { STATION } from '../i18n/station';
import { WALK } from '../i18n/walk';
import { ensureCase } from '../lib/caseFiles';
import type { StationItem } from '../lib/station';
import { useLocal } from '../lib/storage';
import { AvatarFace } from '../ui/AvatarChip';
import { DiplomaCard } from '../ui/Diploma';
import { Loading, buzz, feedback } from '../ui/Kit';
import { SceneSound, type Vec3, prefetchScene } from './sceneSound';
import { avatarOfMate, loadStation } from './station/load';
import { useWalkControls } from './walk/controls';
import { Walk } from './walk/engine';

export default function StationView({ seen, onClose, onFail }: { seen: number; onClose: () => void; onFail: () => void }) {
  const { s, f, lang } = useT();
  const T = STATION[lang];
  const { badges, diplomas, profile } = useLocal();
  const me = avatarOf(lookOf(profile.look, profile.playerId));
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const walkRef = useRef<Walk | null>(null);
  const [data, setData] = useState<{ items: StationItem[]; team: Mate[] } | null>(null);
  const [near, setNear] = useState<string | null>(null);
  const [held, setHeld] = useState<string | null>(null);
  const ctl = useRef<ReturnType<typeof useWalkControls>>(null!);
  const fail = useRef(onFail);
  fail.current = onFail;

  useEffect(() => {
    let alive = true;
    let stop: (() => void) | null = null;
    (async () => {
      // De los generados y de los escritos hace falta el título, que ya viene en su tarjeta; el resto, si está
      await Promise.all(badges.map((b) => ensureCase(b.caseRef, lang).catch(() => null)));
      const st = await loadStation({ badges, diplomas, name: profile.name, me, lang, s, seen, now: new Date() });
      const canvas = canvasRef.current;
      if (!alive || !canvas) return;
      const w = new Walk(canvas, st.root, st.setup, []);
      w.setLight('day');
      walkRef.current = w;
      (window as any).__walk = w; // para las pruebas
      const v = w.viewer;
      let snd: SceneSound | null = null;
      if (v.sound && profile.sound) {
        const spots: Record<string, Vec3> = {};
        for (const [k, p] of Object.entries(v.sound.spots)) if (p) spots[k] = v.meterPoint(p);
        snd = new SceneSound(v.sound.plan, spots, true, 3.2, false);
        prefetchScene(snd.ids());
        v.clockTime = () => snd!.clockSeconds();
      }
      const vis = () => {
        const on = document.visibilityState === 'visible';
        v.live = on;
        snd?.setActive(on);
      };
      vis();
      document.addEventListener('visibilitychange', vis);
      let raf = 0;
      let was: string | null = null;
      let wasHeld: string | null = null;
      let swum = 0;
      let look = '';
      const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
      const loop = (now: number) => {
        raf = requestAnimationFrame(loop);
        ctl.current.keys(w);
        // Si el móvil no llega, el visor baja solo a una imagen más sencilla y más clara
        if (v.look !== look) {
          look = v.look;
          st.light(look !== 'off');
          v.invalidate();
        }
        // Los peces solo se mueven si se está mirando hacia ellos, y a 30 imágenes por segundo
        if (st.tank && !calm && now - swum > 33 && Math.sin(w.pose.yaw) < 0.35) {
          swum = now;
          st.tank.swim(now / 1000);
          v.invalidate();
        }
        if (w.tick(now)) {
          const e = v.ear();
          snd?.listen(e.pos, e.fwd, e.up);
        }
        const id = w.near?.id ?? null;
        if (id !== was) {
          was = id;
          setNear(id);
          if (id) buzz(15);
        }
        const h = w.held && !w.held.back && w.inHand(now) ? w.held.spot.id : null;
        if (h !== wasHeld) {
          wasHeld = h;
          setHeld(h);
        }
      };
      raf = requestAnimationFrame(loop);
      setData({ items: st.items, team: st.team });
      stop = () => {
        cancelAnimationFrame(raf);
        document.removeEventListener('visibilitychange', vis);
        snd?.dispose();
        w.dispose();
        v.renderer.forceContextLoss();
        walkRef.current = null;
        if ((window as any).__walk === w) (window as any).__walk = null;
      };
    })().catch((e) => {
      console.warn(e);
      if (alive) fail.current();
    });
    return () => {
      alive = false;
      stop?.();
    };
  }, []);

  const open = () => {
    const w = walkRef.current;
    if (!w?.near || w.held) return;
    w.examine(w.near, performance.now());
    feedback('tap', 15);
  };
  const leave = () => {
    const w = walkRef.current;
    if (!w?.held || w.held.back || !w.inHand(performance.now())) return;
    w.putBack(performance.now());
    feedback('tap', 10);
  };
  const ctrl = useWalkControls(walkRef, WALK[lang].move, { use: () => (walkRef.current?.held ? leave() : open()), close: onClose });
  ctl.current = ctrl;

  const item = data?.items.find((x) => x.id === held);
  const dip = held?.startsWith('dipl:') ? diplomas.find((d) => `dipl:${d.id}` === held) : undefined;
  const medal = held?.startsWith('medal:') ? held.slice(6) : null;
  const n = data?.items.length ?? 0;
  const next = nextPerk(n);
  const left = next ? next.at - n : 0;
  const isItem = (id: string | null) => !!id && !!data?.items.some((x) => x.id === id);
  return (
    <div className={`walk station-walk ${data ? 'ready' : ''}`} role="dialog" aria-label={T.title} data-station={n}>
      <canvas ref={canvasRef} className="walk-canvas" {...ctrl.look} />
      {!data && (
        <div className="walk-loading">
          <Loading label={T.loading} />
        </div>
      )}
      <div className="walk-top">
        <button className="walk-btn" onClick={onClose} aria-label={T.exit} data-act="walk-close">
          ✕
        </button>
        {data && (
          <span className="station-next" data-next={next?.id ?? 'full'}>
            {next ? `${next.icon} ${f(left === 1 ? T.next1 : T.next, { n: left, what: T.perks[next.id] })}` : `⭐ ${T.full}`}
          </span>
        )}
        <span className="walk-count" aria-label={f(T.count, { n })}>
          🗄️ {n}
        </span>
      </div>
      {data && !held && (
        <>
          <div className="walk-aim" data-near={near ? '1' : '0'} aria-hidden />
          {near ? (
            <button className="walk-act" data-act="examine" onClick={open}>
              {isItem(near) ? `✋ ${T.take}` : `👁️ ${T.see}`}
            </button>
          ) : (
            <p className="walk-tip">{n ? (ctrl.mouse ? T.keys : T.look) : T.empty}</p>
          )}
          {ctrl.stick}
        </>
      )}
      {item && (
        <div className="walk-card station-card" data-held={item.id}>
          <b>
            {item.emoji} {item.title}
          </b>
          <span className="station-stars" aria-label={`${item.best.stars}/3 ★`}>
            {'★'.repeat(item.best.stars)}
            <i>{'★'.repeat(Math.max(0, 3 - item.best.stars))}</i>
          </span>
          <p>
            {f(s.ach.solvedOn, { date: new Intl.DateTimeFormat(lang, { dateStyle: 'long' }).format(item.first) })} · {formatDuration(item.best.timeMs)}
            {item.times > 1 && ` · ${f(T.times, { n: item.times })}`}
          </p>
          <p className="station-with">👥 {item.best.team.join(', ')}</p>
          <button className="btn btn-ghost btn-block" data-act="leave" onClick={leave}>
            {T.leave}
          </button>
        </div>
      )}
      {held === 'team' && data && (
        <div className="walk-card station-card" data-held="team">
          <b>📸 {T.team}</b>
          <ul className="station-team">
            {data.team.map((m) => (
              <li key={m.name}>
                <span className="av-chip">
                  <AvatarFace code={avatarOfMate(m, profile.name, me)} />
                </span>
                <span>{m.name}</span>
                <small>{m.n === 1 ? T.together1 : f(T.together, { n: m.n })}</small>
              </li>
            ))}
          </ul>
          <button className="btn btn-ghost btn-block" data-act="leave" onClick={leave}>
            {T.close}
          </button>
        </div>
      )}
      {dip && (
        <div className="walk-card station-card paper" data-held={held}>
          <DiplomaCard course={courseOf(dip.id)!} at={dip.at} name={profile.name} />
          <button className="btn btn-ghost btn-block" data-act="leave" onClick={leave}>
            {T.close}
          </button>
        </div>
      )}
      {medal && (
        <div className="walk-card station-card" data-held={held}>
          <b>🏅 {campaignText(s, medal as never).name}</b>
          <p>{campaignText(s, medal as never).done}</p>
          <button className="btn btn-ghost btn-block" data-act="leave" onClick={leave}>
            {T.close}
          </button>
        </div>
      )}
    </div>
  );
}
