"""Reparto: qué voz pone cada idioma al narrador y a cada sospechoso.

Cada idioma tiene un narrador y dos grupos de voces (mujeres y hombres). Una voz es un motor y un timbre:
- Kokoro: un estilo o una mezcla de estilos («parts»).
- Piper: un modelo (y un hablante si tiene varios).
y dos ajustes:
- rate: cambia a la vez el tono y el tamaño de la garganta (se graba más lento y se acelera remuestreando,
  sin artefactos). 1,06 ≈ un semitono más agudo y una voz «más pequeña»; 0,93 más grave y «más grande».
- speed: el ritmo final al hablar.

Cada sospechoso recibe una voz del grupo de su sexo, distinta de las de los demás sospechosos de su caso, que
encaje con su edad, y un pequeño ajuste propio (sale de su nombre), así que no hay dos personajes iguales.
El reparto se guarda en cast.json: grabar otra vez no cambia la voz de nadie.
"""
from __future__ import annotations

import json
from pathlib import Path

HERE = Path(__file__).parent
CAST_FILE = HERE / 'cast.json'


def K(*parts, rate=1.0, speed=1.0, age='mid', lang=None):
    """Voz de Kokoro: K(('ef_dora', .7), ('af_heart', .3), rate=1.05)."""
    v = {'engine': 'kokoro', 'parts': [[p, w] for p, w in parts], 'rate': rate, 'speed': speed, 'age': age}
    if lang:
        v['klang'] = lang
    return v


def P(model, speaker=None, rate=1.0, speed=1.0, age='mid'):
    """Voz de Piper: P('de_DE-kerstin-medium')."""
    v = {'engine': 'piper', 'model': model, 'rate': rate, 'speed': speed, 'age': age}
    if speaker:
        v['speaker'] = speaker
    return v


POOLS: dict[str, dict] = {
    'es': {
        'narrator': K(('em_santa', 1), speed=0.95),
        'f': {
            'f1': K(('ef_dora', 1)),
            'f2': K(('ef_dora', .7), ('af_heart', .3), rate=1.06, speed=1.03, age='young'),
            'f3': K(('ef_dora', .65), ('bf_emma', .35), rate=0.93, speed=0.96, age='old'),
            'f4': K(('ef_dora', .6), ('if_sara', .4), rate=1.02),
            'f5': K(('ef_dora', .7), ('af_bella', .3), rate=0.97, age='old'),
            'f6': K(('ef_dora', .5), ('pf_dora', .5), rate=1.09, speed=1.04, age='young'),
        },
        'm': {
            'm1': K(('em_alex', 1)),
            'm2': K(('em_alex', .6), ('im_nicola', .4), rate=0.95, speed=0.97, age='old'),
            'm3': K(('em_alex', .7), ('bm_george', .3), rate=1.05, speed=1.03, age='young'),
            'm4': K(('em_alex', .7), ('am_onyx', .3), rate=0.92, speed=0.95, age='old'),
            'm5': K(('em_santa', .5), ('pm_santa', .5), rate=1.04),
            'm6': K(('em_alex', .5), ('pm_alex', .5), rate=1.08, speed=1.04, age='young'),
            'm7': P('es_ES-davefx-medium', rate=0.98),
        },
    },
    # Inglés británico (los textos lo son): Kokoro tiene ocho voces británicas y muchas americanas, que aquí leen
    # con fonética británica.
    'en': {
        'narrator': K(('bm_fable', 1), speed=0.95),
        'f': {
            'f1': K(('bf_emma', 1)),
            'f2': K(('bf_isabella', 1), rate=1.02, age='young'),
            'f3': K(('af_heart', 1)),
            'f4': K(('af_bella', 1), rate=1.03, age='young'),
            'f5': K(('bf_alice', 1), rate=0.95, speed=0.96, age='old'),
            'f6': K(('af_sarah', 1), rate=0.97, age='old'),
        },
        'm': {
            'm1': K(('bm_george', 1)),
            'm2': K(('bm_lewis', 1), rate=0.96, speed=0.97, age='old'),
            'm3': K(('am_michael', 1)),
            'm4': K(('am_fenrir', 1), rate=1.03, age='young'),
            'm5': K(('bm_daniel', 1), rate=0.95, speed=0.96, age='old'),
            'm6': K(('am_puck', 1), rate=1.04, speed=1.03, age='young'),
            'm7': K(('am_onyx', 1), rate=0.98),
        },
    },
    # Kokoro solo tiene una voz francesa (siwis, de mujer): narra ella; los hombres son voces nativas de Piper
    # (tom, pierre) y voces de Kokoro de otras lenguas latinas leyendo con fonética francesa.
    'fr': {
        'narrator': K(('ff_siwis', 1), speed=0.95),
        'f': {
            'f1': K(('ff_siwis', .7), ('af_heart', .3), rate=1.04),
            'f2': K(('ff_siwis', .6), ('if_sara', .4), rate=0.94, speed=0.96, age='old'),
            'f3': P('fr_FR-upmc-medium', 'jessica', age='young'),
            'f4': K(('if_sara', .5), ('ff_siwis', .5), rate=1.08, speed=1.03, age='young'),
            'f5': P('fr_FR-siwis-medium', rate=0.92, speed=0.97, age='old'),
            'f6': K(('ff_siwis', .6), ('ef_dora', .4), rate=0.99),
        },
        'm': {
            'm1': P('fr_FR-tom-medium'),
            'm2': P('fr_FR-upmc-medium', 'pierre'),
            'm3': K(('im_nicola', 1), rate=1.02),
            'm4': P('fr_FR-tom-medium', rate=0.92, speed=0.96, age='old'),
            'm5': P('fr_FR-upmc-medium', 'pierre', rate=1.07, speed=1.03, age='young'),
            'm6': K(('pm_alex', 1), rate=1.04, age='young'),
            'm7': K(('em_santa', 1), rate=0.95, speed=0.97, age='old'),
        },
    },
    'it': {
        'narrator': K(('im_nicola', 1), speed=0.95),
        'f': {
            'f1': K(('if_sara', 1)),
            'f2': K(('if_sara', .7), ('af_heart', .3), rate=1.05, speed=1.03, age='young'),
            'f3': K(('pf_dora', 1), rate=0.96),
            'f4': K(('ef_dora', .7), ('if_sara', .3), rate=0.93, speed=0.96, age='old'),
            'f5': P('it_IT-paola-medium', age='old'),
            'f6': K(('if_sara', .6), ('ff_siwis', .4), rate=1.08, speed=1.04, age='young'),
        },
        'm': {
            'm1': K(('em_alex', 1)),
            'm2': K(('pm_alex', 1), rate=1.05, speed=1.03, age='young'),
            'm3': K(('em_santa', 1), rate=0.94, speed=0.96, age='old'),
            'm4': K(('bm_george', 1)),
            'm5': K(('im_nicola', .6), ('bm_george', .4), rate=1.07, speed=1.04, age='young'),
            'm6': K(('em_alex', .5), ('im_nicola', .5), rate=0.92, speed=0.96, age='old'),
            'm7': K(('pm_santa', 1), rate=0.98),
        },
    },
    # Alemán: Piper (voces nativas). Thorsten narra; los sospechosos usan las demás voces alemanas y, para tener
    # más hombres distintos, dos voces de Kokoro que leen bien con fonética alemana.
    'de': {
        'narrator': P('de_DE-thorsten-high', speed=0.95),
        'f': {
            'f1': P('de_DE-kerstin-medium'),
            'f2': P('de_DE-eva_k-x_low', rate=1.03, age='young'),
            'f3': P('de_DE-ramona-low', rate=0.97, age='old'),
            'f4': P('de_DE-kerstin-medium', rate=1.08, speed=1.04, age='young'),
            'f5': P('de_DE-eva_k-x_low', rate=0.94, speed=0.96, age='old'),
            'f6': K(('af_heart', 1), rate=0.99),
        },
        'm': {
            'm1': P('de_DE-karlsson-low'),
            'm2': P('de_DE-pavoque-low', rate=0.95, speed=0.97, age='old'),
            'm3': K(('bm_george', 1)),
            'm4': P('de_DE-thorsten_emotional-medium', 'neutral', rate=0.91, speed=0.95, age='old'),
            'm5': K(('im_nicola', 1), rate=1.04, age='young'),
            'm6': P('de_DE-karlsson-low', rate=1.08, speed=1.04, age='young'),
            'm7': P('de_DE-pavoque-low', rate=1.02),
        },
    },
    # Portugués de Portugal: todas son voces de Kokoro leyendo con fonética europea (espeak «pt»: vocales
    # reducidas, «s» final como «x»).
    'pt': {
        # tugão (Piper) es la única voz nativa de Portugal, pero Whisper solo entiende la mitad de lo que dice;
        # Kokoro con la fonética europea se entiende el doble de bien.
        'narrator': K(('pm_santa', 1), speed=0.95),
        'f': {
            'f1': K(('pf_dora', 1)),
            'f2': K(('pf_dora', .6), ('ef_dora', .4), rate=0.94, speed=0.96, age='old'),
            'f3': K(('if_sara', 1), rate=1.05, speed=1.03, age='young'),
            'f4': K(('pf_dora', .6), ('if_sara', .4), rate=1.08, speed=1.04, age='young'),
            'f5': K(('pf_dora', .7), ('af_heart', .3), rate=1.01),
            'f6': K(('ef_dora', .6), ('pf_dora', .4), rate=0.97, age='old'),
        },
        'm': {
            'm1': K(('pm_alex', 1)),
            'm2': K(('pm_santa', .5), ('em_santa', .5), rate=0.95, speed=0.96, age='old'),
            'm3': K(('em_santa', 1)),
            'm4': K(('im_nicola', 1), rate=1.04),
            'm5': K(('em_alex', 1), rate=1.05, speed=1.03, age='young'),
            'm6': K(('pm_alex', .5), ('pm_santa', .5), rate=0.92, speed=0.95, age='old'),
            'm7': K(('pm_alex', .6), ('bm_george', .4), rate=1.08, speed=1.04, age='young'),
        },
    },
}

# ---------------------------------------------------------------------------------------------------------


def _hash(s: str) -> int:
    h = 0x811C9DC5
    for ch in s.encode('utf-8'):
        h = ((h ^ ch) * 0x01000193) & 0xFFFFFFFF
    return h


def base(v: dict) -> str:
    """La voz de origen (sin el ajuste de rate): dos «hermanas» de la misma voz se evitan en un caso."""
    if v['engine'] == 'piper':
        return f"{v['model']}:{v.get('speaker', '')}"
    return max(v['parts'], key=lambda p: p[1])[0]


def band(age: int | None) -> str:
    if age is None:
        return 'mid'
    return 'young' if age < 36 else 'old' if age >= 52 else 'mid'


def personal(seed: str, age: int | None) -> tuple[float, float]:
    """Ajuste propio de cada personaje (rate, speed): ±2,5 % de timbre y ±4 % de ritmo, más la edad."""
    h = _hash('voz:' + seed)
    rate = 1 + ((h % 11) - 5) / 200
    speed = 1 + (((h >> 8) % 9) - 4) / 100
    if age is not None:
        if age < 30:
            rate, speed = rate * 1.015, speed * 1.03
        elif age >= 65:
            rate, speed = rate * 0.97, speed * 0.92
        elif age >= 55:
            rate, speed = rate * 0.985, speed * 0.96
    return round(rate, 4), round(speed, 4)


def load_cast() -> dict:
    return json.loads(CAST_FILE.read_text()) if CAST_FILE.exists() else {}


def save_cast(cast: dict) -> None:
    CAST_FILE.write_text(json.dumps(cast, ensure_ascii=False, indent=1, sort_keys=True) + '\n')


def assign(lang: str, cases: list[dict], cast: dict) -> dict:
    """Da voz a todos los sospechosos de todos los casos del idioma (los ya repartidos la conservan)."""
    pool = POOLS[lang]
    mine: dict = cast.setdefault(lang, {})
    for seed in list(mine):
        g = mine[seed]['voice'][0]
        if mine[seed]['voice'] not in pool.get(g, {}):
            del mine[seed]
    use: dict[str, int] = {}
    for v in mine.values():
        use[v['voice']] = use.get(v['voice'], 0) + 1
    for c in cases:
        people = [p for p in c['cast'] if p.get('gender') in ('f', 'm')]
        taken = {mine[p['seed']]['voice'] for p in people if p['seed'] in mine}
        bases = {base(pool[v[0]][v]) for v in taken}
        for p in people:
            if p['seed'] in mine:
                continue
            g, age = p['gender'], p.get('age')
            free = [vid for vid in pool[g] if vid not in taken] or list(pool[g])
            want = band(age)
            # La edad pesa como tres personajes de más: manda, pero no deja voces sin usar.
            # y repetir la voz de origen de otro sospechoso del caso, como seis.
            free.sort(key=lambda vid: (use.get(vid, 0) + 3 * (pool[g][vid]['age'] != want) + 6 * (base(pool[g][vid]) in bases), _hash(p['seed'] + vid)))
            vid = free[0]
            bases.add(base(pool[g][vid]))
            rate, speed = personal(p['seed'], age)
            mine[p['seed']] = {'voice': vid, 'rate': rate, 'speed': speed}
            taken.add(vid)
            use[vid] = use.get(vid, 0) + 1
    return mine


# Tonos de una frase (src/lib/voiceLines.ts): el veredicto (el desenlace, la votación) va más lento y algo más grave.
TONES = {'verdict': {'speed': 0.9, 'rate': 0.97}}


def toned(v: dict, tone: str | None) -> dict:
    """La voz con el tono de la frase (otra grabación: el tono entra en la huella del clip)."""
    if not tone:
        return v
    t = TONES[tone]
    return {**v, 'speed': round(v['speed'] * t['speed'], 3), 'rate': round(v['rate'] * t['rate'], 3), 'tone': tone}


def voice_for(lang: str, speaker: dict, cast: dict) -> dict:
    """La voz final de un hablante (narrador o sospechoso), con su ajuste propio ya aplicado."""
    pool = POOLS[lang]
    if speaker.get('narrator'):
        return {**pool['narrator'], 'id': 'narrator'}
    c = cast[lang][speaker['seed']]
    base = pool[c['voice'][0]][c['voice']]
    return {**base, 'id': c['voice'], 'rate': round(base['rate'] * c['rate'], 4), 'speed': round(base['speed'] * c['speed'], 4)}
