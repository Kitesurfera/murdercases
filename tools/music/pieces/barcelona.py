"""«Noche en el Paralelo»: habanera de cine negro en la menor, tema de la campaña «Barcelona, 1929».
Guitarra española con el ritmo de habanera y la cadencia andaluza (la menor, sol, fa, mi), contrabajo en
el mismo ritmo, la trompeta con sordina canta el tema, castañuelas suaves y un acordeón de cabaret."""
from mclib import (MUTED_TPT, Bass, Phrasing, Score, Section, Voicer, bars, brushes, comp, lead, pad, pn, scale_pcs, walk_form)

META = dict(id='barcelona', title='Noche en el Paralelo', moods=['calm', 'hot'], campaign='barcelona', seed=97, levels={24: -24.5, 59: -20.0, 21: -24.0, 'drums': -30.0})

A = bars(['Am', 'G', 'F', 'E7', 'Am', 'G', 'F', 'E7',
          'Dm7', 'G7', 'Cmaj7', 'Fmaj7', 'Dm7', 'E7b9', 'Am', 'E7'])
INTRO = bars(['Am', 'G', 'F', 'E7'])
END = bars(['Dm7', 'E7b9', 'Am'])

THEME = [
    [(0, 1.5, 'E5'), (1.5, 0.5, 'F5'), (2, 1, 'E5'), (3, 1, 'C5')],
    [(0, 1.5, 'D5'), (1.5, 0.5, 'C5'), (2, 2, 'B4')],
    [(0, 1.5, 'C5'), (1.5, 0.5, 'B4'), (2, 1, 'A4'), (3, 1, 'C5')],
    [(0, 3, 'B4'), (3, 0.5, 'G#4'), (3.5, 0.5, 'A4')],
    [(0, 1.5, 'E5'), (1.5, 0.5, 'F5'), (2, 1, 'E5'), (3, 1, 'A5')],
    [(0, 1.5, 'G5'), (1.5, 0.5, 'F5'), (2, 2, 'D5')],
    [(0, 1, 'C5'), (1, 1, 'A4'), (2, 1, 'F4'), (3, 1, 'A4')],
    [(0, 3.5, 'G#4')],
    [(0, 1.5, 'F4'), (1.5, 0.5, 'A4'), (2, 1, 'D5'), (3, 1, 'F5')],
    [(0, 2, 'F5'), (2, 1, 'D5'), (3, 1, 'B4')],
    [(0, 1.5, 'E5'), (1.5, 0.5, 'D5'), (2, 2, 'C5')],
    [(0, 1, 'A4'), (1, 1, 'C5'), (2, 2, 'E5')],
    [(0, 1.5, 'D5'), (1.5, 0.5, 'C5'), (2, 1, 'A4'), (3, 1, 'F4')],
    [(0, 2, 'G#4'), (2, 1, 'B4'), (3, 1, 'D5')],
    [(0, 3, 'C5'), (3, 1, 'B4')],
    [(0, 3, 'A4')],
]

HAB_BASS = [(0, 1.4, 0), (1.5, 0.45, 7), (2, 0.9, 12), (3, 0.9, 7)]
ACC = Phrasing(late=6, sd=7, vel=(50, 66), cc=(70, 100), scoop=0, fall=0, vibrato=18, grace=0.1)
BASS, GTR, TPT, ACCC, DR = 0, 1, 2, 3, 9


def guitar(s: Score, ch: int, b: float, c, v: Voicer, e: float):
    """Rasgueo de habanera: 1, «y» del 2, 3, 4; el primero arpegiado hacia arriba."""
    notes = v(c, c.voice[:3] + [12])
    for st, d, vel, roll in ((0, 1.4, 50, 22), (1.5, 0.45, 40, 8), (2, 0.9, 46, 10), (3, 0.9, 42, 8)):
        for j, p in enumerate(notes):
            s.note(ch, b + st + s.ms(roll * j), d, p, vel * e, 4)


def castanets(s: Score, b: float, e: float, busy: bool):
    hits = [(0, 30), (1.5, 24), (1.75, 20), (2, 28)] + ([(3, 22), (3.5, 20)] if busy else [])
    for st, vel in hits:
        s.note(DR, b + st, 0.1, 85, vel * e, 4)


def compose(seed: int) -> Score:
    s = Score(80, seed, swing=0.5)
    s.inst(BASS, 32, vol=110, pan=60)
    s.inst(GTR, 24, vol=100, pan=42)
    s.inst(TPT, 59, vol=96, pan=72)
    s.inst(ACCC, 21, vol=90, pan=24)
    s.inst(DR, 40, vol=100)
    bass = Bass(s, BASS, scale=scale_pcs('A', 'phrygian') | scale_pcs('A'))
    v = Voicer(52, 71, span=14, center=61)
    form = [Section('intro', INTRO, None, 0.7), Section('head', A, THEME, 0.85), Section('acc', A[:8], None, 0.85),
            Section('head2', A[8:], THEME[8:], 0.95), Section('end', END, None, 0.75)]
    for sec, i, cs, nxt, k in walk_form(form):
        b = s.bar(k)
        e = sec.energy
        c = cs[0]
        if sec.name == 'end':
            if i < 2:
                bass.pattern(b, c, HAB_BASS, 70)
                guitar(s, GTR, b, c, v, 0.75)
                brushes(s, DR, b, 0.6, 'latin')
                lead(s, TPT, b, [[(0, 1.5, 'F5'), (1.5, 0.5, 'E5'), (2, 2, 'D5')], [(0, 2, 'B4'), (2, 1, 'G#4'), (3, 1, 'B4')]][i], 0.8, MUTED_TPT)
            else:
                bass.play(b, 6, pn('A1') + 12, 70)
                for j, n in enumerate(('A2', 'E3', 'A3', 'C4', 'E4', 'A4')):
                    s.note(GTR, b + j * 0.06, 6, pn(n), 50)
                lead(s, TPT, b, [(0.5, 4, 'A4')], 0.7, MUTED_TPT)
                s.note(DR, b, 0.1, 85, 30)
            continue
        if sec.name == 'intro':
            guitar(s, GTR, b, c, v, 0.75)
            if i >= 2:
                bass.pattern(b, c, HAB_BASS, 64)
                castanets(s, b, 0.8, False)
            continue
        bass.pattern(b, c, HAB_BASS, 74 * e)
        guitar(s, GTR, b, c, v, e)
        brushes(s, DR, b, e * 0.8, 'latin')
        castanets(s, b, e, sec.name == 'head2')
        mel = sec.melody[i] if sec.melody and i < len(sec.melody) else None
        if mel:
            lead(s, TPT, b, mel, e, MUTED_TPT)
        if sec.name == 'acc':
            # Interludio: el acordeón toca el tema en voz baja, una octava abajo y con colchón.
            lead(s, ACCC, b, [(st, d, pn(n) - 12) for st, d, n in THEME[i]], e, ACC)
        if sec.name == 'head2':
            pad(s, ACCC, b, cs, 40 * e, lo=57, hi=72, swell=(50, 86))
    return s
