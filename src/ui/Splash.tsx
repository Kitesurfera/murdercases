// Portada de carga: la misma que trae index.html (se ve antes de que llegue nada más), mientras baja una pantalla.
import { useEffect } from 'react';

export function Splash() {
  return <div className="splash" role="status" aria-label="Murdercase" dangerouslySetInnerHTML={{ __html: document.getElementById('splash-tpl')?.innerHTML ?? '' }} />;
}

/** Quita la portada de index.html cuando ya hay una pantalla pintada debajo. */
export function SplashOff() {
  useEffect(() => {
    const el = document.getElementById('splash');
    if (!el) return;
    el.classList.add('off');
    setTimeout(() => el.remove(), 350);
  }, []);
  return null;
}
