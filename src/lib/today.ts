// La fecha de hoy (local del aparato), para las campañas de temporada.
// En desarrollo, y por tanto en el e2e, se puede fijar con localStorage «mc:today» = «2026-12-20».

export function today(): Date {
  if (import.meta.env.DEV) {
    try {
      const v = localStorage.getItem('mc:today');
      const m = v && /^(\d{4})-(\d{2})-(\d{2})$/.exec(v);
      if (m) return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]), 12);
    } catch {
      /* sin localStorage */
    }
  }
  return new Date();
}
