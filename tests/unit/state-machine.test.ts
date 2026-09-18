import { beforeEach, describe, expect, it } from 'vitest';
import { StateMachine, type GameEvent } from '../../src/core/state-machine';

describe('StateMachine', () => {
  let machine: StateMachine;

  beforeEach(() => {
    machine = new StateMachine();
  });

  const send = (...events: GameEvent[]): void => {
    for (const event of events) machine.send(event);
  };

  it('startet im Boot und geht ins Menü', () => {
    expect(machine.state).toBe('boot');
    expect(machine.send('booted')).toBe(true);
    expect(machine.state).toBe('menu');
  });

  it('läuft den Weg aus dem Plan durch', () => {
    send('booted', 'startGame');
    expect(machine.state).toBe('ready');

    send('launch');
    expect(machine.state).toBe('playing');

    send('pause');
    expect(machine.state).toBe('paused');

    send('resume');
    expect(machine.state).toBe('playing');

    send('levelCleared');
    expect(machine.state).toBe('levelComplete');

    send('nextLevel');
    expect(machine.state).toBe('ready');

    send('launch', 'outOfLives');
    expect(machine.state).toBe('gameOver');

    send('toMenu');
    expect(machine.state).toBe('menu');
  });

  it('weist unerlaubte Übergänge ab, ohne den Zustand zu ändern', () => {
    send('booted');
    expect(machine.send('launch')).toBe(false);
    expect(machine.send('levelCleared')).toBe(false);
    expect(machine.state).toBe('menu');
  });

  it('kehrt aus der Pause in den Zustand zurück, aus dem sie kam', () => {
    send('booted', 'startGame');
    expect(machine.state).toBe('ready');

    send('pause');
    expect(machine.pausedFrom).toBe('ready');
    send('resume');
    // Nicht 'playing': im Zustand ready lag der Ball noch auf dem Paddle.
    expect(machine.state).toBe('ready');
  });

  it('verliert den Ball zurück nach ready', () => {
    send('booted', 'startGame', 'launch', 'ballLost');
    expect(machine.state).toBe('ready');
  });

  it('kennt die laufenden Zustände', () => {
    send('booted');
    expect(machine.isRunning).toBe(false);

    send('startGame');
    expect(machine.isRunning).toBe(true);

    send('launch');
    expect(machine.isRunning).toBe(true);

    send('pause');
    expect(machine.isRunning).toBe(false);
  });

  it('can() stimmt mit send() überein', () => {
    send('booted');
    expect(machine.can('startGame')).toBe(true);
    expect(machine.can('resume')).toBe(false);
  });

  it('erlaubt den Weg ins Menü aus Pause, Abschluss und Spielende', () => {
    send('booted', 'startGame', 'launch', 'pause');
    expect(machine.send('toMenu')).toBe(true);
    expect(machine.state).toBe('menu');

    send('startGame', 'launch', 'levelCleared');
    expect(machine.send('toMenu')).toBe(true);

    send('startGame', 'launch', 'outOfLives');
    expect(machine.send('toMenu')).toBe(true);
    expect(machine.state).toBe('menu');
  });
});
