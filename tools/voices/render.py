"""Graba las frases de los casos escritos con voces neuronales y deja un paquete por caso en public/voice/.

Uso (con el entorno de tools/voices/README.md):
    node tools/voices/export.mjs es                  # frases → tools/voices/.work/lines-es.json
    python tools/voices/render.py es --case=ascensor-7
    python tools/voices/render.py es                 # todos los casos del idioma, más las frases comunes

Salida, por idioma:
    public/voice/<idioma>/<caso>.json         índice: paquete y, por clave de frase, [inicio, bytes] dentro de él
    public/voice/<idioma>/<caso>.<hash>.mp3   paquete: un MP3 completo por frase, uno detrás de otro
Un paquete se descarga de una vez (y queda guardado para jugar sin conexión) y la app descodifica solo la frase
que toca. El nombre lleva el hash del contenido: si cambia una frase, cambia el nombre y no se sirve el viejo.

Cada frase grabada se guarda en tools/voices/.work/clips/ con un nombre que depende del texto y de la voz: al
volver a grabar solo se generan las frases nuevas o cambiadas.
"""
from __future__ import annotations

import argparse
import hashlib
import json
import subprocess
import sys
import tempfile
from pathlib import Path

import numpy as np
import soundfile as sf

HERE = Path(__file__).parent
ROOT = HERE.parent.parent
sys.path.insert(0, str(HERE))

import castellano  # noqa: E402
import engines  # noqa: E402
import textnorm  # noqa: E402
import voices  # noqa: E402

OUT = ROOT / 'public' / 'voice'
WORK = HERE / '.work'
SR = 24000
TARGET_DB = -19.0  # nivel medio de los tramos con voz (dBFS)
PEAK = 0.89  # ≈ -1 dBFS
FORMAT = 2  # sube si cambia el tratamiento del audio: obliga a regrabar


ZSTATS = {'frases': 0, 'z': 0, 'antes': 0, 'después': 0}


def castilian_fix(v: dict, lang: str) -> bool:
    """Español con Kokoro: lleva el arreglo de la «z» (castellano.py). La voz de Piper de España ya la dice."""
    return lang == 'es' and v['engine'] == 'kokoro' and v.get('klang', lang) == 'es'


def synth(text: str, v: dict, lang: str) -> tuple[np.ndarray, int]:
    """Graba más lento en proporción a rate y luego se remuestrea: tono y timbre suben juntos, ritmo final = speed."""
    speed = v['speed'] / v['rate']
    if v['engine'] == 'kokoro':
        klang = v.get('klang', lang)
        ph = engines.kokoro_phonemes(text, klang) if klang == lang and engines.lexicon_hits(text, lang) else None
        x, sr = engines.kokoro_say(text, v['parts'], klang, max(0.5, min(2.0, speed)), phonemes=ph)
        if castilian_fix(v, lang):
            x, info = castellano.fix(x, sr, ph or engines.kokoro().tokenizer.phonemize(text, engines.KOKORO_LANG[klang]))
            ZSTATS['frases'] += 1
            ZSTATS['z'] += info['spans']
            ZSTATS['antes'] += info.get('before', 0)
            ZSTATS['después'] += info.get('after', 0)
        return x, sr
    return engines.piper_say(text, v['model'], v.get('speaker'), speed)


def trim(x: np.ndarray, sr: int) -> np.ndarray:
    if not len(x):
        return x
    env = np.abs(x)
    thr = max(env.max() * 0.02, 1e-4)
    idx = np.nonzero(env > thr)[0]
    if not len(idx):
        return x[:1]
    a, b = max(0, idx[0] - int(0.03 * sr)), min(len(x), idx[-1] + int(0.08 * sr))
    return x[a:b]


def level(x: np.ndarray, sr: int) -> np.ndarray:
    """Normaliza por el nivel de los tramos con voz (no por el pico): todas las voces suenan igual de fuertes."""
    n = int(0.03 * sr)
    if len(x) < n:
        return x
    fr = x[: len(x) // n * n].reshape(-1, n)
    rms = np.sqrt((fr ** 2).mean(1))
    voiced = rms[rms > rms.max() * 0.1]
    cur = 20 * np.log10(np.sqrt((voiced ** 2).mean()) + 1e-9)
    y = x * 10 ** ((TARGET_DB - cur) / 20)
    peak = np.abs(y).max()
    if peak > PEAK:  # limitador suave: comprime solo los picos
        y = np.sign(y) * np.where(np.abs(y) > PEAK * 0.8, PEAK * 0.8 + (np.abs(y) - PEAK * 0.8) * (PEAK * 0.2) / (peak - PEAK * 0.8), np.abs(y))
    return y.astype(np.float32)


def encode(x: np.ndarray, sr: int, rate: float, dest: Path) -> None:
    """WAV → (remuestreo con rate) → filtro de graves → MP3 mono 24 kHz."""
    with tempfile.NamedTemporaryFile(suffix='.wav') as tmp:
        sf.write(tmp.name, x, sr, subtype='FLOAT')
        af = []
        if abs(rate - 1) > 1e-3:
            af.append(f'asetrate={sr * rate:.0f}')
        af += [f'aresample={SR}:resampler=soxr' if _has_soxr() else f'aresample={SR}', 'highpass=f=70']
        subprocess.run(
            ['ffmpeg', '-v', 'error', '-y', '-i', tmp.name, '-af', ','.join(af), '-ac', '1', '-ar', str(SR),
             '-c:a', 'libmp3lame', '-b:a', '40k', '-id3v2_version', '0', '-write_id3v1', '0', str(dest)],
            check=True,
        )


_soxr = None


def _has_soxr() -> bool:
    global _soxr
    if _soxr is None:
        r = subprocess.run(['ffmpeg', '-v', 'error', '-f', 'lavfi', '-i', 'anullsrc=r=22050:cl=mono', '-t', '0.1', '-af', 'aresample=24000:resampler=soxr', '-f', 'null', '-'], capture_output=True)
        _soxr = r.returncode == 0
    return _soxr


def clip_id(text: str, v: dict, lang: str) -> str:
    spec = {k: v[k] for k in sorted(v) if k not in ('id', 'age')}
    if castilian_fix(v, lang):
        spec['z'] = castellano.VERSION
    if v['engine'] == 'kokoro' and v.get('klang', lang) == lang and (lex := engines.lexicon_hits(text, lang)):
        spec['lex'] = lex
    raw = json.dumps([FORMAT, lang, text, spec], ensure_ascii=False, sort_keys=True)
    return hashlib.sha1(raw.encode()).hexdigest()[:16]


def render_line(text: str, v: dict, lang: str) -> Path:
    spoken = textnorm.normalize(text, lang)
    cid = clip_id(spoken, v, lang)
    dest = WORK / 'clips' / lang / f'{cid}.mp3'
    if dest.exists():
        return dest
    dest.parent.mkdir(parents=True, exist_ok=True)
    x, sr = synth(spoken, v, lang)
    x = level(trim(x, sr), sr)
    pad = np.zeros(int(0.06 * sr), dtype=np.float32)
    tmp = dest.with_suffix('.part.mp3')
    encode(np.concatenate([pad, x, pad]), sr, v['rate'], tmp)
    tmp.rename(dest)
    return dest


def pack(lang: str, name: str, items: list[tuple[str, Path]], speakers: dict) -> tuple[int, int]:
    """Une los MP3 de las frases en un paquete y escribe su índice."""
    blob = bytearray()
    index: dict[str, list[int]] = {}
    for key, path in items:
        data = path.read_bytes()
        index[key] = [len(blob), len(data)]
        blob += data
    h = hashlib.sha1(bytes(blob)).hexdigest()[:10]
    d = OUT / lang
    d.mkdir(parents=True, exist_ok=True)
    for old in d.glob(f'{name}.*.mp3'):
        if old.name != f'{name}.{h}.mp3':
            old.unlink()
    (d / f'{name}.{h}.mp3').write_bytes(bytes(blob))
    manifest = {'v': 1, 'pack': f'{name}.{h}.mp3', 'bytes': len(blob), 'voices': speakers, 'l': index}
    (d / f'{name}.json').write_text(json.dumps(manifest, ensure_ascii=False, separators=(',', ':')) + '\n')
    return len(items), len(blob)


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument('lang', choices=list(voices.POOLS))
    ap.add_argument('--case', default='', help='ids separados por comas (por defecto, todos)')
    ap.add_argument('--no-common', action='store_true')
    a = ap.parse_args()
    lang = a.lang
    data = json.loads((WORK / f'lines-{lang}.json').read_text())
    cast = voices.load_cast()
    voices.assign(lang, data['cases'], cast)
    voices.save_cast(cast)
    only = [x for x in a.case.split(',') if x]
    narrator = voices.voice_for(lang, {'narrator': True}, cast)
    if not a.no_common:
        items = [(l['key'], render_line(l['text'], voices.toned(narrator, l.get('tone')), lang)) for l in data['common']]
        n, size = pack(lang, '_common', items, {'narrador': 'narrator'})
        print(f'{lang}/_common: {n} frases, {size / 1024:.0f} KB', flush=True)
    for c in data['cases']:
        if only and c['id'] not in only:
            continue
        who = {s['seed']: voices.voice_for(lang, s, cast) for s in c['speakers']}
        items = []
        for i, l in enumerate(c['lines']):
            items.append((l['key'], render_line(l['text'], voices.toned(who[l['seed']], l.get('tone')), lang)))
            print(f'\r{lang}/{c["id"]}: {i + 1}/{len(c["lines"])}', end='', flush=True)
        n, size = pack(lang, c['id'], items, {s: v['id'] for s, v in who.items()})
        print(f'\r{lang}/{c["id"]}: {n} frases, {size / 1024:.0f} KB' + ' ' * 10, flush=True)
    if ZSTATS['frases']:
        z = ZSTATS
        print(f"z castellana: {z['frases']} frases grabadas, {z['z']} zetas; el reconocedor oye θ en {z['antes']} antes "
              f"y en {z['después']} después del arreglo", flush=True)


if __name__ == '__main__':
    main()
