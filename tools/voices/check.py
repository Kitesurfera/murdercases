"""Comprueba las grabaciones sin oírlas: Whisper transcribe cada frase del paquete y se compara con el texto.

Uso:  python tools/voices/check.py es [--case=ascensor-7] [--model=small] [--max=0.25] [--root=carpeta]
Con --root, comprueba lo que dejó en esa carpeta `node tools/voices/azure.mjs case` (Fase 40, voces de Azure).
Escribe tools/voices/.work/check-<idioma>.json (o <carpeta>/check.json) y lista las frases con más errores que --max (tasa de palabras
mal reconocidas, con el texto y lo oído normalizados igual: cifras en palabras, sin puntuación).
"""
from __future__ import annotations

import argparse
import json
import subprocess
import sys
from pathlib import Path

import numpy as np

HERE = Path(__file__).parent
ROOT = HERE.parent.parent
sys.path.insert(0, str(HERE))
import textnorm  # noqa: E402


def wer(ref: list[str], hyp: list[str]) -> float:
    d = list(range(len(hyp) + 1))
    for i in range(1, len(ref) + 1):
        p, d[0] = d[0], i
        for j in range(1, len(hyp) + 1):
            p, d[j] = d[j], min(d[j] + 1, d[j - 1] + 1, p + (ref[i - 1] != hyp[j - 1]))
    return d[len(hyp)] / max(len(ref), 1)


def decode(mp3: bytes) -> np.ndarray:
    r = subprocess.run(['ffmpeg', '-v', 'error', '-i', 'pipe:0', '-f', 'f32le', '-ac', '1', '-ar', '16000', 'pipe:1'], input=mp3, capture_output=True, check=True)
    return np.frombuffer(r.stdout, dtype=np.float32)


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument('lang')
    ap.add_argument('--case', default='')
    ap.add_argument('--model', default='small')
    ap.add_argument('--max', type=float, default=0.25)
    ap.add_argument('--root', default='')
    a = ap.parse_args()
    root = Path(a.root) if a.root else None
    from faster_whisper import WhisperModel

    wm = WhisperModel(a.model, device='cpu', compute_type='int8')
    data = json.loads(((root / 'lines.json') if root else (HERE / '.work' / f'lines-{a.lang}.json')).read_text())
    groups = [('_common', data['common'])] + [(c['id'], c['lines']) for c in data['cases']]
    only = [x for x in a.case.split(',') if x]
    report, bad, total, dur = [], 0, [], 0.0
    for name, lines in groups:
        if only and name not in only and name != '_common':
            continue
        man = (root / f'{name}.json') if root else (ROOT / 'public' / 'voice' / a.lang / f'{name}.json')
        if not man.exists():
            continue
        m = json.loads(man.read_text())
        blob = (man.parent / m['pack']).read_bytes()
        for l in lines:
            if l['key'] not in m['l']:
                report.append({'case': name, 'key': l['key'], 'missing': True})
                bad += 1
                continue
            off, n = m['l'][l['key']]
            x = decode(blob[off:off + n])
            dur += len(x) / 16000
            segs, _ = wm.transcribe(x, language=a.lang, beam_size=1, vad_filter=False)
            heard = ' '.join(s.text.strip() for s in segs)
            w = wer(textnorm.words(l['text'], a.lang), textnorm.words(heard, a.lang))
            total.append(w)
            report.append({'case': name, 'key': l['key'], 'seed': l['seed'], 'wer': round(w, 3), 'text': l['text'], 'heard': heard})
            if w > a.max:
                bad += 1
                print(f'  {name} [{l["seed"]}] {w:.2f}\n    texto: {l["text"]}\n    oído:  {heard}', flush=True)
    out = (root / 'check.json') if root else (HERE / '.work' / f'check-{a.lang}.json')
    out.write_text(json.dumps(report, ensure_ascii=False, indent=1))
    print(f'{a.lang}: {len(total)} frases, {dur / 60:.1f} min, WER medio {np.mean(total) if total else 0:.3f}, {bad} por encima de {a.max} → {out}')


if __name__ == '__main__':
    main()
