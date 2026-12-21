import type { Range } from '../../data/types';

/** Seeded random numbers, so that a home has the same view on every visit. */
export class Dice {
  private state: number;

  constructor(seedText: string, salt: number, offset = 0) {
    let seed = salt;
    for (const char of seedText) seed = (seed * 31 + char.charCodeAt(0)) | 0;
    this.state = seed + offset;
  }

  /** From 0 up to, but not including, 1. */
  roll(): number {
    let s = this.state;
    s = Math.imul(s ^ (s >>> 15), 1 | s);
    s = (s + Math.imul(s ^ (s >>> 7), 61 | s)) | 0;
    this.state = s;
    return ((s ^ (s >>> 14)) >>> 0) / 4294967296;
  }

  between([from, to]: Range): number {
    return from + (to - from) * this.roll();
  }

  pick<T>(items: readonly T[]): T {
    const item = items[Math.floor(this.roll() * items.length)];
    if (item === undefined) throw new Error('Nothing to pick from');
    return item;
  }
}
