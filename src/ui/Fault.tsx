// Fase 84: «Algo va mal»: el botón, la hoja y la pantalla que sale si algo se rompe.
import { Component, lazy, Suspense, useEffect, useState, type ReactNode } from 'react';
import { FAULT } from '../i18n/fault';
import { useLang } from '../i18n';
import { dropDrafts } from '../lib/draft';
import { onOpenFault, openFault, reportCrash } from '../lib/faults';

const FaultSheet = lazy(() => import('./FaultSheet'));

/** Enlace pequeño para avisar de un fallo: va al pie, no estorba. */
export function FaultButton() {
  const t = FAULT[useLang()];
  return (
    <button type="button" className="fault-btn" data-act="fault" onClick={openFault}>
      <span aria-hidden>⚑</span> {t.button}
    </button>
  );
}

export function FaultHost() {
  const [open, setOpen] = useState(false);
  useEffect(() => onOpenFault(() => setOpen(true)), []);
  if (!open) return null;
  return (
    <Suspense fallback={null}>
      <FaultSheet onClose={() => setOpen(false)} />
    </Suspense>
  );
}

function Broken({ task, onRetry }: { task?: boolean; onRetry: () => void }) {
  const t = FAULT[useLang()];
  // Una tele no la toca nadie: se levanta sola.
  useEffect(() => {
    if (task || !location.pathname.startsWith('/tv')) return;
    const id = setTimeout(onRetry, 8000);
    return () => clearTimeout(id);
  }, []);
  return (
    <div className={task ? 'fault-broken in-task' : 'app fault-broken'} role="alert" data-broken>
      <b>⚠️ {t.crash}</b>
      <p>{task ? t.crashTask : t.crashText}</p>
      <button className="btn btn-primary" data-act="fault-retry" onClick={onRetry}>
        {t.retry}
      </button>
    </div>
  );
}

/** Si una pantalla o una tarea falla, el resto sigue en pie y el aviso sale solo. */
export class Catch extends Component<{ children: ReactNode; task?: string }, { broken: boolean }> {
  state = { broken: false };
  private times = 0;
  static getDerivedStateFromError() {
    return { broken: true };
  }
  componentDidCatch(e: unknown) {
    // Si al reabrirla vuelve a fallar, el culpable puede ser lo que estaba a medias: se empieza esa tarea de cero.
    if (this.props.task && ++this.times > 1) dropDrafts(this.props.task);
    reportCrash(e);
  }
  render() {
    if (!this.state.broken) return this.props.children;
    return <Broken task={!!this.props.task} onRetry={() => (this.props.task ? this.setState({ broken: false }) : location.reload())} />;
  }
}
