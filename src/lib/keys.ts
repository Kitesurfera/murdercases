// La app se llamó «Expediente Nocturno» y guardaba sus datos con esas claves. Al abrirla con el nombre nuevo
// (Murdercase), lo guardado se pasa a las claves nuevas para no perder chapas, perfil ni sesión.
export function migrateKey(from: string, to: string) {
  try {
    if (localStorage.getItem(to) === null) {
      const v = localStorage.getItem(from);
      if (v === null) return;
      localStorage.setItem(to, v);
    }
    localStorage.removeItem(from);
  } catch {
    /* almacenamiento bloqueado: no hay nada que migrar */
  }
}
