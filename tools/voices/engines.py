"""Motores de voz neuronal (Kokoro y Piper) y descarga de modelos a la caché.

Los modelos no van en el repositorio: se descargan una vez a ~/.cache/murdercase-voices (o $MC_VOICE_CACHE).
Kokoro (82M) suena más natural; Piper cubre lo que Kokoro no tiene (alemán, portugués de Portugal).
Una voz de Kokoro es un «estilo» (510×1×256); mezclando estilos con pesos salen voces nuevas.
"""
from __future__ import annotations

import json
import os
import re
import urllib.parse
import urllib.request
from functools import lru_cache
from pathlib import Path

import numpy as np

CACHE = Path(os.environ.get('MC_VOICE_CACHE', Path.home() / '.cache' / 'murdercase-voices'))
KOKORO_URL = 'https://huggingface.co/onnx-community/Kokoro-82M-v1.0-ONNX/resolve/main'
PIPER_URL = 'https://huggingface.co/rhasspy/piper-voices/resolve/main'
KOKORO_SR = 24000


def _fetch(url: str, dest: Path) -> Path:
    if dest.exists() and dest.stat().st_size > 0:
        return dest
    dest.parent.mkdir(parents=True, exist_ok=True)
    tmp = dest.with_suffix(dest.suffix + '.part')
    print(f'  descargando {url.rsplit("/", 1)[-1]}…', flush=True)
    with urllib.request.urlopen(urllib.parse.quote(url, safe=':/')) as r, open(tmp, 'wb') as f:
        while chunk := r.read(1 << 20):
            f.write(chunk)
    tmp.rename(dest)
    return dest


# --- Kokoro -----------------------------------------------------------------------------------------------

KOKORO_LANG = {'es': 'es', 'en': 'en-gb', 'fr': 'fr-fr', 'it': 'it', 'pt': 'pt', 'de': 'de'}


def kokoro_style(name: str) -> np.ndarray:
    path = _fetch(f'{KOKORO_URL}/voices/{name}.bin', CACHE / 'kokoro' / f'{name}.bin')
    return np.fromfile(path, dtype=np.float32).reshape(-1, 1, 256)


def blend(parts: list[tuple[str, float]]) -> np.ndarray:
    total = sum(w for _, w in parts)
    return sum(kokoro_style(n) * (w / total) for n, w in parts).astype(np.float32)


@lru_cache(maxsize=1)
def kokoro():
    from kokoro_onnx import Kokoro

    model = _fetch(f'{KOKORO_URL}/onnx/model.onnx', CACHE / 'kokoro' / 'model.onnx')
    npz = CACHE / 'kokoro' / 'voices.npz'
    if not npz.exists():
        np.savez(npz, ef_dora=kokoro_style('ef_dora'))
    return Kokoro(str(model), str(npz))


def kokoro_say(text: str, parts: list[tuple[str, float]], lang: str, speed: float = 1.0, phonemes: str | None = None) -> tuple[np.ndarray, int]:
    if phonemes:
        audio, sr = kokoro().create(phonemes, voice=blend(parts), speed=speed, lang=KOKORO_LANG[lang], is_phonemes=True)
    else:
        audio, sr = kokoro().create(text, voice=blend(parts), speed=speed, lang=KOKORO_LANG[lang])
    return audio.astype(np.float32), sr


# --- Piper ------------------------------------------------------------------------------------------------

def _piper_path(model: str) -> Path:
    loc, name, quality = model.split('-', 2)
    lang = loc.split('_')[0]
    base = f'{PIPER_URL}/{lang}/{loc}/{name}/{quality}/{model}'
    onnx = _fetch(f'{base}.onnx', CACHE / 'piper' / f'{model}.onnx')
    _fetch(f'{base}.onnx.json', CACHE / 'piper' / f'{model}.onnx.json')
    return onnx


@lru_cache(maxsize=8)
def piper(model: str):
    from piper_tts import PiperVoice

    return PiperVoice.load(str(_piper_path(model)))


def piper_speakers(model: str) -> dict[str, int]:
    _piper_path(model)
    cfg = json.loads((CACHE / 'piper' / f'{model}.onnx.json').read_text())
    return cfg.get('speaker_id_map') or {}


def piper_say(text: str, model: str, speaker: str | None = None, speed: float = 1.0) -> tuple[np.ndarray, int]:
    from piper_tts import SynthesisConfig

    voice = piper(model)
    sid = piper_speakers(model)[speaker] if speaker else None
    cfg = SynthesisConfig(speaker_id=sid, length_scale=1.0 / speed, noise_scale=0.6, noise_w_scale=0.8)
    chunks = list(voice.synthesize(text, syn_config=cfg))
    sr = voice.config.sample_rate
    gap = np.zeros(int(sr * 0.22), dtype=np.float32)
    parts: list[np.ndarray] = []
    for i, c in enumerate(chunks):
        if i:
            parts.append(gap)
        parts.append(c.audio_float_array.astype(np.float32))
    return (np.concatenate(parts) if parts else np.zeros(1, dtype=np.float32)), sr


# --- Nombres que el fonetizador lee mal (solo Kokoro) -------------------------------------------------------
# La «x» gallega es /ʃ/ (Xoán, Uxía, Abaixo) y el «-ig» catalán final es /tʃ/ (Puig, Roig): espeak los lee como
# en castellano («Soán», «Uksía», «Puig»). Estas palabras se fonetizan a mano y el resto de la frase, con espeak.
LEXICON = {
    'es': {
        'Xoán': 'ʃoˈan', 'Xaime': 'ʃˈaɪme', 'Xosé': 'ʃosˈe', 'Uxía': 'uʃˈia', 'Anxo': 'ˈanʃo', 'Feixó': 'feɪʃˈo',
        'Abaixo': 'aβˈaɪʃo', 'Igrexa': 'iɣɾˈeʃa', 'conxuro': 'konʃˈuɾo', 'fixo': 'fˈiʃo',
        'Puig': 'pˈutʃ', 'Roig': 'rˈotʃ', 'Passeig': 'pasˈetʃ', 'Roux': 'rˈu',
    },
}


def _lex_re(lang: str) -> re.Pattern:
    return re.compile(r'(?<!\w)(' + '|'.join(map(re.escape, sorted(LEXICON[lang], key=len, reverse=True))) + r')(?!\w)')


def lexicon_hits(text: str, lang: str) -> dict[str, str]:
    """Las palabras de la frase que se fonetizan a mano, con su pronunciación (entra en el id de la grabación)."""
    if lang not in LEXICON:
        return {}
    return {w: LEXICON[lang][w] for w in sorted({m[1] for m in _lex_re(lang).finditer(text)})}


def kokoro_phonemes(text: str, lang: str) -> str:
    """Fonemas para Kokoro: espeak para la frase y el léxico para los nombres que lee mal."""
    tok = kokoro().tokenizer
    code = KOKORO_LANG[lang]
    if not lexicon_hits(text, lang):
        return tok.phonemize(text, code)
    parts, last = [], 0
    for m in _lex_re(lang).finditer(text):
        if text[last:m.start()].strip():
            parts.append(tok.phonemize(text[last:m.start()], code))
        parts.append(LEXICON[lang][m[1]])
        last = m.end()
    if text[last:].strip():
        parts.append(tok.phonemize(text[last:], code))
    return re.sub(r'\s+([,.;:!?…])', r'\1', ' '.join(p.strip() for p in parts if p.strip()))
