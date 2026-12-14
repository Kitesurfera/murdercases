"""Texto → lo que se lee en voz alta, por idioma: horas, números, decimales, euros, ordinales y abreviaturas.

Los modelos de voz leen mejor palabras que cifras («21:50», «1,5 cm», «€1,200», «21 h 50»…). Se pasa todo a
palabras con num2words, siguiendo cómo se escribe en cada idioma en los casos de Murdercase.
La misma función sirve para comprobar las grabaciones (check.py): el texto y lo que entiende Whisper se normalizan
igual antes de compararlos.
"""
from __future__ import annotations

import re

from num2words import num2words

N2W = {'es': 'es', 'en': 'en', 'fr': 'fr', 'pt': 'pt', 'it': 'it', 'de': 'de'}
DEC = {'es': ',', 'en': '.', 'fr': ',', 'pt': ',', 'it': ',', 'de': ','}
THOU = {'es': '.', 'en': ',', 'fr': ' ', 'pt': '.', 'it': '.', 'de': '.'}
POINT = {'es': 'coma', 'en': 'point', 'fr': 'virgule', 'pt': 'vírgula', 'it': 'virgola', 'de': 'Komma'}
TO = {'es': 'a', 'en': 'to', 'fr': 'à', 'pt': 'a', 'it': 'a', 'de': 'bis'}
PERCENT = {'es': 'por ciento', 'en': 'per cent', 'fr': 'pour cent', 'pt': 'por cento', 'it': 'per cento', 'de': 'Prozent'}
EURO = {'es': ('euro', 'euros'), 'en': ('euro', 'euros'), 'fr': ('euro', 'euros'), 'pt': ('euro', 'euros'), 'it': ('euro', 'euro'), 'de': ('Euro', 'Euro')}
AND = {'es': 'y', 'en': 'and', 'fr': 'et', 'pt': 'e', 'it': 'e', 'de': 'und'}
AT = {'es': 'arroba', 'en': 'at', 'fr': 'arobase', 'pt': 'arroba', 'it': 'chiocciola', 'de': 'at'}
DEGREE = {'es': ('grado', 'grados'), 'en': ('degree', 'degrees'), 'fr': ('degré', 'degrés'), 'pt': ('grau', 'graus'), 'it': ('grado', 'gradi'), 'de': ('Grad', 'Grad')}

MONTHS = {
    'es': {'ene': 'enero', 'feb': 'febrero', 'mar': 'marzo', 'abr': 'abril', 'may': 'mayo', 'jun': 'junio', 'jul': 'julio', 'ago': 'agosto', 'sep': 'septiembre', 'sept': 'septiembre', 'oct': 'octubre', 'nov': 'noviembre', 'dic': 'diciembre'},
    'en': {'Jan': 'January', 'Feb': 'February', 'Mar': 'March', 'Apr': 'April', 'Jun': 'June', 'Jul': 'July', 'Aug': 'August', 'Sep': 'September', 'Sept': 'September', 'Oct': 'October', 'Nov': 'November', 'Dec': 'December'},
    'fr': {'janv': 'janvier', 'févr': 'février', 'avr': 'avril', 'juil': 'juillet', 'sept': 'septembre', 'oct': 'octobre', 'nov': 'novembre', 'déc': 'décembre'},
    'pt': {'jan': 'janeiro', 'fev': 'fevereiro', 'mar': 'março', 'abr': 'abril', 'mai': 'maio', 'jun': 'junho', 'jul': 'julho', 'ago': 'agosto', 'set': 'setembro', 'out': 'outubro', 'nov': 'novembro', 'dez': 'dezembro'},
    'it': {'gen': 'gennaio', 'feb': 'febbraio', 'mar': 'marzo', 'apr': 'aprile', 'mag': 'maggio', 'giu': 'giugno', 'lug': 'luglio', 'ago': 'agosto', 'set': 'settembre', 'ott': 'ottobre', 'nov': 'novembre', 'dic': 'dicembre'},
    'de': {'Jan': 'Januar', 'Feb': 'Februar', 'Mär': 'März', 'Apr': 'April', 'Jun': 'Juni', 'Jul': 'Juli', 'Aug': 'August', 'Sep': 'September', 'Sept': 'September', 'Okt': 'Oktober', 'Nov': 'November', 'Dez': 'Dezember'},
}

# Topónimos con abreviatura que cada idioma dice a su manera.
PLACES = {'St. Moritz': {'es': 'San Moritz', 'en': 'Saint Moritz', 'fr': 'Saint-Moritz', 'pt': 'Saint Moritz', 'it': 'Saint Moritz', 'de': 'Sankt Moritz'}}
# Letras de otros alfabetos latinos que el fonetizador lee mal («Kovač» → «Kovak»).
FOREIGN = {'es': {'č': 'ch', 'ć': 'ch', 'š': 'sh', 'ž': 'z'}}
MORSE = {'.-': 'A', '-...': 'B', '-.-.': 'C', '-..': 'D', '.': 'E', '..-.': 'F', '--.': 'G', '....': 'H', '..': 'I', '.---': 'J', '-.-': 'K', '.-..': 'L', '--': 'M', '-.': 'N', '---': 'O', '.--.': 'P', '--.-': 'Q', '.-.': 'R', '...': 'S', '-': 'T', '..-': 'U', '...-': 'V', '.--': 'W', '-..-': 'X', '-.--': 'Y', '--..': 'Z'}

# Concordancia de los números en español: «treinta y una familias», «quinientas pesetas», «veintiún años».
ES_FEM = r'(?:familias|pesetas|participaciones|personas|horas|veces|páginas|plantas|libras|toneladas|cartas|botellas|semanas|noches|monedas|fotos|llamadas|balas|víctimas|mujeres|cámaras|puertas|habitaciones|casas|fincas|tarjetas|copias|cajas|firmas|huellas|muestras|piezas|letras|líneas|cifras|cosas|vidas|décimas|pistas|llaves|plazas|mesas|velas|botas|gotas|cuentas|deudas|facturas|entradas|acciones)'
ES_MASC = r'(?:años|euros|metros|kilos|kilómetros|centímetros|milímetros|kilogramos|gramos|miligramos|litros|mililitros|minutos|segundos|días|meses|grados|francos|dólares|hombres|décimos|invitados|testigos|puntos|nudos|pisos|coches|billetes|sobres|hercios)'


def es_masc(t: str) -> str:
    """«veintiuno mil» → «veintiún mil»; «treinta y uno años» → «treinta y un años»."""
    t = re.sub(r'\bveintiuno(?= (?:mil|millones|' + ES_MASC[3:] + r'\b)', 'veintiún', t)
    return re.sub(r'\buno(?= (?:mil|millones|' + ES_MASC[3:] + r'\b)', 'un', t)


def es_fem(w: str) -> str:
    """Una cifra ya en palabras, en femenino: «treinta y una», «quinientas mil»."""
    w = re.sub(r'\b(veinti)?(?:uno|ún)\b', lambda x: (x[1] or '') + 'una', es_masc(w))
    return re.sub(r'ientos\b', 'ientas', w)


def morse(m: re.Match) -> str:
    return '. '.join(MORSE.get(c, c) for c in m[0].split()) + '.'  # «B. I. E…»: con comas, Whisper ya no oía todas


# Siglas que se deletrean (las demás mayúsculas se leen como palabra: PIN, CANFRANC, IDA…).
SPELL = {'ADN', 'DNA', 'GPS', 'VHS', 'VPN', 'UV', 'GHB', 'CEO', 'CTO', 'CFO', 'IA', 'AI', 'KI', 'CSI', 'UK', 'HQ', 'HR', 'IPO', 'TV', 'VIP', 'PDG', 'RH', 'WC', 'CPR', 'DNI', 'SMS', 'USB', 'PC', 'ID'}
WORDS = {'OK': {'es': 'okey', 'en': 'okay', 'fr': 'okay', 'pt': 'okay', 'it': 'okay', 'de': 'okay'}}
# Antes de un romano «I» que es número y no letra ni artículo («figura I», «billete I»).
ROMAN_I_AFTER = r'(?:[Ff]igur[ae]?|[Hh]erz|[Hh]eart|coraz[oó]n|cora[cç][aã]o|c[oœ]ur|cuore|[Cc]ard|naipe|carta|carte|billete|bilhete|biglietto|[Tt]icket|billet|Karte|Fahrkarte|engranaje|[Gg]ear|Zahnrad|engrenage|engrenagem|ingranaggio)'
GERMAN_ORDINAL_NOUNS = r'(?:Stock|Etage|Obergeschoss|Jahrhundert|Mal|Platz|Klasse|Reihe|Runde|Kapitel|Akt|Januar|Februar|März|April|Mai|Juni|Juli|August|September|Oktober|November|Dezember|Jan|Feb|Mär|Apr|Jun|Jul|Aug|Sep|Sept|Okt|Nov|Dez)'

UNITS = {
    'es': {'km/h': 'kilómetros por hora', 'km': 'kilómetros', 'cm': 'centímetros', 'mm': 'milímetros', 'm': 'metros', 'kg': 'kilos', 'mg': 'miligramos', 'g': 'gramos', 'ml': 'mililitros', 'l': 'litros', 'min': 'minutos', 'h': 'horas', 's': 'segundos', 'Hz': 'hercios'},
    'en': {'km/h': 'kilometres per hour', 'mph': 'miles per hour', 'km': 'kilometres', 'cm': 'centimetres', 'mm': 'millimetres', 'm': 'metres', 'kg': 'kilos', 'mg': 'milligrams', 'g': 'grams', 'ml': 'millilitres', 'l': 'litres', 'min': 'minutes', 'h': 'hours', 's': 'seconds', 'Hz': 'hertz'},
    'fr': {'km/h': 'kilomètres heure', 'km': 'kilomètres', 'cm': 'centimètres', 'mm': 'millimètres', 'm': 'mètres', 'kg': 'kilos', 'mg': 'milligrammes', 'g': 'grammes', 'ml': 'millilitres', 'l': 'litres', 'min': 'minutes', 's': 'secondes', 'Hz': 'hertz'},
    'pt': {'km/h': 'quilómetros por hora', 'km': 'quilómetros', 'cm': 'centímetros', 'mm': 'milímetros', 'm': 'metros', 'kg': 'quilos', 'mg': 'miligramas', 'g': 'gramas', 'ml': 'mililitros', 'l': 'litros', 'min': 'minutos', 's': 'segundos', 'Hz': 'hertz'},
    'it': {'km/h': 'chilometri orari', 'km': 'chilometri', 'cm': 'centimetri', 'mm': 'millimetri', 'm': 'metri', 'kg': 'chili', 'mg': 'milligrammi', 'g': 'grammi', 'ml': 'millilitri', 'l': 'litri', 'min': 'minuti', 'h': 'ore', 's': 'secondi', 'Hz': 'hertz'},
    'de': {'km/h': 'Kilometer pro Stunde', 'km': 'Kilometer', 'cm': 'Zentimeter', 'mm': 'Millimeter', 'm': 'Meter', 'kg': 'Kilo', 'mg': 'Milligramm', 'g': 'Gramm', 'ml': 'Milliliter', 'l': 'Liter', 'min': 'Minuten', 'h': 'Stunden', 's': 'Sekunden', 'Hz': 'Hertz'},
}

ABBR = {
    'es': [('Sr.', 'señor'), ('Sra.', 'señora'), ('Srta.', 'señorita'), ('Dr.', 'doctor'), ('Dra.', 'doctora'), ('Avda.', 'avenida'), ('n.º', 'número'), ('nº', 'número'), ('Nº', 'número'), ('p. ej.', 'por ejemplo'), ('aprox.', 'aproximadamente'), ('etc.', 'etcétera'), ('ptas.', 'pesetas'), ('pts.', 'pesetas'), ('pta.', 'peseta')],
    'en': [('Mr.', 'Mister'), ('Mrs.', 'Missus'), ('Ms.', 'Miz'), ('Dr.', 'Doctor'), ('No.', 'number'), ('approx.', 'approximately'), ('etc.', 'etcetera'), ('e.g.', 'for example'), ('vs.', 'versus')],
    'fr': [('M.', 'Monsieur'), ('Mme', 'Madame'), ('Mlle', 'Mademoiselle'), ('Dr', 'docteur'), ('n°', 'numéro'), ('etc.', 'et cetera'), ('env.', 'environ')],
    'pt': [('Sr.', 'senhor'), ('Sra.', 'senhora'), ('Dr.', 'doutor'), ('Dra.', 'doutora'), ('n.º', 'número'), ('nº', 'número'), ('etc.', 'etcétera'), ('aprox.', 'aproximadamente')],
    'it': [('Sig.ra', 'signora'), ('Sig.', 'signor'), ('Dott.ssa', 'dottoressa'), ('Dott.', 'dottor'), ('Dr.', 'dottor'), ('n.', 'numero'), ('ecc.', 'eccetera'), ('ca.', 'circa')],
    'de': [('Hr.', 'Herr'), ('Fr.', 'Frau'), ('Dr.', 'Doktor'), ('Nr.', 'Nummer'), ('z. B.', 'zum Beispiel'), ('z.B.', 'zum Beispiel'), ('ca.', 'circa'), ('bzw.', 'beziehungsweise'), ('usw.', 'und so weiter'), ('u. a.', 'unter anderem'), ('d. h.', 'das heißt')],
}


def n2w(n: int | float, lang: str, **kw) -> str:
    try:
        return num2words(n, lang=N2W[lang], **kw)
    except (NotImplementedError, OverflowError, TypeError):
        return num2words(n, lang=N2W[lang])


def hour_word(h: int, lang: str) -> str:
    """La hora en palabras, en femenino donde la hora lo es (la una, las veintiuna; a uma, as vinte e duas)."""
    w = n2w(h, lang)
    if lang == 'es':
        w = re.sub(r'uno$', 'una', w)
    elif lang == 'pt':
        w = re.sub(r'\bum$', 'uma', w)
        w = re.sub(r'\bdois$', 'duas', w)
    elif lang == 'fr':
        w = re.sub(r'\bun$', 'une', w)
    elif lang == 'it' and h == 1:
        w = 'una'  # «l'una», pero «le ventuno»
    elif lang == 'de' and h == 1:
        w = 'ein'
    if h == 0:
        w = {'es': 'cero', 'en': 'twelve', 'fr': 'zéro', 'pt': 'zero', 'it': 'mezzanotte', 'de': 'null'}[lang]
    return w


def time_words(h: int, m: int, lang: str) -> str:
    H = hour_word(h, lang)
    M = n2w(m, lang) if m else ''
    if lang == 'es':
        return f'{H} en punto' if not m else (f'{H} y {M}' if m < 10 else f'{H} {M}')
    if lang == 'en':
        if not m:
            return f'{H} hundred'
        return f'{H} oh {M}' if m < 10 else f'{H} {M}'
    if lang == 'fr':
        unit = 'heure' if h <= 1 else 'heures'
        return f'{H} {unit}' + (f' {M}' if m else '')
    if lang == 'pt':
        unit = 'hora' if h == 1 else 'horas'
        return f'{H} {unit}' + (f' e {M}' if m else '')
    if lang == 'it':
        return H + (f' e {M}' if m else '')
    if lang == 'de':
        return f'{H} Uhr' + (f' {M}' if m else '')
    return f'{H} {M}'.strip()


def roman(r: str) -> int:
    vals = {'I': 1, 'V': 5, 'X': 10, 'L': 50, 'C': 100}
    n = 0
    for i, ch in enumerate(r):
        v = vals[ch]
        n += -v if i + 1 < len(r) and vals[r[i + 1]] > v else v
    return n


def _num(s: str, lang: str) -> str:
    """Una cifra suelta («38», «1987», «1,5», «12.000»): año, decimal o entero."""
    raw = s
    if THOU[lang] == ' ':
        s = re.sub(r'(?<=\d)[   ](?=\d{3}\b)', '', s)
    elif re.fullmatch(r'\d{1,3}(?:%s\d{3})+' % re.escape(THOU[lang]), s):
        s = s.replace(THOU[lang], '')
    if DEC[lang] in s and re.fullmatch(r'\d+%s\d+' % re.escape(DEC[lang]), s):
        a, b = s.split(DEC[lang])
        digits = ' '.join(n2w(int(d), lang) for d in b) if b.startswith('0') else n2w(int(b), lang)
        return f'{n2w(int(a), lang)} {POINT[lang]} {digits}'
    if not s.isdigit():
        return raw
    n = int(s)
    if raw == s and len(s) == 4 and 1100 <= n <= 2099:
        return n2w(n, lang, to='year')
    if len(s) > 1 and s.startswith('0'):
        return ' '.join(n2w(int(d), lang) for d in s)
    return n2w(n, lang)


def normalize(text: str, lang: str) -> str:
    t = ' ' + text + ' '
    for a, b in PLACES.items():
        t = t.replace(a, b[lang])
    for a, b in FOREIGN.get(lang, {}).items():
        t = t.replace(a, b)
    # Morse («-... .. . .. - ---»): se deletrea lo que dice; «=», «→», «&» y «@» en palabras.
    t = re.sub(r'(?<!\S)[.-]{1,5}(?: [.-]{1,5}){2,}(?!\S)', morse, t)
    t = re.sub(r'\.\s=\s', '. ', t)
    t = re.sub(r',?\s=\s', ': ', t)
    t = re.sub(r'\s→\s', f' {TO[lang] if lang != "de" else "nach"} ', t)
    t = re.sub(r'\s&\s', f' {AND[lang]} ', t)
    t = re.sub(r'(?<=\w)@', f' {AT[lang]}', t)
    # Calibres («un .38»), y guiones entre palabras («Madrid–París»): pausa breve.
    t = re.sub(r'(?<![\w.])\.(\d{2,3})\b', r'\1', t)
    t = re.sub(r'(?<=[^\W\d_])[–—](?=[^\W\d_])', ', ', t)
    # Marcas de género de los roles («Inspector/a», «Médico(a)», «Balisticien·ne»): se lee la forma base.
    t = re.sub(r'(?<=\w)(?:\((?:a|as|e|es|in|innen)\)|(?:/(?:a|as)|·(?:ne|e|es|nes))\b)', '', t)
    for a, b in ABBR[lang]:
        t = re.sub(r'(?<![\w.])' + re.escape(a) + r'(?=[\s,;:).]|$)', b, t)
    # Meses abreviados tras una fecha: «1 nov», «9. Nov.», «1er nov.».
    link = {'es': 'de ', 'pt': 'de '}.get(lang, '')
    for a, b in MONTHS[lang].items():
        t = re.sub(r'(\d(?:\.|er|e)? )' + re.escape(a) + r'\.?(?=[\s,;:)]|$)', lambda m, b=b: m[1] + link + b, t)
    if lang == 'it':
        t = re.sub(r'\b1 (?=(?:' + '|'.join(MONTHS['it'].values()) + r')\b)', 'primo ', t)
    # Siglas y números romanos.
    t = re.sub(r'\b[A-Z]{2,4}\b', lambda m: ' '.join(m[0]) if m[0] in SPELL else WORDS.get(m[0], {}).get(lang, m[0]), t)
    # Palabras en mayúsculas que no son siglas («PIN», «CANFRANC», «BIEITO»): como palabra, no letra a letra.
    t = re.sub(r'\b[A-ZÁÉÍÓÚÑÀÈÌÒÙÇÄÖÜ]{3,}\b', lambda m: m[0] if re.fullmatch(r'(X{0,3})(IX|IV|V?I{0,3})', m[0]) else m[0].capitalize(), t)
    if lang == 'fr':
        t = re.sub(r'\b([IVX]{1,5})e (siècle)', lambda m: f'{n2w(roman(m[1]), lang, to="ordinal")} {m[2]}', t)
    if lang == 'it':
        t = re.sub(r'\b([IVX]{2,5}) (secolo)', lambda m: f'{n2w(roman(m[1]), lang, to="ordinal")} {m[2]}', t)
    t = re.sub(r'\b(?=[IVX]{2,5}\b)(X{0,3})(IX|IV|V?I{0,3})\b', lambda m: n2w(roman(m[0]), lang) if m[0] else m[0], t)
    t = re.sub(r'\b(' + ROMAN_I_AFTER + r') I\b', lambda m: f'{m[1]} {n2w(1, lang)}', t)
    # Rangos con guion largo entre cifras u horas: «1,40–1,60», «21:30–22:15».
    t = re.sub(r'(?<=\d)\s*[–—]\s*(?=\d)', f' {TO[lang]} ', t)
    if lang == 'de':
        t = re.sub(r'\b([01]?\d|2[0-3]):(\d{2})(?: Uhr\b)?', lambda m: time_words(int(m[1]), int(m[2]), lang), t)
    if lang == 'en':
        t = re.sub(r'\b([ap])\.m\.(?=\s+[A-Z]|\s*$)', lambda m: f'{m[1].upper()} M.', t)
        t = re.sub(r'\b([ap])\.m\.', lambda m: f'{m[1].upper()} M', t)
    # Horas: 21:50, 21h50, 21 h 50 (francés), 21h (portugués).
    t = re.sub(r'\b([01]?\d|2[0-3])[:h](\d{2})\b', lambda m: time_words(int(m[1]), int(m[2]), lang), t)
    if lang == 'fr':
        t = re.sub(r'\b([01]?\d|2[0-3]) ?h ?(\d{2})\b', lambda m: time_words(int(m[1]), int(m[2]), lang), t)
        t = re.sub(r'\b([01]?\d|2[0-3]) ?h\b', lambda m: time_words(int(m[1]), 0, lang), t)
    if lang == 'pt':
        t = re.sub(r'\b([01]?\d|2[0-3])h\b', lambda m: time_words(int(m[1]), 0, lang), t)
    # Euros y porcentajes.
    t = re.sub(r'€\s?([\d.,  ]+\d)', lambda m: f'{_num(m[1], lang)} {EURO[lang][1]}', t)
    t = re.sub(r'(\d[\d.,  ]*\d|\d)\s?€', lambda m: f'{_num(m[1].strip(), lang)} {EURO[lang][1]}', t)
    t = re.sub(r'([\d.,]*\d)\s?%', lambda m: f'{_num(m[1], lang)} {PERCENT[lang]}', t)
    t = re.sub(r'([\d.,]*\d)\s?°C\b', lambda m: f'{_num(m[1], lang)} {DEGREE[lang][1]}', t)
    if lang != 'it':
        t = re.sub(r'([\d.,]*\d)\s?°(?![A-Za-z])', lambda m: f'{_num(m[1], lang)} {DEGREE[lang][1]}', t)
    # Ordinales: 2.º/2.ª (es, pt), 2nd (en), 2e/2er/2re (fr).
    if lang in ('es', 'pt'):
        def ordinal(m):
            w = n2w(int(m[1]), lang, to='ordinal')
            return re.sub(r'o$', 'a', w) if m[2] == 'ª' else w
        t = re.sub(r'\b(\d+)\.?([ºª°])', ordinal, t)
    if lang == 'es':
        t = re.sub(r'\b(\d+)\.?er\b', lambda m: re.sub(r'o$', '', n2w(int(m[1]), lang, to='ordinal')), t)
    if lang == 'it':
        def it_ord(m):
            w = n2w(int(m[1]), lang, to='ordinal')
            return re.sub(r'o$', 'a', w) if m[2] == 'ª' else w
        t = re.sub(r'\b(\d+)([°ºª])(?!C)', it_ord, t)
    if lang == 'de':
        t = re.sub(r'\b(\d+)\. (?=' + GERMAN_ORDINAL_NOUNS + r'\b)', lambda m: n2w(int(m[1]), lang, to='ordinal') + 'n ', t)
    if lang == 'en':
        t = re.sub(r'\b(\d+)(st|nd|rd|th)\b', lambda m: n2w(int(m[1]), lang, to='ordinal'), t)
    if lang == 'fr':
        t = re.sub(r'\b1(er|re)\b', lambda m: 'premier' if m[1] == 'er' else 'première', t)
        t = re.sub(r'\b(\d+)e\b', lambda m: n2w(int(m[1]), lang, to='ordinal'), t)
    # Unidades pegadas a una cifra: «1,5 cm», «9-mm-Pistole».
    units = UNITS[lang]
    for u in sorted(units, key=len, reverse=True):
        t = re.sub(r'([\d.,]*\d)[\s-]?' + re.escape(u) + r'(?=[\s,.;:)-]|$)', lambda m, u=u: f'{_num(m[1], lang)} {units[u]}', t)
    # «3D», «4K»: la cifra y la letra.
    t = re.sub(r'\b(\d)([A-Z])\b', lambda m: f'{n2w(int(m[1]), lang)} {m[2]}', t)
    if lang == 'es':
        t = re.sub(r'(?<![\d.,:])(\d{1,3}(?:\.\d{3})+|\d+)(?= ' + ES_FEM + r'\b)', lambda m: es_fem(_num(m[1], lang)), t)
    # El resto de cifras (con miles y decimales del idioma).
    sep = re.escape(THOU[lang]) if THOU[lang] != ' ' else '[   ]'
    t = re.sub(r'\d{1,3}(?:%s\d{3})+(?:%s\d+)?|\d+(?:%s\d+)?' % (sep, re.escape(DEC[lang]), re.escape(DEC[lang])), lambda m: _num(m[0], lang), t)
    if lang == 'es':
        t = es_masc(t)
    t = re.sub(r'\s+', ' ', t).strip()
    return t


def words(text: str, lang: str) -> list[str]:
    """Palabras para comparar (comprobación con Whisper): normalizado, sin puntuación y en minúsculas."""
    t = normalize(text, lang).lower()
    t = re.sub(r"[^\w\s']", ' ', t)
    t = t.replace("'", ' ')
    return t.split()


if __name__ == '__main__':
    import sys
    lang = sys.argv[1]
    for line in sys.stdin:
        print(normalize(line.rstrip('\n'), lang))
