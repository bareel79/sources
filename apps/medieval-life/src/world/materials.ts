import * as THREE from 'three'

/**
 * Shared scene palette — warm stone / cream plaster / dark timber / slate /
 * earth-tone cloth, matched to medieval-town-reference.jpg.
 */
export const palette = {
  cobble: 0x8d877c,
  cobbleDark: 0x6f6960,
  plaster: 0xe8d9bc,
  plasterWarm: 0xd9c7a6,
  timber: 0x3a281c,
  timberLight: 0x5a4030,
  roof: 0x4c4844,
  roofWarm: 0x5a5048,
  stone: 0xa39a8c,
  stoneLight: 0xb8aea0,
  stoneDark: 0x6e675c,
  awning: 0xd2b88a,
  awningShade: 0xb89768,
  moss: 0x4a5a3a,
  grass: 0x4d6438,
  grassDark: 0x354a2a,
  water: 0x6a8896,
  wood: 0x6e5236,
  woodLight: 0x8a6a46,
  bread: 0xc49a5a,
  iron: 0x2c2c2c,
  // Clothing (muted natural dyes)
  tunicGreen: 0x4a5c3e,
  tunicOlive: 0x5a6a42,
  tunicBrown: 0x6e4e36,
  tunicTan: 0xb08a62,
  tunicRust: 0x8a5040,
  tunicCream: 0xd8cbb0,
  apron: 0xe4d8c0,
  cloakBrown: 0x5a4030,
  hose: 0x4a4034,
  skirtBrown: 0x6b4a36,
  skirtGreen: 0x45553a,
  kerchief: 0xf0e8d8,
  skin: 0xc9a882,
  skinShadow: 0xb08e6a,
  hairDark: 0x2a2218,
  hairBrown: 0x5a4030,
  hairAuburn: 0x6a3a28,
  smoke: 0xb8b0a4,
  sky: 0xc8c4b8,
  fog: 0xbdb6a8,
  sun: 0xffd9a0,
}

function canvasTexture(
  draw: (ctx: CanvasRenderingContext2D, size: number) => void,
  size = 128,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  const ctx = canvas.getContext('2d')!
  draw(ctx, size)
  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping
  tex.anisotropy = 4
  return tex
}

const cobbleMap = canvasTexture((ctx, size) => {
  ctx.fillStyle = '#8d877c'
  ctx.fillRect(0, 0, size, size)
  for (let i = 0; i < 100; i++) {
    const x = Math.random() * size
    const y = Math.random() * size
    const w = 7 + Math.random() * 14
    const h = 5 + Math.random() * 10
    const warm = Math.floor(Math.random() * 18)
    const shade = 95 + Math.floor(Math.random() * 45)
    ctx.fillStyle = `rgb(${shade + warm},${shade},${shade - 8})`
    ctx.beginPath()
    ctx.ellipse(x, y, w / 2, h / 2, Math.random() * Math.PI, 0, Math.PI * 2)
    ctx.fill()
    ctx.strokeStyle = 'rgba(55,50,44,0.4)'
    ctx.lineWidth = 1
    ctx.stroke()
  }
})
cobbleMap.repeat.set(8, 8)

const plasterMap = canvasTexture((ctx, size) => {
  ctx.fillStyle = '#e8d9bc'
  ctx.fillRect(0, 0, size, size)
  for (let i = 0; i < 50; i++) {
    const shade = 205 + Math.floor(Math.random() * 28)
    ctx.fillStyle = `rgba(${shade},${shade - 14},${shade - 32},${0.12 + Math.random() * 0.22})`
    ctx.fillRect(
      Math.random() * size,
      Math.random() * size,
      16 + Math.random() * 40,
      10 + Math.random() * 28,
    )
  }
})

const stoneMap = canvasTexture((ctx, size) => {
  ctx.fillStyle = '#a39a8c'
  ctx.fillRect(0, 0, size, size)
  const cols = 4
  const rows = 5
  const bw = size / cols
  const bh = size / rows
  for (let row = 0; row < rows; row++) {
    const offset = (row % 2) * (bw * 0.5)
    for (let col = -1; col <= cols; col++) {
      const x = col * bw + offset
      const y = row * bh
      const warm = Math.floor(Math.random() * 16)
      const shade = 125 + Math.floor(Math.random() * 38)
      ctx.fillStyle = `rgb(${shade + warm},${shade},${shade - 10})`
      ctx.fillRect(x + 1, y + 1, bw - 2, bh - 2)
      ctx.strokeStyle = 'rgba(65,58,50,0.5)'
      ctx.strokeRect(x + 0.5, y + 0.5, bw - 1, bh - 1)
    }
  }
})
stoneMap.repeat.set(2, 2)

const roofMap = canvasTexture((ctx, size) => {
  ctx.fillStyle = '#4c4844'
  ctx.fillRect(0, 0, size, size)
  for (let y = 0; y < size; y += 5) {
    for (let x = 0; x < size; x += 9) {
      const ox = (Math.floor(y / 5) % 2) * 4
      const shade = 50 + Math.floor(Math.random() * 28)
      ctx.fillStyle = `rgb(${shade + 4},${shade},${shade - 4})`
      ctx.fillRect(x + ox, y, 8, 4)
      ctx.strokeStyle = 'rgba(30,28,26,0.35)'
      ctx.strokeRect(x + ox, y, 8, 4)
    }
  }
})
roofMap.repeat.set(3, 2)

const grassMap = canvasTexture((ctx, size) => {
  ctx.fillStyle = '#4d6438'
  ctx.fillRect(0, 0, size, size)
  for (let i = 0; i < 220; i++) {
    const g = 75 + Math.floor(Math.random() * 45)
    ctx.fillStyle = `rgb(${42 + Math.random() * 28},${g},${38 + Math.random() * 22})`
    ctx.fillRect(Math.random() * size, Math.random() * size, 2, 3)
  }
})
grassMap.repeat.set(24, 24)

const woodMap = canvasTexture((ctx, size) => {
  ctx.fillStyle = '#5a4030'
  ctx.fillRect(0, 0, size, size)
  for (let x = 0; x < size; x += 3) {
    const shade = 70 + Math.floor(Math.random() * 40)
    ctx.strokeStyle = `rgba(${shade + 10},${shade - 20},${shade - 40},0.4)`
    ctx.beginPath()
    ctx.moveTo(x, 0)
    ctx.lineTo(x + Math.sin(x) * 2, size)
    ctx.stroke()
  }
})

const clothMap = canvasTexture((ctx, size) => {
  ctx.fillStyle = '#c8b090'
  ctx.fillRect(0, 0, size, size)
  for (let y = 0; y < size; y += 2) {
    ctx.fillStyle = `rgba(80,60,40,${0.03 + Math.random() * 0.05})`
    ctx.fillRect(0, y, size, 1)
  }
}, 64)

export function mat(
  color: number,
  opts: {
    rough?: number
    metal?: number
    map?: THREE.Texture
    flat?: boolean
  } = {},
) {
  return new THREE.MeshStandardMaterial({
    color,
    roughness: opts.rough ?? 0.85,
    metalness: opts.metal ?? 0.05,
    map: opts.map,
    flatShading: opts.flat ?? false,
  })
}

/** Shared cloth material helper — same roughness language as building plaster/wood. */
export function cloth(color: number) {
  return mat(color, { rough: 0.92, map: clothMap })
}

export const materials = {
  cobble: mat(0xffffff, { rough: 0.95, map: cobbleMap }),
  plaster: mat(0xffffff, { rough: 0.92, map: plasterMap }),
  timber: mat(palette.timber, { rough: 0.78, map: woodMap }),
  timberLight: mat(palette.timberLight, { rough: 0.8, map: woodMap }),
  roof: mat(0xffffff, { rough: 0.9, map: roofMap }),
  stone: mat(0xffffff, { rough: 0.92, map: stoneMap }),
  stoneDark: mat(palette.stoneDark, { rough: 0.9, map: stoneMap }),
  stonePlain: mat(palette.stone, { rough: 0.92 }),
  awning: mat(palette.awning, { rough: 0.95 }),
  awningShade: mat(palette.awningShade, { rough: 0.95 }),
  grass: mat(0xffffff, { rough: 1, map: grassMap }),
  water: new THREE.MeshStandardMaterial({
    color: palette.water,
    roughness: 0.18,
    metalness: 0.18,
    transparent: true,
    opacity: 0.8,
  }),
  wood: mat(0xffffff, { rough: 0.82, map: woodMap }),
  woodPlain: mat(palette.wood, { rough: 0.82 }),
  bread: mat(palette.bread, { rough: 0.9 }),
  iron: mat(palette.iron, { rough: 0.45, metal: 0.55 }),
  glass: mat(0x6a8a9a, { rough: 0.28, metal: 0.12 }),
  shutter: mat(palette.timber, { rough: 0.85, map: woodMap }),
}
