import type { CSSProperties } from 'react';
import type { FloorPlan, Furniture, Room, Storey, Wall } from '../data/types';
import { furnitureBoxes } from '../geometry/furniture';
import { planExtent } from '../geometry/plan-extent';
import {
  BAY_DEPTH,
  bayDirection,
  isWindow,
  type PlacedOpening,
  type Rect,
  wallParts,
} from '../geometry/walls';

const INK = '#17193b';
const round = (value: number) => Number(value.toFixed(2));

const Block = ({ rect, ...rest }: { rect: Rect } & React.SVGProps<SVGRectElement>) => (
  <rect
    x={round(rect.x)}
    y={round(rect.y)}
    width={round(rect.width)}
    height={round(rect.depth)}
    {...rest}
  />
);

function RoomFloor({ room }: { room: Room }) {
  const { x, y, width, depth, use } = room;
  if (use === 'kitchen' || use === 'bathroom' || use === 'storage') {
    return <Block rect={room} fill="var(--paint)" opacity={use === 'storage' ? 0.16 : 0.28} />;
  }
  if (use === 'void') {
    return (
      <path
        d={`M${x} ${y}L${x + width} ${y + depth}M${x + width} ${y}L${x} ${y + depth}`}
        stroke={INK}
        strokeWidth={0.035}
        strokeDasharray=".18 .14"
      />
    );
  }
  if (use === 'stairwell') {
    const treads = Array.from({ length: 11 }, (_, i) => round(y + (depth * (i + 1)) / 12));
    return (
      <path
        d={treads.map((tread) => `M${x} ${tread}h${width}`).join('')}
        stroke={INK}
        strokeWidth={0.025}
      />
    );
  }
  return null;
}

function FurnitureShape({ piece }: { piece: Furniture }) {
  const boxes = furnitureBoxes(piece)
    .filter((box) => box.width >= 0.06 || box.depth >= 0.06)
    .sort((a, b) => a.y + a.height - (b.y + b.height));
  return boxes.map((box, i) => (
    <Block
      // Boxes never move or change order, so the index is a stable key.
      // biome-ignore lint/suspicious/noArrayIndexKey: see above
      key={i}
      rect={{ x: box.x, y: box.z, width: box.width, depth: box.depth }}
      fill={box.finish === 'fabric' ? 'color-mix(in srgb, var(--paint) 45%, #fff)' : '#fff'}
      stroke={INK}
      strokeWidth={0.025}
    />
  ));
}

function WindowShape({ wall, opening }: { wall: Wall; opening: PlacedOpening }) {
  const { rect, horizontal, kind } = opening;
  const { x, y, width, depth } = rect;
  const midX = x + width / 2;
  const midY = y + depth / 2;
  const step = bayDirection(wall) < 0 ? -BAY_DEPTH : 0;
  return (
    <>
      {kind === 'bay' && (
        <Block
          rect={
            horizontal
              ? { x, y: midY + step, width, depth: BAY_DEPTH }
              : { x: midX + step, y, width: BAY_DEPTH, depth }
          }
          fill="#fff"
          stroke={INK}
          strokeWidth={0.05}
        />
      )}
      <Block rect={rect} fill="#fff" stroke={INK} strokeWidth={0.04} />
      <path
        d={
          horizontal
            ? `M${round(x)} ${round(midY)}h${round(width)}`
            : `M${round(midX)} ${round(y)}v${round(depth)}`
        }
        stroke={INK}
        strokeWidth={kind === 'sliding' ? 0.07 : 0.03}
      />
    </>
  );
}

function DoorShape({ opening }: { opening: PlacedOpening }) {
  const { hinge, ajar, shut, length } = opening;
  const turn =
    (ajar[0] - hinge[0]) * (shut[1] - hinge[1]) - (ajar[1] - hinge[1]) * (shut[0] - hinge[0]);
  const at = (point: readonly [number, number]) => point.map(round).join(' ');
  return (
    <path
      d={`M${at(hinge)}L${at(ajar)}A${length} ${length} 0 0 ${turn > 0 ? 1 : 0} ${at(shut)}`}
      fill="none"
      stroke={INK}
      strokeWidth={0.035}
    />
  );
}

function WallShape({ wall }: { wall: Wall }) {
  const { solid, openings } = wallParts(wall);
  return (
    <>
      {solid.map((rect) => (
        <Block key={`${rect.x},${rect.y}`} rect={rect} fill={INK} />
      ))}
      {openings.map((opening) => {
        const key = `${opening.rect.x},${opening.rect.y}`;
        if (isWindow(opening)) return <WindowShape key={key} wall={wall} opening={opening} />;
        if (opening.kind === 'door') return <DoorShape key={key} opening={opening} />;
        return null;
      })}
    </>
  );
}

/* Rooms, walls and furniture are fixed lists, so their position in the list is a stable key. */
function StoreyShape({ storey, x }: { storey: Storey; x: number }) {
  return (
    <g transform={`translate(${round(x)} 0)`}>
      {storey.balconies?.map((balcony) => (
        <Block
          key={`${balcony.x},${balcony.y}`}
          rect={balcony}
          fill="#fff"
          fillOpacity={0.55}
          stroke={INK}
          strokeWidth={0.05}
        />
      ))}
      <Block
        rect={{ x: -0.1, y: -0.1, width: storey.width + 0.2, depth: storey.depth + 0.2 }}
        fill="#fff"
      />
      {storey.rooms.map((room) => (
        <RoomFloor key={`${room.x},${room.y}`} room={room} />
      ))}
      {storey.furniture.map((piece) => (
        <FurnitureShape key={`${piece.kind},${piece.x},${piece.y}`} piece={piece} />
      ))}
      {storey.walls.map((wall) => (
        <WallShape key={`${wall.from},${wall.to}`} wall={wall} />
      ))}
    </g>
  );
}

/** The same outline that the 3D camera frames, so the drawing and the model line up. */
const wallsOnly = ({ width, depth }: Storey) => ({
  left: 0.1,
  top: 0.1,
  width: width + 0.2,
  depth: depth + 0.2,
});

interface PlanDrawingProps {
  plan: FloorPlan;
  className?: string;
  /** Fill the parent instead of using the shared scale in `--px`. */
  fit?: boolean;
  /** Draw one storey only. */
  storey?: number;
}

/**
 * The measured drawing. Width and height come from `--px`, the number of screen pixels in a metre,
 * so every plan that shares a parent is drawn at one true scale. The plan is decoration next to
 * text that says the same thing, so it is hidden from screen readers.
 */
export function PlanDrawing({ plan, className = '', fit = false, storey }: PlanDrawingProps) {
  const only = storey === undefined ? undefined : plan.storeys[storey];
  const shown = only ? { ...plan, storeys: [only] } : plan;
  const { offsets, ...outline } = planExtent(shown);
  const { left, top, width, depth } = fit && only ? wallsOnly(only) : outline;
  return (
    <svg
      data-plan={plan.id}
      className={`${fit ? 'block size-full overflow-visible' : 'plan'} ${className}`}
      viewBox={`${-left} ${-top} ${round(width)} ${round(depth)}`}
      style={{ '--plan-w': round(width), '--plan-d': round(depth) } as CSSProperties}
      aria-hidden="true"
    >
      {shown.storeys.map((level, i) => (
        <StoreyShape key={level.name ?? i} storey={level} x={offsets[i] ?? 0} />
      ))}
    </svg>
  );
}
