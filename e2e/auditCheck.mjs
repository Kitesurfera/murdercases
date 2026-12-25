// Comprobaciones comunes de las auditorías (audit.mjs y audit-scenes.mjs): captura, desbordamiento a lo ancho, botones
// pequeños para el dedo y accesibilidad (axe-core).
export const makeCheck = ({ OUT, AXE, note }) =>
  async function check(page, vp, screen) {
    await page.waitForTimeout(450);
    await page.screenshot({ path: `${OUT}${vp}-${screen}.png` });
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    if (overflow > 1) note(vp, screen, 'overflow', `${overflow}px de desbordamiento horizontal`);
    const small = await page.evaluate(() => {
      const out = [];
      const scope = document.querySelector('.ar-lens') ?? document.querySelector('.sheet') ?? document;
      for (const el of scope.querySelectorAll('button, a[href], input, select, [role="button"]')) {
        const r = el.getBoundingClientRect();
        const st = getComputedStyle(el);
        if (r.width === 0 || r.height === 0 || st.visibility === 'hidden' || st.opacity === '0') continue;
        if (r.bottom < 0 || r.top > innerHeight) continue;
        if (el.closest('.alphabet, .ar-lens')) continue;
        // Las chinchetas del mapa: se ven de 26 px, pero su zona táctil (::before) es de 44
        if (el.matches('.city-p')) continue;
      // Las frases que se subrayan van dentro de un párrafo: su alto es el del renglón.
      if (el.matches('.mk')) continue;
        if (r.width < 40 || r.height < 40) {
          const label = (el.getAttribute('aria-label') || el.textContent || el.getAttribute('data-act') || el.className).trim().slice(0, 30);
          out.push(`${el.tagName.toLowerCase()}.${String(el.className).split(' ')[0]} «${label}» ${Math.round(r.width)}×${Math.round(r.height)}`);
        }
      }
      return [...new Set(out)];
    });
    for (const s of small) note(vp, screen, 'tap', s);
    await page.addScriptTag({ path: AXE });
    const axe = await page.evaluate(async () => {
      const r = await window.axe.run(document, { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa'] }, resultTypes: ['violations'] });
      return r.violations.map((v) => ({ id: v.id, n: v.nodes.length, sample: v.nodes[0]?.target?.join(' ') ?? '' }));
    });
    for (const v of axe) note(vp, screen, `axe:${v.id}`, `${v.n} nodos (p. ej. ${v.sample})`);
  };

export function report(issues) {
  const byKind = {};
  for (const i of issues) (byKind[i.kind] ??= []).push(i);
  let md = `# Auditoría (${new Date().toISOString()})\n\n${issues.length} incidencias\n\n`;
  for (const [kind, list] of Object.entries(byKind).sort()) {
    md += `## ${kind} (${list.length})\n\n`;
    const uniq = new Map();
    for (const i of list) {
      const key = `${i.screen}: ${i.detail}`;
      uniq.set(key, [...(uniq.get(key) ?? []), i.vp]);
    }
    for (const [k, vps] of uniq) md += `- ${k} [${vps.join(', ')}]\n`;
    md += '\n';
  }
  return md;
}
