import * as THREE from 'three'
import { materials, mat, palette } from './materials'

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

function addTimberFrame(house: THREE.Group, w: number, h: number, d: number) {
  const beam = materials.timber
  const thickness = 0.12
  // Vertical beams front
  house.add(box(thickness, h, thickness, beam, -w / 2 + 0.08, h / 2, d / 2 + 0.01))
  house.add(box(thickness, h, thickness, beam, w / 2 - 0.08, h / 2, d / 2 + 0.01))
  house.add(box(thickness, h, thickness, beam, 0, h / 2, d / 2 + 0.01))
  // Horizontal
  house.add(box(w, thickness, thickness, beam, 0, h * 0.55, d / 2 + 0.01))
  house.add(box(w, thickness, thickness, beam, 0, h * 0.15, d / 2 + 0.01))
  // Cross braces
  const brace = box(thickness, h * 0.4, thickness, beam, -w / 4, h * 0.35, d / 2 + 0.02)
  brace.rotation.z = 0.45
  house.add(brace)
  const brace2 = box(thickness, h * 0.4, thickness, beam, w / 4, h * 0.35, d / 2 + 0.02)
  brace2.rotation.z = -0.45
  house.add(brace2)
}

function halfTimberHouse(
  w: number,
  h: number,
  d: number,
  options: { stoneBase?: boolean; roofPitch?: number } = {},
) {
  const group = new THREE.Group()
  const baseH = options.stoneBase ? h * 0.35 : 0
  const upperH = h - baseH

  if (baseH > 0) {
    group.add(box(w, baseH, d, materials.stone, 0, baseH / 2, 0))
  }
  group.add(box(w, upperH, d, materials.plaster, 0, baseH + upperH / 2, 0))
  addTimberFrame(group, w, h, d)

  // Roof (two slanted boxes)
  const roofH = options.roofPitch ?? 1.4
  const roof = new THREE.Group()
  const left = box(w * 0.55, 0.15, d + 0.3, materials.roof, -w * 0.22, 0, 0)
  left.rotation.z = 0.55
  const right = box(w * 0.55, 0.15, d + 0.3, materials.roof, w * 0.22, 0, 0)
  right.rotation.z = -0.55
  roof.add(left, right)
  roof.position.y = h + roofH * 0.25
  group.add(roof)

  // Chimney
  group.add(box(0.45, 1.1, 0.45, materials.stoneDark, w * 0.28, h + 0.9, -d * 0.15))

  // Door
  group.add(box(0.7, 1.4, 0.08, materials.wood, 0, 0.7, d / 2 + 0.04))

  // Windows
  const glass = mat(0x6a8a9a, { rough: 0.35, metal: 0.1 })
  group.add(box(0.55, 0.55, 0.06, glass, -w * 0.28, baseH + upperH * 0.55, d / 2 + 0.04))
  group.add(box(0.55, 0.55, 0.06, glass, w * 0.28, baseH + upperH * 0.55, d / 2 + 0.04))

  return group
}

function hangingSign(kind: 'bread' | 'anvil') {
  const group = new THREE.Group()
  const arm = box(0.08, 0.08, 1.1, materials.iron, 0, 0, 0.45)
  group.add(arm)
  const board = box(0.7, 0.55, 0.08, materials.wood, 0, -0.45, 1.0)
  group.add(board)
  if (kind === 'bread') {
    const loaf = cylinder(0.12, 0.14, 0.35, materials.bread, 0, -0.45, 1.06, 8)
    loaf.rotation.z = Math.PI / 2
    group.add(loaf)
  } else {
    group.add(box(0.35, 0.12, 0.18, materials.iron, 0, -0.42, 1.06))
    group.add(box(0.12, 0.28, 0.12, materials.iron, 0, -0.55, 1.06))
  }
  return group
}

function marketStall(x: number, z: number, yaw = 0) {
  const group = new THREE.Group()
  group.position.set(x, 0, z)
  group.rotation.y = yaw

  group.add(box(2.4, 0.12, 1.2, materials.wood, 0, 0.85, 0))
  // Legs
  for (const lx of [-1.05, 1.05]) {
    for (const lz of [-0.45, 0.45]) {
      group.add(box(0.1, 0.85, 0.1, materials.wood, lx, 0.425, lz))
    }
  }
  // Awning poles + canvas
  group.add(box(0.08, 1.4, 0.08, materials.wood, -1.1, 1.5, -0.5))
  group.add(box(0.08, 1.4, 0.08, materials.wood, 1.1, 1.5, -0.5))
  const awning = box(2.6, 0.06, 1.5, materials.awning, 0, 2.15, 0)
  awning.rotation.x = -0.25
  group.add(awning)

  // Goods baskets
  for (let i = 0; i < 3; i++) {
    const basket = cylinder(0.22, 0.18, 0.25, materials.wood, -0.7 + i * 0.7, 1.05, 0.1, 8)
    group.add(basket)
    const fill = cylinder(
      0.18,
      0.16,
      0.12,
      mat([palette.bread, 0x6a8a3a, 0xb85a3a][i], { rough: 0.9 }),
      -0.7 + i * 0.7,
      1.18,
      0.1,
      8,
    )
    group.add(fill)
  }

  return group
}

function fountain() {
  const group = new THREE.Group()
  group.add(cylinder(2.2, 2.4, 0.45, materials.stone, 0, 0.22, 0, 16))
  group.add(cylinder(1.6, 1.7, 0.55, materials.stoneDark, 0, 0.55, 0, 16))
  const water = cylinder(1.45, 1.45, 0.12, materials.water, 0, 0.72, 0, 24)
  group.add(water)
  group.add(cylinder(0.35, 0.4, 1.2, materials.stone, 0, 1.2, 0, 10))
  const spout = cylinder(0.55, 0.55, 0.1, materials.water, 0, 1.85, 0, 16)
  group.add(spout)
  return group
}

function church() {
  const group = new THREE.Group()
  group.add(box(6, 5, 10, materials.stone, 0, 2.5, 0))
  // Nave roof
  const roofL = box(4, 0.2, 10.4, materials.roof, -1.6, 5.6, 0)
  roofL.rotation.z = 0.5
  const roofR = box(4, 0.2, 10.4, materials.roof, 1.6, 5.6, 0)
  roofR.rotation.z = -0.5
  group.add(roofL, roofR)
  // Tower
  group.add(box(2.4, 8, 2.4, materials.stoneDark, 0, 4, -4.2))
  // Spire
  const spire = new THREE.Mesh(
    new THREE.ConeGeometry(1.5, 3.2, 4),
    materials.roof,
  )
  spire.position.set(0, 9.6, -4.2)
  spire.rotation.y = Math.PI / 4
  spire.castShadow = true
  group.add(spire)
  // Door
  group.add(box(1.4, 2.4, 0.15, materials.wood, 0, 1.2, 5.08))
  // Window arches (simple)
  const glass = mat(0x5a6a7a, { rough: 0.4 })
  group.add(box(1.0, 1.8, 0.1, glass, -2, 3.2, 5.05))
  group.add(box(1.0, 1.8, 0.1, glass, 2, 3.2, 5.05))
  return group
}

function castle() {
  const group = new THREE.Group()
  group.add(box(10, 6, 8, materials.stoneDark, 0, 3, 0))
  // Towers
  const towers: [number, number][] = [
    [-5, -4],
    [5, -4],
    [-5, 4],
    [5, 4],
  ]
  for (const [tx, tz] of towers) {
    group.add(cylinder(1.4, 1.5, 9, materials.stone, tx, 4.5, tz, 10))
    const cone = new THREE.Mesh(new THREE.ConeGeometry(1.7, 2.2, 8), materials.roof)
    cone.position.set(tx, 10.2, tz)
    cone.castShadow = true
    group.add(cone)
  }
  // Keep
  group.add(box(4, 8, 4, materials.stone, 0, 7, 0))
  const keepRoof = new THREE.Mesh(new THREE.ConeGeometry(3.2, 2.5, 4), materials.roof)
  keepRoof.position.set(0, 12.2, 0)
  keepRoof.rotation.y = Math.PI / 4
  group.add(keepRoof)
  return group
}

function barrel(x: number, y: number, z: number) {
  const b = cylinder(0.35, 0.38, 0.7, materials.wood, x, y, z, 10)
  return b
}

function cart() {
  const group = new THREE.Group()
  group.add(box(2.2, 0.7, 1.2, materials.wood, 0, 0.85, 0))
  // Wheels
  for (const wx of [-0.7, 0.7]) {
    for (const wz of [-0.7, 0.7]) {
      const wheel = cylinder(0.45, 0.45, 0.12, materials.timber, wx, 0.45, wz, 12)
      wheel.rotation.z = Math.PI / 2
      group.add(wheel)
    }
  }
  // Shafts
  group.add(box(1.6, 0.08, 0.08, materials.wood, 1.6, 0.7, 0.25))
  group.add(box(1.6, 0.08, 0.08, materials.wood, 1.6, 0.7, -0.25))
  return group
}

function horse() {
  const group = new THREE.Group()
  const brown = mat(0x6b4428, { rough: 0.85 })
  group.add(box(1.4, 0.7, 0.55, brown, 0, 0.95, 0)) // body
  group.add(box(0.45, 0.45, 0.4, brown, 0.85, 1.25, 0)) // neck-ish
  group.add(box(0.4, 0.35, 0.35, brown, 1.15, 1.35, 0)) // head
  for (const lx of [-0.45, 0.45]) {
    for (const lz of [-0.18, 0.18]) {
      group.add(box(0.14, 0.7, 0.14, brown, lx, 0.35, lz))
    }
  }
  return group
}

function tree(x: number, z: number, scale = 1) {
  const group = new THREE.Group()
  group.position.set(x, 0, z)
  group.scale.setScalar(scale)
  group.add(cylinder(0.25, 0.35, 2.2, materials.timber, 0, 1.1, 0, 6))
  const canopy = new THREE.Mesh(
    new THREE.SphereGeometry(1.6, 8, 6),
    mat(palette.moss, { rough: 1 }),
  )
  canopy.position.y = 3.0
  canopy.castShadow = true
  group.add(canopy)
  return group
}

function laundry(x: number, z: number) {
  const group = new THREE.Group()
  group.position.set(x, 0, z)
  group.add(box(0.06, 2.2, 0.06, materials.wood, -1.2, 1.1, 0))
  group.add(box(0.06, 2.2, 0.06, materials.wood, 1.2, 1.1, 0))
  group.add(box(2.5, 0.04, 0.04, materials.iron, 0, 2.0, 0))
  const cloth = mat(0xd8d0c0, { rough: 0.95 })
  const sheet = box(0.9, 1.0, 0.04, cloth, -0.4, 1.4, 0)
  sheet.rotation.x = 0.08
  group.add(sheet)
  const sheet2 = box(0.7, 0.8, 0.04, mat(0x8a6a4a, { rough: 0.95 }), 0.55, 1.5, 0)
  group.add(sheet2)
  return group
}

/**
 * Builds a compact medieval town matching the reference mood:
 * plaza + fountain, cobbled street, half-timber shops, stalls, church, hill castle.
 */
export function buildTown(scene: THREE.Scene): BuiltTown {
  const root = new THREE.Group()
  root.name = 'town'
  scene.add(root)

  // Ground / hills
  const ground = new THREE.Mesh(
    new THREE.CircleGeometry(80, 48),
    materials.grass,
  )
  ground.rotation.x = -Math.PI / 2
  ground.receiveShadow = true
  root.add(ground)

  // Cobblestone plaza + street
  const plaza = new THREE.Mesh(
    new THREE.CircleGeometry(10, 32),
    materials.cobble,
  )
  plaza.rotation.x = -Math.PI / 2
  plaza.position.y = 0.02
  plaza.receiveShadow = true
  root.add(plaza)

  const street = box(5.5, 0.04, 42, materials.cobble, 0, 0.025, -12)
  street.receiveShadow = true
  root.add(street)

  // Slight hill under castle
  const hill = new THREE.Mesh(
    new THREE.SphereGeometry(18, 24, 16, 0, Math.PI * 2, 0, Math.PI / 2),
    materials.grass,
  )
  hill.position.set(0, -2, -55)
  hill.scale.set(1.4, 0.55, 1)
  hill.receiveShadow = true
  root.add(hill)

  // Fountain
  const fountainGroup = fountain()
  fountainGroup.position.set(0, 0, 0)
  root.add(fountainGroup)

  // Bakery (left / west)
  const bakery = halfTimberHouse(5.5, 4.2, 5, { stoneBase: true })
  bakery.position.set(-8.5, 0, 3.5)
  bakery.rotation.y = Math.PI * 0.08
  root.add(bakery)

  const bakerySign = hangingSign('bread')
  bakerySign.position.set(-6.2, 3.2, 5.6)
  root.add(bakerySign)

  // Blacksmith (right / east)
  const smith = halfTimberHouse(5.5, 4.0, 5, { stoneBase: true })
  smith.position.set(8.5, 0, 3.2)
  smith.rotation.y = -Math.PI * 0.08
  root.add(smith)

  const smithSign = hangingSign('anvil')
  smithSign.position.set(6.2, 3.0, 5.4)
  smithSign.rotation.y = Math.PI
  root.add(smithSign)

  // Side houses
  const houseA = halfTimberHouse(4.5, 3.8, 4.2, { stoneBase: true })
  houseA.position.set(-9, 0, -8)
  houseA.rotation.y = Math.PI / 2 + 0.1
  root.add(houseA)

  const houseB = halfTimberHouse(4.2, 3.6, 4, { stoneBase: true })
  houseB.position.set(9.5, 0, -7)
  houseB.rotation.y = -Math.PI / 2 - 0.05
  root.add(houseB)

  const houseC = halfTimberHouse(4.8, 4.0, 4.5, { stoneBase: true })
  houseC.position.set(-7, 0, -16)
  root.add(houseC)

  // Stalls
  const stallBakery = marketStall(-5.5, 6.5, 0.15)
  root.add(stallBakery)
  const stallSmith = marketStall(5.5, 6.2, -0.1)
  root.add(stallSmith)
  const stallProduce = marketStall(-2.5, 8.5, 0.4)
  root.add(stallProduce)

  // Church
  const churchGroup = church()
  churchGroup.position.set(0, 0, -28)
  root.add(churchGroup)

  // Castle on hill
  const castleGroup = castle()
  castleGroup.position.set(2, 6.5, -58)
  castleGroup.scale.setScalar(0.85)
  root.add(castleGroup)

  // Props: barrels, laundry, trees
  root.add(barrel(-4.2, 0.35, 4.5))
  root.add(barrel(-3.5, 0.35, 4.8))
  const heavyBarrel = barrel(3.8, 0.35, 2.2)
  heavyBarrel.name = 'heavyBarrel'
  root.add(heavyBarrel)

  root.add(laundry(-11, -2))
  root.add(tree(-16, 8, 1.1))
  root.add(tree(15, 10, 0.9))
  root.add(tree(-14, -20, 1.2))
  root.add(tree(12, -22, 1.0))
  root.add(tree(-20, -40, 1.4))
  root.add(tree(18, -45, 1.3))

  // Cart + horse (static base; driver NPC animates along path)
  const cartGroup = new THREE.Group()
  cartGroup.name = 'cartRig'
  const cartMesh = cart()
  const horseMesh = horse()
  horseMesh.position.set(2.4, 0, 0)
  cartGroup.add(cartMesh, horseMesh)
  cartGroup.position.set(0, 0, -6)
  root.add(cartGroup)

  // Workshop smoke puffs (animated in main loop)
  const smokeMat = new THREE.MeshStandardMaterial({
    color: palette.smoke,
    transparent: true,
    opacity: 0.35,
    roughness: 1,
    depthWrite: false,
  })
  const smokePuffs: THREE.Mesh[] = []
  for (let i = 0; i < 4; i++) {
    const puff = new THREE.Mesh(new THREE.SphereGeometry(0.35 + i * 0.08, 8, 6), smokeMat.clone())
    puff.position.set(8.5 + 0.3, 5.2 + i * 0.6, 2.5)
    root.add(puff)
    smokePuffs.push(puff)
  }

  const anchors: TownAnchors = {
    fountain: new THREE.Vector3(0, 0, 0),
    bakery: new THREE.Vector3(-8.5, 0, 5.5),
    blacksmith: new THREE.Vector3(8.5, 0, 5.2),
    stalls: {
      bakery: new THREE.Vector3(-5.5, 0, 6.5),
      blacksmith: new THREE.Vector3(5.5, 0, 6.2),
      produce: new THREE.Vector3(-2.5, 0, 8.5),
    },
    church: new THREE.Vector3(0, 0, -22),
    castle: new THREE.Vector3(2, 6.5, -58),
    cartPath: [
      new THREE.Vector3(0, 0, 8),
      new THREE.Vector3(0, 0, -4),
      new THREE.Vector3(0, 0, -16),
      new THREE.Vector3(0, 0, -4),
    ],
    barrel: new THREE.Vector3(3.8, 0, 2.2),
    chickenArea: new THREE.Vector3(4.5, 0, 8.5),
    restSpots: [
      new THREE.Vector3(-3, 0, -3),
      new THREE.Vector3(3.5, 0, -2.5),
      new THREE.Vector3(-1.5, 0, 4),
    ],
    plaza: new THREE.Vector3(0, 0, 2),
  }

  return {
    root,
    anchors,
    smokePuffs,
    hangingSigns: [bakerySign, smithSign],
  }
}

export function findCartRig(root: THREE.Group): THREE.Object3D | null {
  return root.getObjectByName('cartRig') ?? null
}
