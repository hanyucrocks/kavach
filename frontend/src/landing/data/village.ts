// Where each house of the demo village stands in the hero's 3D picture. The positions follow the
// seeded register (backend/seed/seed_demo.py: invented homes scattered around an arbitrary point),
// squeezed together and nudged apart so that no two houses overlap. A picture, not a map.

export interface Site {
  code: string
  /** East, in scene units from the village centre. */
  x: number
  /** South, in scene units from the village centre. */
  z: number
}

const PLACED: [string, number, number][] = [
  ["H-01", 8.5, -0.2],
  ["H-02", -11.4, 10.5],
  ["H-03", 11.8, -9.8],
  ["H-04", 5.6, 10.6],
  ["H-05", -6.0, -5.1],
  ["H-06", 6.2, -11.4],
  ["H-07", 11.9, 6.4],
  ["H-08", 0.0, -13.6],
  ["H-09", 2.4, -3.2],
  ["H-10", 2.7, -11.5],
  ["H-11", 4.1, 7.4],
  ["H-12", 3.0, 13.7],
  ["H-13", -8.7, 3.0],
  ["H-14", 7.4, -3.5],
  ["H-15", 10.4, -5.8],
  ["H-16", 0.8, 8.7],
  ["H-17", -0.5, 4.6],
  ["H-18", -5.2, 8.6],
  ["H-19", 9.9, 3.0],
  ["H-20", 14.4, 3.8],
  ["H-21", -10.1, -0.5],
  ["H-22", 3.4, 0.5],
  ["H-23", 6.4, 2.6],
  ["H-24", 12.7, 0.8],
  ["H-25", -0.4, 13.3],
  ["H-26", -12.3, 2.3],
  ["H-27", 11.2, -2.4],
  ["H-28", 8.5, -8.7],
  ["H-29", -6.8, -1.7],
  ["H-30", -8.4, 6.5],
]

export const SITES: Site[] = PLACED.map(([code, x, z]) => ({ code, x, z }))
