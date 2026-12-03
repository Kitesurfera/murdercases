"""Murdercase · compositor de música.

Las piezas se escriben como partitura en Python (tools/music/pieces/*.py) con estas ayudas: armonía con
voicings que conducen bien las voces, contrabajo que camina, escobillas, comping de piano, colchones de
cuerda, líneas improvisadas y fraseo «humano» para los solistas (swing, un poco por detrás del pulso,
dinámica por nota con CC11, scoops, vibrato retardado y caídas). Se guardan como MIDI y render.py las toca
con FluidSynth y el banco MuseScore General, pista a pista.
"""
from __future__ import annotations

import math
import random
from dataclasses import dataclass, field

import mido

NAMES = {'C': 0, 'C#': 1, 'Db': 1, 'D': 2, 'D#': 3, 'Eb': 3, 'E': 4, 'F': 5, 'F#': 6, 'Gb': 6, 'G': 7, 'G#': 8, 'Ab': 8, 'A': 9, 'A#': 10, 'Bb': 10, 'B': 11, 'Cb': 11}
SWING = 0.66


def pn(s: str) -> int:
    """'A4' → 69, 'Bb3' → 58."""
    return 12 * (int(s[-1]) + 1) + NAMES[s[:-1]]


# ---------------------------------------------------------------- armonía
# calidad: (notas para el bajo, voicing sin fundamental para el piano)
QUAL = {
    'm': ([0, 3, 7], [3, 7, 12]),
    'mM7': ([0, 3, 7, 11], [3, 7, 11]),
    'm7': ([0, 3, 7, 10], [3, 7, 10, 14]),
    'm9': ([0, 3, 7, 10], [3, 10, 14, 7]),
    'm6': ([0, 3, 7, 9], [3, 7, 9, 14]),
    'maj': ([0, 4, 7], [4, 7, 12]),
    'maj7': ([0, 4, 7, 11], [4, 7, 11, 14]),
    '6': ([0, 4, 7, 9], [4, 7, 9, 14]),
    '7': ([0, 4, 7, 10], [4, 9, 10, 14]),
    '9': ([0, 4, 7, 10], [4, 10, 14, 9]),
    '7b9': ([0, 4, 7, 10], [4, 10, 13, 20]),
    '7#5': ([0, 4, 8, 10], [4, 8, 10, 15]),
    'm7b5': ([0, 3, 6, 10], [3, 6, 10, 12]),
    'dim7': ([0, 3, 6, 9], [3, 6, 9, 12]),
    'sus': ([0, 5, 7, 10], [5, 10, 14, 7]),
}


@dataclass(frozen=True)
class Chord:
    root: int
    q: str

    @property
    def tones(self):
        return QUAL[self.q][0]

    @property
    def voice(self):
        return QUAL[self.q][1]

    def pcs(self):
        return {(self.root + i) % 12 for i in self.tones}


def chord(s: str) -> Chord:
    """'Bbmaj7' → Chord(10, 'maj7'); 'Dm' → Chord(2, 'm'); 'G' → mayor."""
    root = s[:2] if len(s) > 1 and s[1] in '#b' else s[:1]
    q = s[len(root):] or 'maj'
    if q not in QUAL:
        raise ValueError(f'acorde desconocido: {s}')
    return Chord(NAMES[root], q)


def bars(spec: list[str]) -> list[list[Chord]]:
    """['Dm DmM7', 'Gm7'] → acordes por compás (si hay dos, cada uno ocupa la mitad)."""
    return [[chord(x) for x in b.split()] for b in spec]


def scale_pcs(tonic: str, mode: str = 'minor') -> set[int]:
    t = NAMES[tonic]
    steps = {
        'minor': [0, 2, 3, 5, 7, 8, 10, 11],  # natural + sensible
        'dorian': [0, 2, 3, 5, 7, 9, 10],
        'major': [0, 2, 4, 5, 7, 9, 11],
        'blues': [0, 3, 5, 6, 7, 10],
        'phrygian': [0, 1, 3, 4, 5, 7, 8, 10],  # con la 3.ª mayor andaluza
        'harmonic': [0, 2, 3, 5, 7, 8, 11],
    }[mode]
    return {(t + s) % 12 for s in steps}


class Voicer:
    """Elige la inversión más cercana a la anterior (buena conducción de voces) dentro de un registro."""

    def __init__(self, lo=49, hi=75, span=14, center=60, start=None):
        self.lo, self.hi, self.span, self.center = lo, hi, span, center
        self.last = start or [center - 5, center, center + 4]

    def __call__(self, c: Chord, ints=None) -> list[int]:
        ints = ints or c.voice
        best = None
        for base in range(self.lo - 14, self.hi):
            if base % 12 != c.root:
                continue
            ps = sorted(base + i for i in ints)
            for inv in range(len(ps)):
                v = sorted(ps[inv:] + [p + 12 for p in ps[:inv]])
                if v[0] < self.lo or v[-1] > self.hi or v[-1] - v[0] > self.span:
                    continue
                cost = sum(min(abs(p - r) for r in self.last) for p in v) + abs(sum(v) / len(v) - self.center) * 0.3
                if best is None or cost < best[0]:
                    best = (cost, v)
        if best is None:  # registro imposible: se relaja
            base = self.center - ((self.center - c.root) % 12)
            best = (0, sorted(base + i for i in ints))
        self.last = best[1]
        return best[1]


# ---------------------------------------------------------------- partitura
@dataclass
class Inst:
    program: int
    bank: int = 0
    vol: int = 100
    pan: int = 64


class Score:
    def __init__(self, bpm: float, seed: int = 1, bpb: int = 4, swing: float = SWING):
        self.bpm, self.bpb, self.swing = bpm, bpb, swing
        self.rng = random.Random(seed)
        self.ev: dict[int, list] = {}
        self.insts: dict[int, Inst] = {}
        self.end = 0.0

    # tiempo
    def ms(self, x: float) -> float:
        return x / (60000 / self.bpm)

    def bar(self, i: int) -> float:
        return i * self.bpb

    # instrumentos
    def inst(self, ch: int, program: int, bank: int = 0, vol: int = 100, pan: int = 64, expr: int = 110):
        self.insts[ch] = Inst(program, bank, vol, pan)
        self.ev.setdefault(ch, [])
        self._add(ch, 0, mido.Message('control_change', channel=ch, control=0, value=bank), 0)
        self._add(ch, 0, mido.Message('program_change', channel=ch, program=program), 0)
        for k, v in ((7, vol), (10, pan), (91, 0), (93, 0), (11, expr)):
            self.cc(ch, 0, k, v)

    def _add(self, ch, beat, msg, order=1):
        self.ev.setdefault(ch, []).append((max(0.0, beat), order, msg))

    def note(self, ch: int, beat: float, dur: float, pitch: int, vel: float, sd: float = 8, late: float = 0) -> float:
        t = beat + self.ms(self.rng.gauss(late, sd)) if sd or late else beat
        v = int(max(1, min(127, vel + self.rng.gauss(0, 4))))
        self._add(ch, t, mido.Message('note_on', channel=ch, note=int(pitch), velocity=v), 2)
        self._add(ch, t + max(0.04, dur), mido.Message('note_off', channel=ch, note=int(pitch), velocity=0), 0)
        self.end = max(self.end, t + dur)
        return t

    def cc(self, ch: int, beat: float, ctl: int, val: float):
        self._add(ch, beat, mido.Message('control_change', channel=ch, control=ctl, value=int(max(0, min(127, val)))), 1)

    def bend(self, ch: int, beat: float, val: float):
        self._add(ch, beat, mido.Message('pitchwheel', channel=ch, pitch=int(max(-8192, min(8191, val)))), 1)

    def swell(self, ch: int, beat: float, dur: float, lo: float, hi: float, steps: int = 8, shape: str = 'arch'):
        """CC11 que sube y baja (arch), sube (up) o baja (down) durante `dur` pulsos."""
        for k in range(steps + 1):
            x = k / steps
            y = {'arch': math.sin(math.pi * x), 'up': x, 'down': 1 - x}[shape]
            self.cc(ch, beat + dur * x, 11, lo + (hi - lo) * y)

    def save(self, path: str, tail_beats: float = 6) -> float:
        mid = mido.MidiFile(ticks_per_beat=960)
        meta = mido.MidiTrack()
        meta.append(mido.MetaMessage('set_tempo', tempo=mido.bpm2tempo(self.bpm), time=0))
        if self.bpb != 4:
            meta.append(mido.MetaMessage('time_signature', numerator=self.bpb, denominator=4, time=0))
        mid.tracks.append(meta)
        for ch, evs in sorted(self.ev.items()):
            tr = mido.MidiTrack()
            evs.sort(key=lambda e: (e[0], e[1]))
            now = 0
            for b, _, msg in evs:
                tick = int(round(b * 960))
                tr.append(msg.copy(time=max(0, tick - now)))
                now = max(now, tick)
            mid.tracks.append(tr)
        mid.save(path)
        return (self.end + tail_beats) * 60 / self.bpm


# ---------------------------------------------------------------- contrabajo
class Bass:
    def __init__(self, s: Score, ch: int, lo: int = 31, hi: int = 50, scale: set[int] | None = None, late: float = -4):
        self.s, self.ch, self.lo, self.hi, self.scale, self.late = s, ch, lo, hi, scale or set(), late
        self.last = (lo + hi) // 2

    def near(self, pc: int, ref: int | None = None) -> int:
        ref = self.last if ref is None else ref
        return min((p for p in range(self.lo, self.hi + 1) if p % 12 == pc), key=lambda p: (abs(p - ref), p))

    def play(self, beat, dur, p, vel, sd=5):
        self.s.note(self.ch, beat, dur, max(self.lo - 2, min(self.hi + 2, p)), vel, sd, self.late)
        self.last = p

    def two(self, beat: float, cs: list[Chord], nxt: Chord, vel: float, push: float = 0.3):
        """A dos: fundamental en el 1 y quinta (o el acorde siguiente) en el 3; a veces una corchea que empuja."""
        rng = self.s.rng
        if len(cs) == 1:
            r = self.near(cs[0].root)
            self.play(beat, 1.85, r, vel + 6)
            self.play(beat + 2, 1.6, self.near((cs[0].root + 7) % 12, r), vel)
        else:
            for k, c in enumerate(cs):
                self.play(beat + 2 * k, 1.85, self.near(c.root), vel + (6 if k == 0 else 0))
        if rng.random() < push:
            tgt = self.near(nxt.root)
            self.s.note(self.ch, beat + 3 + self.s.swing, 0.3, tgt + rng.choice([-1, 1]), vel - 18, 5, self.late)

    def walk(self, beat: float, cs: list[Chord], nxt: Chord, vel: float):
        """Cuatro negras: fundamental, notas del acorde o de paso, y aproximación cromática al siguiente."""
        rng = self.s.rng
        if len(cs) == 1:
            c = cs[0]
            r = self.near(c.root)
            tgt = self.near(nxt.root, r)
            d = 1 if tgt > r else -1 if tgt < r else rng.choice([-1, 1])
            tones = [p for p in range(self.lo, self.hi + 1) if (p - c.root) % 12 in c.tones]
            scale = [p for p in range(self.lo, self.hi + 1) if p % 12 in self.scale or (p - c.root) % 12 in c.tones]
            n2 = min([p for p in tones if (p - r) * d > 0] or [r + 7 * d], key=lambda p: abs(p - (r + 4 * d)))
            app = tgt - d if rng.random() < 0.7 else tgt + d
            n3c = [p for p in scale if p not in (n2, app) and abs(p - app) <= 3 and (p - n2) * d >= 0]
            n3 = rng.choice(n3c) if n3c else n2 + 2 * d
            line = [r, n2, n3, app]
        else:
            p1 = self.near(cs[0].root)
            p3 = self.near(cs[1].root, p1)
            d = 1 if p3 >= p1 else -1
            tgt = self.near(nxt.root, p3)
            d2 = 1 if tgt >= p3 else -1
            line = [p1, p3 - d, p3, tgt - d2]
        for k, p in enumerate(line):
            p = max(self.lo, min(self.hi, p))
            self.play(beat + k, 0.88, p, vel + (6 if k in (0, 2) else 0))
            if k == 2 and rng.random() < 0.1:
                self.s.note(self.ch, beat + k + self.s.swing, 0.2, p, vel - 30, 4, self.late)
        self.last = line[-1]

    def pattern(self, beat: float, c: Chord, pat: list[tuple[float, float, int]], vel: float):
        """Patrón libre: (inicio, duración, intervalo sobre la fundamental; 12 = octava, 7 = quinta…)."""
        r = self.near(c.root)
        for s, d, iv in pat:
            self.s.note(self.ch, beat + s, d, r + iv, vel + (6 if s == 0 else 0), 5, self.late)
        self.last = r


# ---------------------------------------------------------------- batería con escobillas
BR = dict(kick=36, tap=38, slap=39, swirl=40, hh=44, hhc=42, ride=51, bell=53, crash=49, ride2=59)


def brushes(s: Score, ch: int, beat: float, e: float, style: str = 'ballad', fill: bool = False, ride: bool = False):
    """Estilos: ballad (barrido + golpes en 2 y 4), swing (patrón de ride con la escobilla), waltz (3/4),
    latin (bolero/habanera suave), train (shuffle de tren). `e` escala la intensidad."""
    sw = s.swing
    if style == 'waltz':
        s.note(ch, beat, 2.9, BR['swirl'], 50 * e, 4)
        s.note(ch, beat + 1, 0.2, BR['tap'], 38 * e, 5)
        s.note(ch, beat + 2, 0.2, BR['tap'], 34 * e, 5)
        s.note(ch, beat + 1, 0.2, BR['hh'], 36 * e, 4)
        s.note(ch, beat + 2, 0.2, BR['hh'], 36 * e, 4)
        if ride:
            for b, a in ((0, 0), (1, 6), (1 + sw, -10), (2, 4)):
                s.note(ch, beat + b, 0.2, BR['ride'], (40 + a) * e, 4, 3)
        if fill:
            for k in range(3):
                s.note(ch, beat + 2 + k / 3, 0.1, BR['tap'], (32 + 8 * k) * e, 5)
        return
    if style == 'train':
        # Shuffle de tren: golpes en todas las corcheas, acento en el 2 y el 4.
        for k in range(8):
            b = k // 2 + (sw if k % 2 else 0)
            acc = 12 if k in (2, 6) else 0
            s.note(ch, beat + b, 0.12, BR['tap'], (30 + acc + (6 if k % 2 == 0 else 0)) * e, 4)
        s.note(ch, beat, 1.95, BR['swirl'], 34 * e, 4)
        s.note(ch, beat + 2, 1.95, BR['swirl'], 30 * e, 4)
        for b in (1, 3):
            s.note(ch, beat + b, 0.2, BR['hh'], 40 * e, 4)
        return
    if style == 'latin':
        # Bolero/habanera: barrido largo y golpes en el ritmo de habanera (1, 2.75?, 3, 4).
        s.note(ch, beat, 3.9, BR['swirl'], 40 * e, 4)
        for b, v in ((0, 36), (1.5, 30), (2, 34), (3, 30)):
            s.note(ch, beat + b, 0.15, BR['tap'], v * e, 5)
        s.note(ch, beat + 1, 0.2, BR['hh'], 30 * e, 4)
        s.note(ch, beat + 3, 0.2, BR['hh'], 30 * e, 4)
        return
    for b in (0, 2):
        s.note(ch, beat + b, 1.95, BR['swirl'], 52 * e, 4)
    for b in (1, 3):
        s.note(ch, beat + b, 0.2, BR['hh'], 40 * e, 4)
    if style == 'ballad':
        for b in (1, 3):
            s.note(ch, beat + b, 0.2, BR['tap'], 40 * e, 5)
    else:
        inst = BR['ride'] if ride else BR['tap']
        base = 42 if ride else 36
        for b, a in ((0, 0), (1, 8), (1 + sw, -10), (2, 0), (3, 8), (3 + sw, -10)):
            s.note(ch, beat + b, 0.2, inst, (base + a) * e, 4, 3)
        for b in range(4):
            s.note(ch, beat + b, 0.2, BR['kick'], 18 * e, 4)
    if fill:
        for k in range(6):
            s.note(ch, beat + 2 + k / 3, 0.1, BR['tap'], (32 + 6 * k) * e, 5)


# ---------------------------------------------------------------- piano y colchones
COMP = {
    'whole': [(0, 3.7)],
    'charleston': [(0, 1.4), (1 + SWING, 2.0)],
    'anticip': [(-1 + SWING, 1.6), (2, 1.8)],
    'two': [(0, 1.8), (2 + SWING, 1.2)],
    'sparse': [(0, 2.6)],
    'waltz': [(0, 0.9), (1, 0.6), (2, 0.6)],
    'waltz2': [(0, 2.7)],
    # Corcheas rectas (bossa, bolero, ostinatos).
    'bossa': [(0, 1.4), (1.5, 1.4), (3, 0.9)],
    'bossa2': [(0, 0.9), (1.5, 0.9), (2.5, 1.4)],
    'stab': [(0, 0.35), (2.5, 0.35)],
    'stab2': [(0.5, 0.35), (3, 0.6)],
}


def comp(s: Score, ch: int, beat: float, cs: list[Chord], voicer: Voicer, vel: float, pats=('whole', 'charleston'), pedal: bool = True, roll=(4, 14)):
    rng = s.rng
    if len(cs) == 2:
        half = s.bpb / 2
        for k, c in enumerate(cs):
            _chord(s, ch, beat + k * half, half * 0.95, voicer(c), vel + (4 if k == 0 else 0), pedal, roll)
        return
    for off, d in COMP[rng.choice(pats)]:
        _chord(s, ch, beat + off, d, voicer(cs[0]), vel + rng.randint(-3, 4), pedal, roll)


def _chord(s, ch, beat, dur, v, vel, pedal, roll):
    if pedal:
        s.cc(ch, beat - 0.02, 64, 0)
    r = 0.0
    for p in v:
        s.note(ch, beat + s.ms(r), dur, p, vel, 6)
        r += s.rng.uniform(*roll)
    if pedal:
        s.cc(ch, beat + 0.05, 64, 100)


def pad(s: Score, ch: int, beat: float, cs: list[Chord], vel: float, lo=55, hi=79, swell=(60, 105), voices=3):
    span = s.bpb / len(cs)
    v = Voicer(lo, hi, span=16, center=(lo + hi) // 2)
    for k, c in enumerate(cs):
        ints = (c.voice + [7])[:voices]
        for p in v(c, ints):
            s.note(ch, beat + k * span, span * 0.98, p, vel, 10)
    s.swell(ch, beat, s.bpb, *swell)


# ---------------------------------------------------------------- solistas
@dataclass
class Phrasing:
    late: float = 14  # ms por detrás del pulso
    sd: float = 12
    vel: tuple = (62, 84)  # de suave a fuerte (según la energía)
    cc: tuple = (78, 104)  # CC11: entrada y pico de cada nota
    scoop: float = 0.3
    fall: float = 0.35
    vibrato: int = 50  # profundidad máxima (CC1) en las notas largas
    grace: float = 0.15


SOFT_SAX = Phrasing(late=16, sd=12, vel=(54, 72), cc=(72, 96), scoop=0.18, fall=0.2, vibrato=38, grace=0.1)
MUTED_TPT = Phrasing(late=10, sd=10, vel=(58, 80), cc=(76, 104), scoop=0.25, fall=0.3, vibrato=44, grace=0.12)
CLEAN = Phrasing(late=6, sd=8, vel=(56, 78), cc=(90, 110), scoop=0, fall=0, vibrato=0, grace=0.08)
STRINGY = Phrasing(late=8, sd=10, vel=(58, 82), cc=(70, 112), scoop=0.05, fall=0, vibrato=48, grace=0.05)


def lead(s: Score, ch: int, beat0: float, phrase, e: float, ph: Phrasing = SOFT_SAX):
    """Frase del solista: [(inicio, duración, 'A4' o midi), …] relativa a beat0."""
    rng = s.rng
    for i, (st, d, name) in enumerate(phrase):
        p = pn(name) if isinstance(name, str) else name
        t = beat0 + st
        last = i == len(phrase) - 1
        gap = (phrase[i + 1][0] - (st + d)) if not last else 4
        legato = d * (0.98 if gap < 0.1 else 0.9)
        vel = ph.vel[0] + (ph.vel[1] - ph.vel[0]) * max(0, min(1, e)) + (5 if d >= 1.5 else 0)
        if ph.cc[0] < 127:
            s.cc(ch, t - 0.01, 11, ph.cc[0])
            for k in range(1, 7):
                x = k / 6
                shape = math.sin(min(1, x * 1.6) * math.pi / 2) * (1 - 0.25 * max(0, x - 0.6) / 0.4)
                s.cc(ch, t + legato * x * 0.95, 11, ph.cc[0] + (ph.cc[1] - ph.cc[0]) * shape)
        if ph.scoop and d >= 0.6 and rng.random() < ph.scoop:
            for k in range(6):
                s.bend(ch, t + s.ms(ph.late) + k * 0.025, -1200 * (1 - k / 5))
        if ph.vibrato and d >= 1.4:
            s.cc(ch, t, 1, 0)
            for k in range(1, 7):
                s.cc(ch, t + legato * (0.35 + 0.08 * k), 1, min(ph.vibrato, ph.vibrato * k / 6))
            s.cc(ch, t + legato + 0.02, 1, 0)
        if ph.fall and (last or gap > 1.2) and d >= 1 and rng.random() < ph.fall:
            for k in range(8):
                s.bend(ch, t + legato * 0.85 + k * 0.03, -500 * k)
            s.bend(ch, t + legato + 0.08, 0)
        if ph.grace and d >= 1 and st % 1 == 0 and rng.random() < ph.grace:
            s.note(ch, t - 0.09, 0.08, p - rng.choice([1, 2]), vel * 0.7, 6, ph.late)
        s.note(ch, t, legato, p, vel, ph.sd, ph.late)
        s.bend(ch, t + legato + 0.01, 0)


RHYTHMS = [  # células de dos compases (inicio, duración) en pulsos; las corcheas van con swing
    [(0, 1), (1, SWING), (1 + SWING, 1 - SWING), (2, 1), (3, 1.5), (5 + SWING, 1 - SWING), (6, 2)],
    [(0.0 + SWING, 1 - SWING), (1, SWING), (1 + SWING, 1 - SWING), (2, SWING), (2 + SWING, 1 - SWING), (3, 2), (6, 1.5)],
    [(0, 1.5), (1 + SWING, 1 - SWING), (2, 1), (3, 1), (4, 3)],
    [(1, SWING), (1 + SWING, 1 - SWING), (2, SWING), (2 + SWING, 1 - SWING), (3, SWING), (3 + SWING, 1 - SWING), (4, 2.5)],
    [(0, 2), (2, 1), (3, 1), (4, 1), (5, 2.5)],
]


def improvise(s: Score, ch: int, beat0: float, prog: list[list[Chord]], scale: set[int], lo: int, hi: int, e: float, ph: Phrasing = CLEAN, swing_cells=None, start: int | None = None):
    """Línea «improvisada» por frases de dos compases: notas del acorde en los tiempos fuertes, de paso
    por la escala en los débiles, casi siempre por grados, y cada frase acaba en nota del acorde. La
    segunda frase de cada pareja repite el ritmo de la primera (como hace un solista), y entre frases respira."""
    rng = s.rng
    cells = swing_cells or RHYTHMS
    cur = start or (lo + hi) // 2
    d = 1
    out = []
    bpb = s.bpb

    def chord_at(b):
        bi = int(b // bpb)
        if bi >= len(prog):
            bi = len(prog) - 1
        cs = prog[bi]
        return cs[0] if len(cs) == 1 or (b % bpb) < bpb / 2 else cs[1]

    i = 0
    prev_cell = None
    while i + 1 < len(prog):
        cell = prev_cell if (prev_cell and rng.random() < 0.5) else rng.choice(cells)
        prev_cell = None if prev_cell else cell
        for k, (st, du) in enumerate(cell):
            b = i * bpb + st
            c = chord_at(b)
            strong = abs(st - round(st)) < 1e-6
            if strong:
                cands = [p for p in range(lo, hi + 1) if p % 12 in c.pcs() and p != cur]
            else:
                cands = [p for p in range(lo, hi + 1) if (p % 12 in scale or p % 12 in c.pcs()) and 0 < abs(p - cur) <= 3]
            if not cands:
                cands = [p for p in range(lo, hi + 1) if p % 12 in c.pcs()]
            pref = [p for p in cands if (p - cur) * d > 0] or cands
            nxt = min(pref, key=lambda p: abs(p - (cur + d * (2 if strong else 1))) + rng.random() * 1.5)
            if nxt >= hi - 2 or nxt <= lo + 2 or rng.random() < 0.22:
                d = -d
            last = k == len(cell) - 1
            if last:  # final de frase en nota del acorde, preferiblemente 3.ª o 7.ª
                good = [p for p in range(lo, hi + 1) if (p - c.root) % 12 in (3, 4, 10, 11, 0)]
                nxt = min(good, key=lambda p: abs(p - nxt))
            out.append((b, du * 0.95, nxt))
            cur = nxt
        i += 2
    lead(s, ch, beat0, out, e, ph)
    return cur


# ---------------------------------------------------------------- forma
@dataclass
class Section:
    name: str
    prog: list[list[Chord]]
    melody: list | None = None
    energy: float = 1.0
    extra: dict = field(default_factory=dict)


def walk_form(sections: list[Section]):
    """Recorre la forma compás a compás: (sección, índice en la sección, acordes, acorde siguiente, inicio)."""
    flat = [(sec, i, cs) for sec in sections for i, cs in enumerate(sec.prog)]
    out = []
    for k, (sec, i, cs) in enumerate(flat):
        nxt = flat[(k + 1) % len(flat)][2][0]
        out.append((sec, i, cs, nxt, k))
    return out
