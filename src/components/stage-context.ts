import { createContext, use, useSyncExternalStore } from 'react';
import type { Stage } from '../three/stage';

/** 'plan' means the drawing stands in for the model: still loading, or no 3D in this browser. */
export type StageStatus = 'loading' | 'ready' | 'unavailable';

/** Keeps the live stage and the height of its walls outside React, which would be too slow. */
export class StageStore {
  stage: Stage | undefined;
  private percent = 0;
  private readonly listeners = new Set<() => void>();

  setRaised(raised: number): void {
    const percent = Math.round(raised * 100);
    if (percent === this.percent) return;
    this.percent = percent;
    for (const listener of this.listeners) listener();
  }
  getPercent = (): number => this.percent;
  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };
}

export const StageContext = createContext<{ store: StageStore; status: StageStatus } | null>(null);

export function useStage() {
  const context = use(StageContext);
  if (!context) throw new Error('This component belongs inside a HomeStage');
  return context;
}

/** How far the walls are up, from 0 to 100. */
export function useRaisedPercent(): number {
  const { store } = useStage();
  return useSyncExternalStore(store.subscribe, store.getPercent);
}
