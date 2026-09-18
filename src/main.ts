import './styles/base.css';
import { FIELD, GRID_WIDTH } from './config';

/**
 * M0: Einstiegspunkt. Prüft nur, dass Canvas und Konfiguration zusammenpassen.
 * Game Loop, Input und Renderer folgen in M1.
 */
function boot(): void {
  const canvas = document.querySelector<HTMLCanvasElement>('#game');
  if (!canvas) throw new Error('Canvas #game fehlt im Dokument');

  canvas.width = FIELD.width;
  canvas.height = FIELD.height;

  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas-2D-Kontext nicht verfügbar');

  const styles = getComputedStyle(document.documentElement);
  ctx.fillStyle = styles.getPropertyValue('--play-bg').trim() || '#F1F3F4';
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);

  if (GRID_WIDTH !== FIELD.width) {
    throw new Error(`Blockraster (${String(GRID_WIDTH)}px) passt nicht ins Feld`);
  }
}

boot();
