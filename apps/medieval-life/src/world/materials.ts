import * as THREE from 'three'

/**
 * Shared medieval palette — warm stone / cream plaster / dark timber / slate /
 * earth-tone cloth (reference: medieval-town-reference.jpg).
 */
export const palette = {
  cobble: 0x9a9184,
  plaster: 0xf0e2c6,
  timber: 0x3a281c,
  timberLight: 0x5a4030,
  roof: 0x5c656c,
  stone: 0xa39a8c,
  stoneLight: 0xb8aea0,
  stoneDark: 0x6e675c,
  awning: 0xd2b88a,
  awningShade: 0xb89768,
  moss: 0x4a5a3a,
  grass: 0x4f7a3c,
  water: 0x6a8896,
  wood: 0x6e5236,
  woodLight: 0x8a6a46,
  bread: 0xc49a5a,
  iron: 0x2c2c2c,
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
  sky: 0xb7c8d6,
  fog: 0xe4d0b0,
  sun: 0xffc878,
}

function makeCanvas(size: number) {
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  return { canvas, ctx: canvas.getContext('2d')! }
}

function toTexture(
  canvas: HTMLCanvasElement,
  opts: { repeat?: number; bump?: boolean } = {},
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = opts.bump ? THREE.NoColorSpace : THREE.SRGBColorSpace
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping
  tex.anisotropy = 8
  const r = opts.repeat ?? 1
  tex.repeat.set(r, r)
  return tex
}

/** Dense irregular cobbles with mortar + warm variation. */
function makeCobble(size = 256) {
  const { canvas, ctx } = makeCanvas(size)
  ctx.fillStyle = '#5e584e'
  ctx.fillRect(0, 0, size, size)
  for (let i = 0; i < 220; i++) {
    const x = Math.random() * size
    const y = Math.random() * size
    const w = 10 + Math.random() * 22
    const h = 8 + Math.random() * 16
    const warm = Math.floor(Math.random() * 28)
    const shade = 112 + Math.floor(Math.random() * 48)
    ctx.fillStyle = `rgb(${shade + warm},${shade - 4},${shade - 18})`
    ctx.beginPath()
    ctx.ellipse(x, y, w / 2, h / 2, Math.random() * Math.PI, 0, Math.PI * 2)
    ctx.fill()
    ctx.strokeStyle = 'rgba(40,36,30,0.55)'
    ctx.lineWidth = 1.2
    ctx.stroke()
    // highlight speck
    ctx.fillStyle = `rgba(255,240,210,${0.05 + Math.random() * 0.08})`
    ctx.beginPath()
    ctx.ellipse(x - w * 0.15, y - h * 0.15, w * 0.2, h * 0.15, 0, 0, Math.PI * 2)
    ctx.fill()
  }
  return toTexture(canvas, { repeat: 10 })
}

function makeCobbleBump(size = 256) {
  const { canvas, ctx } = makeCanvas(size)
  ctx.fillStyle = '#808080'
  ctx.fillRect(0, 0, size, size)
  for (let i = 0; i < 280; i++) {
    const x = Math.random() * size
    const y = Math.random() * size
    const w = 6 + Math.random() * 16
    const h = 5 + Math.random() * 12
    const g = 140 + Math.floor(Math.random() * 80)
    ctx.fillStyle = `rgb(${g},${g},${g})`
    ctx.beginPath()
    ctx.ellipse(x, y, w / 2, h / 2, Math.random() * Math.PI, 0, Math.PI * 2)
    ctx.fill()
    ctx.strokeStyle = 'rgba(40,40,40,0.7)'
    ctx.stroke()
  }
  return toTexture(canvas, { repeat: 10, bump: true })
}

function makePlaster(size = 256) {
  const { canvas, ctx } = makeCanvas(size)
  ctx.fillStyle = '#f3e6cc'
  ctx.fillRect(0, 0, size, size)
  for (let i = 0; i < 120; i++) {
    const shade = 200 + Math.floor(Math.random() * 35)
    ctx.fillStyle = `rgba(${shade},${shade - 14},${shade - 34},${0.08 + Math.random() * 0.2})`
    ctx.fillRect(Math.random() * size, Math.random() * size, 8 + Math.random() * 50, 6 + Math.random() * 40)
  }
  // hairline cracks
  ctx.strokeStyle = 'rgba(120,100,70,0.12)'
  for (let i = 0; i < 18; i++) {
    ctx.beginPath()
    ctx.moveTo(Math.random() * size, Math.random() * size)
    ctx.lineTo(Math.random() * size, Math.random() * size)
    ctx.stroke()
  }
  return toTexture(canvas, { repeat: 2 })
}

function makeStone(size = 256) {
  const { canvas, ctx } = makeCanvas(size)
  ctx.fillStyle = '#8a8174'
  ctx.fillRect(0, 0, size, size)
  const cols = 5
  const rows = 7
  const bw = size / cols
  const bh = size / rows
  for (let row = 0; row < rows; row++) {
    const offset = (row % 2) * (bw * 0.5)
    for (let col = -1; col <= cols; col++) {
      const x = col * bw + offset + Math.random() * 2
      const y = row * bh + Math.random() * 1.5
      const warm = Math.floor(Math.random() * 20)
      const shade = 115 + Math.floor(Math.random() * 45)
      ctx.fillStyle = `rgb(${shade + warm},${shade},${shade - 12})`
      ctx.fillRect(x + 1, y + 1, bw - 3, bh - 3)
      ctx.strokeStyle = 'rgba(55,48,40,0.65)'
      ctx.lineWidth = 1.5
      ctx.strokeRect(x + 0.5, y + 0.5, bw - 1, bh - 1)
      // peck marks
      for (let k = 0; k < 4; k++) {
        ctx.fillStyle = `rgba(0,0,0,${0.05 + Math.random() * 0.08})`
        ctx.fillRect(x + 4 + Math.random() * (bw - 10), y + 4 + Math.random() * (bh - 10), 2, 2)
      }
    }
  }
  return toTexture(canvas, { repeat: 2 })
}

function makeRoof(size = 256) {
  const { canvas, ctx } = makeCanvas(size)
  ctx.fillStyle = '#3c4348'
  ctx.fillRect(0, 0, size, size)
  const th = 7
  const tw = 14
  for (let y = 0; y < size; y += th) {
    const ox = (Math.floor(y / th) % 2) * (tw / 2)
    for (let x = -tw; x < size + tw; x += tw) {
      const shade = 62 + Math.floor(Math.random() * 42)
      ctx.fillStyle = `rgb(${shade - 4},${shade},${shade + 6})`
      ctx.beginPath()
      ctx.moveTo(x + ox, y + th)
      ctx.lineTo(x + ox + tw * 0.5, y)
      ctx.lineTo(x + ox + tw, y + th)
      ctx.closePath()
      ctx.fill()
      ctx.strokeStyle = 'rgba(20,18,16,0.45)'
      ctx.stroke()
    }
  }
  return toTexture(canvas, { repeat: 4 })
}

function makeWood(size = 256) {
  const { canvas, ctx } = makeCanvas(size)
  ctx.fillStyle = '#5a4030'
  ctx.fillRect(0, 0, size, size)
  for (let x = 0; x < size; x += 2) {
    const shade = 60 + Math.floor(Math.random() * 50)
    ctx.strokeStyle = `rgba(${shade + 15},${shade - 18},${shade - 35},${0.25 + Math.random() * 0.35})`
    ctx.beginPath()
    let y = 0
    ctx.moveTo(x + Math.sin(x * 0.2) * 1.5, 0)
    while (y < size) {
      y += 8
      ctx.lineTo(x + Math.sin((x + y) * 0.15) * 2, y)
    }
    ctx.stroke()
  }
  // knots
  for (let i = 0; i < 8; i++) {
    const kx = Math.random() * size
    const ky = Math.random() * size
    ctx.strokeStyle = 'rgba(40,25,15,0.4)'
    ctx.beginPath()
    ctx.arc(kx, ky, 3 + Math.random() * 5, 0, Math.PI * 2)
    ctx.stroke()
  }
  return toTexture(canvas, { repeat: 2 })
}

function makeCloth(size = 128) {
  const { canvas, ctx } = makeCanvas(size)
  ctx.fillStyle = '#c8b090'
  ctx.fillRect(0, 0, size, size)
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      if ((x + y) % 3 === 0) {
        ctx.fillStyle = `rgba(70,50,30,${0.04 + ((x * y) % 5) * 0.01})`
        ctx.fillRect(x, y, 1, 1)
      }
    }
  }
  return toTexture(canvas, { repeat: 4 })
}

function makeGrass(size = 128) {
  const { canvas, ctx } = makeCanvas(size)
  ctx.fillStyle = '#3f6b34'
  ctx.fillRect(0, 0, size, size)
  for (let i = 0; i < 500; i++) {
    const g = 90 + Math.floor(Math.random() * 70)
    ctx.fillStyle = `rgb(${46 + Math.random() * 36},${g},${32 + Math.random() * 28})`
    ctx.fillRect(Math.random() * size, Math.random() * size, 1 + Math.random() * 2, 2 + Math.random() * 3)
  }
  return toTexture(canvas, { repeat: 28 })
}

const cobbleMap = makeCobble()
const cobbleBump = makeCobbleBump()
const plasterMap = makePlaster()
const stoneMap = makeStone()
const roofMap = makeRoof()
const woodMap = makeWood()
const clothMap = makeCloth()
const grassMap = makeGrass()

export function mat(
  color: number,
  opts: {
    rough?: number
    metal?: number
    map?: THREE.Texture
    bumpMap?: THREE.Texture
    bumpScale?: number
    flat?: boolean
    emissive?: number
    emissiveIntensity?: number
  } = {},
) {
  return new THREE.MeshStandardMaterial({
    color,
    roughness: opts.rough ?? 0.85,
    metalness: opts.metal ?? 0.05,
    map: opts.map,
    bumpMap: opts.bumpMap,
    bumpScale: opts.bumpScale ?? 0,
    flatShading: opts.flat ?? false,
    emissive: opts.emissive ?? 0x000000,
    emissiveIntensity: opts.emissiveIntensity ?? 0,
  })
}

export function cloth(color: number) {
  return mat(color, { rough: 0.92, map: clothMap })
}

export const materials = {
  cobble: mat(0xffffff, { rough: 0.95, map: cobbleMap, bumpMap: cobbleBump, bumpScale: 0.08 }),
  plaster: mat(0xffffff, { rough: 0.92, map: plasterMap }),
  timber: mat(palette.timber, { rough: 0.78, map: woodMap }),
  timberLight: mat(palette.timberLight, { rough: 0.8, map: woodMap }),
  roof: mat(0xffffff, { rough: 0.9, map: roofMap }),
  stone: mat(0xffffff, { rough: 0.92, map: stoneMap, bumpMap: stoneMap, bumpScale: 0.04 }),
  stoneDark: mat(palette.stoneDark, { rough: 0.9, map: stoneMap }),
  stonePlain: mat(palette.stone, { rough: 0.92 }),
  awning: mat(palette.awning, { rough: 0.95, map: clothMap }),
  awningShade: mat(palette.awningShade, { rough: 0.95, map: clothMap }),
  grass: mat(0xffffff, { rough: 1, map: grassMap }),
  water: new THREE.MeshStandardMaterial({
    color: palette.water,
    roughness: 0.12,
    metalness: 0.22,
    transparent: true,
    opacity: 0.82,
  }),
  wood: mat(0xffffff, { rough: 0.82, map: woodMap }),
  woodPlain: mat(palette.wood, { rough: 0.82 }),
  bread: mat(palette.bread, { rough: 0.9 }),
  iron: mat(palette.iron, { rough: 0.4, metal: 0.6 }),
  glass: mat(0x6a8a9a, { rough: 0.22, metal: 0.15 }),
  shutter: mat(palette.timber, { rough: 0.85, map: woodMap }),
  ivy: mat(palette.moss, { rough: 1 }),
}
