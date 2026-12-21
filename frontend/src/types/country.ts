// Map coordinates: x = longitude × 10, y = −latitude × 10 (world spans 3600 × 1800).
export interface Box {
  x: number
  y: number
  width: number
  height: number
}

export interface Country {
  id: string // ISO 3166-1 alpha-2, e.g. "EG"
  name: string
  capital: string // empty for places without one (e.g. Antarctica)
  region: string
  area: number // km²
  languages: string
  path: string // SVG path, already projected
  // Framing box for the camera: the main landmass only (mainland France, the lower 48 US states),
  // so flying to a country shows what people expect. Not a full bounding box — don't hit test with it.
  box: Box
}
