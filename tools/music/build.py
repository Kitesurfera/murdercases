"""Compone y renderiza la banda sonora a public/music/ y escribe src/lib/musicTracks.ts.

Requisitos: fluidsynth, el banco MuseScore General (sf3), sox, ffmpeg y el paquete de Python mido.
En Debian/Ubuntu:  apt-get install fluidsynth musescore-general-soundfont sox ffmpeg  y  pip install mido

Uso:  python3 tools/music/build.py            (todas las piezas)
      python3 tools/music/build.py humo veredicto   (solo esas; el resto del manifiesto se conserva)
      KEEP=1 …  deja los WAV y las pistas sueltas en /tmp para revisarlas
"""
from __future__ import annotations

import hashlib
import importlib
import json
import os
import shutil
import sys
import tempfile

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(HERE))
sys.path.insert(0, HERE)

from render import render  # noqa: E402

PUBLIC = os.path.join(ROOT, 'public', 'music')
MANIFEST = os.path.join(HERE, 'tracks.json')
TS = os.path.join(ROOT, 'src', 'lib', 'musicTracks.ts')
LOUDNESS = -20.0  # todas las piezas suenan igual de fuertes en el reproductor (antes del volumen del ambiente)

# Orden = orden en el manifiesto.
PIECES = [
    'humo', 'segunda_copa', 'lluvia', 'pista_caliente', 'coartada', 'veredicto',
    # Temas de campaña (suenan solo en sus capítulos).
    'relojero', 'europa', 'barcelona', 'belenista', 'cupido', 'compana',
]


def main(only: list[str]):
    os.makedirs(PUBLIC, exist_ok=True)
    tracks = {t['id']: t for t in json.load(open(MANIFEST))} if os.path.exists(MANIFEST) else {}
    tmp = tempfile.mkdtemp(prefix='mc-music-')
    for name in PIECES:
        if only and name not in only:
            continue
        mod = importlib.import_module(f'pieces.{name}')
        meta = mod.META
        score = mod.compose(meta.get('seed', 1))
        mid = os.path.join(tmp, f'{meta["id"]}.mid')
        score.save(mid)
        info = render(mid, os.path.join(tmp, meta['id']), meta.get('levels'), meta['title'], meta.get('bitrate', '112k'))
        data = open(info['mp3'], 'rb').read()
        h = hashlib.sha256(data).hexdigest()[:8]
        for old in os.listdir(PUBLIC):
            if old.startswith(meta['id'] + '.') and old.endswith('.mp3'):
                os.remove(os.path.join(PUBLIC, old))
        fname = f'{meta["id"]}.{h}.mp3'
        shutil.copy(info['mp3'], os.path.join(PUBLIC, fname))
        tracks[meta['id']] = {
            'id': meta['id'],
            'title': meta['title'],
            'file': f'/music/{fname}',
            'moods': meta['moods'],
            **({'campaign': meta['campaign']} if meta.get('campaign') else {}),
            'seconds': info['seconds'],
            'gain': round(LOUDNESS - info['loudness'], 2),
            'kb': round(len(data) / 1024),
        }
        print(f'{meta["id"]:16s} {info["seconds"]:6.1f} s  {len(data) / 1024:6.0f} KB  sonoridad {info["loudness"]:6.1f} dB  → {fname}')
    order = {m: i for i, m in enumerate(PIECES)}
    ids = sorted(tracks, key=lambda i: order.get(i.replace('-', '_'), 999))
    out = [tracks[i] for i in ids if i.replace('-', '_') in order or i in order]
    json.dump(out, open(MANIFEST, 'w'), ensure_ascii=False, indent=1)
    write_ts(out)
    if os.environ.get('KEEP'):
        print('Pistas y WAV en', tmp)
    else:
        shutil.rmtree(tmp, ignore_errors=True)


def write_ts(tracks):
    head = """// Generado por tools/music/build.py: no editar a mano.
export type MusicMood = 'calm' | 'hot' | 'verdict';
export interface MusicTrack {
  id: string;
  title: string;
  file: string;
  moods: MusicMood[];
  /** Tema propio de una campaña (suena en sus capítulos). */
  campaign?: string;
  seconds: number;
  /** dB para igualar la sonoridad de todas las piezas. */
  gain: number;
  kb: number;
}

export const MUSIC_TRACKS: MusicTrack[] = """
    open(TS, 'w').write(head + json.dumps(tracks, ensure_ascii=False, indent=2) + ';\n')


if __name__ == '__main__':
    main(sys.argv[1:])
