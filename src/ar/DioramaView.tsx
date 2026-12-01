// Visor de la maqueta: model-viewer abre AR Quick Look en iPhone (USDZ generado al vuelo),
// WebXR en Android y, si no hay RA, deja girarla con el dedo.
import '@google/model-viewer';
import { useEffect, useState } from 'react';
import type { DioramaSpec } from '../game/types';
import { dioramaUrl } from './diorama';

export default function DioramaView({ spec, arLabel, alt }: { spec: DioramaSpec; arLabel: string; alt: string }) {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    let alive = true;
    let made: string | null = null;
    dioramaUrl(spec).then(({ url: u, scene }) => {
      made = u;
      if (!alive) return URL.revokeObjectURL(u);
      setUrl(u);
      (window as any).__diorama = scene; // para las pruebas (exportación USDZ)
    });
    return () => {
      alive = false;
      if (made) URL.revokeObjectURL(made);
    };
  }, [spec]);

  return (
    <div className="diorama">
      {url && (
        <model-viewer
          src={url}
          alt={alt}
          ar
          ar-modes="webxr scene-viewer quick-look"
          ar-placement="floor"
          ar-scale="auto"
          camera-controls
          touch-action="pan-y"
          shadow-intensity="1"
          exposure="1.15"
          camera-orbit="30deg 58deg 1.2m"
          min-camera-orbit="auto auto 0.45m"
          max-camera-orbit="auto 88deg 1.6m"
          interaction-prompt="auto"
          class="diorama-viewer"
        >
          <button slot="ar-button" className="btn btn-primary ar-diorama-btn" data-act="ar-diorama">
            📱 {arLabel}
          </button>
        </model-viewer>
      )}
      {!url && <div className="diorama-viewer diorama-loading">…</div>}
    </div>
  );
}
