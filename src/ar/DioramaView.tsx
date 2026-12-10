// Visor de la maqueta: model-viewer abre AR Quick Look en iPhone (USDZ generado al vuelo),
// WebXR en Android y, si no hay RA, deja girarla con el dedo.
import '@google/model-viewer';
import { useContext, useEffect, useState } from 'react';
import type { BloodSpec, DioramaSpec, TrajectorySpec } from '../game/types';
import { bloodLayout, convergence } from '../game/blood';
import { trajectoryLayout } from '../game/ballistics';
import { dioramaUrl } from './diorama';
import { SceneCase } from './era';

/** `real`: la escena a tamaño real (1:1) para entrar caminando; si no, la maqueta para la mesa. */
export default function DioramaView({
  spec,
  arLabel,
  alt,
  real = false,
  blood,
  gun,
}: {
  spec: DioramaSpec;
  arLabel: string;
  alt: string;
  real?: boolean;
  blood?: BloodSpec;
  gun?: TrajectorySpec;
}) {
  const [url, setUrl] = useState<string | null>(null);
  const info = useContext(SceneCase);
  useEffect(() => {
    let alive = true;
    let made: string | null = null;
    setUrl(null);
    dioramaUrl(spec, real, blood, gun, info).then(({ url: u, scene }) => {
      made = u;
      if (!alive) return URL.revokeObjectURL(u);
      setUrl(u);
      (window as any)[gun ? '__gunRoom' : blood ? '__bloodRoom' : real ? '__room' : '__diorama'] = scene; // para las pruebas (exportación USDZ)
    });
    return () => {
      alive = false;
      if (made) URL.revokeObjectURL(made);
    };
  }, [spec, real, blood, gun, info]);
  // Con manchas de sangre, la cámara mira a la zona de convergencia; con balística, al tirador.
  const target = blood ? convergence(bloodLayout(spec, blood).stains) : gun ? trajectoryLayout(spec, gun).shooter : null;

  return (
    <div className="diorama">
      {url && (
        <model-viewer
          key={gun ? 'balistica' : blood ? 'sangre' : real ? 'real' : 'mesa'}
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
                'camera-orbit': target ? '30deg 68deg 3.6m' : spec.kind === 'elevator' ? '0deg 62deg 5m' : '35deg 62deg 6.5m',
                ...(target ? { 'camera-target': `${target.x.toFixed(2)}m 0.7m ${target.z.toFixed(2)}m` } : {}),
                'min-camera-orbit': 'auto auto 1.5m',
                'max-camera-orbit': 'auto 88deg 9m',
                'field-of-view': '50deg',
              }
            : { 'camera-orbit': '30deg 58deg 1.2m', 'min-camera-orbit': 'auto auto 0.45m', 'max-camera-orbit': 'auto 88deg 1.6m' })}
          interaction-prompt="auto"
          class={`diorama-viewer ${real ? 'diorama-real' : ''}`}
          data-scale={real ? 'real' : 'mesa'}
          data-blood={blood ? '1' : undefined}
          data-gun={gun ? '1' : undefined}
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
