const numbers = new Intl.NumberFormat('de-DE');

/** Punkte mit deutschem Tausenderpunkt: 248.650. */
export function formatScore(value: number): string {
  return numbers.format(Math.round(value));
}

/** Minuten:Sekunden wie im Design (1:42). */
export function formatTime(seconds: number): string {
  const total = Math.max(Math.floor(seconds), 0);
  const minutes = Math.floor(total / 60);
  return `${String(minutes)}:${String(total % 60).padStart(2, '0')}`;
}
