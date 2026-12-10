// Academia (fase 38): cursos de las técnicas difíciles, agrupados por rol. Cada curso tiene una lección corta con
// figuras de los instrumentos, prácticas sin límite (datos nuevos cada vez, con pistas) y un examen de tres ejercicios
// sin pistas que da el diploma. Los ejercicios salen de casos generados y se corrigen igual que en las partidas.
import { useMemo, useState } from 'react';
import { academyExercise, examSeeds, exerciseCorrect, exerciseSolution, freshSeed, type CalcMode, type Exercise } from '../game/academy';
import { COURSES, DIPLOMA_XP, EXAM_SIZE, courseOf, type Course, type CourseId } from '../game/diplomas';
import { ROLE_IDS, type Task } from '../game/types';
import { formatDay, useT } from '../i18n';
import { navigate, query, usePath } from '../lib/router';
import { local, useLocal } from '../lib/storage';
import { SceneCase, sceneInfo } from '../ar/era';
import { RoleIcon } from '../ui/Art';
import { askConfirm, feedback, toast } from '../ui/Kit';
import { BloodExam } from './BloodTask';
import { GunshotExam, TrajectoryExam } from './BallisticsTask';
import { DeathTimeExam } from './DeathTimeTask';
import { InsectsExam } from './InsectsTask';
import { ToxExam } from './ToxTask';
import { DnaLab } from './DnaTask';
import { MicroLab } from './MicroscopeTask';
import { AntennaMap } from './AntennaTask';
import { EnfLab } from './EnfTask';
import { LessonFigure } from './AcademyFigures';

type View = 'lesson' | 'practice' | 'exam';
const VIEWS: View[] = ['lesson', 'practice', 'exam'];
const VIEW_ICON: Record<View, string> = { lesson: '📖', practice: '🧪', exam: '📝' };
/** El ejemplo resuelto de cada lección sale siempre de la misma semilla (la lección no cambia al volver). */
const LESSON_SEED = 20261210;

const courseUrl = (id: CourseId, view?: View) => `/?tab=academy&course=${id}${view && view !== 'lesson' ? `&view=${view}` : ''}`;

export function AcademyTab() {
  const path = usePath();
  const q = query(path);
  const def = courseOf(q.get('course') ?? '');
  const view = (VIEWS as string[]).includes(q.get('view') ?? '') ? (q.get('view') as View) : 'lesson';
  return def ? <CoursePage course={def} view={view} /> : <AcademyHome />;
}

function AcademyHome() {
  const { s, f, lang } = useT();
  const A = s.academy;
  const { diplomas } = useLocal();
  const roles = ROLE_IDS.filter((r) => COURSES.some((c) => c.role === r));
  return (
    <section className="academy" data-academy>
      <div className="academy-head">
        <span className="academy-crest" aria-hidden="true">
          🎓
        </span>
        <div>
          <h2 className="section">{A.title}</h2>
          <p className="muted small">{A.intro}</p>
        </div>
      </div>
      <p className="academy-count" data-diplomas={diplomas.length}>
        🎓 {f(A.count, { n: diplomas.length, m: COURSES.length })}
      </p>
      <div className="progress">
        <i style={{ width: `${Math.round((diplomas.length / COURSES.length) * 100)}%` }} />
      </div>
      {roles.map((role) => (
        <div key={role} className="academy-role" data-role={role}>
          <h3 className="academy-role-title">
            <RoleIcon role={role} /> {s.roles[role]}
          </h3>
          <div className="academy-list">
            {COURSES.filter((c) => c.role === role).map((c) => {
              const dip = diplomas.find((d) => d.id === c.id);
              const C = A.courses[c.id as keyof typeof A.courses];
              return (
                <button key={c.id} type="button" className={`academy-card ${dip ? 'earned' : ''}`} data-course={c.id} onClick={() => navigate(courseUrl(c.id))}>
                  <span className="academy-ico" aria-hidden="true">
                    {c.icon}
                  </span>
                  <span className="academy-txt">
                    <b>{C.name}</b>
                    <span className="muted small">{C.desc}</span>
                  </span>
                  {dip ? (
                    <span className="academy-seal" title={f(A.earnedOn, { d: formatDay(new Date(dip.at), lang) })}>
                      🎓 <span>{A.earned}</span>
                    </span>
                  ) : (
                    <span className="academy-go" aria-hidden="true">
                      ›
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      ))}
    </section>
  );
}

function CoursePage({ course, view }: { course: Course; view: View }) {
  const { s, f, lang } = useT();
  const A = s.academy;
  const C = A.courses[course.id as keyof typeof A.courses];
  const { diplomas } = useLocal();
  const dip = diplomas.find((d) => d.id === course.id);
  return (
    <section className="academy course" data-course-page={course.id}>
      <button type="button" className="btn btn-link academy-back" data-act="academy-back" onClick={() => navigate('/?tab=academy')}>
        ← {A.back}
      </button>
      <header className="course-head">
        <span className="academy-ico big" aria-hidden="true">
          {course.icon}
        </span>
        <div>
          <h2 className="course-title">{C.name}</h2>
          <p className="muted small">
            <RoleIcon role={course.role} /> {s.roles[course.role]}
            {dip && (
              <>
                {' · '}
                <span className="course-earned">🎓 {f(A.earnedOn, { d: formatDay(new Date(dip.at), lang) })}</span>
              </>
            )}
          </p>
        </div>
      </header>
      <div className="seg course-tabs" role="tablist">
        {VIEWS.map((v) => (
          <button key={v} type="button" role="tab" aria-selected={view === v} className={view === v ? 'active' : ''} data-view={v} onClick={() => navigate(courseUrl(course.id, v), true)}>
            {VIEW_ICON[v]} {A.tabs[v]}
          </button>
        ))}
      </div>
      {view === 'lesson' && <Lesson course={course} />}
      {view === 'practice' && <Practice course={course} />}
      {view === 'exam' && <Exam course={course} />}
    </section>
  );
}

// ---------------------------------------------------------------- Lección

function Lesson({ course }: { course: Course }) {
  const { s, f, lang } = useT();
  const A = s.academy;
  const steps = A.courses[course.id as keyof typeof A.courses].lesson;
  const [i, setI] = useState(0);
  const [example, setExample] = useState(false);
  const ex = useMemo(() => academyExercise(course.id, 'manual', LESSON_SEED, lang), [course.id, lang]);
  const st = steps[i];
  return (
    <div className="lesson" data-lesson={course.id}>
      <article className="lesson-card" data-step={i}>
        <p className="lesson-count">{f(A.step, { n: i + 1, m: steps.length })}</p>
        <h3 className="lesson-h">{st.h}</h3>
        <LessonFigure course={course.id} n={i} ex={ex} />
        <p className="lesson-p">{st.p}</p>
      </article>
      <div className="lesson-nav">
        <button type="button" className="btn btn-ghost" data-act="lesson-prev" disabled={i === 0} onClick={() => setI(i - 1)}>
          ← {A.prev}
        </button>
        <span className="lesson-dots" aria-hidden="true">
          {steps.map((_, k) => (
            <i key={k} className={k === i ? 'on' : ''} />
          ))}
        </span>
        <button type="button" className="btn btn-ghost" data-act="lesson-next" disabled={i === steps.length - 1} onClick={() => setI(i + 1)}>
          {A.next} →
        </button>
      </div>
      {i === steps.length - 1 && (
        <div className="lesson-end">
          <button type="button" className="btn btn-ghost btn-block" data-act="lesson-example" aria-expanded={example} onClick={() => setExample((v) => !v)}>
            🔎 {A.showExample}
          </button>
          {example && (
            <div className="lesson-example" data-example>
              <h4>{A.example}</h4>
              <p className="muted small">{A.exampleHelp}</p>
              <TaskBox ex={ex} solved onSubmit={async () => true} />
            </div>
          )}
          <button type="button" className="btn btn-primary btn-block" data-act="to-practice" onClick={() => navigate(courseUrl(course.id, 'practice'), true)}>
            🧪 {A.toPractice}
          </button>
        </div>
      )}
    </div>
  );
}

// ---------------------------------------------------------------- El instrumento de la técnica

/** La tarea con el mismo componente que en las partidas (sin borradores: cada ejercicio empieza limpio). */
function TaskBox({ ex, solved, onSubmit }: { ex: Exercise; solved: boolean; onSubmit: (a: string) => Promise<boolean> }) {
  const scene = useMemo(() => sceneInfo(ex.c, () => false), [ex.c]);
  const t: Task = ex.task;
  return (
    <SceneCase.Provider value={scene}>
      <div className={`task task-${t.kind} academy-task`} data-task={t.id} data-seed={ex.seed}>
        {t.kind === 'blood' && <BloodExam task={t} solved={solved} onSubmit={onSubmit} />}
        {t.kind === 'gunshot' && <GunshotExam task={t} solved={solved} onSubmit={onSubmit} />}
        {t.kind === 'trajectory' && <TrajectoryExam task={t} solved={solved} onSubmit={onSubmit} />}
        {t.kind === 'deathtime' && <DeathTimeExam task={t} solved={solved} onSubmit={onSubmit} />}
        {t.kind === 'insects' && <InsectsExam task={t} solved={solved} onSubmit={onSubmit} />}
        {t.kind === 'tox' && <ToxExam task={t} solved={solved} onSubmit={onSubmit} />}
        {t.kind === 'dna' && <DnaLab task={t} solved={solved} onSubmit={onSubmit} />}
        {t.kind === 'microscope' && <MicroLab task={t} solved={solved} onSubmit={onSubmit} />}
        {t.kind === 'antenna' && <AntennaMap task={t} solved={solved} onSubmit={onSubmit} />}
        {t.kind === 'enf' && <EnfLab task={t} solved={solved} onSubmit={onSubmit} />}
      </div>
    </SceneCase.Provider>
  );
}

// ---------------------------------------------------------------- Práctica

function Practice({ course }: { course: Course }) {
  const { s, f, lang } = useT();
  const A = s.academy;
  const [mode, setMode] = useState<CalcMode>('manual');
  const [seed, setSeed] = useState(() => freshSeed());
  const [solved, setSolved] = useState(false);
  const [level, setLevel] = useState(0);
  const ex = useMemo(() => academyExercise(course.id, mode, seed, lang), [course.id, mode, seed, lang]);
  const hints = ex.task.hints ?? [];
  const showSolution = level > hints.length;
  const another = () => {
    setSeed(freshSeed());
    setSolved(false);
    setLevel(0);
  };
  const submit = async (answer: string) => {
    const ok = exerciseCorrect(ex, answer);
    if (ok) {
      feedback('success', [30, 40, 60]);
      setSolved(true);
    } else {
      feedback('error', [120, 60, 120]);
      toast(s.play.wrong, 'bad');
    }
    return ok;
  };
  return (
    <div className="practice" data-practice={course.id} data-mode={mode}>
      <div className="practice-bar">
        <span className="muted small">{A.mode}:</span>
        <div className="seg" role="group" aria-label={A.mode}>
          {(['manual', 'auto'] as CalcMode[]).map((m) => (
            <button
              key={m}
              type="button"
              className={mode === m ? 'active' : ''}
              aria-pressed={mode === m}
              data-mode={m}
              onClick={() => {
                if (m === mode) return;
                setMode(m);
                another();
              }}
            >
              {A.modes[m]}
            </button>
          ))}
        </div>
      </div>
      <p className="muted small">{A.modeHelp[mode]}</p>
      <TaskBox key={`${mode}-${seed}`} ex={ex} solved={solved} onSubmit={submit} />
      {solved ? (
        <div className="practice-ok" data-practice-ok>
          <p>
            ✅ <b>{A.correct}</b> {A.correctMsg}
          </p>
        </div>
      ) : (
        <div className="hint-box" data-hints>
          {hints.slice(0, Math.min(level, hints.length)).map((h, i) => (
            <p key={i}>
              <b>💡 {f(A.hintN, { n: i + 1 })}:</b> {h}
            </p>
          ))}
          {showSolution && (
            <p className="solution" data-solution>
              <b>🔑 {f(A.solutionIs, { a: exerciseSolution(ex) })}</b>
              <br />
              <span className="muted small">{A.solutionShown}</span>
            </p>
          )}
          {!showSolution && (
            <button type="button" className="btn btn-link" data-act="practice-hint" onClick={() => setLevel(level + 1)}>
              {level < hints.length ? `💡 ${f(A.hintN, { n: level + 1 })}` : `🔑 ${A.solution}`}
            </button>
          )}
        </div>
      )}
      <button type="button" className={`btn btn-block ${solved || showSolution ? 'btn-primary' : 'btn-ghost'}`} data-act="practice-another" onClick={another}>
        🔄 {A.another}
      </button>
    </div>
  );
}

// ---------------------------------------------------------------- Examen

type ExamState = { phase: 'intro' } | { phase: 'run'; seeds: number[]; i: number; results: boolean[]; answered: boolean } | { phase: 'done'; results: boolean[]; at?: number };

function Exam({ course }: { course: Course }) {
  const { s, f, lang } = useT();
  const A = s.academy;
  const { diplomas, profile } = useLocal();
  const dip = diplomas.find((d) => d.id === course.id);
  const [st, setSt] = useState<ExamState>({ phase: 'intro' });
  const run = st.phase === 'run' ? st : null;
  const ex = useMemo(() => (run ? academyExercise(course.id, 'manual', run.seeds[run.i], lang) : null), [course.id, run?.seeds, run?.i, lang]); // eslint-disable-line react-hooks/exhaustive-deps
  const start = () => setSt({ phase: 'run', seeds: examSeeds(EXAM_SIZE), i: 0, results: [], answered: false });

  if (st.phase === 'intro')
    return (
      <div className="exam" data-exam="intro">
        {dip && <p className="notice">🎓 {A.already}</p>}
        <div className="exam-rules">
          <p>📝 {A.examIntro}</p>
        </div>
        <button type="button" className="btn btn-primary btn-block" data-act="exam-start" onClick={start}>
          {A.examStart}
        </button>
      </div>
    );

  if (st.phase === 'done') {
    const ok = st.results.filter(Boolean).length;
    const passed = ok === EXAM_SIZE;
    const got = diplomas.find((d) => d.id === course.id);
    return (
      <div className="exam" data-exam="done" data-passed={passed ? 1 : 0}>
        {passed ? (
          <>
            <p className="exam-verdict ok">🎉 {A.passed}</p>
            <DiplomaCard course={course} at={got?.at ?? st.at ?? Date.now()} name={profile.name} fresh={st.at !== undefined} />
          </>
        ) : (
          <>
            <p className="exam-verdict bad">{f(A.failed, { n: ok, m: EXAM_SIZE })}</p>
            <p className="muted small">{A.failedHelp}</p>
          </>
        )}
        <ol className="exam-marks">
          {st.results.map((r, k) => (
            <li key={k} className={r ? 'ok' : 'bad'}>
              {r ? '✓' : '✗'} {f(A.examOf, { n: k + 1, m: EXAM_SIZE })}
            </li>
          ))}
        </ol>
        <button type="button" className={`btn btn-block ${passed ? 'btn-ghost' : 'btn-primary'}`} data-act="exam-retry" onClick={start}>
          🔄 {A.examRetry}
        </button>
      </div>
    );
  }

  const r = st;
  const last = r.i === EXAM_SIZE - 1;
  const submit = async (answer: string) => {
    if (r.answered) return false;
    const ok = exerciseCorrect(ex!, answer);
    feedback(ok ? 'success' : 'error', ok ? [30, 40, 60] : [120, 60, 120]);
    setSt({ ...r, results: [...r.results, ok], answered: true });
    return ok;
  };
  const next = () => {
    if (!last) return setSt({ ...r, i: r.i + 1, answered: false });
    const passed = r.results.every(Boolean) && r.results.length === EXAM_SIZE;
    let at: number | undefined;
    if (passed && !diplomas.some((d) => d.id === course.id)) {
      at = Date.now();
      local.addDiploma(course.id, at);
    }
    setSt({ phase: 'done', results: r.results, ...(at !== undefined ? { at } : {}) });
  };
  const quit = async () => {
    if (await askConfirm(A.examQuitAsk, { danger: true })) setSt({ phase: 'intro' });
  };
  const okNow = r.results[r.i];
  return (
    <div className="exam" data-exam="run" data-exercise={r.i}>
      <div className="exam-bar">
        <b>{f(A.examOf, { n: r.i + 1, m: EXAM_SIZE })}</b>
        <span className="exam-pips" aria-hidden="true">
          {Array.from({ length: EXAM_SIZE }, (_, k) => (
            <i key={k} className={k < r.results.length ? (r.results[k] ? 'ok' : 'bad') : k === r.i ? 'cur' : ''} />
          ))}
        </span>
        <button type="button" className="btn btn-link small" data-act="exam-quit" onClick={quit}>
          {A.examQuit}
        </button>
      </div>
      {!r.answered && ex && <TaskBox key={`${r.i}-${r.seeds[r.i]}`} ex={ex} solved={false} onSubmit={submit} />}
      {r.answered && ex && (
        <div className={`exam-result ${okNow ? 'ok' : 'bad'}`} data-exam-result={okNow ? 'ok' : 'bad'}>
          <p className="exam-verdict">{okNow ? `✓ ${A.examOk}` : `✗ ${f(A.examBad, { a: exerciseSolution(ex) })}`}</p>
          <button type="button" className="btn btn-primary btn-block" data-act="exam-next" onClick={next}>
            {last ? A.examEnd : A.examNext} →
          </button>
        </div>
      )}
    </div>
  );
}

// ---------------------------------------------------------------- Diploma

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
