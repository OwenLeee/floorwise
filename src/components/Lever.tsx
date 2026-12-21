import { createContext, use } from 'react';
import { useRaisedPercent, useStage } from './stage-context';

export const LeaveRoomContext = createContext<(() => void) | undefined>(undefined);

/** Raises the walls from the drawing to the model. */
export function Lever({ className = '' }: { className?: string }) {
  const { store, status } = useStage();
  const leaveRoom = use(LeaveRoomContext);
  const percent = useRaisedPercent();
  if (status === 'unavailable') return null;

  const end = (label: string, goal: 0 | 1) => {
    const isThere = Math.abs(goal * 100 - percent) < 10;
    return (
      <button
        type="button"
        aria-pressed={isThere}
        onClick={() => {
          leaveRoom?.();
          store.stage?.raiseTo(goal);
        }}
        className={`min-h-11 ${isThere ? 'underline decoration-3 underline-offset-6' : 'opacity-85'}`}
      >
        {label}
      </button>
    );
  };
  return (
    <div className={`flex items-center justify-between gap-3.5 font-[650] ${className}`}>
      {end('Plan', 0)}
      <input
        type="range"
        min={0}
        max={100}
        value={percent}
        aria-label="Raise the walls from plan to model"
        aria-valuetext={percent < 10 ? 'Plan' : percent > 90 ? 'Model' : 'Walls part way up'}
        onChange={(event) => {
          leaveRoom?.();
          store.stage?.setRaised(Number(event.target.value) / 100);
        }}
        className="lever-track w-[clamp(120px,20vw,260px)] max-tablet:w-auto max-tablet:min-w-0 max-tablet:flex-1"
      />
      {end('Model', 1)}
    </div>
  );
}
