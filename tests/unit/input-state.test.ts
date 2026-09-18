import { beforeEach, describe, expect, it } from 'vitest';
import { InputState } from '../../src/input/input-state';

describe('InputState', () => {
  let input: InputState;

  beforeEach(() => {
    input = new InputState();
  });

  it('startet neutral', () => {
    expect(input.snapshot()).toEqual({
      axis: 0,
      targetX: null,
      launch: false,
      fire: false,
      pause: false,
    });
  });

  it('bildet Richtungstasten auf die Achse ab', () => {
    input.setDirection('left', true);
    expect(input.snapshot().axis).toBe(-1);
    input.setDirection('right', true);
    // Beide gedrückt heben sich auf, statt zu zappeln.
    expect(input.snapshot().axis).toBe(0);
    input.setDirection('left', false);
    expect(input.snapshot().axis).toBe(1);
  });

  it('Tastatur und Touch übernehmen wechselseitig die Führung', () => {
    input.beginDrag(200, 200);
    expect(input.snapshot().targetX).toBe(200);

    input.setDirection('left', true);
    expect(input.snapshot().targetX).toBeNull();
    expect(input.snapshot().axis).toBe(-1);

    input.updateDrag(300);
    expect(input.snapshot().targetX).toBe(300);
    expect(input.snapshot().axis).toBe(0);
  });

  it('Einmal-Aktionen gelten genau einen Frame', () => {
    input.trigger('launch');
    input.trigger('pause');
    const first = input.snapshot();
    expect(first.launch).toBe(true);
    expect(first.pause).toBe(true);

    input.endFrame();
    const second = input.snapshot();
    expect(second.launch).toBe(false);
    expect(second.pause).toBe(false);
  });

  it('Touch zieht relativ: das Paddle springt nicht unter den Finger', () => {
    input.beginDrag(100, 300);
    expect(input.snapshot().targetX).toBe(300);

    input.updateDrag(140);
    expect(input.snapshot().targetX).toBe(340);

    input.updateDrag(60);
    expect(input.snapshot().targetX).toBe(260);
  });

  it('releaseAll löst hängende Tasten', () => {
    input.setDirection('right', true);
    input.trigger('fire');
    input.releaseAll();
    const snapshot = input.snapshot();
    expect(snapshot.axis).toBe(0);
    expect(snapshot.fire).toBe(false);
  });
});
