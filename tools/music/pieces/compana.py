"""«Procesión de ánimas»: marcha lenta en re dórico (3/4), tema de la campaña «La Santa Compaña».
Dobla una campana de iglesia sobre un roncón grave; la gaita canta sola una melodía de alalá con el si natural
del modo gallego; después la retoma un coro de hombres con la pandeireta y el bombo a paso de procesión,
y al final la gaita y el coro juntos se alejan con la campana."""
from mclib import (Phrasing, Score, Section, bars, lead, pad, pn, walk_form)

META = dict(id='compana', title='Procesión de ánimas', moods=['calm', 'hot'], campaign='compana', seed=1102,
            levels={109: -23.0, 52: -25.5, 14: -27.0, 45: -27.0, 43: -24.5, 19: -30.0, 'drums': -30.0})

A = bars(['Dm', 'C', 'Dm', 'Am', 'Bb', 'C', 'Dm', 'Dm',
          'F', 'C', 'Gm', 'Dm', 'Bb', 'A7', 'Dm', 'A7'])
INTRO = bars(['Dm', 'Dm', 'C', 'Dm'])
END = bars(['Bb', 'A7', 'Dm'])

THEME = [
    [(0, 1, 'A4'), (1, 1, 'D5'), (2, 1, 'C5')],
    [(0, 2, 'E5'), (2, 1, 'D5')],
    [(0, 1, 'C5'), (1, 1, 'A4'), (2, 1, 'B4')],
    [(0, 2.5, 'A4')],
    [(0, 1, 'F4'), (1, 1, 'G4'), (2, 1, 'A4')],
    [(0, 1.5, 'C5'), (1.5, 0.5, 'B4'), (2, 1, 'G4')],
    [(0, 1, 'A4'), (1, 1, 'F4'), (2, 1, 'E4')],
    [(0, 2.5, 'D4')],
    [(0, 1, 'F4'), (1, 1, 'A4'), (2, 1, 'C5')],
    [(0, 2, 'E5'), (2, 1, 'G5')],
    [(0, 1, 'F5'), (1, 1, 'D5'), (2, 1, 'Bb4')],
    [(0, 2.5, 'A4')],
    [(0, 1, 'D5'), (1, 1, 'C5'), (2, 1, 'Bb4')],
    [(0, 1.5, 'A4'), (1.5, 0.5, 'G4'), (2, 1, 'C#5')],
    [(0, 2.5, 'D5')],
    [(1, 1, 'E5'), (2, 1, 'C#5')],
]

# La gaita no tiene matices de fuelle: volumen casi fijo, ornamentos cortos (los «floreos») y sin vibrato.
GAITA = Phrasing(late=4, sd=6, vel=(70, 82), cc=(96, 108), scoop=0, fall=0, vibrato=0, grace=0.45)
VOCES = Phrasing(late=12, sd=10, vel=(50, 70), cc=(60, 100), scoop=0, fall=0, vibrato=30, grace=0)
GAI, CORO, CAMP, PIZZ, ARCO, RONCON, DR = 0, 1, 2, 3, 4, 5, 9


def toll(s: Score, b: float, vel: float):
    """La campana: dos toques graves, el segundo más flojo, como un doble de difuntos."""
    s.note(CAMP, b, 2.8, pn('D4'), vel, 4)
    s.note(CAMP, b + 1.5, 1.4, pn('A3'), vel * 0.7, 4)


def paso(s: Score, b: float, e: float):
    """Paso de procesión: bombo en la parte fuerte y la pandeireta (golpe y sacudida) en las otras dos."""
    s.note(DR, b, 0.4, 35, 52 * e, 6)
    s.note(DR, b + 1, 0.2, 54, 30 * e, 8)
    s.note(DR, b + 2, 0.2, 54, 24 * e, 8)
    s.note(DR, b + 2.5, 0.15, 54, 16 * e, 8)


def roncon(s: Score, b: float, vel: float):
    """El roncón de la gaita (re grave y su quinta), hecho con un órgano muy bajo para que no chille."""
    for n in ('D2', 'A2'):
        s.note(RONCON, b, 3.02, pn(n), vel, 2)


def compose(seed: int) -> Score:
    s = Score(72, seed, bpb=3, swing=0.5)
    s.inst(GAI, 109, vol=96, pan=60)
    s.inst(CORO, 52, vol=92, pan=70)
    s.inst(CAMP, 14, vol=88, pan=44)
    s.inst(PIZZ, 45, vol=90, pan=52)
    s.inst(ARCO, 43, vol=100, pan=64)
    s.inst(RONCON, 19, vol=80, pan=64)
    s.inst(DR, 48, vol=90)
    form = [Section('intro', INTRO, None, 0.7), Section('A', A, THEME, 0.8), Section('B', A, THEME, 0.95),
            Section('A2', A[8:], THEME[8:], 0.9), Section('end', END, None, 0.7)]
    for sec, i, cs, nxt, k in walk_form(form):
        b = s.bar(k)
        e = sec.energy
        c = cs[0]
        root = pn('D2') + (c.root - 2) % 12
        if root > pn('G2'):
            root -= 12
        if sec.name == 'intro':
            if i % 2 == 0:
                toll(s, b, 56)
            roncon(s, b, 34 + 4 * i)
            continue
        if sec.name == 'end':
            roncon(s, b, 40 - 8 * i)
            s.note(ARCO, b, 2.9, root, 54 - 6 * i)
            if i < 2:
                pad(s, CORO, b, cs, 38, lo=45, hi=62, swell=(60, 40))
                lead(s, GAI, b, [[(0, 1, 'D5'), (1, 1, 'C5'), (2, 1, 'Bb4')], [(0, 1.5, 'A4'), (1.5, 0.5, 'G4'), (2, 1, 'E4')]][i], 0.7, GAITA)
            else:
                lead(s, GAI, b, [(0, 3, 'D4')], 0.6, GAITA)
                s.swell(GAI, b, 3, 100, 30, shape='down')
                toll(s, b, 50)
                toll(s, b + 3, 34)
            continue
        # Graves: el contrabajo con arco en la fundamental y el roncón por debajo de todo.
        s.note(ARCO, b, 2.9, root, 52 * e, 6)
        s.swell(ARCO, b, 3, 56, 92)
        roncon(s, b, 30 * e)
        if i % 4 == 0:
            toll(s, b, 44 * e)
        mel = sec.melody[i] if sec.melody and i < len(sec.melody) else None
        if sec.name == 'A':
            # La gaita sola, con un pizzicato que marca el paso.
            if mel:
                lead(s, GAI, b, mel, e, GAITA)
            for st, iv in ((0, 0), (1, 7), (2, 12)):
                s.note(PIZZ, b + st, 0.5, root + 12 + iv, (44 if st == 0 else 34) * e, 6)
        elif sec.name == 'B':
            # Un coro de hombres canta la melodía una octava abajo; la procesión ya camina.
            if mel:
                lead(s, CORO, b, [(st, d, pn(n) - 12) for st, d, n in mel], e, VOCES)
            pad(s, CORO, b, cs, 30 * e, lo=43, hi=57, swell=(48, 80), voices=2)
            paso(s, b, e)
        else:
            if mel:
                lead(s, GAI, b, mel, e, GAITA)
                lead(s, CORO, b, [(st, d, pn(n) - 12) for st, d, n in mel], e * 0.8, VOCES)
            paso(s, b, e * 0.8)
    return s
