import * as THREE from 'three'

/** Palette matched to the medieval town reference (earth, timber, stone, moss). */
export const palette = {
  cobble: 0x8a8680,
  cobbleDark: 0x6e6a64,
  plaster: 0xe2d4b8,
  plasterWarm: 0xd4c4a4,
  timber: 0x3d2a1e,
  roof: 0x4a4540,
  roofWarm: 0x5a4840,
  stone: 0x9a958c,
  stoneLight: 0xb0aaa0,
  stoneDark: 0x6f6a62,
  awning: 0xc9ad7a,
  awningShade: 0xa88a58,
  moss: 0x4a5a3a,
  grass: 0x4a6338,
  grassDark: 0x354a2a,
  water: 0x6a8a98,
  wood: 0x6b4e34,
  woodLight: 0x8a6844,
  bread: 0xc49a5a,
  iron: 0x2e2e2e,
  tunicGreen: 0x3d5a3a,
  tunicBrown: 0x6b4a32,
  tunicTan: 0xa88860,
  apron: 0xd0c4a8,
  smoke: 0xb8b0a4,
  sky: 0xc5cdd4,
  fog: 0xb8c2c8,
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
  ctx.fillStyle = '#8a8680'
  ctx.fillRect(0, 0, size, size)
  for (let i = 0; i < 90; i++) {
    const x = Math.random() * size
    const y = Math.random() * size
    const w = 8 + Math.random() * 14
    const h = 6 + Math.random() * 10
    const shade = 100 + Math.floor(Math.random() * 50)
    ctx.fillStyle = `rgb(${shade},${shade - 4},${shade - 8})`
    ctx.beginPath()
    ctx.ellipse(x, y, w / 2, h / 2, Math.random() * Math.PI, 0, Math.PI * 2)
    ctx.fill()
    ctx.strokeStyle = 'rgba(60,58,54,0.35)'
    ctx.lineWidth = 1
    ctx.stroke()
  }
})
cobbleMap.repeat.set(8, 8)

const plasterMap = canvasTexture((ctx, size) => {
  ctx.fillStyle = '#e2d4b8'
  ctx.fillRect(0, 0, size, size)
  for (let i = 0; i < 40; i++) {
    const shade = 200 + Math.floor(Math.random() * 30)
    ctx.fillStyle = `rgba(${shade},${shade - 12},${shade - 28},${0.15 + Math.random() * 0.2})`
    ctx.fillRect(Math.random() * size, Math.random() * size, 20 + Math.random() * 40, 12 + Math.random() * 28)
  }
})

const stoneMap = canvasTexture((ctx, size) => {
  ctx.fillStyle = '#9a958c'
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
      const shade = 130 + Math.floor(Math.random() * 40)
      ctx.fillStyle = `rgb(${shade},${shade - 3},${shade - 8})`
      ctx.fillRect(x + 1, y + 1, bw - 2, bh - 2)
      ctx.strokeStyle = 'rgba(70,68,64,0.45)'
      ctx.strokeRect(x + 0.5, y + 0.5, bw - 1, bh - 1)
    }
  }
})
stoneMap.repeat.set(2, 2)

const roofMap = canvasTexture((ctx, size) => {
  ctx.fillStyle = '#4a4540'
  ctx.fillRect(0, 0, size, size)
  for (let y = 0; y < size; y += 6) {
    for (let x = 0; x < size; x += 10) {
      const ox = (Math.floor(y / 6) % 2) * 5
      const shade = 55 + Math.floor(Math.random() * 25)
      ctx.fillStyle = `rgb(${shade},${shade - 2},${shade - 6})`
      ctx.fillRect(x + ox, y, 9, 5)
    }
  }
})
roofMap.repeat.set(3, 2)

const grassMap = canvasTexture((ctx, size) => {
  ctx.fillStyle = '#4a6338'
  ctx.fillRect(0, 0, size, size)
  for (let i = 0; i < 200; i++) {
    const g = 70 + Math.floor(Math.random() * 50)
    ctx.fillStyle = `rgb(${40 + Math.random() * 30},${g},${35 + Math.random() * 25})`
    ctx.fillRect(Math.random() * size, Math.random() * size, 2, 3)
  }
})
grassMap.repeat.set(24, 24)

const woodMap = canvasTexture((ctx, size) => {
  ctx.fillStyle = '#6b4e34'
  ctx.fillRect(0, 0, size, size)
  for (let x = 0; x < size; x += 3) {
    const shade = 80 + Math.floor(Math.random() * 40)
    ctx.strokeStyle = `rgba(${shade},${shade - 25},${shade - 45},0.35)`
    ctx.beginPath()
    ctx.moveTo(x, 0)
    ctx.lineTo(x + Math.sin(x) * 2, size)
    ctx.stroke()
  }
})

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

export const materials = {
  cobble: mat(0xffffff, { rough: 0.95, map: cobbleMap }),
  plaster: mat(0xffffff, { rough: 0.92, map: plasterMap }),
  timber: mat(palette.timber, { rough: 0.78, map: woodMap }),
  roof: mat(0xffffff, { rough: 0.9, map: roofMap }),
  stone: mat(0xffffff, { rough: 0.92, map: stoneMap }),
  stoneDark: mat(palette.stoneDark, { rough: 0.9, map: stoneMap }),
  stonePlain: mat(palette.stone, { rough: 0.92 }),
  awning: mat(palette.awning, { rough: 0.95 }),
  awningShade: mat(palette.awningShade, { rough: 0.95 }),
  grass: mat(0xffffff, { rough: 1, map: grassMap }),
  water: new THREE.MeshStandardMaterial({
    color: palette.water,
    roughness: 0.15,
    metalness: 0.2,
    transparent: true,
    opacity: 0.78,
  }),
  wood: mat(0xffffff, { rough: 0.82, map: woodMap }),
  woodPlain: mat(palette.wood, { rough: 0.82 }),
  bread: mat(palette.bread, { rough: 0.9 }),
  iron: mat(palette.iron, { rough: 0.45, metal: 0.55 }),
}
