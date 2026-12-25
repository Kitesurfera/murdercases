"""Las llamadas anónimas (fase 86): el fondo de cada cabina y la voz que llama, en public/calls/.

El fondo y la voz van en archivos aparte y suenan a la vez: así, en el móvil, se puede bajar la voz para oír lo que
hay detrás. La voz lleva el ancho de banda del teléfono (300–3400 Hz); el
fondo, algo más, para que se reconozca.

- Fondos: tres ruidos por sitio (los mismos que `PLACES` en src/game/call.ts), sacados de grabaciones reales de
  Freesound con licencia CC0 y de los ambientes de public/scene. El aviso de megafonía es de aquí (tres notas).
- Voces: Kokoro o Piper (tools/voices), más graves de lo normal, como quien no quiere que le reconozcan.

Uso:  ~/.venvs/voices/bin/python tools/calls/build.py CARPETA bg | ring | voice [idioma]
CARPETA: donde se guardan las descargas (cada sonido en la suya).
"""
from __future__ import annotations

import hashlib
import json
import re
import subprocess
import sys
from pathlib import Path

import numpy as np

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent.parent
OUT = ROOT / 'public' / 'calls'
MANIFEST = HERE / 'calls.json'
SR = 24000
LEN = 27.0

FS = {
    'bells': (425172, 'Audeption', 'Church bell.wav'),
    'horn': (352374, 'Kinoton', 'Cruise Ship Horn, 3x'),
    'gulls': (462462, 'Soojay', 'Seagulls / gaviotas clean wildtrack.WAV'),
    'glasses': (325194, 'EpicWizard', 'Wine Glasses on contact (Clink)'),
    'dog': (635877, 'Wax_vibe', 'Small dog barking.wav'),
    'drill': (271662, 'HonorHunter', 'Jackhammer;close .wav'),
    'carousel': (64562, 'Ohrwurm', 'Carousel Organ.aif'),
    'train': (254778, 'GreekIrish', 'Train Pass By.wav'),
    'tram': (543825, 'Profispiesser', 'FXSaSc Berlin Tram Train Ring Bell Alexanderplatz.wav'),
    'ring': (456433, 'mycompasstv', 'Old Rotary Phone Ringing - Western Electric Bell 500 phone'),
}
# Ambientes que ya están en public/scene (su crédito, en tools/scene/scene.json).
BEDS = {'sea': 'sea', 'crowd': 'crowd', 'traffic': 'traffic', 'crickets': 'night'}

PLACES = {
    'station': ('train', 'chime', 'crowd'),
    'halt': ('train', 'crickets', 'dog'),
    'dock': ('horn', 'gulls', 'drill'),
    'promenade': ('sea', 'gulls', 'carousel'),
    'ferry': ('horn', 'chime', 'crowd'),
    'square': ('bells', 'crowd', 'glasses'),
    'chapel': ('bells', 'crickets', 'dog'),
    'bar': ('glasses', 'crowd', 'tram'),
    'fair': ('carousel', 'bells', 'crowd'),
    'works': ('drill', 'traffic', 'tram'),
    'crossing': ('train', 'traffic', 'dog'),
    'lighthouse': ('sea', 'horn', 'gulls'),
}
# Trozos de cada golpe: [desde, hasta] en segundos, y a qué nivel (dB sobre el fondo).
HITS = {
    'bells': [(2.0, 11.5)],
    'horn': [(0.3, 5.1)],
    'gulls': [(40.0, 49.0), (24.5, 32.0)],
    'glasses': [(12.9, 14.9), (20.6, 23.4), (32.2, 34.4)],
    'dog': [(11.3, 13.6), (21.4, 23.2), (26.7, 28.9)],
    'drill': [(11.0, 15.0), (15.5, 19.0)],
    'train': [(0.2, 13.5)],
    'tram': [(0.3, 2.6)],
}
# Cuándo suena cada cosa. La voz deja huecos, y nada tapa del todo a otra cosa.
WHEN = {
    'bells': [2.5, 15.5],
    'horn': [4.5, 17.5],
    'gulls': [1.0, 13.0],
    'glasses': [2.0, 8.0, 13.5, 20.0],
    'dog': [3.0, 9.5, 16.0, 22.0],
    'drill': [6.5, 13.0, 20.5],
    'train': [8.5],
    'tram': [5.0, 14.5, 21.5],
    'chime': [2.0, 18.0],
}
LEVEL = {'bells': -21, 'horn': -20, 'gulls': -21, 'glasses': -21, 'dog': -21, 'drill': -20, 'train': -19, 'tram': -21, 'chime': -20,
         'sea': -25, 'crowd': -26, 'traffic': -25, 'crickets': -28, 'carousel': -23}

LINES = {
    'es': [
        'No diga mi nombre en voz alta. Escuche, porque no voy a repetirlo. … Están mirando a quien no es. Yo sé de dónde viene esa sospecha, y no tiene nada que ver con la muerte. … Si quieren saber más, tendrán que venir a buscarme. … Tengo que colgar.',
        '¿Es la policía? … No, no voy a decirle quién soy. Hay una persona en su lista que no ha hecho nada, y yo puedo explicarlo. … Pero no por teléfono. … Espere. … Viene alguien. Lo siento.',
        'Llevo horas dándole vueltas. … Sé algo de una de las personas que investigan. Lo que esconde no es lo que ustedes creen. … Aquí no puedo hablar, me conoce todo el mundo. … Búsquenme antes de que me arrepienta.',
    ],
    'en': [
        'Don’t say my name out loud. Listen, because I won’t repeat it. … You’re looking at the wrong person. I know where that suspicion comes from, and it has nothing to do with the death. … If you want to know more, you’ll have to come and find me. … I have to hang up.',
        'Is this the police? … No, I won’t tell you who I am. Someone on your list has done nothing, and I can explain it. … But not over the phone. … Wait. … Someone’s coming. I’m sorry.',
        'I’ve been turning it over for hours. … I know something about one of the people you’re investigating. What they’re hiding isn’t what you think. … I can’t talk here, everybody knows me. … Find me before I change my mind.',
    ],
    'fr': [
        'Ne dites pas mon nom à voix haute. Écoutez, parce que je ne le répéterai pas. … Vous regardez la mauvaise personne. Je sais d’où vient ce soupçon, et il n’a rien à voir avec la mort. … Si vous voulez en savoir plus, il faudra venir me chercher. … Je dois raccrocher.',
        'C’est la police ? … Non, je ne vous dirai pas qui je suis. Quelqu’un sur votre liste n’a rien fait, et je peux l’expliquer. … Mais pas au téléphone. … Attendez. … Quelqu’un arrive. Je suis désolé.',
        'J’y pense depuis des heures. … Je sais quelque chose sur l’une des personnes que vous suivez. Ce qu’elle cache n’est pas ce que vous croyez. … Je ne peux pas parler ici, tout le monde me connaît. … Trouvez-moi avant que je change d’avis.',
    ],
    'pt': [
        'Não diga o meu nome em voz alta. Ouça, porque não vou repetir. … Estão a olhar para a pessoa errada. Eu sei de onde vem essa suspeita, e não tem nada a ver com a morte. … Se quiserem saber mais, terão de vir buscar-me. … Tenho de desligar.',
        'É da polícia? … Não, não vou dizer quem sou. Há uma pessoa na vossa lista que não fez nada, e eu posso explicar. … Mas não por telefone. … Espere. … Vem aí alguém. Desculpe.',
        'Ando há horas a pensar nisto. … Sei uma coisa sobre uma das pessoas que investigam. O que esconde não é o que pensam. … Aqui não posso falar, toda a gente me conhece. … Encontrem-me antes que eu me arrependa.',
    ],
    'it': [
        'Non dica il mio nome ad alta voce. Ascolti, perché non lo ripeterò. … State guardando la persona sbagliata. Io so da dove viene quel sospetto, e con la morte non c’entra niente. … Se volete saperne di più, dovrete venire a cercarmi. … Devo riattaccare.',
        'È la polizia? … No, non le dirò chi sono. C’è una persona nella vostra lista che non ha fatto niente, e io posso spiegarlo. … Ma non al telefono. … Aspetti. … Arriva qualcuno. Mi dispiace.',
        'Ci penso da ore. … So qualcosa di una delle persone su cui indagate. Quello che nasconde non è quello che credete. … Qui non posso parlare, mi conoscono tutti. … Trovatemi prima che cambi idea.',
    ],
    'de': [
        'Sagen Sie meinen Namen nicht laut. Hören Sie zu, denn ich wiederhole es nicht. … Sie haben die falsche Person im Blick. Ich weiß, woher dieser Verdacht kommt, und er hat nichts mit dem Tod zu tun. … Wenn Sie mehr wissen wollen, müssen Sie mich finden. … Ich muss auflegen.',
        'Ist dort die Polizei? … Nein, ich sage Ihnen nicht, wer ich bin. Jemand auf Ihrer Liste hat nichts getan, und ich kann es erklären. … Aber nicht am Telefon. … Warten Sie. … Da kommt jemand. Es tut mir leid.',
        'Ich denke seit Stunden darüber nach. … Ich weiß etwas über eine der Personen, gegen die Sie ermitteln. Was sie verbirgt, ist nicht das, was Sie glauben. … Hier kann ich nicht reden, mich kennt jeder. … Finden Sie mich, bevor ich es mir anders überlege.',
    ],
}
# Dos hombres y una mujer por idioma, ninguna de narrar.
CAST = {'es': ['m4', 'f3', 'm2'], 'en': ['m7', 'f5', 'm2'], 'fr': ['m1', 'm2', 'f1'], 'pt': ['m1', 'f1', 'm2'], 'it': ['m1', 'f1', 'm2'], 'de': ['m1', 'f1', 'm2']}


def ff(args: list[str], data: bytes | None = None) -> bytes:
    return subprocess.run(['ffmpeg', '-v', 'error', *args], input=data, capture_output=True, check=True).stdout


def read(path: Path, extra: str = '') -> np.ndarray:
    af = 'highpass=f=60' + (',' + extra if extra else '')
    return np.frombuffer(ff(['-i', str(path), '-ac', '1', '-ar', str(SR), '-af', af, '-f', 'f32le', '-']), np.float32).astype(np.float64)


def fetch(cache: Path, name: str) -> Path:
    num, _, _ = FS[name]
    d = cache / str(num)
    f = d / 'a.mp3'
    if f.exists() and f.stat().st_size > 10000:
        return f
    d.mkdir(parents=True, exist_ok=True)
    page = subprocess.run(['curl', '-sL', '--max-time', '60', f'https://freesound.org/s/{num}/'], capture_output=True, check=True).stdout.decode('utf-8', 'replace')
    if 'creativecommons.org/publicdomain/zero/1.0' not in page:
        raise SystemExit(f'{name}: la página de Freesound ya no dice CC0')
    m = re.search(r'https://cdn\.freesound\.org/previews/\d+/' + str(num) + r'_\d+-lq\.mp3', page)
    subprocess.run(['curl', '-sL', '--max-time', '120', '-o', str(f), m.group(0).replace('-lq', '-hq')], check=True)
    return f


def db(x: np.ndarray) -> float:
    n = SR // 20
    fr = x[: len(x) // n * n].reshape(-1, n)
    r = np.sqrt((fr ** 2).mean(1))
    r = r[r > r.max() * 0.1]
    return 20 * np.log10(np.sqrt((r ** 2).mean()) + 1e-9)


def phone(x: np.ndarray, lo: int = 280, hi: int = 3500) -> np.ndarray:
    """El ancho de banda y la compresión de una línea de teléfono."""
    af = f'highpass=f={lo},highpass=f={lo},lowpass=f={hi},lowpass=f={hi},acompressor=threshold=-24dB:ratio=3:attack=8:release=120:makeup=2'
    return np.frombuffer(ff(['-f', 'f32le', '-ar', str(SR), '-ac', '1', '-i', '-', '-af', af, '-f', 'f32le', '-'], x.astype(np.float32).tobytes()), np.float32).astype(np.float64)


def tail(x: np.ndarray, sec: float, wet: float) -> np.ndarray:
    """Un poco de calle alrededor: cola de ruido que se apaga."""
    r = np.random.default_rng(7)
    n = int(SR * sec)
    ir = r.standard_normal(n) * np.exp(-6.5 * np.arange(n) / n)
    ir /= np.sqrt((ir ** 2).sum())
    m = len(x) + n
    y = np.fft.irfft(np.fft.rfft(x, m) * np.fft.rfft(ir, m), m)
    out = np.concatenate([x, np.zeros(n)]) + wet * y
    return out


def fade(x: np.ndarray, a: float, b: float) -> np.ndarray:
    y = x.copy()
    na, nb = min(len(y), int(SR * a)), min(len(y), int(SR * b))
    y[:na] *= np.linspace(0, 1, na) ** 2
    y[-nb:] *= np.linspace(1, 0, nb) ** 2
    return y


def chime() -> np.ndarray:
    """Aviso de megafonía: tres notas de láminas."""
    y = np.zeros(int(SR * 3.2))
    for i, f in enumerate((659.26, 523.25, 392.0)):
        t = np.arange(int(SR * 2.0)) / SR
        n = sum(a * np.sin(2 * np.pi * f * k * t) * np.exp(-t * d) for k, a, d in ((1, 1, 2.2), (2, 0.45, 3.5), (3.01, 0.2, 6), (4.0, 0.12, 9)))
        s = int(SR * 0.55 * i)
        y[s: s + len(n)] += n * np.minimum(1, t / 0.004)
    return y


def place(cache: Path, tags: tuple[str, ...], seed: int) -> np.ndarray:
    out = np.zeros(int(SR * (LEN + 6)))
    r = np.random.default_rng(seed)
    out += r.standard_normal(len(out)) * 10 ** (-58 / 20)
    for tag in tags:
        lv = LEVEL[tag]
        if tag in BEDS:
            f = next((ROOT / 'public' / 'scene').glob(f'{BEDS[tag]}.*.mp3'))
            x = read(f)[int(SR * 0.3):]
            k = int(SR * 0.8)  # se cose consigo mismo para llegar al final
            y = x
            while len(y) < int(SR * (LEN + 1)):
                a, b = y[-k:] * np.sqrt(np.linspace(1, 0, k)), x[:k] * np.sqrt(np.linspace(0, 1, k))
                y = np.concatenate([y[:-k], a + b, x[k:]])
            y = y[: int(SR * LEN)]
            out[: len(y)] += y * 10 ** ((lv - db(y)) / 20)
        elif tag == 'carousel':
            x = read(fetch(cache, tag))[int(SR * 7.6): int(SR * (7.6 + LEN))]
            x = tail(fade(x, 0.5, 0.5), 0.5, 0.35)[: int(SR * LEN)]
            out[: len(x)] += x * 10 ** ((lv - db(x)) / 20)
        else:
            src = None if tag == 'chime' else read(fetch(cache, tag))
            for i, at in enumerate(WHEN[tag]):
                if src is None:
                    x = chime()
                else:
                    a, b = HITS[tag][i % len(HITS[tag])]
                    x = fade(src[int(SR * a): int(SR * b)], 0.03 if tag in ('dog', 'glasses', 'drill', 'tram') else 0.12, 0.25 if tag in ('dog', 'glasses', 'drill') else 0.9)
                far = {'horn': 0.55, 'bells': 0.4, 'chime': 0.6, 'dog': 0.3, 'drill': 0.25}.get(tag, 0.12)
                x = tail(x, 0.9, far)
                s = int(SR * at)
                x = x[: len(out) - s]
                out[s: s + len(x)] += x * 10 ** ((lv - db(x)) / 20)
    return fade(out[: int(SR * LEN)], 0.05, 0.4)


def save(name: str, x: np.ndarray, kbps: int = 40) -> dict:
    peak = np.abs(x).max()
    if peak > 0.89:
        x = x * 0.89 / peak
    data = ff(['-f', 'f32le', '-ar', str(SR), '-ac', '1', '-i', '-', '-c:a', 'libmp3lame', '-b:a', f'{kbps}k', '-id3v2_version', '0', '-write_id3v1', '0', '-f', 'mp3', '-'], x.astype(np.float32).tobytes())
    h = hashlib.sha1(data).hexdigest()[:8]
    OUT.mkdir(parents=True, exist_ok=True)
    for old in OUT.glob(f'{name}.*.mp3'):
        old.unlink()
    (OUT / f'{name}.{h}.mp3').write_bytes(data)
    print(f'{name}: {len(x) / SR:.1f} s, {len(data) / 1024:.0f} KB', flush=True)
    return {'file': f'/calls/{name}.{h}.mp3', 'seconds': round(len(x) / SR, 2)}


def voice(lang: str, i: int) -> np.ndarray:
    sys.path.insert(0, str(ROOT / 'tools' / 'voices'))
    import render
    import textnorm
    import voices

    key = CAST[lang][i]
    v = dict(voices.POOLS[lang][key[0]][key])
    v['rate'] = v.get('rate', 1) * 0.93
    v['speed'] = v.get('speed', 1) * 0.94
    out = [np.zeros(int(SR * 1.6))]
    for part in [p.strip() for p in LINES[lang][i].split('…')]:
        x, sr = render.synth(textnorm.normalize(part, lang), v, lang)
        x = render.level(render.trim(x, sr), sr)
        raw = ff(['-f', 'f32le', '-ar', str(sr), '-ac', '1', '-i', '-', '-af', f'asetrate={sr * v["rate"]:.0f},aresample={SR}', '-f', 'f32le', '-'], np.asarray(x, np.float32).tobytes())
        out += [np.frombuffer(raw, np.float32).astype(np.float64), np.zeros(int(SR * 0.95))]
    return np.concatenate(out)


def write(man: dict) -> None:
    MANIFEST.write_text(json.dumps(man, ensure_ascii=False, indent=1) + '\n')
    ts = '\n'.join([
        '// Generado por tools/calls/build.py: no editar a mano. Ruidos de Freesound con licencia CC0 (créditos en tools/calls/calls.json).',
        "import type { CallPlace } from '../game/call';",
        "import type { Lang } from '../game/types';",
        '',
        f"export const CALL_RING = {json.dumps(man.get('ring', {}).get('file', ''))};",
        'export const CALL_BACK: Record<CallPlace, string> = ' + json.dumps({k: v['file'] for k, v in man['places'].items()}, indent=2) + ';',
        '/** Las tres voces de cada idioma, con lo que dicen. */',
        'export const CALL_VOICE: Record<Lang, { file: string; seconds: number; text: string }[]> = ' + json.dumps(man['voices'], ensure_ascii=False, indent=2) + ';',
        '',
    ])
    (ROOT / 'src' / 'lib' / 'callSamples.ts').write_text(ts)


def main() -> None:
    cache, what = Path(sys.argv[1]).resolve(), sys.argv[2]
    man = json.loads(MANIFEST.read_text()) if MANIFEST.exists() else {'places': {}, 'voices': {}, 'credits': []}
    if what == 'bg':
        for i, (k, tags) in enumerate(PLACES.items()):
            man['places'][k] = {**save(k, phone(place(cache, tags, i), 170, 5600)), 'sounds': list(tags)}
    if what == 'ring':
        x = read(fetch(cache, 'ring'))[int(SR * 7.1): int(SR * 13.1)]
        man['ring'] = save('ring', fade(x, 0.01, 0.4) * 10 ** ((-16 - db(x)) / 20), 48)
    if what == 'voice':
        for lang in sys.argv[3:] or list(LINES):
            rows = []
            for i in range(len(LINES[lang])):
                x = phone(voice(lang, i))
                rows.append({**save(f'{lang}-{i + 1}', x * 10 ** ((-19 - db(x)) / 20)), 'text': LINES[lang][i]})
            # Varios idiomas a la vez: se relee para no pisar lo de los demás.
            man = json.loads(MANIFEST.read_text())
            man['voices'][lang] = rows
            write(man)
        return
    man['credits'] = [{'freesound': n, 'author': a, 'title': t, 'url': f'https://freesound.org/s/{n}/', 'license': 'CC0 1.0'} for n, a, t in FS.values()]
    write(man)


main()
