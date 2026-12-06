import * as THREE from 'three'
import { materials, mat, palette } from './materials'
import { CollisionWorld, type BoxCollider } from './collision'
import { buildCartPath, CART_HALF_D, CART_HALF_W, snapCartToStreet } from './cart'

export type StallId = 'bakery' | 'blacksmith' | 'produce'

export interface TownAnchors {
  fountain: THREE.Vector3
  bakery: THREE.Vector3
  blacksmith: THREE.Vector3
  stalls: Record<StallId, THREE.Vector3>
  church: THREE.Vector3
  castle: THREE.Vector3
  cartPath: THREE.Vector3[]
  barrel: THREE.Vector3
  chickenArea: THREE.Vector3
  restSpots: THREE.Vector3[]
  plaza: THREE.Vector3
}

export interface BuiltTown {
  root: THREE.Group
  anchors: TownAnchors
  smokePuffs: THREE.Mesh[]
  hangingSigns: THREE.Group[]
  collision: CollisionWorld
  cartCollider: BoxCollider
}

function box(
  w: number,
  h: number,
  d: number,
  material: THREE.Material,
  x = 0,
  y = 0,
  z = 0,
) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material)
  mesh.position.set(x, y, z)
  mesh.castShadow = true
  mesh.receiveShadow = true
  return mesh
}

function cylinder(
  rTop: number,
  rBottom: number,
  h: number,
  material: THREE.Material,
  x = 0,
  y = 0,
  z = 0,
  segments = 12,
) {
  const mesh = new THREE.Mesh(
    new THREE.CylinderGeometry(rTop, rBottom, h, segments),
    material,
  )
  mesh.position.set(x, y, z)
  mesh.castShadow = true
  mesh.receiveShadow = true
  return mesh
}

function addTimberFace(
  house: THREE.Group,
  w: number,
  h: number,
  zFace: number,
  baseH: number,
) {
  const beam = materials.timber
  const t = 0.16
  const upperH = h - baseH
  const y0 = baseH
  // Corner + mid verticals
  for (const x of [-w / 2 + 0.12, -w / 4, 0, w / 4, w / 2 - 0.12]) {
    house.add(box(t, upperH, t, beam, x, y0 + upperH / 2, zFace))
  }
  // Horizontals (sill, mid, plate)
  house.add(box(w - 0.04, t, t, beam, 0, y0 + 0.1, zFace))
  house.add(box(w - 0.04, t, t, beam, 0, y0 + upperH * 0.48, zFace))
  house.add(box(w - 0.04, t, t, beam, 0, h - 0.1, zFace))
  // Cross braces (Fachwerk X)
  const brace = box(t * 0.9, upperH * 0.45, t * 0.9, beam, -w / 5, y0 + upperH * 0.3, zFace + 0.01)
  brace.rotation.z = 0.55
  house.add(brace)
  const brace2 = box(t * 0.9, upperH * 0.45, t * 0.9, beam, w / 5, y0 + upperH * 0.3, zFace + 0.01)
  brace2.rotation.z = -0.55
  house.add(brace2)
  const brace3 = box(t * 0.85, upperH * 0.38, t * 0.85, beam, -w / 5, y0 + upperH * 0.72, zFace + 0.01)
  brace3.rotation.z = -0.5
  house.add(brace3)
  const brace4 = box(t * 0.85, upperH * 0.38, t * 0.85, beam, w / 5, y0 + upperH * 0.72, zFace + 0.01)
  brace4.rotation.z = 0.5
  house.add(brace4)
}

function addTimberSide(house: THREE.Group, d: number, h: number, xFace: number, baseH: number) {
  const beam = materials.timber
  const t = 0.14
  const upperH = h - baseH
  house.add(box(t, upperH, t, beam, xFace, baseH + upperH / 2, -d / 2 + 0.12))
  house.add(box(t, upperH, t, beam, xFace, baseH + upperH / 2, 0))
  house.add(box(t, upperH, t, beam, xFace, baseH + upperH / 2, d / 2 - 0.12))
  house.add(box(t, t, d - 0.04, beam, xFace, baseH + upperH * 0.48, 0))
  house.add(box(t, t, d - 0.04, beam, xFace, h - 0.1, 0))
}

function halfTimberHouse(
  w: number,
  h: number,
  d: number,
  options: { stoneBase?: boolean } = {},
) {
  const group = new THREE.Group()
  const baseH = options.stoneBase ? Math.max(1.55, h * 0.36) : 0
  const upperH = h - baseH
  // Slight overhang of the timber story (reference jetty)
  const jetty = 0.18
  const upperW = w + jetty * 2
  const upperD = d + jetty

  if (baseH > 0) {
    group.add(box(w + 0.1, baseH, d + 0.1, materials.stone, 0, baseH / 2, 0))
    // Warm stone course / ledge under jetty
    group.add(box(w + 0.28, 0.16, d + 0.28, materials.stoneDark, 0, baseH + 0.02, 0))
    // Arched door recess hint
    group.add(box(1.15, 0.2, 0.12, materials.stonePlain, 0, baseH * 0.92, d / 2 + 0.08))
  }

  group.add(
    box(upperW, upperH, upperD, materials.plaster, 0, baseH + upperH / 2, jetty * 0.25),
  )
  addTimberFace(group, upperW, h, upperD / 2 + jetty * 0.25 + 0.02, baseH)
  addTimberFace(group, upperW, h, -upperD / 2 + jetty * 0.25 - 0.02, baseH)
  addTimberSide(group, upperD, h, upperW / 2 + 0.02, baseH)
  addTimberSide(group, upperD, h, -upperW / 2 - 0.02, baseH)

  // Steep slate gabled roof
  const roofGroup = new THREE.Group()
  const overhang = 0.45
  const left = box(upperW * 0.6, 0.14, upperD + overhang * 2, materials.roof, -upperW * 0.25, 0, 0)
  left.rotation.z = 0.58
  const right = box(upperW * 0.6, 0.14, upperD + overhang * 2, materials.roof, upperW * 0.25, 0, 0)
  right.rotation.z = -0.58
  roofGroup.add(left, right)
  roofGroup.add(box(0.18, 0.18, upperD + overhang * 2, materials.timber, 0, 0.62, 0))
  roofGroup.position.y = h + 0.42
  group.add(roofGroup)

  // Solid gable ends (readable triangle, not thin cone)
  for (const zSign of [1, -1]) {
    const gable = new THREE.Mesh(
      new THREE.ConeGeometry(upperW * 0.55, 1.7, 3),
      materials.plaster,
    )
    gable.position.set(0, h + 0.7, zSign * (upperD / 2 + jetty * 0.25) + (zSign > 0 ? 0.02 : -0.02))
    gable.rotation.y = Math.PI / 2
    gable.scale.set(1, 1, 0.22)
    gable.castShadow = true
    group.add(gable)
    // Timber gable outline
    group.add(
      box(0.12, 1.5, 0.12, materials.timber, -upperW * 0.22, h + 0.85, gable.position.z + zSign * 0.04),
    )
    group.add(
      box(0.12, 1.5, 0.12, materials.timber, upperW * 0.22, h + 0.85, gable.position.z + zSign * 0.04),
    )
  }

  // Chimney
  group.add(box(0.55, 1.45, 0.55, materials.stoneDark, upperW * 0.28, h + 1.2, -upperD * 0.1))
  group.add(box(0.68, 0.16, 0.68, materials.stonePlain, upperW * 0.28, h + 1.92, -upperD * 0.1))

  // Door with deep timber frame
  const doorZ = d / 2 + 0.06
  group.add(box(0.95, 0.14, 0.12, materials.timber, 0, 1.62, doorZ))
  group.add(box(0.14, 1.62, 0.12, materials.timber, -0.48, 0.82, doorZ))
  group.add(box(0.14, 1.62, 0.12, materials.timber, 0.48, 0.82, doorZ))
  group.add(box(0.78, 1.5, 0.08, materials.wood, 0, 0.78, doorZ + 0.02))

  // Windows with shutters
  for (const wx of [-upperW * 0.28, upperW * 0.28]) {
    const wy = baseH + upperH * 0.55
    const wz = upperD / 2 + jetty * 0.25 + 0.04
    group.add(box(0.72, 0.72, 0.1, materials.timber, wx, wy, wz))
    group.add(box(0.5, 0.5, 0.06, materials.glass, wx, wy, wz + 0.04))
    group.add(box(0.04, 0.5, 0.04, materials.timber, wx, wy, wz + 0.06))
    group.add(box(0.5, 0.04, 0.04, materials.timber, wx, wy, wz + 0.06))
    // Shutters
    group.add(box(0.22, 0.55, 0.05, materials.shutter, wx - 0.38, wy, wz + 0.02))
    group.add(box(0.22, 0.55, 0.05, materials.shutter, wx + 0.38, wy, wz + 0.02))
  }

  return group
}

function hangingSign(kind: 'bread' | 'anvil') {
  const group = new THREE.Group()
  // Bracket
  group.add(box(0.1, 0.1, 1.35, materials.iron, 0, 0, 0.55))
  group.add(box(0.1, 0.45, 0.1, materials.iron, 0, -0.15, 1.2))
  // Board
  const board = box(0.95, 0.7, 0.1, materials.wood, 0, -0.55, 1.2)
  group.add(board)
  group.add(box(1.0, 0.08, 0.12, materials.timber, 0, -0.22, 1.2))
  group.add(box(1.0, 0.08, 0.12, materials.timber, 0, -0.88, 1.2))

  if (kind === 'bread') {
    const loaf = cylinder(0.14, 0.16, 0.42, materials.bread, 0, -0.55, 1.28, 10)
    loaf.rotation.z = Math.PI / 2
    group.add(loaf)
    const crust = cylinder(0.1, 0.11, 0.2, mat(0xa87840, { rough: 0.9 }), 0, -0.55, 1.3, 8)
    crust.rotation.z = Math.PI / 2
    group.add(crust)
  } else {
    group.add(box(0.42, 0.14, 0.22, materials.iron, 0, -0.48, 1.28))
    group.add(box(0.14, 0.32, 0.14, materials.iron, 0, -0.66, 1.28))
    group.add(box(0.28, 0.08, 0.16, materials.iron, 0, -0.78, 1.28))
  }
  return group
}

function marketStall(x: number, z: number, yaw = 0) {
  const group = new THREE.Group()
  group.position.set(x, 0, z)
  group.rotation.y = yaw

  // Counter
  group.add(box(2.7, 0.14, 1.4, materials.wood, 0, 0.92, 0))
  group.add(box(2.55, 0.58, 1.25, materials.woodPlain, 0, 0.55, 0))
  for (const lx of [-1.2, 1.2]) {
    for (const lz of [-0.52, 0.52]) {
      group.add(box(0.12, 0.92, 0.12, materials.timber, lx, 0.46, lz))
    }
  }
  // Canvas awning (beige, reference market stalls)
  group.add(box(0.1, 1.6, 0.1, materials.timber, -1.25, 1.7, -0.55))
  group.add(box(0.1, 1.6, 0.1, materials.timber, 1.25, 1.7, -0.55))
  group.add(box(0.1, 1.15, 0.1, materials.timber, -1.25, 1.48, 0.55))
  group.add(box(0.1, 1.15, 0.1, materials.timber, 1.25, 1.48, 0.55))
  group.add(box(2.65, 0.08, 0.08, materials.timber, 0, 2.42, -0.55))
  const awning = box(2.9, 0.05, 1.85, materials.awning, 0, 2.28, 0.05)
  awning.rotation.x = -0.3
  group.add(awning)
  group.add(box(2.9, 0.4, 0.04, materials.awningShade, 0, 1.9, 0.82))

  // Produce / bread baskets
  const goods = [palette.bread, palette.tunicOlive, palette.tunicRust, 0xd4b060]
  for (let i = 0; i < 4; i++) {
    const bx = -1.0 + i * 0.68
    group.add(cylinder(0.2, 0.17, 0.22, materials.woodPlain, bx, 1.1, 0.12, 8))
    group.add(cylinder(0.16, 0.14, 0.12, mat(goods[i], { rough: 0.9 }), bx, 1.22, 0.12, 8))
  }

  return group
}

function fountain() {
  const group = new THREE.Group()
  // Outer basin steps
  group.add(cylinder(2.55, 2.7, 0.28, materials.stone, 0, 0.14, 0, 20))
  group.add(cylinder(2.25, 2.35, 0.4, materials.stoneDark, 0, 0.42, 0, 20))
  group.add(cylinder(1.95, 2.0, 0.22, materials.stonePlain, 0, 0.68, 0, 20))
  const water = cylinder(1.75, 1.75, 0.14, materials.water, 0, 0.78, 0, 28)
  group.add(water)
  // Center column + bowls
  group.add(cylinder(0.32, 0.38, 1.35, materials.stone, 0, 1.35, 0, 12))
  group.add(cylinder(0.75, 0.8, 0.18, materials.stoneDark, 0, 1.55, 0, 14))
  group.add(cylinder(0.55, 0.55, 0.08, materials.water, 0, 1.66, 0, 16))
  group.add(cylinder(0.22, 0.25, 0.7, materials.stonePlain, 0, 2.05, 0, 10))
  group.add(cylinder(0.4, 0.42, 0.12, materials.stoneDark, 0, 2.4, 0, 12))
  group.add(cylinder(0.28, 0.28, 0.06, materials.water, 0, 2.48, 0, 12))
  return group
}

function church() {
  const group = new THREE.Group()
  group.add(box(6.5, 5.2, 11, materials.stone, 0, 2.6, 0))
  // Buttress hints
  for (const x of [-3.5, 3.5]) {
    group.add(box(0.7, 4.2, 1.2, materials.stoneDark, x, 2.1, 3.5))
    group.add(box(0.7, 4.2, 1.2, materials.stoneDark, x, 2.1, -3.5))
  }
  const roofL = box(4.2, 0.22, 11.4, materials.roof, -1.7, 5.85, 0)
  roofL.rotation.z = 0.48
  const roofR = box(4.2, 0.22, 11.4, materials.roof, 1.7, 5.85, 0)
  roofR.rotation.z = -0.48
  group.add(roofL, roofR)
  // Tower + spire
  group.add(box(2.6, 8.5, 2.6, materials.stoneDark, 0, 4.25, -4.5))
  group.add(box(2.9, 0.35, 2.9, materials.stone, 0, 8.5, -4.5))
  const spire = new THREE.Mesh(new THREE.ConeGeometry(1.7, 3.6, 4), materials.roof)
  spire.position.set(0, 10.4, -4.5)
  spire.rotation.y = Math.PI / 4
  spire.castShadow = true
  group.add(spire)
  // Portal
  group.add(box(1.8, 0.25, 0.2, materials.timber, 0, 2.55, 5.55))
  group.add(box(1.6, 2.5, 0.15, materials.wood, 0, 1.25, 5.56))
  const glass = mat(0x5a6a7a, { rough: 0.35 })
  group.add(box(1.1, 2.0, 0.1, glass, -2.1, 3.3, 5.52))
  group.add(box(1.1, 2.0, 0.1, glass, 2.1, 3.3, 5.52))
  return group
}

function castle() {
  const group = new THREE.Group()
  group.add(box(11, 6.5, 9, materials.stoneDark, 0, 3.25, 0))
  // Curtain battlements
  for (let i = -5; i <= 5; i += 2) {
    group.add(box(1.2, 0.9, 0.7, materials.stone, i, 7.0, 4.6))
    group.add(box(1.2, 0.9, 0.7, materials.stone, i, 7.0, -4.6))
  }
  const towers: [number, number][] = [
    [-5.5, -4.5],
    [5.5, -4.5],
    [-5.5, 4.5],
    [5.5, 4.5],
  ]
  for (const [tx, tz] of towers) {
    group.add(cylinder(1.55, 1.65, 9.5, materials.stone, tx, 4.75, tz, 12))
    const cone = new THREE.Mesh(new THREE.ConeGeometry(1.9, 2.4, 8), materials.roof)
    cone.position.set(tx, 10.6, tz)
    cone.castShadow = true
    group.add(cone)
  }
  group.add(box(4.2, 8.5, 4.2, materials.stone, 0, 7.5, 0))
  const keepRoof = new THREE.Mesh(new THREE.ConeGeometry(3.4, 2.8, 4), materials.roof)
  keepRoof.position.set(0, 12.8, 0)
  keepRoof.rotation.y = Math.PI / 4
  group.add(keepRoof)
  return group
}

function barrel(x: number, y: number, z: number) {
  const g = new THREE.Group()
  g.position.set(x, y, z)
  g.add(cylinder(0.35, 0.38, 0.7, materials.wood, 0, 0, 0, 12))
  g.add(cylinder(0.37, 0.37, 0.06, materials.iron, 0, 0.18, 0, 12))
  g.add(cylinder(0.37, 0.37, 0.06, materials.iron, 0, -0.18, 0, 12))
  return g
}

function cart() {
  const group = new THREE.Group()
  // Body oriented so local +Z is forward (matches CartNavigator facing)
  group.add(box(1.3, 0.75, 2.3, materials.wood, 0, 0.9, 0))
  group.add(box(1.35, 0.12, 2.35, materials.timber, 0, 1.3, 0))
  for (const wx of [-0.72, 0.72]) {
    for (const wz of [-0.75, 0.75]) {
      const wheel = cylinder(0.48, 0.48, 0.14, materials.timber, wx, 0.48, wz, 14)
      wheel.rotation.z = Math.PI / 2
      group.add(wheel)
      group.add(cylinder(0.08, 0.08, 0.2, materials.iron, wx, 0.48, wz, 8))
    }
  }
  group.add(box(0.09, 0.09, 1.7, materials.wood, 0.28, 0.75, 1.7))
  group.add(box(0.09, 0.09, 1.7, materials.wood, -0.28, 0.75, 1.7))
  return group
}

function horse() {
  const group = new THREE.Group()
  const brown = mat(0x6b4428, { rough: 0.85 })
  const mane = mat(0x2a1c12, { rough: 0.9 })
  group.add(box(1.45, 0.75, 0.58, brown, 0, 1.0, 0))
  group.add(box(0.4, 0.55, 0.4, brown, 0.9, 1.35, 0))
  group.add(box(0.42, 0.35, 0.36, brown, 1.2, 1.45, 0))
  group.add(box(0.2, 0.35, 0.12, mane, 0.85, 1.55, 0))
  for (const lx of [-0.48, 0.48]) {
    for (const lz of [-0.2, 0.2]) {
      group.add(box(0.15, 0.75, 0.15, brown, lx, 0.38, lz))
    }
  }
  return group
}

function tree(x: number, z: number, scale = 1) {
  const group = new THREE.Group()
  group.position.set(x, 0, z)
  group.scale.setScalar(scale)
  group.add(cylinder(0.28, 0.38, 2.4, materials.timber, 0, 1.2, 0, 7))
  const leaf = mat(palette.moss, { rough: 1 })
  for (const [ox, oy, oz, s] of [
    [0, 3.1, 0, 1.7],
    [0.6, 2.7, 0.3, 1.1],
    [-0.5, 2.8, -0.2, 1.15],
  ] as const) {
    const canopy = new THREE.Mesh(new THREE.SphereGeometry(s, 9, 7), leaf)
    canopy.position.set(ox, oy, oz)
    canopy.castShadow = true
    group.add(canopy)
  }
  return group
}

function laundry(x: number, z: number) {
  const group = new THREE.Group()
  group.position.set(x, 0, z)
  group.add(box(0.08, 2.3, 0.08, materials.timber, -1.25, 1.15, 0))
  group.add(box(0.08, 2.3, 0.08, materials.timber, 1.25, 1.15, 0))
  group.add(box(2.6, 0.04, 0.04, materials.iron, 0, 2.1, 0))
  const sheet = box(0.95, 1.05, 0.04, mat(0xe8e0d4, { rough: 0.95 }), -0.45, 1.45, 0)
  sheet.rotation.x = 0.1
  group.add(sheet)
  group.add(box(0.75, 0.85, 0.04, mat(0x8a6a4a, { rough: 0.95 }), 0.55, 1.55, 0))
  return group
}

/**
 * Builds a compact medieval town matching the reference mood,
 * plus AABB/circle colliders for walk + NPC navigation.
 */
export function buildTown(scene: THREE.Scene): BuiltTown {
  const root = new THREE.Group()
  root.name = 'town'
  scene.add(root)
  const collision = new CollisionWorld()

  const ground = new THREE.Mesh(new THREE.CircleGeometry(85, 56), materials.grass)
  ground.rotation.x = -Math.PI / 2
  ground.receiveShadow = true
  root.add(ground)

  // Cobble plaza rings + street
  const plaza = new THREE.Mesh(new THREE.CircleGeometry(11, 40), materials.cobble)
  plaza.rotation.x = -Math.PI / 2
  plaza.position.y = 0.03
  plaza.receiveShadow = true
  root.add(plaza)

  const street = box(6.2, 0.05, 44, materials.cobble, 0, 0.028, -12)
  street.receiveShadow = true
  root.add(street)

  // Soft berms beside street
  for (const x of [-5.2, 5.2]) {
    const berm = box(2.2, 0.08, 30, materials.grass, x, 0.04, -8)
    berm.receiveShadow = true
    root.add(berm)
  }

  const hill = new THREE.Mesh(
    new THREE.SphereGeometry(18, 28, 18, 0, Math.PI * 2, 0, Math.PI / 2),
    materials.grass,
  )
  hill.position.set(0, -2, -55)
  hill.scale.set(1.45, 0.58, 1.05)
  hill.receiveShadow = true
  root.add(hill)

  // Fountain
  const fountainGroup = fountain()
  fountainGroup.position.set(0, 0, 0)
  root.add(fountainGroup)
  collision.addCircle(0, 0, 2.75, 'fountain')

  // Houses
  type HouseSpec = {
    w: number
    h: number
    d: number
    x: number
    z: number
    yaw: number
    label: string
  }
  const houses: HouseSpec[] = [
    { w: 5.6, h: 4.4, d: 5.2, x: -8.5, z: 3.5, yaw: Math.PI * 0.08, label: 'bakery' },
    { w: 5.6, h: 4.2, d: 5.2, x: 8.5, z: 3.2, yaw: -Math.PI * 0.08, label: 'smith' },
    { w: 4.6, h: 3.9, d: 4.3, x: -9, z: -8, yaw: Math.PI / 2 + 0.1, label: 'houseA' },
    { w: 4.3, h: 3.7, d: 4.1, x: 9.5, z: -7, yaw: -Math.PI / 2 - 0.05, label: 'houseB' },
    { w: 4.9, h: 4.1, d: 4.6, x: -7, z: -16, yaw: 0.05, label: 'houseC' },
  ]

  for (const h of houses) {
    const mesh = halfTimberHouse(h.w, h.h, h.d, { stoneBase: true })
    mesh.position.set(h.x, 0, h.z)
    mesh.rotation.y = h.yaw
    root.add(mesh)
    collision.addOrientedBox(h.x, h.z, h.w / 2 + 0.15, h.d / 2 + 0.15, h.yaw, h.label)
  }

  const bakerySign = hangingSign('bread')
  bakerySign.position.set(-5.9, 3.35, 5.85)
  root.add(bakerySign)

  const smithSign = hangingSign('anvil')
  smithSign.position.set(5.9, 3.15, 5.65)
  smithSign.rotation.y = Math.PI
  root.add(smithSign)

  // Stalls — approach points stay in front; collider on counter footprint
  const stallSpecs: { x: number; z: number; yaw: number; id: StallId }[] = [
    { x: -5.5, z: 6.8, yaw: 0.12, id: 'bakery' },
    { x: 5.5, z: 6.5, yaw: -0.1, id: 'blacksmith' },
    { x: -2.2, z: 9.0, yaw: 0.35, id: 'produce' },
  ]
  for (const s of stallSpecs) {
    root.add(marketStall(s.x, s.z, s.yaw))
    collision.addOrientedBox(s.x, s.z, 1.4, 0.85, s.yaw, `stall-${s.id}`)
  }

  const churchGroup = church()
  churchGroup.position.set(0, 0, -28)
  root.add(churchGroup)
  collision.addBox(0, -28, 3.6, 6.0, 'church')
  collision.addBox(0, -32.5, 1.6, 1.6, 'church-tower')

  const castleGroup = castle()
  castleGroup.position.set(2, 6.5, -58)
  castleGroup.scale.setScalar(0.85)
  root.add(castleGroup)
  // Approximate castle footprint on hill (scaled)
  collision.addBox(2, -58, 6.5, 5.5, 'castle')

  // Props
  root.add(barrel(-4.2, 0.35, 4.5))
  root.add(barrel(-3.5, 0.35, 4.9))
  collision.addCircle(-4.2, 4.5, 0.45, 'barrel')
  collision.addCircle(-3.5, 4.9, 0.45, 'barrel')

  const heavyBarrel = barrel(3.8, 0.35, 2.2)
  heavyBarrel.name = 'heavyBarrel'
  root.add(heavyBarrel)
  collision.addCircle(3.8, 2.2, 0.5, 'heavyBarrel')

  root.add(laundry(-11.5, -2))
  const trees: [number, number, number][] = [
    [-16, 8, 1.15],
    [15, 10, 0.95],
    [-14, -20, 1.25],
    [12, -22, 1.05],
    [-20, -40, 1.45],
    [18, -45, 1.35],
  ]
  for (const [tx, tz, sc] of trees) {
    root.add(tree(tx, tz, sc))
    collision.addCircle(tx, tz, 0.55 * sc, 'tree')
  }

  const cartPath = buildCartPath()
  // Nudge any waypoint that somehow overlaps a solid (excluding the cart itself)
  for (const p of cartPath) {
    if (collision.isBlocked(p.x, p.z, 1.85)) {
      const free = collision.resolve(p.x, p.z, 1.9)
      p.x = free.x
      p.z = free.z
    }
  }

  const cartGroup = new THREE.Group()
  cartGroup.name = 'cartRig'
  cartGroup.add(cart())
  const horseMesh = horse()
  // Horse ahead along local +Z so the rig faces the travel direction
  horseMesh.position.set(0, 0, 2.45)
  cartGroup.add(horseMesh)
  // Temporary; snapped onto a free street waypoint below
  cartGroup.position.copy(cartPath[0])
  root.add(cartGroup)
  const cartCollider = collision.addBox(
    cartPath[0].x,
    cartPath[0].z,
    CART_HALF_W,
    CART_HALF_D,
    'cart',
  )
  const spawn = snapCartToStreet(collision, cartPath, cartCollider)
  cartGroup.position.set(spawn.x, 0, spawn.z)
  // Face the next waypoint on the loop
  {
    const next = cartPath[1] ?? cartPath[0]
    cartGroup.rotation.y = Math.atan2(next.x - spawn.x, next.z - spawn.z)
  }
  collision.setBox(cartCollider, spawn.x, spawn.z, CART_HALF_W, CART_HALF_D)

  // Smoke
  const smokeMat = new THREE.MeshStandardMaterial({
    color: palette.smoke,
    transparent: true,
    opacity: 0.32,
    roughness: 1,
    depthWrite: false,
  })
  const smokePuffs: THREE.Mesh[] = []
  for (let i = 0; i < 5; i++) {
    const puff = new THREE.Mesh(
      new THREE.SphereGeometry(0.32 + i * 0.07, 8, 6),
      smokeMat.clone(),
    )
    puff.position.set(9.0, 5.4 + i * 0.55, 2.2)
    root.add(puff)
    smokePuffs.push(puff)
  }

  // Ambient fill props near plaza edge
  for (const [x, z] of [
    [-6.5, -1.5],
    [6.8, -1.2],
  ] as const) {
    root.add(barrel(x, 0.35, z))
    collision.addCircle(x, z, 0.42, 'barrel')
  }

  const anchors: TownAnchors = {
    fountain: new THREE.Vector3(0, 0, 3.5),
    bakery: new THREE.Vector3(-6.2, 0, 5.8),
    blacksmith: new THREE.Vector3(6.2, 0, 5.5),
    stalls: {
      bakery: new THREE.Vector3(-5.5, 0, 8.1),
      blacksmith: new THREE.Vector3(5.5, 0, 7.9),
      produce: new THREE.Vector3(-2.2, 0, 10.4),
    },
    church: new THREE.Vector3(0, 0, -21),
    castle: new THREE.Vector3(2, 6.5, -58),
    cartPath,
    barrel: new THREE.Vector3(3.8, 0, 3.4),
    chickenArea: new THREE.Vector3(3.8, 0, 9.2),
    restSpots: [
      new THREE.Vector3(-3.2, 0, -3.2),
      new THREE.Vector3(3.6, 0, -2.8),
      new THREE.Vector3(-1.8, 0, 3.6),
    ],
    plaza: new THREE.Vector3(0, 0, 3),
  }

  // Ensure rest / stall anchors are free
  for (const spot of [...anchors.restSpots, ...Object.values(anchors.stalls), anchors.plaza]) {
    if (collision.isBlocked(spot.x, spot.z, 0.4)) {
      const free = collision.resolve(spot.x, spot.z, 0.45)
      spot.x = free.x
      spot.z = free.z
    }
  }

  return {
    root,
    anchors,
    smokePuffs,
    hangingSigns: [bakerySign, smithSign],
    collision,
    cartCollider,
  }
}

export function findCartRig(root: THREE.Group): THREE.Object3D | null {
  return root.getObjectByName('cartRig') ?? null
}
