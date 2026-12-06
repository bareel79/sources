import * as THREE from 'three'

/** Palette matched to the medieval town reference (earth, timber, stone, moss). */
export const palette = {
  cobble: 0x8a8680,
  cobbleDark: 0x6e6a64,
  plaster: 0xd8cbb0,
  timber: 0x4a3428,
  roof: 0x4a4540,
  stone: 0x9a958c,
  stoneDark: 0x6f6a62,
  awning: 0xc4a878,
  moss: 0x4a5a3a,
  grass: 0x3d5230,
  water: 0x5a7a88,
  wood: 0x6b4e34,
  bread: 0xc49a5a,
  iron: 0x3a3a3a,
  tunicGreen: 0x3d5a3a,
  tunicBrown: 0x6b4a32,
  tunicTan: 0xa88860,
  apron: 0xd0c4a8,
  smoke: 0xb8b0a4,
}

export function mat(color: number, opts: { rough?: number; metal?: number } = {}) {
  return new THREE.MeshStandardMaterial({
    color,
    roughness: opts.rough ?? 0.85,
    metalness: opts.metal ?? 0.05,
  })
}

export const materials = {
  cobble: mat(palette.cobble, { rough: 0.95 }),
  plaster: mat(palette.plaster, { rough: 0.9 }),
  timber: mat(palette.timber, { rough: 0.8 }),
  roof: mat(palette.roof, { rough: 0.88 }),
  stone: mat(palette.stone, { rough: 0.92 }),
  stoneDark: mat(palette.stoneDark, { rough: 0.9 }),
  awning: mat(palette.awning, { rough: 0.95 }),
  grass: mat(palette.grass, { rough: 1 }),
  water: new THREE.MeshStandardMaterial({
    color: palette.water,
    roughness: 0.2,
    metalness: 0.15,
    transparent: true,
    opacity: 0.85,
  }),
  wood: mat(palette.wood, { rough: 0.82 }),
  bread: mat(palette.bread, { rough: 0.9 }),
  iron: mat(palette.iron, { rough: 0.55, metal: 0.45 }),
}
