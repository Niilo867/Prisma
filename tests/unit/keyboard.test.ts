import { beforeEach, describe, expect, it } from 'vitest';
import { InputState } from '../../src/input/input-state';
import { attachKeyboard } from '../../src/input/keyboard';

/** Minimaler Ersatz für ein KeyboardEvent; Node kennt den Typ nicht. */
function keyEvent(type: 'keydown' | 'keyup', code: string, repeat = false): Event {
  const event = new Event(type, { cancelable: true });
  Object.defineProperty(event, 'code', { value: code });
  Object.defineProperty(event, 'repeat', { value: repeat });
  return event;
}

describe('attachKeyboard', () => {
  let target: EventTarget;
  let input: InputState;
  let detach: () => void;

  beforeEach(() => {
    target = new EventTarget();
    input = new InputState();
    detach = attachKeyboard(target, input);
  });

  const press = (code: string, repeat = false): Event => {
    const event = keyEvent('keydown', code, repeat);
    target.dispatchEvent(event);
    return event;
  };

  it.each(['ArrowLeft', 'KeyA'])('%s bewegt nach links', (code) => {
    press(code);
    expect(input.snapshot().axis).toBe(-1);
  });

  it.each(['ArrowRight', 'KeyD'])('%s bewegt nach rechts', (code) => {
    press(code);
    expect(input.snapshot().axis).toBe(1);
  });

  it('loslassen stoppt die Bewegung', () => {
    press('ArrowLeft');
    target.dispatchEvent(keyEvent('keyup', 'ArrowLeft'));
    expect(input.snapshot().axis).toBe(0);
  });

  it.each(['Space', 'Enter'])('%s startet den Ball und feuert', (code) => {
    press(code);
    const snapshot = input.snapshot();
    expect(snapshot.launch).toBe(true);
    expect(snapshot.fire).toBe(true);
  });

  it.each(['KeyP', 'Escape'])('%s pausiert', (code) => {
    press(code);
    expect(input.snapshot().pause).toBe(true);
  });

  it('unterdrückt das Standardverhalten belegter Tasten', () => {
    expect(press('Space').defaultPrevented).toBe(true);
    expect(press('ArrowLeft').defaultPrevented).toBe(true);
  });

  it('lässt unbelegte Tasten unangetastet', () => {
    const event = press('KeyQ');
    expect(event.defaultPrevented).toBe(false);
    expect(input.snapshot().axis).toBe(0);
  });

  it('ignoriert die Auto-Repeat-Flut', () => {
    press('Space');
    input.endFrame();
    press('Space', true);
    expect(input.snapshot().launch).toBe(false);
  });

  it('meldet sich wieder ab', () => {
    detach();
    press('ArrowLeft');
    expect(input.snapshot().axis).toBe(0);
  });
});
