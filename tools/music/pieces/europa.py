"""«Coche cama»: jazz manouche en re menor, tema de la campaña «Europa Express».
La guitarra hace «la pompe» (golpe en cada negra, seco en el 2 y el 4), el contrabajo marca 1 y 3, el
violín canta el tema, el acordeón lo contesta y las escobillas imitan el traqueteo del tren."""
from mclib import (Bass, Phrasing, Score, Section, Voicer, bars, brushes, improvise, lead, pad, pn, scale_pcs, walk_form)

META = dict(id='europa', title='Coche cama', moods=['calm', 'hot'], campaign='europa', seed=83, levels={40: -21.0, 21: -22.5, 25: -24.0, 'drums': -30.0})

A = bars(['Dm6', 'Dm6', 'Gm6', 'Gm6', 'Dm6', 'Dm6', 'Em7b5 A7b9', 'Dm6',
          'Dm6', 'Dm6', 'Gm6', 'Gm6', 'Bb7', 'A7b9', 'Dm6', 'A7b9'])
INTRO = bars(['Dm6', 'A7b9', 'Dm6', 'A7b9'])
END = bars(['Gm6', 'A7b9', 'Dm6'])

THEME = [
    [(0, 0.66, 'A4'), (0.66, 0.34, 'Bb4'), (1, 1, 'A4'), (2, 0.66, 'F4'), (2.66, 0.34, 'D4'), (3, 1, 'A4')],
    [(0, 3, 'F4')],
    [(0, 0.66, 'Bb4'), (0.66, 0.34, 'C5'), (1, 1, 'Bb4'), (2, 0.66, 'G4'), (2.66, 0.34, 'D4'), (3, 1, 'Bb4')],
    [(0, 3, 'G4')],
    [(0, 1, 'A4'), (1, 1, 'D5'), (2, 1, 'F5'), (3, 1, 'E5')],
    [(0, 2, 'D5'), (2, 1, 'C#5'), (3, 1, 'D5')],
    [(0, 1, 'Bb4'), (1, 1, 'G4'), (2, 1, 'G4'), (3, 1, 'E4')],
    [(0, 3, 'D4')],
    [(0, 0.66, 'A4'), (0.66, 0.34, 'Bb4'), (1, 1, 'A4'), (2, 0.66, 'F4'), (2.66, 0.34, 'D4'), (3, 1, 'A4')],
    [(0, 3, 'F4')],
    [(0, 0.66, 'Bb4'), (0.66, 0.34, 'C5'), (1, 1, 'Bb4'), (2, 0.66, 'G4'), (2.66, 0.34, 'D4'), (3, 1, 'Bb4')],
    [(0, 2, 'D5'), (2, 2, 'G5')],
    [(0, 1, 'F5'), (1, 1, 'D5'), (2, 1, 'Ab4'), (3, 1, 'F4')],
    [(0, 2, 'E4'), (2, 1, 'G4'), (3, 1, 'C#5')],
    [(0, 3, 'D5')],
    [(2.66, 0.34, 'G#4'), (3, 1, 'A4')],
]

VIOLIN = Phrasing(late=8, sd=8, vel=(58, 80), cc=(72, 112), scoop=0.12, fall=0.05, vibrato=56, grace=0.2)
ACC = Phrasing(late=6, sd=7, vel=(54, 72), cc=(74, 104), scoop=0, fall=0, vibrato=16, grace=0.1)
BASS, GTR, VLN, ACCC, DR = 0, 1, 2, 3, 9


def pompe(s: Score, ch: int, beat: float, cs, v: Voicer, e: float):
    """La pompe: rasgueo en cada negra; el 2 y el 4 cortos y más fuertes."""
    half = s.bpb / 2
    for q in range(4):
        c = cs[0] if len(cs) == 1 or q < half else cs[1]
        notes = v(c, [0, 7, 12 + c.tones[1], 12 + (9 if c.q == 'm6' else c.tones[-1])])
        strong = q % 2 == 1
        dur = 0.22 if strong else 0.5
        for j, p in enumerate(notes):
            s.note(ch, beat + q + s.ms(4 * j), dur, p, (54 if strong else 44) * e, 4)


def compose(seed: int) -> Score:
    s = Score(118, seed, swing=0.64)
    s.inst(BASS, 32, vol=110, pan=58)
    s.inst(GTR, 25, vol=96, pan=40)
    s.inst(VLN, 40, vol=100, pan=76)
    s.inst(ACCC, 21, vol=96, pan=28)
    s.inst(DR, 40, vol=100)
    bass = Bass(s, BASS, scale=scale_pcs('D'))
    v = Voicer(45, 66, span=19, center=55)
    form = [Section('intro', INTRO, None, 0.7), Section('head', A, THEME, 0.85), Section('acc', A[:8], None, 0.85),
            Section('vsolo', A[8:], None, 0.9), Section('head2', A, THEME, 0.95), Section('end', END, None, 0.85)]
    for sec, i, cs, nxt, k in walk_form(form):
        b = s.bar(k)
        e = sec.energy
        if sec.name == 'end':
            if i < 2:
                bass.two(b, cs, nxt, 76, push=0)
                pompe(s, GTR, b, cs, v, 0.8)
                brushes(s, DR, b, 0.7, 'train')
                lead(s, VLN, b, [[(0, 1, 'Bb4'), (1, 1, 'G4'), (2, 1, 'E4'), (3, 1, 'C#4')], [(0, 2, 'E4'), (2, 1, 'G4'), (3, 1, 'C#5')]][i], 0.85, VIOLIN)
            else:
                bass.play(b, 4, pn('D2'), 74)
                for j, p in enumerate((pn('D3'), pn('A3'), pn('D4'), pn('F4'), pn('B4'))):
                    s.note(GTR, b + j * 0.05, 4, p, 54)
                lead(s, VLN, b, [(0, 4, 'D5')], 0.75, VIOLIN)
                lead(s, ACCC, b, [(0, 4, 'F4')], 0.7, ACC)
                s.note(DR, b, 3, 40, 34)
            continue
        if sec.name == 'intro':
            pompe(s, GTR, b, cs, v, 0.75)
            brushes(s, DR, b, 0.6, 'train')
            if i >= 2:
                bass.two(b, cs, nxt, 70, push=0)
            continue
        bass.two(b, cs, nxt, 78 * e, push=0.15)
        pompe(s, GTR, b, cs, v, e)
        brushes(s, DR, b, e * 0.8, 'train')
        mel = sec.melody[i] if sec.melody and i < len(sec.melody) else None
        if mel:
            lead(s, VLN, b, mel, e, VIOLIN)
            # El acordeón contesta con un acorde largo en las notas largas del violín.
            if sec.name == 'head2' and max(d for _, d, _ in mel) >= 3:
                pad(s, ACCC, b, cs, 46 * e, lo=60, hi=76, swell=(60, 96))
        if sec.name == 'acc' and i == 0:
            improvise(s, ACCC, b, sec.prog, scale_pcs('D', 'harmonic'), pn('D4'), pn('D6'), e * 0.85, ACC, start=pn('A4'))
        if sec.name == 'vsolo' and i == 0:
            improvise(s, VLN, b, sec.prog, scale_pcs('D', 'harmonic'), pn('A4'), pn('A6'), e, VIOLIN, start=pn('D5'))
    return s
