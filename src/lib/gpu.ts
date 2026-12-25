// ¿Hay una tarjeta gráfica de verdad para el cine 3D de la tele? Sin three: se pregunta antes de cargarlo.
let known: boolean | null = null;

/** Solo en desarrollo: las capturas y las pruebas lo piden aunque se pinte por software. */
export function gpuForced(): boolean {
  if (!import.meta.env.DEV) return false;
  try {
    return localStorage.getItem('mc:gpu') === '1';
  } catch {
    return false;
  }
}

export function hasGpu(): boolean {
  if (gpuForced()) return true;
  if (known !== null) return known;
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return (known = false);
    const x = gl.getExtension('WEBGL_debug_renderer_info');
    const name = String(gl.getParameter(x ? x.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return (known = !/swiftshader|llvmpipe|software|basic render/i.test(name));
  } catch {
    return (known = false);
  }
}
