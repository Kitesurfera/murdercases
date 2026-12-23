#!/usr/bin/env python3
"""Empaqueta las cabezas 3D (fase 50) a partir de MakeHuman y de los paquetes de su comunidad.

  python -I tools/heads/pack.py <datos> <salida> [--all]

<datos> tiene mh/ (MPFB y los recursos del sistema) y packs/ (los paquetes de la comunidad, uno por carpeta).
Lo que sale va en public/heads: la malla del busto con sus rasgos y gestos (base.bin), una pieza por peinado,
barba, gafas, prenda o sombrero (<pieza>.bin y su textura) y las pieles. index.json lo describe todo.
La lista de piezas está en catalog.json. Licencias y autores: tools/heads/README.md.
"""
import glob, gzip, hashlib, io, json, os, sys, zlib
from multiprocessing import get_context
import numpy as np
from PIL import Image, PngImagePlugin

PngImagePlugin.MAX_TEXT_CHUNK = 64 << 20  # algunos traen un perfil de color enorme
Image.MAX_IMAGE_PIXELS = 200_000_000

SRC, OUT = sys.argv[1], sys.argv[2]
ALL = '--all' in sys.argv
HERE = os.path.dirname(os.path.abspath(__file__))
DATA = SRC + '/mh/mpfb/mpfb/data'
T = DATA + '/targets/'
BUST = 3.45  # hasta dónde baja el busto desde los ojos (unidades de MakeHuman: decímetros)
os.makedirs(OUT, exist_ok=True)


def image(p):
    """Abre una imagen; si es un PNG con el perfil de color roto, se lo quita."""
    try:
        im = Image.open(p); im.load(); return im
    except Exception:
        d = open(p, 'rb').read(); out, i = d[:8], 8
        if d[:8] != b'\x89PNG\r\n\x1a\n': raise
        while i + 12 <= len(d):
            n = int.from_bytes(d[i:i + 4], 'big'); c = d[i + 4:i + 8]
            if c in (b'IHDR', b'PLTE', b'tRNS', b'IDAT', b'IEND'): out += d[i:i + 8 + n] + zlib.crc32(d[i + 4:i + 8 + n]).to_bytes(4, 'big')
            i += 12 + n
        return Image.open(io.BytesIO(out))


def read_obj(p):
    v, vt, f, g = [], [], [], ''
    for l in open(p, errors='ignore'):
        if l.startswith('v '): v.append([float(x) for x in l.split()[1:4]])
        elif l.startswith('vt '): vt.append([float(x) for x in l.split()[1:3]])
        elif l.startswith('g '): g = (l.split() + [''])[1]
        elif l.startswith('f '):
            q = [x.split('/') for x in l.split()[1:]]
            f.append((g, [(int(a[0]) - 1, int(a[1]) - 1 if len(a) > 1 and a[1] else 0) for a in q]))
    return np.array(v), np.array(vt) if vt else np.zeros((1, 2)), f


BV, BT, BF = read_obj(DATA + '/3dobjs/base.obj')
EYE = float(np.mean([BV[a][1] for g, q in BF if g == 'helper-l-eye' for a, _ in q]))


def target(path):
    d = np.zeros_like(BV)
    op = gzip.open if path.endswith('.gz') else open
    for l in op(path, 'rt'):
        s = l.split()
        if len(s) == 4 and s[0][0] != '#': d[int(s[0])] = [float(x) for x in s[1:]]
    return d


mh = lambda n: target(T + n + '.target.gz')
unit = lambda n: target(f'{SRC}/packs/faceunits01/targets/{n}.target') if os.path.exists(f'{SRC}/packs/faceunits01/targets/{n}.target') else target(glob.glob(f'{SRC}/packs/faceunits01/targets/**/{n}.target', recursive=True)[0])

# ---------- piezas (ropa, pelo…): cada vértice cuelga de tres de la malla base ----------


def read_mhclo(p):
    scale, rows, dele, mode, mat = [[0, 1, 1.0]] * 3, [], set(), '', None
    scale = list(scale)
    for l in open(p, errors='ignore'):
        s = l.split()
        if not s or s[0].startswith('#'): continue
        if s[0] in ('x_scale', 'y_scale', 'z_scale'): scale['xyz'.index(s[0][0])] = [int(s[1]), int(s[2]), float(s[3])]; mode = ''
        elif s[0] == 'verts': mode = 'v'
        elif s[0] == 'delete_verts': mode = 'd'
        elif s[0] == 'material': mat = ' '.join(s[1:])
        elif s[0][0].isalpha(): mode = '' if mode == 'd' or rows else mode
        elif mode == 'v':
            if len(s) == 1: rows.append([int(s[0])] * 3 + [1, 0, 0, 0, 0, 0])
            elif len(s) >= 9: rows.append([int(x) for x in s[:3]] + [float(x) for x in s[3:9]])
        elif mode == 'd':
            k = 0
            while k < len(s):
                if k + 2 < len(s) and s[k + 1] == '-': dele |= set(range(int(s[k]), int(s[k + 2]) + 1)); k += 3
                else: dele.add(int(s[k])); k += 1
    return scale, np.array(rows, float), dele, mat


def fit(rows, scale, V):
    sc = [abs(V[a][k] - V[b][k]) / d if d else 1 for k, (a, b, d) in enumerate(scale)]
    i = rows[:, :3].astype(int)
    return sum(V[i[:, j]] * rows[:, 3 + j, None] for j in range(3)) + rows[:, 6:9] * sc


def mat_of(d, mat):
    m = {}
    p = os.path.join(d, mat) if mat and os.path.exists(os.path.join(d, mat)) else (glob.glob(d + '/*.mhmat') + [None])[0]
    if not p: return m
    for l in open(p, errors='ignore'):
        s = l.split(None, 1)
        if len(s) == 2: m[s[0]] = s[1].strip()
    for k in ('diffuseTexture', 'normalmapTexture'):
        if k in m:
            q = os.path.join(os.path.dirname(p), m[k])
            if not os.path.exists(q):
                hit = [x for x in glob.glob(d + '/*') if os.path.basename(x).lower() == os.path.basename(m[k]).lower()]
                q = hit[0] if hit else None
            m[k] = q
    return m


used = set()
pieces = {}


def load_piece(d, cut):
    mh_ = sorted(glob.glob(d + '/*.mhclo'))[0]
    scale, rows, dele, mat = read_mhclo(mh_)
    objs = glob.glob(d + '/*.obj')
    name = next((l.split()[1] for l in open(mh_, errors='ignore') if l.startswith('obj_file')), None)
    o = next((x for x in objs if name and os.path.basename(x) == name), objs[0])
    v, uv, f = read_obj(o)
    if len(v) != len(rows): raise ValueError(f'{d}: {len(v)} vértices y {len(rows)} filas')
    P = fit(rows, scale, BV)
    F = [q for _, q in f]
    if cut: F = [q for q in F if min(P[a][1] for a, _ in q) > EYE - BUST]
    return dict(scale=scale, rows=rows, dele=dele, mat=mat_of(d, mat), uv=uv, F=F, P=P, cut=cut)


# ---------- escritura ----------
class Bin:
    def __init__(self): self.b = bytearray(); self.t = {}

    def add(self, name, a, dt):
        a = np.ascontiguousarray(a, dtype=dt)
        while len(self.b) % 4: self.b += b'\0'
        self.t[name] = [len(self.b), int(a.size), np.dtype(dt).name]
        self.b += a.tobytes()


def quant(a):
    m = float(np.abs(a).max()) or 1.0
    return np.round(a / m * 32767).astype(np.int16), m / 32767


def webp(im, name, q=82, **k):
    im.save(f'{OUT}/{name}.webp', quality=q, method=3 if ALL else 6, **k)
    return name + '.webp'


def corners(F, pos_ids):
    """Esquinas únicas (vértice, uv) y triángulos."""
    idx, C, I = {}, [], []
    for q in F:
        w = []
        for c in q:
            if c not in idx: idx[c] = len(C); C.append(c)
            w.append(idx[c])
        for k in range(1, len(w) - 1): I += [w[0], w[k], w[k + 1]]
    return C, I


def crop_tex(path, uv, size, pad=0.01):
    """Recorta la textura a la zona usada y devuelve las uv nuevas."""
    im = image(path).convert('RGBA')
    u = uv - np.floor(uv.min(0)) if uv.min() < -0.01 or uv.max() > 1.01 else uv
    if u.max() > 1.01:
        k = np.ceil(u.max(0) - 0.01).astype(int); t = Image.new('RGBA', (im.width * k[0], im.height * k[1]))
        for x in range(k[0]):
            for y in range(k[1]): t.paste(im, (x * im.width, y * im.height))
        im = t; u = u / k
    lo, hi = np.clip(u.min(0) - pad, 0, 1), np.clip(u.max(0) + pad, 0, 1)
    W, H = im.size
    box = [int(lo[0] * W), int((1 - hi[1]) * H), int(np.ceil(hi[0] * W)), int(np.ceil((1 - lo[1]) * H))]
    c = im.crop(box)
    n = np.stack([(u[:, 0] * W - box[0]) / c.width, 1 - ((1 - u[:, 1]) * H - box[1]) / c.height], 1)
    s = min(1, size / max(c.size))
    if s < 1: c = c.resize((max(4, int(c.width * s)), max(4, int(c.height * s))), Image.LANCZOS)
    return c, n, box, (W, H)


def write_piece(name, spec, p, remap):
    kind = spec['kind']
    C, I = corners(p['F'], None)
    vid = sorted({a for a, _ in C}); vm = {a: i for i, a in enumerate(vid)}
    R = p['rows'][vid]
    b = Bin()
    b.add('ref', np.array([[remap[int(x)] for x in r[:3]] for r in R]), np.uint16)
    w = R[:, 3:6]; b.add('w', *((w, np.float32) if np.abs(w).max() > 7.9 else (np.round(w * 4096), np.int16)))
    o, oq = quant(R[:, 6:9]); b.add('o', o, np.int16)
    uv = p['uv'][[t for _, t in C]]
    meta = dict(kind=kind, oq=oq, scale=[[remap[a], remap[c], d] for a, c, d in p['scale']], tris=len(I) // 3)
    dif = spec.get('tex') or p['mat'].get('diffuseTexture')
    if dif:
        size = spec.get('size', 1024)
        im, uv, box, wh = crop_tex(dif, uv, size)
        a = np.asarray(im).astype(float) / 255
        lum = a[..., :3] @ [0.3, 0.59, 0.11]
        if kind in ('hair', 'beard', 'brow', 'lash'):
            on = a[..., 3] > 0.5
            m = lum[on].mean() if on.any() else 0.5; sd = lum[on].std() + 1e-3
            g = np.clip(0.5 + (lum - m) / (sd * 5), 0, 1)
            # bajo lo transparente, el gris medio (sin halos al filtrar)
            g = np.where(a[..., 3] > 0.02, g, 0.5)
            # gris y transparencia: el color se pone en el juego
            im = Image.fromarray(np.dstack([g, g, g, a[..., 3]]).__mul__(255).round().astype(np.uint8))
            meta['tex'] = webp(im, name, 78)
        else:
            if spec.get('tint'):
                # máscara de la tela principal (lo que se tiñe): lo parecido al color dominante
                rgb = a[..., :3].reshape(-1, 3); ch = rgb - rgb.mean(1, keepdims=True)
                key = np.median(rgb[a[..., 3].ravel() > 0.5], 0) if not isinstance(spec['tint'], list) else np.array(spec['tint']) / 255
                kl = key @ [0.3, 0.59, 0.11]; kc = key - key.mean()
                dl = np.abs(lum.ravel() - kl); dc = np.linalg.norm(ch - kc, axis=1)
                mask = np.clip(1.6 - dl / spec.get('tl', 0.22) - dc / spec.get('tc', 0.12), 0, 1) if spec['tint'] != 'all' else np.ones(len(rgb))
                meta['lum'] = float(max(kl, 0.03)); al = mask.reshape(lum.shape); meta['mask'] = True
                im = Image.fromarray((np.dstack([a[..., :3], al * 0.75 + 0.25]) * 255).round().astype(np.uint8))
            meta['tex'] = webp(im, name, 80, exact=True)
        nm = p['mat'].get('normalmapTexture')
        if nm and spec.get('normal', kind == 'cloth'):
            n = image(nm).convert('RGB'); n = n.resize(wh) if n.size != wh and max(wh) <= 4096 else n
            if n.size == wh:
                n = n.crop(box); n.thumbnail((768, 768), Image.LANCZOS); meta['nor'] = webp(n, name + '-n', 78)
    b.add('uv', np.round(np.clip(uv, 0, 1) * 65535), np.uint16)
    b.add('c', [vm[a] for a, _ in C], np.uint16 if len(vid) < 65536 else np.uint32)
    b.add('i', I, np.uint16 if len(C) < 65536 else np.uint32)
    if spec.get('hide', kind == 'cloth') and p['dele']: b.add('hide', sorted(remap[x] for x in p['dele'] if x in remap), np.uint16)
    meta['b'] = b.t
    open(f'{OUT}/{name}.bin', 'wb').write(b.b)
    meta['kb'] = round(len(b.b) / 1024)
    return meta


# ---------- pieles ----------
R = json.load(open(HERE + '/catalog.json'))
ATLAS = (1024, 1344)
# Trozos de la piel de MakeHuman que se usan (u0, v0, u1, v1) y dónde van en el atlas (píxeles, desde arriba).
AREAS = [
    ('head', (0.60, 0.0, 1.0, 0.82), (0, 0, 655, 1344)),
    ('neck', (0.10, 0.64, 0.72, 1.0), (660, 0, 1024, 200)),
    ('mouth', (0.0, 0.48, 0.21, 0.72), (660, 210, 870, 450)),
]


def islands(F):
    par = {}
    def fd(x):
        while par.setdefault(x, x) != x: par[x] = par[par[x]]; x = par[x]
        return x
    for q in F:
        for _, t in q[1:]: par[fd(t)] = fd(q[0][1])
    return {t: fd(t) for q in F for _, t in q}


def skin_uv(F):
    isl = islands(F); box = {}
    for t, r in isl.items(): box.setdefault(r, []).append(BT[t])
    dest = {}
    for r, u in box.items():
        m = np.mean(u, 0); lo, hi = np.min(u, 0), np.max(u, 0)
        n = 'mouth' if hi[0] < 0.22 else 'neck' if lo[1] > 0.64 and lo[0] < 0.6 else 'head'
        dest[r] = next(a for a in AREAS if a[0] == n)
        (u0, v0, u1, v1) = dest[r][1]
        if lo[0] < u0 - 1e-3 or hi[0] > u1 + 1e-3 or lo[1] < v0 - 1e-3 or hi[1] > v1 + 1e-3: print('  isla fuera', n, lo, hi)
    out = {}
    for t, r in isl.items():
        _, (u0, v0, u1, v1), (x0, y0, x1, y1) = dest[r]
        x = x0 + (BT[t][0] - u0) / (u1 - u0) * (x1 - x0); y = y1 - (BT[t][1] - v0) / (v1 - v0) * (y1 - y0)
        out[t] = (x / ATLAS[0], 1 - y / ATLAS[1])
    return out


def write_skin(name, path):
    im = Image.open(path).convert('RGB'); W, H = im.size
    o = Image.new('RGB', ATLAS, (128, 100, 85))
    for _, (u0, v0, u1, v1), (x0, y0, x1, y1) in AREAS:
        c = im.crop((int(u0 * W), int((1 - v1) * H), int(u1 * W), int((1 - v0) * H))).resize((x1 - x0, y1 - y0), Image.LANCZOS)
        o.paste(c, (x0, y0))
    # color medio de la cara (mejillas y frente), para llevarlo al tono de cada persona
    a = np.asarray(im.resize((512, 512), Image.LANCZOS)).astype(float) / 255
    return o, a


def try_load(s):
    try: return load_piece(f"{SRC}/{s['src']}", s['kind'] == 'cloth' or s.get('cut'))
    except Exception as e: return repr(e)


def job(a):
    try: return a[0], write_piece(*a)
    except Exception as e: return a[0], repr(e)


def main():
    index = dict(v='', eye=EYE, pieces={}, skins={})
    body = [q for g, q in BF if g == 'body' and min(BV[a][1] for a, _ in q) > EYE - BUST]
    for q in body: used.update(a for a, _ in q)
    helper = {n: sorted({a for g, q in BF if g == n for a, _ in q}) for n in ('helper-l-eye', 'helper-r-eye')}
    for h in helper.values(): used.update(h)
    specs = dict(R['pieces'])
    if ALL:
        specs = {}
        for k, g in R['review'].items():
            for d in sorted(x for p in g for x in glob.glob(f'{SRC}/{p}')):
                if glob.glob(d + '/*.mhclo'): specs[k + '-' + os.path.basename(d.rstrip('/'))] = dict(kind=k, src=os.path.relpath(d, SRC), **({'tint': 1} if k == 'cloth' else {}))
        for k in ('eyes', 'teeth', 'tongue', 'lash1'): specs[k] = R['pieces'][k]
        for k, s in R['pieces'].items():
            if k.startswith('brow'): specs[k] = s
    pool = get_context('fork').Pool(4)
    P = {}
    for n, x in zip(specs, pool.map(try_load, specs.values(), 1)):
        if isinstance(x, str): print('  !', n, x); continue
        P[n] = x
        r = P[n]['rows']; keep = {a for q in P[n]['F'] for a, _ in q}
        used.update(int(x) for i in keep for x in r[i, :3]); used.update(x for a, b, _ in P[n]['scale'] for x in (a, b))
    ids = sorted(used); remap = {a: i for i, a in enumerate(ids)}
    print('malla', len(ids), 'vértices,', len(body), 'caras')
    b = Bin()
    V = BV[ids]; b.add('v', V, np.float32)
    suv = skin_uv(body); ts = sorted(suv); tm = {t: i for i, t in enumerate(ts)}
    b.add('uv', [suv[t] for t in ts], np.float32)
    b.add('fv', [[remap[a] for a, _ in q] for q in body], np.uint16); b.add('ft', [[tm[t] for _, t in q] for q in body], np.uint16)
    for n, h in helper.items(): b.add(n.replace('helper-', ''), [remap[a] for a in h], np.uint16)
    tg = {}

    def put(name, d):
        d = d[ids]; m = np.abs(d).max(1) > 2e-4; k = np.nonzero(m)[0]
        if not len(k): print('  vacío', name); return
        q, s = quant(d[k]); b.add('ti-' + name, k, np.uint16); b.add('td-' + name, q, np.int16); tg[name] = s
    # Edad y origen, con el cuerpo medio de cada sexo ya sumado
    for sx in ('female', 'male'):
        for ag in ('young', 'old'):
            u = mh(f'macrodetails/universal-{sx}-{ag}-averagemuscle-averageweight')
            for et in ('caucasian', 'african', 'asian'): put(f'{sx[0]}-{ag}-{et}', u + mh(f'macrodetails/{et}-{sx}-{ag}'))
            for w in ('min', 'max'): put(f'{sx[0]}-{ag}-{w}', mh(f'macrodetails/universal-{sx}-{ag}-averagemuscle-{w}weight') - u)
    for n in R['traits']:
        a, o = n.split('/')
        if a in ('eyes', 'ears', 'cheek'): put(o, mh(f'{a}/l-{o}') + mh(f'{a}/r-{o}'))
        else: put(o, mh(n))
    tn = len(tg)
    for n, us in R['units'].items(): put('u-' + n, sum(k * unit(u) for u, k in us.items()))
    print('rasgos', tn, 'gestos', len(tg) - tn)
    index['targets'] = tg; index['b'] = b.t
    open(OUT + '/base.bin', 'wb').write(b.b); print('base.bin', len(b.b) // 1024, 'KB')
    for n, m in pool.imap(job, [(n, specs[n], p, remap) for n, p in P.items()], 1):
        if isinstance(m, str): print('  !', n, m); continue
        index['pieces'][n] = m
        for k in ('def', 'fem', 'tint2'):
            if k in specs[n]: index['pieces'][n][k] = specs[n][k]
    # pieles: el atlas y su tono medio
    # tono medio: mejillas y frente (sin boca, ojos ni labios)
    fu = np.array([suv[t] for q in body for v, t in q if suv[t][0] < 0.64 and abs(BV[v][0]) < 0.62 and BV[v][2] > 0.7 and (0.3 < BV[v][1] - EYE < 0.65 or (-0.6 < BV[v][1] - EYE < -0.25 and abs(BV[v][0]) > 0.3))])
    for (n, src), (o, _) in zip(R['skins'].items(), pool.starmap(write_skin, [(n, f'{SRC}/{x}') for n, x in R['skins'].items()], 1)):
        a = np.asarray(o).astype(float) / 255
        px = a[np.clip(((1 - fu[:, 1]) * ATLAS[1]).astype(int), 0, ATLAS[1] - 1), np.clip((fu[:, 0] * ATLAS[0]).astype(int), 0, ATLAS[0] - 1)]
        index['skins'][n] = dict(tex=webp(o, 'skin-' + n, 80), mean=[round(float(x), 4) for x in np.median(px, 0)])
    for n, src in R['eyes'].items(): webp(Image.open(f'{SRC}/{src}').convert('RGBA').resize((512, 512), Image.LANCZOS), 'eye-' + n, 85)
    # la versión es la huella de todo lo empaquetado: al cambiar algo, los móviles lo vuelven a bajar
    h = hashlib.sha256(json.dumps(index, sort_keys=True).encode())
    for x in sorted(glob.glob(OUT + '/*')):
        if not x.endswith('index.json'): h.update(open(x, 'rb').read())
    index['v'] = h.hexdigest()[:10]
    json.dump(index, open(OUT + '/index.json', 'w'), separators=(',', ':'))
    tot = sum(os.path.getsize(x) for x in glob.glob(OUT + '/*')); print('total', tot // 1024, 'KB')


main()
