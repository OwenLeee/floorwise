import { useEffect, useRef, useState } from 'react';
import type { Home } from '../data/types';
import type { StandableRoom } from '../geometry/rooms';
import { PlanDrawing } from './PlanDrawing';

let queue: Promise<unknown> = Promise.resolve();
const breathe = () => new Promise((resolve) => setTimeout(resolve, 30));
/** One picture at a time, with a pause between, so that the page stays quick to respond. */
function inTurn<T>(job: () => Promise<T>): Promise<T> {
  const result = queue.then(breathe).then(job);
  queue = result.catch(() => undefined);
  return result;
}

interface ModelPictureProps {
  home: Home;
  /** Stand in this room. Without it, the picture shows the whole model. */
  room?: StandableRoom;
  evening?: boolean;
  width: number;
  height: number;
  pixelsPerMetre?: number;
  className?: string;
}

/**
 * A still picture, drawn from the model in this browser once it is about to be seen. Its meaning is
 * always in the text beside it, so it has no description of its own.
 */
export function ModelPicture({
  home,
  room,
  evening = false,
  width,
  height,
  pixelsPerMetre,
  className = '',
}: ModelPictureProps) {
  const marker = useRef<HTMLDivElement>(null);
  const [source, setSource] = useState<string>();
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const element = marker.current;
    if (!element) return;
    let url: string | undefined;
    let cancelled = false;
    const observer = new IntersectionObserver(
      (entries) => {
        if (!entries.some((entry) => entry.isIntersecting)) return;
        observer.disconnect();
        inTurn(async () => {
          if (cancelled) return;
          const { drawStill } = await import('../three/still');
          const picture = await drawStill({
            home,
            width,
            height,
            evening,
            ...(room && { room }),
            ...(pixelsPerMetre && { pixelsPerMetre }),
          });
          if (cancelled) return;
          url = URL.createObjectURL(picture);
          setSource(url);
        }).catch(() => {
          if (!cancelled) setFailed(true);
        });
      },
      { rootMargin: '300px' },
    );
    observer.observe(element);
    return () => {
      cancelled = true;
      observer.disconnect();
      if (url) URL.revokeObjectURL(url);
    };
  }, [home, room, evening, width, height, pixelsPerMetre]);

  return (
    <div
      ref={marker}
      className={className}
      data-picture={source ? 'drawn' : failed ? 'plan' : 'waiting'}
    >
      {source && (
        <img src={source} alt="" width={width} height={height} className="size-full object-cover" />
      )}
      {failed && (
        <div className="size-full p-6">
          <PlanDrawing plan={home.plan} storey={room?.storey ?? 0} fit />
        </div>
      )}
    </div>
  );
}
