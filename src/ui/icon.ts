import { ICON_GRID, ICON_PATHS, type IconName } from '../render/icons';

const SVG_NS = 'http://www.w3.org/2000/svg';

/**
 * Icon als Inline-SVG, Farbe über currentColor. Dekorativ: der Text daneben oder
 * das aria-label des Buttons trägt die Bedeutung.
 */
export function createIcon(name: IconName, className = 'icon'): SVGSVGElement {
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('viewBox', `0 0 ${String(ICON_GRID)} ${String(ICON_GRID)}`);
  svg.setAttribute('class', className);
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('focusable', 'false');
  for (const d of ICON_PATHS[name]) {
    const path = document.createElementNS(SVG_NS, 'path');
    path.setAttribute('d', d);
    svg.append(path);
  }
  return svg;
}
