"""Efectos de sonido con instrumentos de verdad (los mismos de la banda sonora), cortos y en la misma clave
de cine negro. Escribe public/sfx/*.mp3 y src/lib/sfxSamples.ts. Los efectos que no están aquí (toque,
tecla, sirena, obturador) siguen sintetizados en lib/sfx.ts, y los de aquí también, mientras se descargan.

Uso:  python3 tools/music/sfx.py            (todos)
      python3 tools/music/sfx.py clue stamp (solo esos)
"""
from __future__ import annotations

import hashlib
import json
import os
import shutil
import sys
import tempfile

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(HERE))
sys.path.insert(0, HERE)

from mclib import Score, pn  # noqa: E402
from render import render  # noqa: E402

PUBLIC = os.path.join(ROOT, 'public', 'sfx')
TS = os.path.join(ROOT, 'src', 'lib', 'sfxSamples.ts')
LOUDNESS = -20.0

# En todos: 60 pulsos por minuto, así un pulso es un segundo.


def _end(s: Score, t: float):
    """Alarga el MIDI hasta `t` (para que FluidSynth no corte las colas)."""
    for ch in s.insts:
        s.cc(ch, t, 7, s.insts[ch].vol)


def clue() -> Score:
    """Pista nueva: el vibráfono sube un arpegio menor y la celesta brilla arriba; el arpa en el grave."""
    s = Score(60, 1, swing=0.5)
    s.inst(0, 11, vol=110, pan=70)
    s.inst(1, 8, vol=96, pan=50)
    s.inst(2, 46, vol=100, pan=40)
    for i, n in enumerate(('B4', 'E5', 'G5')):
        s.note(0, i * 0.08, 1.4 - i * 0.08, pn(n), 70 + 6 * i, 0)
    s.note(1, 0.16, 1.2, pn('B6'), 52, 0)
    s.note(2, 0, 1.5, pn('E3'), 56, 0)
    _end(s, 1.8)
    return s


def unlock() -> Score:
    """Tarea desbloqueada: glisando corto de arpa hacia arriba y una campanita de celesta."""
    s = Score(60, 2, swing=0.5)
    s.inst(0, 46, vol=110, pan=44)
    s.inst(1, 8, vol=100, pan=70)
    for i, n in enumerate(('D4', 'E4', 'F4', 'A4', 'C5', 'D5', 'E5')):
        s.note(0, i * 0.035, 1.0, pn(n), 50 + 4 * i, 0)
    s.note(1, 0.26, 1.0, pn('A5'), 62, 0)
    s.note(1, 0.26, 1.0, pn('D6'), 56, 0)
    _end(s, 1.5)
    return s


def success() -> Score:
    """Respuesta correcta: acorde de piano arpegiado y el vibráfono que contesta en dos notas."""
    s = Score(60, 3, swing=0.5)
    s.inst(0, 0, bank=8, vol=110, pan=48)
    s.inst(1, 11, vol=110, pan=72)
    for i, n in enumerate(('F3', 'C4', 'E4', 'A4')):
        s.note(0, i * 0.025, 1.2, pn(n), 64, 0)
    s.cc(0, 0.01, 64, 100)
    s.note(1, 0.02, 0.3, pn('E5'), 72, 0)
    s.note(1, 0.16, 1.1, pn('A5'), 82, 0)
    _end(s, 1.6)
    return s


def error() -> Score:
    """Fallo: dos notas graves de piano que bajan medio tono, con el contrabajo debajo. Corto y sin burla."""
    s = Score(60, 4, swing=0.5)
    s.inst(0, 0, bank=8, vol=110, pan=52)
    s.inst(1, 32, vol=110, pan=60)
    s.note(0, 0, 0.18, pn('E3'), 70, 0)
    s.note(0, 0, 0.18, pn('B3'), 60, 0)
    s.note(0, 0.2, 0.55, pn('Eb3'), 74, 0)
    s.note(0, 0.2, 0.55, pn('Bb3'), 62, 0)
    s.note(1, 0, 0.16, pn('E2'), 84, 0)
    s.note(1, 0.2, 0.5, pn('Eb2'), 88, 0)
    _end(s, 1.1)
    return s


def stamp() -> Score:
    """Sello y voto: golpe de timbal y bombo de orquesta, un acorde grave de piano y un toque de caja (el papel)."""
    s = Score(60, 5, swing=0.5)
    s.inst(0, 47, vol=110, pan=64)
    s.inst(1, 0, bank=8, vol=104, pan=56)
    s.inst(9, 48, vol=110)
    s.note(0, 0, 0.6, pn('D2'), 104, 0)
    s.note(9, 0, 0.5, 36, 100, 0)
    for n in ('D2', 'A2', 'D3', 'F3'):
        s.note(1, 0.005, 0.5, pn(n), 76, 0)
    s.note(9, 0.005, 0.1, 38, 50, 0)  # caja de orquesta, flojita: el papel
    _end(s, 1.3)
    return s


def solved() -> Score:
    """Caso resuelto: la trompeta con sordina sube y el acorde menor se abre en mayor, con cuerdas y un timbal.
    En la mayor y sin platillo, para que no suene agudo."""
    s = Score(60, 6, swing=0.5)
    s.inst(0, 59, vol=110, pan=60)
    s.inst(1, 0, bank=8, vol=104, pan=44)
    s.inst(2, 49, vol=96, pan=66)
    s.inst(3, 32, vol=110, pan=60)
    s.inst(4, 47, vol=100, pan=64)
    for t, d, n, v in ((0, 0.24, 'E4', 74), (0.25, 0.24, 'A4', 80), (0.5, 1.8, 'C#5', 88)):
        s.note(0, t, d, pn(n), v, 0)
        s.cc(0, t, 11, 92)
    s.swell(0, 0.5, 1.8, 90, 112, shape='arch')
    for k in range(6):
        s.cc(0, 1.1 + k * 0.12, 1, 8 * k)
    for i, n in enumerate(('A2', 'C3', 'E3', 'G3')):
        s.note(1, i * 0.02, 0.48, pn(n), 58, 0)
    for i, n in enumerate(('A2', 'E3', 'B3', 'C#4', 'F#4')):
        s.note(1, 0.5 + i * 0.03, 2.2, pn(n), 66, 0)
    s.cc(1, 0.49, 64, 0)
    s.cc(1, 0.52, 64, 100)
    for n in ('E3', 'A3', 'C#4'):
        s.note(2, 0.5, 2.2, pn(n), 64, 0)
    s.swell(2, 0.5, 2.4, 40, 100, shape='arch')
    s.note(3, 0.5, 2, pn('A1'), 90, 0)
    s.note(4, 0.5, 1.6, pn('A1'), 72, 0)
    _end(s, 3.4)
    return s


def wrong() -> Score:
    """Acusación equivocada: trémolo de cuerdas que se tensa sobre un redoble de timbal y cae en un grave."""
    s = Score(60, 7, swing=0.5)
    s.inst(0, 44, vol=100, pan=66)
    s.inst(1, 47, vol=110, pan=64)
    s.inst(2, 43, vol=110, pan=58)
    s.inst(3, 0, bank=8, vol=104, pan=50)
    for n in ('D4', 'Eb4', 'A4'):
        s.note(0, 0, 1.2, pn(n), 62, 0)
    s.swell(0, 0, 1.2, 50, 110, shape='up')
    for j in range(14):
        s.note(1, j * 0.075, 0.07, pn('A1'), 44 + 4 * j, 0)
    s.note(1, 1.1, 0.8, pn('D2'), 104, 0)
    s.note(2, 1.1, 1.6, pn('D2'), 92, 0)
    s.swell(2, 1.1, 1.6, 110, 40, shape='down')
    for n in ('D2', 'A2', 'Eb3'):
        s.note(3, 1.1, 1.4, pn(n), 74, 0)
    _end(s, 2.9)
    return s


def twist() -> Score:
    """Giro en el caso (fase 49): redoble de timbal que crece con las cuerdas en trémolo y, a los 0,85 s (cuando cae el
    título), golpe de metales graves con un semitono que muerde; se queda el contrabajo y una campana lejana."""
    s = Score(60, 8, swing=0.5)
    s.inst(0, 47, vol=112, pan=64)
    s.inst(1, 44, vol=104, pan=70)
    s.inst(2, 57, vol=112, pan=54)
    s.inst(3, 60, vol=108, pan=74)
    s.inst(4, 43, vol=112, pan=60)
    s.inst(5, 14, vol=96, pan=80)
    s.inst(6, 0, bank=8, vol=108, pan=50)
    s.inst(9, 48, vol=112)
    hit = 0.85
    for j in range(16):
        s.note(0, j * hit / 16, 0.06, pn('D2'), 38 + 4 * j, 0)
    for n in ('D4', 'Eb4', 'A4', 'Bb4'):
        s.note(1, 0, hit, pn(n), 66, 0)
    s.swell(1, 0, hit, 30, 118, shape='up')
    s.note(0, hit, 1.6, pn('D2'), 116, 0)
    s.note(9, hit, 0.6, 36, 118, 0)
    for n in ('D2', 'A2', 'D3'):
        s.note(2, hit, 1.1, pn(n), 104, 0)
    for n in ('Eb3', 'A3'):
        s.note(3, hit, 1.1, pn(n), 100, 0)
    s.swell(2, hit, 1.1, 118, 50, shape='down')
    s.swell(3, hit, 1.1, 118, 46, shape='down')
    for n in ('D1', 'D2', 'Ab2'):
        s.note(6, hit, 2.2, pn(n), 96, 0)
    s.note(4, hit, 2.8, pn('D2'), 92, 0)
    s.swell(4, hit, 2.8, 104, 30, shape='down')
    s.note(5, 1.9, 2.0, pn('Ab4'), 58, 0)
    _end(s, 4.0)
    return s


EFFECTS = {'clue': clue, 'unlock': unlock, 'success': success, 'error': error, 'stamp': stamp, 'solved': solved, 'wrong': wrong, 'twist': twist}


def main(only: list[str]):
    os.makedirs(PUBLIC, exist_ok=True)
    man_path = os.path.join(HERE, 'sfx.json')
    man = {x['id']: x for x in json.load(open(man_path))} if os.path.exists(man_path) else {}
    tmp = tempfile.mkdtemp(prefix='mc-sfx-')
    for name, fn in EFFECTS.items():
        if only and name not in only:
            continue
        s = fn()
        mid = os.path.join(tmp, f'{name}.mid')
        s.save(mid, tail_beats=0)
        info = render(mid, os.path.join(tmp, name), {'drums': -24.0}, name, '64k', tail=1.2, mono=True)
        data = open(info['mp3'], 'rb').read()
        h = hashlib.sha256(data).hexdigest()[:8]
        for old in os.listdir(PUBLIC):
            if old.startswith(name + '.') and old.endswith('.mp3'):
                os.remove(os.path.join(PUBLIC, old))
        fname = f'{name}.{h}.mp3'
        shutil.copy(info['mp3'], os.path.join(PUBLIC, fname))
        man[name] = {'id': name, 'file': f'/sfx/{fname}', 'seconds': info['seconds'], 'gain': round(LOUDNESS - info['loudness'], 2), 'kb': round(len(data) / 1024, 1)}
        print(f'{name:8s} {info["seconds"]:4.1f} s  {len(data) / 1024:5.1f} KB  sonoridad {info["loudness"]:6.1f} dB  → {fname}')
    out = [man[k] for k in EFFECTS if k in man]
    json.dump(out, open(man_path, 'w'), ensure_ascii=False, indent=1)
    head = """// Generado por tools/music/sfx.py: no editar a mano.
export interface SfxSample {
  id: string;
  file: string;
  seconds: number;
  /** dB para igualar la sonoridad de todos los efectos. */
  gain: number;
  kb: number;
}

export const SFX_SAMPLES: SfxSample[] = """
    open(TS, 'w').write(head + json.dumps(out, ensure_ascii=False, indent=2) + ';\n')
    if os.environ.get('KEEP'):
        print('Pistas y WAV en', tmp)
    else:
        shutil.rmtree(tmp, ignore_errors=True)


if __name__ == '__main__':
    main(sys.argv[1:])
