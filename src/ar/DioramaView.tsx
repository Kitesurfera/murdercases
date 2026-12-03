// Visor de la maqueta: model-viewer abre AR Quick Look en iPhone (USDZ generado al vuelo),
// WebXR en Android y, si no hay RA, deja girarla con el dedo.
import '@google/model-viewer';
import { useEffect, useState } from 'react';
import type { DioramaSpec } from '../game/types';
import { dioramaUrl } from './diorama';

/** `real`: la escena a tamaño real (1:1) para entrar caminando; si no, la maqueta para la mesa. */
export default function DioramaView({ spec, arLabel, alt, real = false }: { spec: DioramaSpec; arLabel: string; alt: string; real?: boolean }) {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    let alive = true;
    let made: string | null = null;
    setUrl(null);
    dioramaUrl(spec, real).then(({ url: u, scene }) => {
      made = u;
      if (!alive) return URL.revokeObjectURL(u);
      setUrl(u);
      (window as any)[real ? '__room' : '__diorama'] = scene; // para las pruebas (exportación USDZ)
    });
    return () => {
      alive = false;
      if (made) URL.revokeObjectURL(made);
    };
  }, [spec, real]);

  return (
    <div className="diorama">
      {url && (
        <model-viewer
          key={real ? 'real' : 'mesa'}
          src={url}
          alt={alt}
          ar
          ar-modes="webxr scene-viewer quick-look"
          ar-placement="floor"
          ar-scale={real ? 'fixed' : 'auto'}
          camera-controls
          touch-action="pan-y"
          shadow-intensity="1"
          exposure="1.15"
          {...(real
            ? {
                // El ascensor tiene tres paredes: se mira desde la puerta.
                'camera-orbit': spec.kind === 'elevator' ? '0deg 62deg 5m' : '35deg 62deg 6.5m',
                'min-camera-orbit': 'auto auto 1.5m',
                'max-camera-orbit': 'auto 88deg 9m',
                'field-of-view': '50deg',
              }
            : { 'camera-orbit': '30deg 58deg 1.2m', 'min-camera-orbit': 'auto auto 0.45m', 'max-camera-orbit': 'auto 88deg 1.6m' })}
          interaction-prompt="auto"
          class={`diorama-viewer ${real ? 'diorama-real' : ''}`}
          data-scale={real ? 'real' : 'mesa'}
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
