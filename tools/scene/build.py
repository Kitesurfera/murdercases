"""Sonidos de la escena 3D (fase 43): grabaciones reales de Freesound con licencia CC0 (dominio público),
recortadas en bucles sin costura y en golpes sueltos. Escribe public/scene/*.mp3 y src/lib/sceneSamples.ts.

Cada sonido sale de la vista previa de Freesound (la de 128 kbps): se pasa a mono, se recorta el tramo más
estable (medido con la sonoridad cada décima de segundo), se cierra el bucle con un fundido cruzado de igual
potencia (el final del tramo entra por debajo del principio) y se iguala el volumen.

Bucles sin hueco: el MP3 añade silencio al principio y al final, y cada navegador lo quita o no. Por eso cada
archivo empieza con una marca (una muestra a tope y 1024 de silencio), sigue con 2048 muestras de lo que suena
justo antes del bucle, luego el bucle y después 2048 muestras de su principio. El reproductor busca la marca y pone el bucle
justo detrás: así no depende de cómo descodifique cada navegador (ver src/ar/sceneSound.ts).

Uso:  python3 tools/scene/build.py [carpeta-de-descargas] [id ...]
"""
from __future__ import annotations

import hashlib
import json
import os
import shutil
import subprocess
import sys
import tempfile

import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(HERE))
PUBLIC = os.path.join(ROOT, 'public', 'scene')
TS = os.path.join(ROOT, 'src', 'lib', 'sceneSamples.ts')
MANIFEST = os.path.join(HERE, 'scene.json')
SR = 44100
PRE = 2048
GAP = 1024
BITRATE = '64k'
# Ambientes a −20 LUFS; los golpes (reloj, gota, pasos), con el pico a −3 dBFS. La marca va a tope.
LOUDNESS = -20.0
PEAK = 0.7

# start/length/fade en segundos. `beats`: bucle de golpes que se corta entre dos golpes, sin fundido largo.
SOUNDS = [
    dict(id='rain', fs=648529, user='nicoproson', title='RAIN on glass window.wav', start=18.0, length=24.0, fade=3.0),
    dict(id='sea', fs=855794, user='Chris.sonido.peru', title='Distant waves, rough seas, and gentle winds. North coast of Peru', start=87.0, length=26.0, fade=4.0),
    dict(id='wind', fs=557380, user='Tonmeister88', title='AMB_Wind_Howling_empty Church close to window_48kHz.wav', start=3.0, length=24.0, fade=4.0),
    dict(id='traffic', fs=332783, user='be_a_hero_not_a_patriot', title='city ambience, pedestrian subway, outside, night, distant traffic', start=127.5, length=24.0, fade=3.0),
    dict(id='crowd', fs=438369, user='craigsmith', title='G28-10-Indoor Crowd Murmur - Constant.wav', start=10.0, length=24.0, fade=2.0),
    dict(id='hum', fs=616830, user='TRP', title='Fridge hum, kitchen (2012).wav', start=4.5, length=20.0, fade=2.0),
    dict(id='train', fs=525058, user='gecop', title='Riding Train interior recording', start=26.0, length=24.0, fade=2.5),
    dict(id='night', fs=750836, user='LukaCafuka', title='Crickets at night', start=39.0, length=24.0, fade=2.5),
    dict(id='fire', fs=484338, user='BonnyOrbit', title='Fireplace crackling wood little flame.wav', start=96.0, length=24.0, fade=2.0, lufs=-25.0),
    # Un tic por segundo: ocho segundos justos, cortados 0,15 s antes de un tic.
    dict(id='clock', fs=813355, user='bulkmoerls', title='1min Clock Ticking - CC0', start=0.86, length=8.0, fade=0.03, beats=True),
    # Una gota cada segundo y medio, sin las dobles: de 11,62 a 22,47 s (siete gotas).
    dict(id='drip', fs=465608, user='nobarknoonan', title='Dripping Tap', start=11.62, length=10.85, fade=0.03, beats=True),
    # Pasos sobre madera: un paseo de diez pasos. `hits`, dónde empieza cada uno (para los pasos sueltos).
    dict(id='steps', fs=536770, user='doctorphil', title='Footsteps on a wooden floor.wav', start=0.13, length=6.0, fade=0.0, hits=True),
    # Fase 44: truenos sueltos (sin bucle). Un rayo cerca (el chasquido y el retumbar) y otro lejos (solo el
    # retumbar, que crece y se apaga). `fadein`/`fadeout`, en segundos.
    dict(id='thunder', fs=243614, user='foad', title='Thunderstorm lightning strike', start=7.9, length=20.0, fade=0.0, once=True, fadein=0.0, fadeout=8.0),
    dict(id='rumble', fs=367702, user='BlueDelta', title='THUNDER long rumbling - no Rain - 4-CHANNEL-44kHz.wav', start=0.0, length=18.0, fade=0.0, once=True, fadein=1.2, fadeout=7.0),
]


def preview_url(s: dict, page: str) -> str:
    """La vista previa buena (-hq) que enlaza la página del sonido."""
    import re

    m = re.search(r'https://cdn\.freesound\.org/previews/\d+/' + str(s['fs']) + r'_\d+-lq\.mp3', page)
    if not m:
        raise SystemExit(f'{s["id"]}: no encuentro la vista previa en la página de Freesound')
    return m.group(0).replace('-lq.mp3', '-hq.mp3')


def curl(args: list[str]) -> bytes:
    """Freesound corta si se le piden muchas cosas seguidas: se reintenta con espera."""
    import time

    for wait in (0, 10, 30, 60):
        time.sleep(wait)
        r = subprocess.run(['curl', '-sfL', '--max-time', '300', *args], capture_output=True)
        if r.returncode == 0:
            return r.stdout
    raise SystemExit(f'No se pudo descargar {args[-1]}')


def fetch(s: dict, cache: str) -> str:
    d = os.path.join(cache, s['id'])
    os.makedirs(d, exist_ok=True)
    mp3 = os.path.join(d, f'{s["fs"]}.mp3')
    if os.path.exists(mp3) and os.path.getsize(mp3) > 10000:
        return mp3
    page = curl([f'https://freesound.org/people/{s["user"]}/sounds/{s["fs"]}/']).decode('utf-8', 'replace')
    # Solo dominio público
    if 'creativecommons.org/publicdomain/zero/1.0' not in page:
        raise SystemExit(f'{s["id"]}: la página de Freesound ya no dice CC0')
    curl(['-o', mp3, preview_url(s, page)])
    return mp3


def decode(path: str) -> np.ndarray:
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', path, '-ac', '1', '-ar', str(SR), '-af', 'highpass=f=35', '-f', 'f32le', '-'], capture_output=True, check=True).stdout
    return np.frombuffer(raw, dtype=np.float32).astype(np.float64)


def loudness(x: np.ndarray) -> float:
    """Sonoridad integrada (LUFS) que mide ffmpeg."""
    with tempfile.NamedTemporaryFile(suffix='.f32') as f:
        f.write(x.astype(np.float32).tobytes())
        f.flush()
        out = subprocess.run(['ffmpeg', '-nostats', '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-i', f.name, '-af', 'ebur128=framelog=quiet', '-f', 'null', '-'], capture_output=True, text=True).stderr
    for line in out.splitlines()[::-1]:
        line = line.strip()
        if line.startswith('I:'):
            return float(line.split()[1])
    return -70.0


def limit(x: np.ndarray) -> np.ndarray:
    with tempfile.NamedTemporaryFile(suffix='.f32') as f:
        f.write(x.astype(np.float32).tobytes())
        f.flush()
        raw = subprocess.run(['ffmpeg', '-v', 'error', '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-i', f.name, '-af', 'alimiter=limit=0.85:attack=2:release=60:level=disabled:asc=1', '-f', 'f32le', '-'], capture_output=True, check=True).stdout
    y = np.frombuffer(raw, dtype=np.float32).astype(np.float64)
    return np.concatenate([y, np.zeros(max(0, len(x) - len(y)))])[: len(x)]


def onsets(x: np.ndarray, gap=0.25, thr=15.0) -> list[float]:
    hop = int(SR * 0.005)
    n = len(x) // hop
    e = 20 * np.log10(np.sqrt(np.mean(np.diff(x[: n * hop + 1]).reshape(n, hop) ** 2, axis=1)) + 1e-9)
    med = np.median(e)
    out, last = [], -1e9
    for i in range(1, n):
        if e[i] > med + thr and e[i - 1] <= med + thr and (i - last) * 0.005 > gap:
            out.append(round(i * 0.005, 3))
            last = i
    return out


def build(s: dict, x: np.ndarray) -> tuple[np.ndarray, dict]:
    a = int(round(s['start'] * SR))
    n = int(round(s['length'] * SR))
    f = int(round(s['fade'] * SR))
    seg = x[a : a + n + max(f, PRE)].copy()
    if len(seg) < n + max(f, PRE):
        raise SystemExit(f'{s["id"]}: el tramo se sale de la grabación')
    loop = seg[:n].copy()
    if s.get('once'):
        # Un golpe suelto largo (el trueno): entra y se apaga con fundidos de coseno, y una rampa mínima en las puntas.
        fi = max(int(s.get('fadein', 0) * SR), int(0.005 * SR))
        fo = int(s.get('fadeout', 0) * SR)
        loop[:fi] *= np.sin(np.linspace(0, np.pi / 2, fi)) ** 2
        if fo:
            loop[-fo:] *= np.cos(np.linspace(0, np.pi / 2, fo)) ** 2
    elif s.get('hits'):
        # Golpes sueltos: sin bucle, con una rampa cortita en cada punta.
        ramp = np.linspace(0, 1, int(0.01 * SR))
        loop[: len(ramp)] *= ramp
        loop[-len(ramp) :] *= ramp[::-1]
    elif f:
        t = np.linspace(0, 1, f, endpoint=False)
        # El principio del bucle es la continuación del final: lo que seguía tras el tramo entra suave.
        loop[:f] = seg[:f] * np.sin(t * np.pi / 2) + seg[n : n + f] * np.cos(t * np.pi / 2)
    if s.get('beats') or s.get('hits') or s.get('once'):
        loop *= PEAK / max(1e-9, np.abs(loop).max())
    else:
        loop *= 10 ** ((s.get('lufs', LOUDNESS) - loudness(loop)) / 20)
        if np.abs(loop).max() > 0.89:
            # Los chasquidos de la leña se pasan: un limitador, sobre tres vueltas seguidas para que la del medio
            # empiece y acabe como si el bucle ya estuviera sonando (así la costura no se nota).
            loop = limit(np.tile(loop, 3))[n : 2 * n]
    # Delante, lo que suena justo antes del bucle (su final); detrás, su principio. En los pasos, silencio.
    pre = np.zeros(PRE) if s.get('hits') or s.get('once') else loop[-PRE:]
    post = np.zeros(PRE) if s.get('hits') or s.get('once') else loop[:PRE]
    # La marca, y un silencio para que nada del principio suene más que ella.
    mark = np.zeros(GAP)
    mark[0] = 0.99
    out = np.concatenate([mark, pre, loop, post])
    info = dict(seconds=round(n / SR, 4), pre=round((GAP + PRE) / SR, 6), loudness=round(loudness(loop), 1))
    if s.get('hits') or s.get('beats'):
        info['hits'] = onsets(loop)
    return out, info


def encode(x: np.ndarray, path: str):
    with tempfile.NamedTemporaryFile(suffix='.f32') as f:
        f.write(x.astype(np.float32).tobytes())
        f.flush()
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-i', f.name, '-map_metadata', '-1', '-c:a', 'libmp3lame', '-b:a', BITRATE, path], check=True)


def main(args: list[str]):
    cache = args[0] if args and os.path.isdir(args[0]) else tempfile.mkdtemp(prefix='mc-scene-')
    only = [a for a in args if not os.path.isdir(a)]
    os.makedirs(PUBLIC, exist_ok=True)
    man = {x['id']: x for x in json.load(open(MANIFEST))} if os.path.exists(MANIFEST) else {}
    tmp = tempfile.mkdtemp(prefix='mc-scene-out-')
    for s in SOUNDS:
        if only and s['id'] not in only:
            continue
        x = decode(fetch(s, cache))
        out, info = build(s, x)
        mp3 = os.path.join(tmp, s['id'] + '.mp3')
        encode(out, mp3)
        data = open(mp3, 'rb').read()
        h = hashlib.sha256(data).hexdigest()[:8]
        for old in os.listdir(PUBLIC):
            if old.startswith(s['id'] + '.') and old.endswith('.mp3'):
                os.remove(os.path.join(PUBLIC, old))
        fname = f'{s["id"]}.{h}.mp3'
        shutil.copy(mp3, os.path.join(PUBLIC, fname))
        man[s['id']] = {
            'id': s['id'],
            'file': f'/scene/{fname}',
            **info,
            'kb': round(len(data) / 1024, 1),
            'credit': {'freesound': s['fs'], 'author': s['user'], 'title': s['title'], 'url': f'https://freesound.org/s/{s["fs"]}/', 'license': 'CC0 1.0'},
        }
        print(f'{s["id"]:8s} {info["seconds"]:5.1f} s  {len(data) / 1024:6.1f} KB  {info["loudness"]:6.1f} LUFS  → {fname}')
    out = [man[s['id']] for s in SOUNDS if s['id'] in man]
    json.dump(out, open(MANIFEST, 'w'), ensure_ascii=False, indent=1)
    head = """// Generado por tools/scene/build.py: no editar a mano. Grabaciones de Freesound con licencia CC0.
export interface SceneSample {
  id: string;
  file: string;
  /** Duración del bucle (o del paseo, en los pasos), en segundos. */
  seconds: number;
  /** Desde la marca del principio hasta donde empieza el bucle, en segundos. */
  pre: number;
  /** Sonoridad del bucle (LUFS). */
  loudness: number;
  /** Golpes (pasos, tics, gotas): dónde empieza cada uno dentro del bucle o del paseo, en segundos. */
  hits?: number[];
  kb: number;
  credit: { freesound: number; author: string; title: string; url: string; license: string };
}

export const SCENE_SAMPLES: SceneSample[] = """
    open(TS, 'w').write(head + json.dumps(out, ensure_ascii=False, indent=2) + ';\n')
    total = sum(x['kb'] for x in out)
    print(f'Total: {total:.0f} KB')
    shutil.rmtree(tmp, ignore_errors=True)


if __name__ == '__main__':
    main(sys.argv[1:])
