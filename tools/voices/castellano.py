"""La «z» de España (θ) en las voces de Kokoro.

Kokoro aprendió el español con voces de América: aunque el texto le llegue con θ («caza», «cena»), dice [s].
Medido con pares mínimos (casa/caza, coser/cocer…): sus voces no separan la s de la z (≈0 dB de diferencia en la
banda de 4–11 kHz), igual que una voz mexicana, mientras que las voces de Piper grabadas en España las separan
13–19 dB. Ni dándole los fonemas a mano ni mezclándola con voces británicas cambia.

Arreglo, sobre el audio ya grabado:
1. Un reconocedor de fonemas (wav2vec2 entrenado con fonemas de espeak, que distingue θ, s y f) alinea la frase
   con los fonemas que debía decir y da el tramo de cada θ; el tramo se ajusta a la fricción real.
2. En ese tramo la [s] se convierte en [θ]: el espectro sobre 1,2 kHz se aplana (sin el pico sibilante) y se baja
   varios dB, con rampas de unos 13 ms para que no se note el empalme.
3. Para cada θ se prueban varias atenuaciones y se queda la que el reconocedor oye más claramente como θ (y no
   como s ni como f): con poca atenuación sigue oyéndose s y con demasiada, f.

Lo usa render.py para el español grabado con Kokoro; la voz de Piper de España ya dice la z.
"""
from __future__ import annotations

import os
from functools import lru_cache

import numpy as np

MODEL = 'facebook/wav2vec2-lv-60-espeak-cv-ft'
REVISION = 'ae45363bf3413b374fecd9dc8bc1df0e24c3b7f4'
VERSION = 1  # sube si cambia el arreglo: las frases en español se vuelven a grabar
CANDIDATES = (6, 9, 12, 15, 18, 21)  # atenuaciones probadas (dB)
HOP = 0.02  # una trama del reconocedor = 20 ms


@lru_cache(maxsize=1)
def _model():
    import torch
    from transformers import Wav2Vec2ForCTC

    torch.set_num_threads(max(1, min(4, os.cpu_count() or 1)))
    return Wav2Vec2ForCTC.from_pretrained(MODEL, revision=REVISION).eval()


@lru_cache(maxsize=1)
def _vocab() -> dict[str, int]:
    import json
    from huggingface_hub import hf_hub_download

    return json.load(open(hf_hub_download(MODEL, 'vocab.json', revision=REVISION)))


def _emissions(x: np.ndarray, sr: int):
    import torch
    import torchaudio

    m = _model()
    x16 = torchaudio.functional.resample(torch.from_numpy(x).float(), sr, 16000)
    x16 = (x16 - x16.mean()) / (x16.std() + 1e-7)
    with torch.no_grad():
        return m(x16[None]).logits.log_softmax(-1)[0]


def _tokens(phon: str) -> list[str]:
    """Fonemas de espeak → símbolos del reconocedor (el más largo que encaje; sin acentos ni puntuación)."""
    vocab = _vocab()
    out: list[str] = []
    for word in phon.replace('ˈ', '').replace('ˌ', '').split():
        i = 0
        while i < len(word):
            for n in (3, 2, 1):
                if word[i:i + n] in vocab:
                    out.append(word[i:i + n])
                    i += n
                    break
            else:
                i += 1
    return out


def _theta_spans(x: np.ndarray, sr: int, phon: str) -> list[tuple[float, float]]:
    import torch
    import torchaudio

    vocab = _vocab()
    tk = _tokens(phon)
    if 'θ' not in tk:
        return []
    em = _emissions(x, sr)
    if em.shape[0] < len(tk):
        return []
    blank = vocab['<pad>']
    ali, _ = torchaudio.functional.forced_align(em[None], torch.tensor([[vocab[t] for t in tk]], dtype=torch.int32), blank=blank)
    frames: dict[int, list[int]] = {}
    k, prev = -1, blank
    for f, a in enumerate(ali[0].tolist()):
        if a != blank and a != prev:
            k += 1
        if a != blank:
            frames.setdefault(k, []).append(f)
        prev = a
    return [(min(frames[j]) * HOP, (max(frames[j]) + 1) * HOP) for j, t in enumerate(tk) if t == 'θ' and j in frames]


def _fricative(x: np.ndarray, sr: int, t0: float, t1: float) -> tuple[float, float]:
    """Ajusta el tramo a la fricción: tramas de 10 ms (±40 ms alrededor) con la energía aguda dominante."""
    n = int(sr * 0.01)
    a, b = int(max(0.0, t0 - 0.04) * sr), int(min(len(x) / sr, t1 + 0.04) * sr)
    f = np.fft.rfftfreq(n, 1 / sr)
    w = np.hanning(n)
    hfr = []
    for i in range(a, b - n, n):
        s = np.abs(np.fft.rfft(x[i:i + n] * w)) ** 2
        hfr.append(s[f >= 3500].sum() / (s.sum() + 1e-12))
    on = np.nonzero(np.array(hfr) > 0.5)[0]
    if not len(on):
        return t0, t1
    run = max(np.split(on, np.nonzero(np.diff(on) > 1)[0] + 1), key=len)
    return a / sr + run[0] * 0.01, a / sr + (run[-1] + 1) * 0.01


def _apply(x: np.ndarray, sr: int, spans: list[tuple[float, float]], atts: list[float]) -> np.ndarray:
    import torch

    n_fft, hop, ramp = 512, 128, 5
    win = torch.hann_window(n_fft)
    X = torch.stft(torch.from_numpy(x.astype(np.float32)), n_fft, hop, window=win, return_complex=True)
    mag, ph = X.abs().numpy(), X.angle().numpy()
    f = np.fft.rfftfreq(n_fft, 1 / sr)
    band = (f >= 1200) & (f <= 11000)
    T = mag.shape[1]
    gain = np.ones_like(mag)
    for (t0, t1), att in zip(spans, atts):
        c0, c1 = int(t0 * sr / hop), int(t1 * sr / hop) + 1
        for c in range(max(0, c0 - ramp), min(T, c1 + ramp)):
            w = 1 - (c0 - c) / (ramp + 1) if c < c0 else (1 - (c - c1 + 1) / (ramp + 1) if c >= c1 else 1.0)
            sm = np.convolve(mag[:, c], np.ones(9) / 9, mode='same') + 1e-9
            target = sm[band].mean() * 10 ** (-att / 20)
            g = np.ones(len(f))
            g[band] = np.minimum(1.0, target / sm[band])
            g[f > 11000] = 10 ** (-att / 20)
            gain[:, c] = np.minimum(gain[:, c], 1 - w * (1 - g))
    Y = torch.from_numpy(mag * gain) * torch.exp(1j * torch.from_numpy(ph))
    return torch.istft(Y, n_fft, hop, window=win, length=len(x)).numpy().astype(np.float32)


def _scores(em, spans) -> list[float]:
    """Por tramo: log p(θ) − max(log p(s), log p(f)) en su trama más favorable."""
    import torch

    v = _vocab()
    out = []
    for t0, t1 in spans:
        f0 = int(t0 / HOP)
        seg = em[f0:max(f0 + 1, int(np.ceil(t1 / HOP)))]
        out.append(float((seg[:, v['θ']] - torch.maximum(seg[:, v['s']], seg[:, v['f']])).max()))
    return out


def fix(x: np.ndarray, sr: int, phon: str) -> tuple[np.ndarray, dict]:
    """Devuelve el audio con cada θ corregida y un resumen: tramos, oídos como θ antes y después."""
    try:
        spans = [_fricative(x, sr, a, b) for a, b in _theta_spans(x, sr, phon)]
    except Exception as e:  # alineación imposible: se deja como estaba
        return x, {'spans': 0, 'error': str(e)}
    if not spans:
        return x, {'spans': 0}
    before = _scores(_emissions(x, sr), spans)
    table = np.array([_scores(_emissions(_apply(x, sr, spans, [a] * len(spans)), sr), spans) for a in CANDIDATES])
    atts = [CANDIDATES[i] for i in table.argmax(0)]
    return _apply(x, sr, spans, atts), {
        'spans': len(spans),
        'before': int(sum(s > 0 for s in before)),
        'after': int(sum(table.max(0) > 0)),
    }
