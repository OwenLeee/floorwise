import { PerspectiveCamera, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { homes } from '../../src/data/homes';
import { standableRooms } from '../../src/geometry/rooms';
import {
  aimFromRoom,
  arrowDrag,
  START_ORBIT,
  startGaze,
  turnHead,
  turnModel,
} from '../../src/three/camera';

const room = homes.flatMap(standableRooms)[0];
if (!room) throw new Error('No room to stand in');

/** Where something straight ahead ends up on the screen after a turn. Right and up are positive. */
function aheadAfter(turn: readonly [number, number] | undefined) {
  if (!turn || !room) throw new Error('That key does nothing');
  const camera = new PerspectiveCamera(60, 1, 0.1, 100);
  const gaze = startGaze(room, false);
  aimFromRoom(camera, room, gaze, false);
  const ahead = new Vector3(0, 0, -5).applyMatrix4(camera.matrixWorld);
  aimFromRoom(camera, room, turnHead(gaze, ...turn), false);
  return ahead.project(camera);
}

describe('looking round a room', () => {
  it('looks the way an arrow key points', () => {
    // When you look left, what was ahead of you moves to the right.
    expect(aheadAfter(arrowDrag('ArrowLeft', true)).x).toBeGreaterThan(0.05);
    expect(aheadAfter(arrowDrag('ArrowRight', true)).x).toBeLessThan(-0.05);
    expect(aheadAfter(arrowDrag('ArrowUp', true)).y).toBeLessThan(-0.05);
    expect(aheadAfter(arrowDrag('ArrowDown', true)).y).toBeGreaterThan(0.05);
    expect(arrowDrag('Enter', true)).toBeUndefined();
  });
  it('moves with the finger in a drag', () => {
    expect(aheadAfter([30, 0]).x).toBeGreaterThan(0.05);
    expect(aheadAfter([0, 30]).y).toBeLessThan(-0.05);
  });
});

describe('turning the model', () => {
  it('turns the same way for an arrow key as for a drag', () => {
    expect(arrowDrag('ArrowLeft', false)).toEqual([-24, 0]);
    expect(turnModel(START_ORBIT, -24, 0).yaw).toBeGreaterThan(START_ORBIT.yaw);
  });
  it('never tips over', () => {
    expect(turnModel(START_ORBIT, 0, -9999).tilt).toBe(1.35);
    expect(turnModel(START_ORBIT, 0, 9999).tilt).toBe(0.15);
  });
});
