"""«Bolero para un sospechoso»: bolero de cine negro en sol menor, tema de la campaña de San Valentín.
Guitarra española con el ritmo de bolero, contrabajo, bongós suaves con escobillas, el vibráfono y la
trompeta con sordina se reparten el tema, y las cuerdas entran en la segunda vuelta."""
from mclib import (MUTED_TPT, Bass, Phrasing, Score, Section, Voicer, bars, brushes, lead, pad, pn, scale_pcs, walk_form)

META = dict(id='cupido', title='Bolero para un sospechoso', moods=['calm', 'hot'], campaign='cupido', seed=113, levels={24: -24.5, 11: -21.5, 59: -19.5, 49: -27.0, 'drums': -29.5})

A = bars(['Gm9', 'Gm9', 'Cm9', 'Cm9', 'Am7b5', 'D7b9', 'Gm9', 'D7#5',
          'Gm9', 'Gm9', 'Cm9', 'F7', 'Bbmaj7', 'Ebmaj7', 'Am7b5 D7b9', 'Gm9'])
INTRO = bars(['Ebmaj7', 'D7#5', 'Ebmaj7', 'D7b9'])
END = bars(['Ebmaj7', 'D7b9', 'Gm9'])

THEME = [
    [(0, 1.5, 'D5'), (1.5, 0.5, 'C5'), (2, 1, 'Bb4'), (3, 1, 'A4')],
    [(0, 3, 'Bb4'), (3, 1, 'G4')],
    [(0, 1.5, 'Eb5'), (1.5, 0.5, 'D5'), (2, 1, 'C5'), (3, 1, 'Bb4')],
    [(0, 3, 'C5'), (3, 1, 'G4')],
    [(0, 1.5, 'C5'), (1.5, 0.5, 'Bb4'), (2, 1, 'A4'), (3, 1, 'Eb5')],
    [(0, 2, 'D5'), (2, 1, 'C5'), (3, 1, 'F#4')],
    [(0, 3, 'G4')],
    [(2, 1, 'A4'), (3, 1, 'Bb4')],
    [(0, 1.5, 'D5'), (1.5, 0.5, 'C5'), (2, 1, 'Bb4'), (3, 1, 'A4')],
    [(0, 3, 'Bb4'), (3, 1, 'D5')],
    [(0, 1.5, 'G5'), (1.5, 0.5, 'F5'), (2, 1, 'Eb5'), (3, 1, 'D5')],
    [(0, 3, 'Eb5'), (3, 1, 'C5')],
    [(0, 1.5, 'D5'), (1.5, 0.5, 'C5'), (2, 1, 'Bb4'), (3, 1, 'F4')],
    [(0, 3, 'G4'), (3, 1, 'Bb4')],
    [(0, 1, 'A4'), (1, 1, 'C5'), (2, 1, 'F#4'), (3, 1, 'A4')],
    [(0, 3.5, 'G4')],
]

VIBES = Phrasing(late=4, sd=7, vel=(52, 72), cc=(127, 127), scoop=0, fall=0, vibrato=0, grace=0.06)
BOLERO_BASS = [(0, 1.4, 0), (1.5, 0.45, 7), (2, 1.9, 7)]
BASS, GTR, VIB, TPT, STR, DR = 0, 1, 2, 3, 4, 9


def guitar(s: Score, b: float, c, v: Voicer, e: float):
    """Bolero: corchea con puntillo y semicorchea en el 1, y negras en el 3 y el 4."""
    notes = v(c, c.voice[:3])
    for st, d, vel in ((0, 0.7, 46), (0.75, 0.2, 34), (1, 0.45, 38), (2, 0.9, 42), (3, 0.9, 38)):
        for j, p in enumerate(notes):
            s.note(GTR, b + st + s.ms(9 * j), d, p, vel * e, 4)


def bongos(s: Score, b: float, e: float):
    for st, n, vel in ((0, 61, 30), (0.5, 60, 22), (1, 60, 26), (1.5, 61, 22), (2, 60, 30), (2.5, 60, 20), (3, 61, 26), (3.5, 60, 24)):
        s.note(DR, b + st, 0.12, n, vel * e, 5)


def compose(seed: int) -> Score:
    s = Score(76, seed, swing=0.5)
    s.inst(BASS, 32, vol=110, pan=60)
    s.inst(GTR, 24, vol=100, pan=42)
    s.inst(VIB, 11, vol=100, pan=76)
    s.inst(TPT, 59, vol=96, pan=56)
    s.inst(STR, 49, vol=72, pan=64)
    s.inst(DR, 40, vol=100)
    bass = Bass(s, BASS, scale=scale_pcs('G'))
    v = Voicer(52, 70, span=12, center=60)
    form = [Section('intro', INTRO, None, 0.7), Section('vib', A, THEME, 0.8), Section('tpt', A, THEME, 0.9), Section('end', END, None, 0.75)]
    for sec, i, cs, nxt, k in walk_form(form):
        b = s.bar(k)
        e = sec.energy
        if sec.name == 'end':
            if i < 2:
                bass.pattern(b, cs[0], BOLERO_BASS, 70)
                guitar(s, b, cs[0], v, 0.75)
                brushes(s, DR, b, 0.6, 'latin')
                lead(s, TPT, b, [[(0, 1.5, 'G5'), (1.5, 0.5, 'F5'), (2, 2, 'Eb5')], [(0, 2, 'D5'), (2, 1, 'C5'), (3, 1, 'A4')]][i], 0.8, MUTED_TPT)
                pad(s, STR, b, cs, 40, swell=(60, 90))
            else:
                bass.play(b, 6, pn('G1') + 12, 68)
                for j, n in enumerate(('G2', 'D3', 'Bb3', 'F4', 'A4')):
                    s.note(GTR, b + j * 0.07, 6, pn(n), 46)
                s.note(VIB, b + 0.5, 4, pn('D6'), 40)
                s.note(VIB, b + 1, 4, pn('G6'), 34)
                s.note(DR, b, 3, 40, 30)
            continue
        if sec.name == 'intro':
            guitar(s, b, cs[0], v, 0.75)
            if i >= 2:
                bass.pattern(b, cs[0], BOLERO_BASS, 64)
                bongos(s, b, 0.7)
            continue
        if len(cs) == 1:
            bass.pattern(b, cs[0], BOLERO_BASS, 72 * e)
            guitar(s, b, cs[0], v, e)
        else:
            for h, c in enumerate(cs):
                bass.pattern(b + 2 * h, c, [(0, 1.4, 0), (1.5, 0.45, 7)], 72 * e)
                notes = v(c, c.voice[:3])
                for j, p in enumerate(notes):
                    s.note(GTR, b + 2 * h + s.ms(9 * j), 1.8, p, 42 * e, 4)
        brushes(s, DR, b, e * 0.7, 'latin')
        bongos(s, b, e)
        mel = sec.melody[i] if sec.melody and i < len(sec.melody) else None
        if mel:
            if sec.name == 'vib':
                lead(s, VIB, b, mel, e, VIBES)
            else:
                lead(s, TPT, b, mel, e, MUTED_TPT)
                pad(s, STR, b, cs, 46 * e, swell=(50, 90))
    return s
