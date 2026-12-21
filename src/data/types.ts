/**
 * Everything about a home is described here in metres and compass bearings.
 * On a plan, x runs right and y runs down the page. In the model, y is up, so
 * a plan's y becomes the model's z.
 */
export type Point = readonly [x: number, y: number];
export type Range = readonly [from: number, to: number];

// ---------------------------------------------------------------- floor plans

/** `gap` is an opening in a wall with no door in it. */
export type OpeningKind = 'casement' | 'bay' | 'sliding' | 'door' | 'gap';

export interface Opening {
  kind: OpeningKind;
  /** Distance from the start of the wall. */
  at: number;
  length: number;
  /** Which side of the wall a door opens to: 1 is down or right, -1 is up or left. */
  swing: 1 | -1;
  hinge: 'start' | 'end';
}

export interface Wall {
  from: Point;
  to: Point;
  kind: 'outside' | 'inside' | 'railing';
  openings: readonly Opening[];
}

export type RoomUse =
  | 'living'
  | 'sleeping'
  | 'kitchen'
  | 'bathroom'
  | 'storage'
  | 'hall'
  /** Open to the storey below. */
  | 'void'
  | 'stairwell';

export interface Viewpoint {
  stand: Point;
  lookAt: Point;
  /** The best window to face, if the room has one. Narrow screens aim straight at it. */
  window?: Point;
}

export interface Room {
  name: string;
  use: RoomUse;
  x: number;
  y: number;
  width: number;
  depth: number;
  /** Set by hand only where the calculated spot is poor. */
  viewpoint?: Viewpoint;
}

export type FurnitureKind =
  | 'basin'
  | 'bath'
  | 'bed'
  | 'chair'
  | 'clothes-rail'
  | 'coffee-table'
  | 'counter'
  | 'desk'
  | 'fridge'
  | 'island'
  | 'plant'
  | 'shower'
  | 'sofa'
  | 'stairs'
  | 'stool'
  | 'table'
  | 'toilet'
  | 'tv-unit'
  | 'vanity'
  | 'wardrobe'
  | 'washer'
  | 'worktop';

/** The edge of its rectangle that a piece of furniture has its back to. */
export type Side = 'north' | 'east' | 'south' | 'west';

export interface Furniture {
  kind: FurnitureKind;
  x: number;
  y: number;
  width: number;
  depth: number;
  back: Side;
}

export interface Balcony {
  x: number;
  y: number;
  width: number;
  depth: number;
}

export interface Storey {
  name?: string;
  width: number;
  depth: number;
  walls: readonly Wall[];
  rooms: readonly Room[];
  furniture: readonly Furniture[];
  balconies?: readonly Balcony[];
}

export interface FloorPlan {
  id: string;
  storeys: readonly Storey[];
}

// --------------------------------------------------------------- surroundings

export type Facade = 'estate' | 'glass' | 'brick' | 'house';
export type PaletteName = 'estate' | 'weathered' | 'glass' | 'brick' | 'timber';
export type Vessel = 'ferry' | 'fishing' | 'sail' | 'freighter' | 'floatplane';

/** Something spread across part of the horizon. Bearings may start below zero. */
interface InSector {
  sector: Range;
}
/** Something that runs in a straight line past the home. */
interface AlongLine {
  /** Bearing from the home to the nearest point of the line. */
  bearing: number;
  distance: number;
}

export interface Water extends InSector {
  kind: 'water';
  distance: Range;
}
export interface River extends AlongLine {
  kind: 'river';
  width: number;
}
export interface Street extends AlongLine {
  kind: 'street';
  width: number;
  cars?: boolean;
  tram?: boolean;
}
/** Free-standing buildings scattered through a sector. */
export interface Towers extends InSector {
  kind: 'towers';
  distance: Range;
  width: Range;
  height: Range;
  count: number;
  facade: Facade;
  palette: PaletteName;
  /** Cross-shaped floors, as in Hong Kong estates. */
  crossPlan?: boolean;
  crown?: boolean;
  podium?: boolean;
}
/** Buildings side by side along a street. */
export interface Terrace extends AlongLine {
  kind: 'terrace';
  width: Range;
  height: Range;
  facade: Facade;
  palette: PaletteName;
  gap?: number;
  gable?: boolean;
  signs?: boolean;
}
export interface Hills extends InSector {
  kind: 'hills';
  distance: number;
  height: number;
  depth: number;
  cover?: 'snow' | 'rock' | 'forest';
}
interface TreeLook {
  kind: 'trees';
  count: number;
  height: Range;
  broadleaf?: boolean;
  blossom?: boolean;
}
export type TreeLine = TreeLook & AlongLine;
export type TreeScatter = TreeLook & InSector & { distance: Range };
export interface Cranes extends InSector {
  kind: 'cranes';
  distance: number;
  count: number;
}
export interface Boats extends InSector {
  kind: 'boats';
  distance: Range;
  count: number;
  vessel: Vessel;
}

export type Feature =
  Water | River | Street | Towers | Terrace | Hills | TreeLine | TreeScatter | Cranes | Boats;
export type FeatureKind = Feature['kind'];
export type Surroundings = readonly Feature[];

// --------------------------------------------------------------------- homes

export type CityId = 'hong-kong' | 'vancouver';

export interface City {
  id: CityId;
  name: string;
  currency: string;
  /** How the local market measures a whole home. */
  areaUnit: string;
  areaLabel: string;
  roomUnit: 'm²' | 'sq ft';
  /** Choices in the rent filter. */
  rentCaps: readonly number[];
}

export interface Home {
  id: string;
  city: CityId;
  name: string;
  district: string;
  /** Approximate, and never a real address. */
  lat: number;
  lng: number;
  plan: FloorPlan;
  /** The home's own paint. No two homes share one. */
  paint: string;
  /** A month, in the city's currency. */
  rent: number;
  bedrooms: number;
  /** Storeys above the street, counting the street as 1. Sets the height of the view. */
  storey: number;
  floorLabel: string;
  /** Compass bearing that the top edge of the plan faces. */
  topFaces: number;
  surroundings: SurroundingsId;
  /** Any word. Change it to shuffle the buildings, trees and boats outside. */
  scenerySeed: string;
  details: readonly string[];
  view: {
    label: string;
    /** What the main living room window must look towards. Checked by a test. */
    towards: readonly FeatureKind[];
  };
  description: string;
}

export type SurroundingsId =
  | 'market'
  | 'tram'
  | 'harbour'
  | 'shelter'
  | 'river'
  | 'village'
  | 'creek'
  | 'bay'
  | 'coal'
  | 'brick'
  | 'street'
  | 'garden';
