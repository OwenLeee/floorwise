import type { StyleSpecification } from 'maplibre-gl';
import { TILE_FONTS, TILE_SOURCE } from './config';

const INK = '#17193b';
const zoomed = (...stops: number[]) =>
  ['interpolate', ['exponential', 1.5], ['zoom'], ...stops] as unknown as number;

/** A quiet map in the site's own colours, so that the painted pins stand out. */
export const mapStyle: StyleSpecification = {
  version: 8,
  sources: { map: { type: 'vector', url: TILE_SOURCE } },
  glyphs: TILE_FONTS,
  layers: [
    { id: 'land', type: 'background', paint: { 'background-color': '#f7f8fb' } },
    {
      id: 'green',
      type: 'fill',
      source: 'map',
      'source-layer': 'landcover',
      filter: ['in', ['get', 'class'], ['literal', ['wood', 'grass']]],
      paint: { 'fill-color': '#d8ead9' },
    },
    {
      id: 'park',
      type: 'fill',
      source: 'map',
      'source-layer': 'park',
      paint: { 'fill-color': '#d8ead9', 'fill-opacity': 0.6 },
    },
    {
      id: 'water',
      type: 'fill',
      source: 'map',
      'source-layer': 'water',
      paint: { 'fill-color': '#c9dfec' },
    },
    {
      id: 'streets',
      type: 'line',
      source: 'map',
      'source-layer': 'transportation',
      minzoom: 12.5,
      filter: ['in', ['get', 'class'], ['literal', ['tertiary', 'minor', 'service']]],
      paint: { 'line-color': '#e2e4ed', 'line-width': zoomed(12, 0.5, 16, 5) },
    },
    {
      id: 'main-streets',
      type: 'line',
      source: 'map',
      'source-layer': 'transportation',
      filter: ['in', ['get', 'class'], ['literal', ['primary', 'secondary']]],
      paint: { 'line-color': '#d3d6e2', 'line-width': zoomed(10, 0.8, 16, 8) },
    },
    {
      id: 'motorways',
      type: 'line',
      source: 'map',
      'source-layer': 'transportation',
      filter: [
        'all',
        ['in', ['get', 'class'], ['literal', ['motorway', 'trunk']]],
        ['!=', ['get', 'brunnel'], 'tunnel'],
      ],
      paint: { 'line-color': '#b3b8cc', 'line-width': zoomed(10, 1.5, 16, 10) },
    },
    {
      id: 'rail',
      type: 'line',
      source: 'map',
      'source-layer': 'transportation',
      filter: ['in', ['get', 'class'], ['literal', ['rail', 'transit']]],
      paint: { 'line-color': INK, 'line-opacity': 0.3, 'line-width': 1.2 },
    },
    {
      id: 'places',
      type: 'symbol',
      source: 'map',
      'source-layer': 'place',
      filter: ['in', ['get', 'class'], ['literal', ['city', 'town', 'suburb', 'neighbourhood']]],
      layout: {
        'text-field': ['coalesce', ['get', 'name:en'], ['get', 'name:latin'], ['get', 'name']],
        'text-font': ['Noto Sans Regular'],
        'text-size': 12,
        'text-max-width': 8,
        'text-padding': 12,
      },
      paint: { 'text-color': '#4b4e70', 'text-halo-color': '#f7f8fb', 'text-halo-width': 1.5 },
    },
  ],
};
