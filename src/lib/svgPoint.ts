import type { PointerEvent } from 'react';

/** Punto del dibujo (en unidades del viewBox) que hay bajo el dedo, aunque el SVG tenga márgenes a los lados. */
export function svgPoint(svg: SVGSVGElement, e: PointerEvent) {
  const pt = svg.createSVGPoint();
  pt.x = e.clientX;
  pt.y = e.clientY;
  return pt.matrixTransform(svg.getScreenCTM()!.inverse());
}
