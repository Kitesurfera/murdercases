// Diplomas de la Academia (fase 38): el pergamino, el distintivo 🎓 que sale junto al nombre en la sala y la pared de
// diplomas del Expediente. Va aparte de la Academia (que se carga a demanda) porque lo usan Logros, la sala y la tele.
import { useEffect, useMemo, useRef, useState } from 'react';
import { COURSES, DIPLOMA_XP, courseOf, type Course, type CourseId, type Diploma } from '../game/diplomas';
import { formatDay, useT } from '../i18n';

/** El diploma en pergamino: escuela, nombre, curso, rol, fecha, firma, sello y número de registro. */
export function DiplomaCard({ course, at, name, fresh }: { course: Course; at: number; name: string; fresh?: boolean }) {
  const { s, f, lang } = useT();
  const A = s.academy;
  const D = A.diploma;
  const C = A.courses[course.id as keyof typeof A.courses];
  const no = useMemo(() => `${course.id.slice(0, 3).toUpperCase()}-${String(Math.floor(at / 1000) % 1000000).padStart(6, '0')}`, [course.id, at]);
  return (
    <figure className={`diploma ${fresh ? 'fresh' : ''}`} data-diploma={course.id}>
      <div className="diploma-inner">
        <p className="diploma-school">{D.school}</p>
        <p className="diploma-title">{D.title}</p>
        <p className="diploma-line">{D.certifies}</p>
        <p className="diploma-name">{name.trim() || D.noName}</p>
        <p className="diploma-line">{D.passed}</p>
        <p className="diploma-course">
          {course.icon} {C.name}
        </p>
        <p className="diploma-role">{f(D.role, { role: s.roles[course.role] })}</p>
        <div className="diploma-foot">
          <span className="diploma-date">{f(D.date, { d: formatDay(new Date(at), lang) })}</span>
          <span className="diploma-sign">
            <span className="sig">A. Henssge-Locard</span>
            <span className="muted">{D.director}</span>
          </span>
        </div>
        <span className="diploma-seal" aria-hidden="true">
          🎓
        </span>
        <span className="diploma-no">Nº {no}</span>
      </div>
      {fresh && <figcaption className="diploma-xp">{f(D.xp, { n: DIPLOMA_XP })}</figcaption>}
    </figure>
  );
}

const coursesOf = (ids: readonly string[] | undefined): Course[] => (ids ?? []).map((id) => courseOf(id)).filter((c): c is Course => !!c);

/**
 * Distintivo junto al nombre de un jugador: 🎓 y cuántos diplomas tiene. En el móvil se toca para ver los cursos; en
 * la tele (`big`) se ven directamente los iconos de cada curso. Sin diplomas no sale nada.
 */
export function DiplomaChip({ ids, big }: { ids?: readonly CourseId[]; big?: boolean }) {
  const { s, f } = useT();
  const A = s.academy;
  const list = coursesOf(ids);
  const ref = useRef<HTMLDetailsElement>(null);
  // Un toque fuera cierra la lista de cursos.
  useEffect(() => {
    if (big || !list.length) return;
    const close = (e: PointerEvent) => {
      const d = ref.current;
      if (d?.open && !d.contains(e.target as Node)) d.open = false;
    };
    document.addEventListener('pointerdown', close);
    return () => document.removeEventListener('pointerdown', close);
  }, [big, list.length]);
  if (!list.length) return null;
  const label = f(A.hall.chip, { n: list.length });
  if (big)
    return (
      <span className="dipl-chip big" data-dipl={list.length} title={label} aria-label={label} role="img">
        🎓<span aria-hidden="true">{list.map((c) => c.icon).join('')}</span>
      </span>
    );
  return (
    <details className="dipl-chip" data-dipl={list.length} ref={ref}>
      <summary aria-label={label} title={label}>
        <span className="dipl-pill">🎓 {list.length}</span>
      </summary>
      <ul className="dipl-pop">
        {list.map((c) => (
          <li key={c.id} data-course={c.id}>
            <span aria-hidden="true">{c.icon}</span> {A.courses[c.id as keyof typeof A.courses].name}
          </li>
        ))}
      </ul>
    </details>
  );
}

/**
 * La pared de diplomas del Expediente: un marco por curso, colgado si está aprobado (se toca para ver el pergamino) o
 * vacío si falta. Debajo, el botón a la Academia.
 */
export function DiplomaHall({ diplomas, name, onGo }: { diplomas: Diploma[]; name: string; onGo: () => void }) {
  const { s, f, lang } = useT();
  const A = s.academy;
  const H = A.hall;
  const [view, setView] = useState<CourseId | null>(null);
  const viewRef = useRef<HTMLDivElement>(null);
  const shown = view ? diplomas.find((d) => d.id === view) : undefined;
  const shownCourse = shown ? courseOf(shown.id) : undefined;
  useEffect(() => {
    if (view) viewRef.current?.scrollIntoView?.({ block: 'nearest', behavior: 'smooth' });
  }, [view]);
  const n = diplomas.length;
  return (
    <section className="dipl-hall" data-hall={n}>
      <h3 className="section">🎓 {H.title}</h3>
      <p className="muted small" data-hall-count={n}>
        {f(H.count, { n, m: COURSES.length, xp: (n * DIPLOMA_XP).toLocaleString(lang) })}
      </p>
      {n === 0 && <p className="muted small">{H.empty}</p>}
      <div className="dipl-wall">
        {COURSES.map((c) => {
          const got = diplomas.find((d) => d.id === c.id);
          const C = A.courses[c.id as keyof typeof A.courses];
          const body = (
            <>
              <span className="dipl-mini-ico" aria-hidden="true">
                {c.icon}
              </span>
              <b>{C.name}</b>
              <small>{got ? formatDay(new Date(got.at), lang) : H.missing}</small>
              {got && (
                <span className="dipl-mini-seal" aria-hidden="true">
                  🎓
                </span>
              )}
            </>
          );
          return got ? (
            <button
              key={c.id}
              type="button"
              className={`dipl-frame ${view === c.id ? 'on' : ''}`}
              data-frame={c.id}
              aria-pressed={view === c.id}
              aria-label={f(H.view, { c: C.name })}
              onClick={() => setView((v) => (v === c.id ? null : c.id))}
            >
              <span className="dipl-mini">{body}</span>
            </button>
          ) : (
            <div key={c.id} className="dipl-frame vacant" data-frame-empty={c.id}>
              <span className="dipl-mini">{body}</span>
            </div>
          );
        })}
      </div>
      {shown && shownCourse && (
        <div className="dipl-view" ref={viewRef} data-hall-view={shown.id}>
          <DiplomaCard course={shownCourse} at={shown.at} name={name} />
          <button type="button" className="btn btn-ghost btn-block" data-act="hall-close" onClick={() => setView(null)}>
            {s.play.close}
          </button>
        </div>
      )}
      <button type="button" className="btn btn-ghost btn-block" data-act="to-academy" onClick={onGo}>
        🎓 {H.go}
      </button>
    </section>
  );
}
