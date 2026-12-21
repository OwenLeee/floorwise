import { surroundings } from '../../data/surroundings';
import type { Feature, Home } from '../../data/types';
import { drawBoats } from './features/boats';
import { drawCranes, drawTerrace, drawTowers } from './features/buildings';
import { drawHills, drawTrees } from './features/land';
import { drawClouds, drawGround, drawSky } from './features/sky';
import { drawStreet } from './features/street';
import { drawRiver, drawWater } from './features/water';
import { ViewBuilder } from './view-builder';

export type View = ReturnType<ViewBuilder['finish']>;

function drawFeature(view: ViewBuilder, feature: Feature): void {
  switch (feature.kind) {
    case 'water':
      drawWater(view, feature);
      break;
    case 'river':
      drawRiver(view, feature);
      break;
    case 'street':
      drawStreet(view, feature);
      break;
    case 'towers':
      drawTowers(view, feature);
      break;
    case 'terrace':
      drawTerrace(view, feature);
      break;
    case 'hills':
      drawHills(view, feature);
      break;
    case 'trees':
      drawTrees(view, feature);
      break;
    case 'cranes':
      drawCranes(view, feature);
      break;
    case 'boats':
      drawBoats(view, feature);
      break;
  }
}

/** What you see through the windows of one storey, at full size. */
export function buildView(home: Home, storey: number, evening: boolean): View {
  const view = new ViewBuilder(home, storey, evening);
  drawGround(view);
  drawSky(view);
  for (const feature of surroundings[home.surroundings]) drawFeature(view, feature);
  drawClouds(view);
  return view.finish();
}
