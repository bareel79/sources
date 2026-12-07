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

/** One dwelling per NPC. Door and bed are world-space points outside the house collider. */
export interface NpcHome {
  id: string
  door: THREE.Vector3
  bed: THREE.Vector3
  /** Yaw that lays the body along the facade when rotation.x is a right angle. */
  lieYaw: number
  setOpen: (amount: number) => void
}

export interface BuiltTown {
  root: THREE.Group
  anchors: TownAnchors
  homes: NpcHome[]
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
  const t = 0.15
  const upperH = h - baseH
  const y0 = baseH
  const xs = [-w / 2 + 0.1, -w / 3, -w / 6, 0, w / 6, w / 3, w / 2 - 0.1]
  for (const x of xs) {
    house.add(box(t, upperH, t, beam, x, y0 + upperH / 2, zFace))
  }
  // Dense horizontal rails
  for (const fy of [0.08, 0.28, 0.48, 0.68, 0.9]) {
    house.add(box(w - 0.04, t * 0.85, t, beam, 0, y0 + upperH * fy, zFace))
  }
  // Cross braces in each bay
  const bays = [-w / 3, 0, w / 3]
  for (const bx of bays) {
    const b1 = box(t * 0.75, upperH * 0.32, t * 0.75, beam, bx - 0.12, y0 + upperH * 0.28, zFace + 0.01)
    b1.rotation.z = 0.55
    house.add(b1)
    const b2 = box(t * 0.75, upperH * 0.32, t * 0.75, beam, bx + 0.12, y0 + upperH * 0.28, zFace + 0.01)
    b2.rotation.z = -0.55
    house.add(b2)
    const b3 = box(t * 0.7, upperH * 0.28, t * 0.7, beam, bx - 0.1, y0 + upperH * 0.72, zFace + 0.01)
    b3.rotation.z = -0.5
    house.add(b3)
    const b4 = box(t * 0.7, upperH * 0.28, t * 0.7, beam, bx + 0.1, y0 + upperH * 0.72, zFace + 0.01)
    b4.rotation.z = 0.5
    house.add(b4)
  }
}

function addTimberSide(house: THREE.Group, d: number, h: number, xFace: number, baseH: number) {
  const beam = materials.timber
  const t = 0.13
  const upperH = h - baseH
  for (const z of [-d / 2 + 0.1, -d / 4, 0, d / 4, d / 2 - 0.1]) {
    house.add(box(t, upperH, t, beam, xFace, baseH + upperH / 2, z))
  }
  for (const fy of [0.1, 0.48, 0.9]) {
    house.add(box(t, t, d - 0.04, beam, xFace, baseH + upperH * fy, 0))
  }
}

function addStoneCourses(group: THREE.Group, w: number, baseH: number, d: number) {
  // Extra protruding stone courses for readable masonry
  const courseH = 0.22
  const n = Math.max(3, Math.floor(baseH / courseH))
  for (let i = 0; i < n; i++) {
    const y = courseH * (i + 0.5)
    const inset = i % 2 === 0 ? 0.04 : 0.0
    // Leave the doorway clear so the front courses don't stripe across the opening.
    const gap = 0.64
    const seg = (w + 0.12 - inset) / 2 - gap
    const cx = gap + seg / 2
    group.add(box(seg, courseH * 0.85, 0.08, materials.stoneDark, cx, y, d / 2 + 0.06))
    group.add(box(seg, courseH * 0.85, 0.08, materials.stoneDark, -cx, y, d / 2 + 0.06))
    group.add(
      box(w + 0.12 - inset, courseH * 0.85, 0.08, materials.stonePlain, 0, y, -d / 2 - 0.06),
    )
  }
}

/** Wood floor, side walls, and a back wall in the doorway recess. */
function addInteriorRoom(group: THREE.Group, zFront: number, zBack: number) {
  const depth = zFront - zBack - 0.12
  const z = (zBack + zFront) / 2 - 0.02
  const wallMat = mat(0x6a5344, { rough: 0.95 })
  group.add(box(2.0, 0.08, depth, materials.wood, 0, 0.05, z))
  group.add(box(0.08, 1.55, depth, wallMat, 0.98, 0.82, z))
  group.add(box(0.08, 1.55, depth, wallMat, -0.98, 0.82, z))
  group.add(box(2.02, 1.55, 0.1, wallMat, 0, 0.82, zBack + 0.08))
  group.add(box(2.02, 0.08, depth, materials.woodPlain, 0, 1.58, z))
}

function halfTimberHouse(
  w: number,
  h: number,
  d: number,
  options: { stoneBase?: boolean } = {},
) {
  const group = new THREE.Group()
  const baseH = options.stoneBase ? Math.max(1.65, h * 0.38) : 0
  const upperH = h - baseH
  const jetty = 0.22
  const upperW = w + jetty * 2
  const upperD = d + jetty

  if (baseH > 0) {
    // Solid stone everywhere except a room behind the door, so a sleeper is indoors.
    const stoneW = w + 0.12
    const stoneD = d + 0.12
    const zB = -stoneD / 2
    const zF = stoneD / 2
    const zR = zF - 1.9
    const rearD = Math.max(0.4, zR - zB)
    group.add(box(stoneW, baseH, rearD, materials.stone, 0, baseH / 2, (zB + zR) / 2))
    const sideD = Math.max(0.3, zF - zR)
    const sideW = stoneW / 2 - 1.05
    const sideCx = 1.05 + sideW / 2
    const sideZ = (zR + zF) / 2
    group.add(box(sideW, baseH, sideD, materials.stone, sideCx, baseH / 2, sideZ))
    group.add(box(sideW, baseH, sideD, materials.stone, -sideCx, baseH / 2, sideZ))
    addInteriorRoom(group, zF, zR)
    addStoneCourses(group, w, baseH, d)
    group.add(box(w + 0.32, 0.18, d + 0.32, materials.stoneDark, 0, baseH + 0.02, 0))
    // Quoins
    for (const qx of [-w / 2, w / 2]) {
      for (const qz of [-d / 2, d / 2]) {
        group.add(box(0.22, baseH, 0.22, materials.stonePlain, qx, baseH / 2, qz))
      }
    }
    // Door arch stones
    group.add(box(1.3, 0.22, 0.14, materials.stonePlain, 0, baseH * 0.95, d / 2 + 0.1))
  }

  group.add(
    box(upperW, upperH, upperD, materials.plaster, 0, baseH + upperH / 2, jetty * 0.25),
  )
  // Jetty underside beams
  for (const jx of [-w / 3, 0, w / 3]) {
    group.add(box(0.12, 0.1, jetty + 0.15, materials.timber, jx, baseH - 0.02, d / 2 + jetty * 0.35))
  }

  addTimberFace(group, upperW, h, upperD / 2 + jetty * 0.25 + 0.02, baseH)
  addTimberFace(group, upperW, h, -upperD / 2 + jetty * 0.25 - 0.02, baseH)
  addTimberSide(group, upperD, h, upperW / 2 + 0.02, baseH)
  addTimberSide(group, upperD, h, -upperW / 2 - 0.02, baseH)

  // Layered slate roof (multiple overlapping slabs)
  const roofGroup = new THREE.Group()
  const overhang = 0.5
  for (let layer = 0; layer < 3; layer++) {
    const left = box(
      upperW * (0.58 - layer * 0.02),
      0.1,
      upperD + overhang * 2 - layer * 0.1,
      materials.roof,
      -upperW * 0.24,
      layer * 0.08,
      0,
    )
    left.rotation.z = 0.58
    const right = box(
      upperW * (0.58 - layer * 0.02),
      0.1,
      upperD + overhang * 2 - layer * 0.1,
      materials.roof,
      upperW * 0.24,
      layer * 0.08,
      0,
    )
    right.rotation.z = -0.58
    roofGroup.add(left, right)
  }
  roofGroup.add(box(0.2, 0.2, upperD + overhang * 2, materials.timber, 0, 0.7, 0))
  // Eave boards
  roofGroup.add(box(upperW + 0.3, 0.08, 0.1, materials.timber, 0, 0.05, upperD / 2 + overhang * 0.6))
  roofGroup.add(box(upperW + 0.3, 0.08, 0.1, materials.timber, 0, 0.05, -upperD / 2 - overhang * 0.6))
  roofGroup.position.y = h + 0.45
  group.add(roofGroup)

  for (const zSign of [1, -1]) {
    const gz = zSign * (upperD / 2 + jetty * 0.25) + (zSign > 0 ? 0.02 : -0.02)
    // Flat triangular gable (avoid ConeGeometry spikes)
    const gableShape = new THREE.Shape()
    const half = upperW * 0.48
    gableShape.moveTo(-half, 0)
    gableShape.lineTo(half, 0)
    gableShape.lineTo(0, 1.75)
    gableShape.lineTo(-half, 0)
    const gableGeo = new THREE.ExtrudeGeometry(gableShape, { depth: 0.14, bevelEnabled: false })
    const gable = new THREE.Mesh(gableGeo, materials.plaster)
    gable.position.set(0, h + 0.35, gz - zSign * 0.07)
    if (zSign < 0) gable.rotation.y = Math.PI
    gable.castShadow = true
    group.add(gable)
    group.add(box(0.12, 1.55, 0.12, materials.timber, -upperW * 0.22, h + 0.95, gz + zSign * 0.04))
    group.add(box(0.12, 1.55, 0.12, materials.timber, upperW * 0.22, h + 0.95, gz + zSign * 0.04))
    group.add(box(0.12, 1.15, 0.12, materials.timber, 0, h + 1.15, gz + zSign * 0.04))
    // Rake boards along gable edges
    const rakeL = box(0.1, 1.85, 0.1, materials.timber, -upperW * 0.22, h + 1.05, gz + zSign * 0.06)
    rakeL.rotation.z = 0.65
    group.add(rakeL)
    const rakeR = box(0.1, 1.85, 0.1, materials.timber, upperW * 0.22, h + 1.05, gz + zSign * 0.06)
    rakeR.rotation.z = -0.65
    group.add(rakeR)
  }

  // Chimney with pots
  group.add(box(0.55, 1.55, 0.55, materials.stoneDark, upperW * 0.28, h + 1.25, -upperD * 0.1))
  group.add(box(0.7, 0.14, 0.7, materials.stonePlain, upperW * 0.28, h + 2.0, -upperD * 0.1))
  group.add(cylinder(0.08, 0.1, 0.25, materials.stoneDark, upperW * 0.28 - 0.12, h + 2.2, -upperD * 0.1, 8))
  group.add(cylinder(0.08, 0.1, 0.25, materials.stoneDark, upperW * 0.28 + 0.12, h + 2.2, -upperD * 0.1, 8))

  // Door frame stays put; the leaf swings on a hinge so entering is visible.
  const doorZ = d / 2 + 0.06
  group.add(box(1.0, 0.14, 0.12, materials.timber, 0, 1.68, doorZ))
  group.add(box(0.14, 1.7, 0.12, materials.timber, -0.5, 0.85, doorZ))
  group.add(box(0.14, 1.7, 0.12, materials.timber, 0.5, 0.85, doorZ))
  const hingeX = -0.46
  const doorPivot = new THREE.Group()
  doorPivot.name = 'door-pivot'
  doorPivot.position.set(hingeX, 0, doorZ + 0.02)
  doorPivot.add(box(0.82, 1.55, 0.08, materials.wood, -hingeX, 0.8, 0))
  for (const dy of [0.4, 0.8, 1.2]) {
    doorPivot.add(box(0.74, 0.04, 0.02, materials.iron, -hingeX, dy, 0.05))
  }
  doorPivot.add(box(0.06, 0.06, 0.04, materials.iron, 0.28 - hingeX, 0.85, 0.06))
  group.add(doorPivot)

  const bed = new THREE.Group()
  bed.name = 'home-bed'
  bed.visible = false
  // Fully behind the door plane (street is +Z), on the interior floor.
  bed.position.set(0, 0, d / 2 - 1.05)
  bed.add(box(1.9, 0.16, 0.78, materials.wood, 0, 0.24, 0))
  bed.add(box(1.75, 0.08, 0.66, mat(palette.tunicCream, { rough: 0.95 }), 0, 0.36, 0))
  bed.add(box(0.4, 0.08, 0.26, mat(palette.kerchief, { rough: 0.9 }), -0.48, 0.44, 0.05))
  group.add(bed)

  const lamp = new THREE.PointLight(0xffb060, 0, 7, 2)
  lamp.position.set(0.35, 1.25, d / 2 - 0.35)
  lamp.visible = false
  group.add(lamp)
  group.userData.doorPivot = doorPivot
  group.userData.bed = bed
  group.userData.lamp = lamp

  // Ground-floor window in stone
  if (baseH > 1.2) {
    group.add(box(0.55, 0.55, 0.1, materials.timber, -w * 0.28, baseH * 0.55, doorZ))
    group.add(box(0.38, 0.38, 0.06, materials.glass, -w * 0.28, baseH * 0.55, doorZ + 0.04))
  }

  // Upper windows with leaded panes + open shutters
  for (const wx of [-upperW * 0.3, 0, upperW * 0.3]) {
    if (Math.abs(wx) < 0.15) continue
    const wy = baseH + upperH * 0.55
    const wz = upperD / 2 + jetty * 0.25 + 0.04
    group.add(box(0.72, 0.78, 0.1, materials.timber, wx, wy, wz))
    group.add(box(0.5, 0.54, 0.06, materials.glass, wx, wy, wz + 0.04))
    group.add(box(0.03, 0.54, 0.04, materials.timber, wx, wy, wz + 0.07))
    group.add(box(0.5, 0.03, 0.04, materials.timber, wx, wy, wz + 0.07))
    group.add(box(0.5, 0.02, 0.03, materials.timber, wx, wy + 0.14, wz + 0.07))
    group.add(box(0.5, 0.02, 0.03, materials.timber, wx, wy - 0.14, wz + 0.07))
    group.add(box(0.02, 0.54, 0.03, materials.timber, wx - 0.13, wy, wz + 0.07))
    group.add(box(0.02, 0.54, 0.03, materials.timber, wx + 0.13, wy, wz + 0.07))
    const sL = box(0.24, 0.58, 0.05, materials.shutter, wx - 0.42, wy, wz + 0.05)
    sL.rotation.y = 0.55
    group.add(sL)
    const sR = box(0.24, 0.58, 0.05, materials.shutter, wx + 0.42, wy, wz + 0.05)
    sR.rotation.y = -0.55
    group.add(sR)
    group.add(box(0.55, 0.1, 0.18, materials.wood, wx, wy - 0.4, wz + 0.12))
    group.add(box(0.1, 0.09, 0.08, mat(palette.moss, { rough: 1 }), wx - 0.14, wy - 0.32, wz + 0.14))
    group.add(box(0.09, 0.08, 0.08, mat(palette.tunicRust, { rough: 0.9 }), wx + 0.02, wy - 0.32, wz + 0.14))
    group.add(box(0.08, 0.07, 0.07, mat(palette.tunicOlive, { rough: 0.95 }), wx + 0.16, wy - 0.31, wz + 0.14))
  }

  // Eave tile lips (visible overlapping courses)
  const eaveZ = upperD / 2 + overhang * 0.55
  for (let row = 0; row < 3; row++) {
    const y = h + 0.35 - row * 0.07
    const z = eaveZ + row * 0.05
    for (let i = 0; i < 10; i++) {
      const tx = -upperW * 0.45 + i * (upperW * 0.1)
      group.add(box(0.22, 0.04, 0.14, materials.roof, tx, y, z))
    }
  }

  // Wall lantern beside door
  group.add(box(0.06, 0.35, 0.06, materials.iron, 0.72, 1.55, doorZ + 0.02))
  group.add(box(0.18, 0.22, 0.18, materials.iron, 0.72, 1.72, doorZ + 0.08))
  group.add(box(0.12, 0.14, 0.12, mat(0xffd080, { emissive: 0xffa040, emissiveIntensity: 0.55, rough: 0.4 }), 0.72, 1.72, doorZ + 0.08))

  // Drainpipe
  group.add(cylinder(0.04, 0.04, h + 0.4, materials.iron, -w * 0.48, (h + 0.4) / 2, d / 2 + 0.08, 6))
  group.add(box(0.08, 0.06, 0.35, materials.iron, -w * 0.48, h + 0.35, d / 2 + 0.2))

  // Door hinges + threshold stone
  group.add(box(0.08, 0.12, 0.04, materials.iron, -0.42, 1.2, doorZ + 0.08))
  group.add(box(0.08, 0.12, 0.04, materials.iron, -0.42, 0.55, doorZ + 0.08))
  group.add(box(1.1, 0.1, 0.35, materials.stonePlain, 0, 0.05, doorZ + 0.18))

  // Ivy / moss clumps on corners
  const ivy = mat(palette.moss, { rough: 1 })
  for (const [ix, iz] of [
    [-w * 0.48, d * 0.45],
    [w * 0.45, d * 0.4],
    [-w * 0.4, -d * 0.42],
  ] as const) {
    for (let k = 0; k < 5; k++) {
      const clump = new THREE.Mesh(new THREE.SphereGeometry(0.14 + (k % 3) * 0.03, 6, 5), ivy)
      clump.position.set(ix + (k % 2) * 0.08, 0.5 + k * 0.35, iz)
      clump.scale.set(1.1, 0.85, 0.7)
      group.add(clump)
    }
  }

  // Corner corbels under jetty
  for (const cx of [-w * 0.4, w * 0.4]) {
    for (const cz of [-d * 0.35, d * 0.35]) {
      group.add(box(0.18, 0.22, 0.18, materials.timber, cx, baseH + 0.05, cz))
    }
  }

  return group
}

function hangingSign(kind: 'bread' | 'anvil') {
  const group = new THREE.Group()
  // Wrought bracket with scroll
  group.add(box(0.08, 0.08, 1.45, materials.iron, 0, 0, 0.6))
  group.add(box(0.08, 0.5, 0.08, materials.iron, 0, -0.18, 1.25))
  group.add(cylinder(0.06, 0.06, 0.08, materials.iron, 0, 0, 0.05, 8))
  // Chain links
  group.add(cylinder(0.03, 0.03, 0.2, materials.iron, -0.15, -0.25, 1.25, 6))
  group.add(cylinder(0.03, 0.03, 0.2, materials.iron, 0.15, -0.25, 1.25, 6))
  // Board with frame
  group.add(box(1.05, 0.78, 0.1, materials.wood, 0, -0.55, 1.25))
  group.add(box(1.12, 0.08, 0.12, materials.timber, 0, -0.18, 1.25))
  group.add(box(1.12, 0.08, 0.12, materials.timber, 0, -0.92, 1.25))
  group.add(box(0.08, 0.78, 0.12, materials.timber, -0.52, -0.55, 1.25))
  group.add(box(0.08, 0.78, 0.12, materials.timber, 0.52, -0.55, 1.25))

  if (kind === 'bread') {
    const loaf = cylinder(0.15, 0.17, 0.45, materials.bread, 0, -0.52, 1.34, 10)
    loaf.rotation.z = Math.PI / 2
    group.add(loaf)
    const crust = cylinder(0.1, 0.11, 0.22, mat(0xa87840, { rough: 0.9 }), 0, -0.52, 1.36, 8)
    crust.rotation.z = Math.PI / 2
    group.add(crust)
    // Score marks
    group.add(box(0.02, 0.08, 0.02, mat(0x8a6030, { rough: 0.9 }), -0.08, -0.52, 1.42))
    group.add(box(0.02, 0.08, 0.02, mat(0x8a6030, { rough: 0.9 }), 0.08, -0.52, 1.42))
  } else {
    group.add(box(0.48, 0.14, 0.24, materials.iron, 0, -0.45, 1.34))
    group.add(box(0.14, 0.36, 0.14, materials.iron, 0, -0.65, 1.34))
    group.add(box(0.32, 0.08, 0.18, materials.iron, 0, -0.8, 1.34))
    group.add(box(0.08, 0.2, 0.08, materials.woodPlain, 0.22, -0.55, 1.34))
  }
  return group
}

function marketStall(x: number, z: number, yaw = 0) {
  const group = new THREE.Group()
  group.position.set(x, 0, z)
  group.rotation.y = yaw

  group.add(box(2.8, 0.14, 1.45, materials.wood, 0, 0.92, 0))
  group.add(box(2.65, 0.6, 1.3, materials.woodPlain, 0, 0.55, 0))
  // Plank lines on counter
  for (const px of [-0.8, -0.25, 0.25, 0.8]) {
    group.add(box(0.03, 0.02, 1.35, materials.timber, px, 1.0, 0))
  }
  for (const lx of [-1.25, 1.25]) {
    for (const lz of [-0.55, 0.55]) {
      group.add(box(0.12, 0.95, 0.12, materials.timber, lx, 0.48, lz))
    }
  }
  // Cross braces under counter
  group.add(box(2.4, 0.06, 0.06, materials.timber, 0, 0.35, 0))

  // Canvas awning with seams + ties
  group.add(box(0.1, 1.65, 0.1, materials.timber, -1.3, 1.72, -0.55))
  group.add(box(0.1, 1.65, 0.1, materials.timber, 1.3, 1.72, -0.55))
  group.add(box(0.1, 1.2, 0.1, materials.timber, -1.3, 1.5, 0.55))
  group.add(box(0.1, 1.2, 0.1, materials.timber, 1.3, 1.5, 0.55))
  group.add(box(2.75, 0.08, 0.08, materials.timber, 0, 2.48, -0.55))
  const awning = box(3.0, 0.05, 1.95, materials.awning, 0, 2.32, 0.05)
  awning.rotation.x = -0.28
  group.add(awning)
  // Seam strips
  for (const sx of [-0.75, 0, 0.75]) {
    const seam = box(0.04, 0.02, 1.8, materials.awningShade, sx, 2.34, 0.05)
    seam.rotation.x = -0.28
    group.add(seam)
  }
  group.add(box(3.0, 0.45, 0.04, materials.awningShade, 0, 1.92, 0.85))
  // Rope ties
  group.add(cylinder(0.02, 0.02, 0.35, materials.woodPlain, -1.3, 2.1, 0.6, 5))
  group.add(cylinder(0.02, 0.02, 0.35, materials.woodPlain, 1.3, 2.1, 0.6, 5))

  // Dense goods: baskets, loaves, veg piles, crates
  const goods = [palette.bread, palette.tunicOlive, palette.tunicRust, 0xd4b060, 0x8a6a3a]
  for (let i = 0; i < 5; i++) {
    const bx = -1.15 + i * 0.55
    group.add(cylinder(0.18, 0.15, 0.2, materials.woodPlain, bx, 1.1, 0.15, 8))
    group.add(cylinder(0.14, 0.12, 0.1, mat(goods[i], { rough: 0.9 }), bx, 1.22, 0.15, 8))
  }
  // Crate of produce
  group.add(box(0.45, 0.28, 0.35, materials.wood, -0.9, 1.15, -0.25))
  group.add(box(0.12, 0.1, 0.12, mat(palette.tunicRust, { rough: 0.9 }), -0.95, 1.32, -0.25))
  group.add(box(0.1, 0.1, 0.1, mat(palette.tunicOlive, { rough: 0.9 }), -0.82, 1.32, -0.2))
  // Bread board
  group.add(box(0.55, 0.05, 0.3, materials.woodPlain, 0.7, 1.05, -0.2))
  for (let i = 0; i < 3; i++) {
    const loaf = cylinder(0.07, 0.08, 0.2, materials.bread, 0.55 + i * 0.12, 1.14, -0.2, 8)
    loaf.rotation.z = Math.PI / 2
    group.add(loaf)
  }

  return group
}

function fountain() {
  const group = new THREE.Group()
  group.add(cylinder(2.65, 2.8, 0.22, materials.stone, 0, 0.11, 0, 24))
  group.add(cylinder(2.4, 2.5, 0.35, materials.stoneDark, 0, 0.35, 0, 24))
  group.add(cylinder(2.15, 2.2, 0.2, materials.stonePlain, 0, 0.58, 0, 24))
  group.add(cylinder(1.95, 2.0, 0.18, materials.stone, 0, 0.72, 0, 20))
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2
    group.add(
      box(0.32, 0.14, 0.26, materials.stonePlain, Math.cos(a) * 2.35, 0.78, Math.sin(a) * 2.35),
    )
    // Moss on rim
    if (i % 3 === 0) {
      group.add(
        box(0.12, 0.06, 0.1, materials.ivy, Math.cos(a) * 2.2, 0.86, Math.sin(a) * 2.2),
      )
    }
  }
  group.add(cylinder(1.75, 1.75, 0.14, materials.water, 0, 0.82, 0, 28))
  group.add(cylinder(0.35, 0.4, 1.4, materials.stone, 0, 1.4, 0, 14))
  for (const y of [1.0, 1.35, 1.7]) {
    group.add(cylinder(0.42, 0.42, 0.08, materials.stoneDark, 0, y, 0, 12))
  }
  // Carved fluting rings
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2
    group.add(
      box(0.06, 0.9, 0.06, materials.stoneDark, Math.cos(a) * 0.38, 1.35, Math.sin(a) * 0.38),
    )
  }
  group.add(cylinder(0.8, 0.85, 0.16, materials.stoneDark, 0, 1.6, 0, 16))
  group.add(cylinder(0.58, 0.58, 0.08, materials.water, 0, 1.7, 0, 16))
  group.add(cylinder(0.22, 0.26, 0.75, materials.stonePlain, 0, 2.1, 0, 10))
  group.add(cylinder(0.45, 0.48, 0.12, materials.stoneDark, 0, 2.48, 0, 12))
  group.add(cylinder(0.3, 0.3, 0.06, materials.water, 0, 2.56, 0, 12))
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2
    const sx = Math.cos(a) * 0.35
    const sz = Math.sin(a) * 0.35
    group.add(box(0.08, 0.08, 0.28, materials.stonePlain, sx, 1.55, sz))
    group.add(cylinder(0.03, 0.03, 0.2, materials.iron, sx * 1.4, 1.45, sz * 1.4, 5))
  }
  return group
}

function church() {
  const group = new THREE.Group()
  group.add(box(6.5, 5.2, 11, materials.stone, 0, 2.6, 0))
  // String course + base plinth
  group.add(box(6.8, 0.2, 11.3, materials.stoneDark, 0, 0.15, 0))
  group.add(box(6.7, 0.15, 11.2, materials.stonePlain, 0, 3.4, 0))
  for (const x of [-3.5, 3.5]) {
    group.add(box(0.7, 4.2, 1.2, materials.stoneDark, x, 2.1, 3.5))
    group.add(box(0.7, 4.2, 1.2, materials.stoneDark, x, 2.1, -3.5))
    group.add(box(0.9, 0.35, 1.4, materials.stonePlain, x, 4.3, 3.5))
  }
  const roofL = box(4.2, 0.22, 11.4, materials.roof, -1.7, 5.85, 0)
  roofL.rotation.z = 0.48
  const roofR = box(4.2, 0.22, 11.4, materials.roof, 1.7, 5.85, 0)
  roofR.rotation.z = -0.48
  group.add(roofL, roofR)
  // Ridge crest
  group.add(box(0.18, 0.25, 11.2, materials.timber, 0, 6.55, 0))
  group.add(box(2.6, 8.5, 2.6, materials.stoneDark, 0, 4.25, -4.5))
  group.add(box(2.9, 0.35, 2.9, materials.stone, 0, 8.5, -4.5))
  // Bell openings
  for (const ox of [-0.55, 0.55]) {
    group.add(box(0.45, 0.9, 0.15, materials.glass, ox, 7.2, -3.15))
    group.add(box(0.55, 1.05, 0.12, materials.timber, ox, 7.2, -3.12))
  }
  const spire = new THREE.Mesh(new THREE.ConeGeometry(1.7, 3.6, 4), materials.roof)
  spire.position.set(0, 10.4, -4.5)
  spire.rotation.y = Math.PI / 4
  spire.castShadow = true
  group.add(spire)
  group.add(box(0.08, 0.9, 0.08, materials.iron, 0, 12.4, -4.5))
  // Portal with nested arches
  group.add(box(2.4, 0.2, 0.25, materials.stonePlain, 0, 2.7, 5.55))
  group.add(box(2.1, 0.18, 0.22, materials.timber, 0, 2.58, 5.58))
  group.add(box(1.8, 0.25, 0.2, materials.timber, 0, 2.45, 5.6))
  group.add(box(1.6, 2.5, 0.15, materials.wood, 0, 1.25, 5.62))
  for (const dy of [0.6, 1.2, 1.8]) {
    group.add(box(1.5, 0.04, 0.03, materials.iron, 0, dy, 5.72))
  }
  group.add(box(0.08, 0.08, 0.05, materials.iron, 0.35, 1.25, 5.74))
  // Lancet windows with mullions
  for (const wx of [-2.1, 2.1]) {
    group.add(box(1.25, 2.2, 0.12, materials.timber, wx, 3.3, 5.52))
    group.add(box(1.0, 1.9, 0.08, materials.glass, wx, 3.3, 5.56))
    group.add(box(0.04, 1.9, 0.04, materials.timber, wx, 3.3, 5.6))
    group.add(box(1.0, 0.04, 0.04, materials.timber, wx, 3.3, 5.6))
    group.add(box(1.0, 0.04, 0.04, materials.timber, wx, 3.7, 5.6))
    group.add(box(1.0, 0.04, 0.04, materials.timber, wx, 2.9, 5.6))
  }
  // Side aisle windows
  for (const z of [-2, 0, 2]) {
    group.add(box(0.12, 1.6, 0.9, materials.timber, 3.3, 3.0, z))
    group.add(box(0.08, 1.35, 0.7, materials.glass, 3.34, 3.0, z))
  }
  return group
}

function castle() {
  const group = new THREE.Group()
  group.add(box(11, 6.5, 9, materials.stoneDark, 0, 3.25, 0))
  group.add(box(11.4, 0.35, 9.4, materials.stonePlain, 0, 0.2, 0))
  for (let i = -5; i <= 5; i += 2) {
    group.add(box(1.2, 0.9, 0.7, materials.stone, i, 7.0, 4.6))
    group.add(box(1.2, 0.9, 0.7, materials.stone, i, 7.0, -4.6))
    group.add(box(0.35, 0.55, 0.55, materials.stoneDark, i, 7.55, 4.6))
  }
  for (let i = -3.5; i <= 3.5; i += 2) {
    group.add(box(0.7, 0.9, 1.2, materials.stone, 5.6, 7.0, i))
    group.add(box(0.7, 0.9, 1.2, materials.stone, -5.6, 7.0, i))
  }
  const towers: [number, number][] = [
    [-5.5, -4.5],
    [5.5, -4.5],
    [-5.5, 4.5],
    [5.5, 4.5],
  ]
  for (const [tx, tz] of towers) {
    group.add(cylinder(1.55, 1.65, 9.5, materials.stone, tx, 4.75, tz, 12))
    for (const y of [2.5, 5.0, 7.5]) {
      group.add(cylinder(1.72, 1.72, 0.18, materials.stoneDark, tx, y, tz, 12))
    }
    // Arrow slits
    group.add(box(0.18, 0.7, 0.12, materials.iron, tx + (tx > 0 ? 1.55 : -1.55), 4.2, tz))
    group.add(box(0.12, 0.7, 0.18, materials.iron, tx, 5.8, tz + (tz > 0 ? 1.55 : -1.55)))
    const cone = new THREE.Mesh(new THREE.ConeGeometry(1.9, 2.4, 8), materials.roof)
    cone.position.set(tx, 10.6, tz)
    cone.castShadow = true
    group.add(cone)
  }
  group.add(box(4.2, 8.5, 4.2, materials.stone, 0, 7.5, 0))
  for (let i = -1.5; i <= 1.5; i += 1.5) {
    group.add(box(0.9, 0.7, 0.5, materials.stoneDark, i, 12.0, 2.15))
  }
  const keepRoof = new THREE.Mesh(new THREE.ConeGeometry(3.4, 2.8, 4), materials.roof)
  keepRoof.position.set(0, 12.8, 0)
  keepRoof.rotation.y = Math.PI / 4
  group.add(keepRoof)
  // Gate
  group.add(box(2.8, 3.4, 0.4, materials.timber, 0, 1.7, 4.7))
  group.add(box(2.4, 2.9, 0.2, materials.wood, 0, 1.55, 4.85))
  for (const gx of [-0.7, 0.7]) {
    group.add(box(0.08, 2.8, 0.08, materials.iron, gx, 1.55, 4.98))
  }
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
  group.add(box(0.1, 2.4, 0.1, materials.timber, -1.3, 1.2, 0))
  group.add(box(0.1, 2.4, 0.1, materials.timber, 1.3, 1.2, 0))
  group.add(box(2.7, 0.05, 0.05, materials.iron, 0, 2.15, 0))
  const sheet = box(0.95, 1.1, 0.04, mat(0xe8e0d4, { rough: 0.95 }), -0.55, 1.5, 0)
  sheet.rotation.x = 0.1
  group.add(sheet)
  const sheet2 = box(0.7, 0.9, 0.04, mat(0x8a6a4a, { rough: 0.95 }), 0.35, 1.55, 0)
  sheet2.rotation.x = -0.06
  group.add(sheet2)
  group.add(box(0.55, 0.7, 0.04, mat(palette.tunicGreen, { rough: 0.95 }), 0.95, 1.6, 0))
  group.add(box(0.04, 0.08, 0.04, materials.woodPlain, -0.5, 2.1, 0))
  group.add(box(0.04, 0.08, 0.04, materials.woodPlain, 0.4, 2.1, 0))
  return group
}

function bench(x: number, z: number, yaw = 0) {
  const g = new THREE.Group()
  g.position.set(x, 0, z)
  g.rotation.y = yaw
  g.add(box(1.35, 0.1, 0.42, materials.wood, 0, 0.48, 0))
  for (const sx of [-0.55, 0.55]) {
    for (const sz of [-0.14, 0.14]) {
      g.add(box(0.1, 0.48, 0.1, materials.timber, sx, 0.24, sz))
    }
  }
  return g
}

function cobblePad(x: number, z: number, radius: number) {
  const pad = new THREE.Mesh(new THREE.CircleGeometry(radius, 20), materials.cobble)
  pad.rotation.x = -Math.PI / 2
  pad.position.set(x, 0.02, z)
  pad.receiveShadow = true
  return pad
}

function toWorld(x: number, z: number, yaw: number, lx: number, lz: number) {
  const c = Math.cos(yaw)
  const s = Math.sin(yaw)
  return new THREE.Vector3(x + lx * c + lz * s, 0, z - lx * s + lz * c)
}

/** Step along the door normal until a person-sized point is outside every solid. */
function stepFree(
  collision: CollisionWorld,
  x: number,
  z: number,
  dirX: number,
  dirZ: number,
  radius: number,
) {
  let px = x
  let pz = z
  for (let i = 0; i < 12; i++) {
    if (!collision.isBlocked(px, pz, radius)) return { x: px, z: pz }
    px += dirX * 0.3
    pz += dirZ * 0.3
  }
  return collision.resolve(px, pz, radius)
}

function crateStack(x: number, z: number) {
  const g = new THREE.Group()
  g.position.set(x, 0, z)
  g.add(box(0.55, 0.35, 0.45, materials.wood, 0, 0.18, 0))
  g.add(box(0.45, 0.3, 0.4, materials.woodPlain, 0.05, 0.48, 0.02))
  g.add(box(0.35, 0.25, 0.3, materials.timber, -0.05, 0.72, -0.02))
  return g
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
    // Cottages off the plaza so every townsfolk, including the children, has a door.
    { w: 4.2, h: 3.6, d: 4.0, x: -16.2, z: -1.2, yaw: Math.PI / 2, label: 'houseD' },
    { w: 4.2, h: 3.6, d: 4.0, x: 16.2, z: -0.8, yaw: -Math.PI / 2, label: 'houseE' },
    { w: 4.1, h: 3.5, d: 3.9, x: -15.2, z: -13.5, yaw: 0.4, label: 'houseF' },
    { w: 4.1, h: 3.5, d: 3.9, x: 15.4, z: -14.2, yaw: -0.3, label: 'houseG' },
  ]

  const houseMeshes = new Map<string, THREE.Group>()
  for (const h of houses) {
    const mesh = halfTimberHouse(h.w, h.h, h.d, { stoneBase: true })
    mesh.name = `house-${h.label}`
    mesh.userData.houseSpec = { w: h.w, h: h.h, d: h.d, label: h.label }
    mesh.position.set(h.x, 0, h.z)
    mesh.rotation.y = h.yaw
    root.add(mesh)
    houseMeshes.set(h.label, mesh)
    collision.addOrientedBox(h.x, h.z, h.w / 2 + 0.15, h.d / 2 + 0.15, h.yaw, h.label)
  }

  const bakerySign = hangingSign('bread')
  bakerySign.position.set(-5.9, 3.35, 5.85)
  root.add(bakerySign)

  const smithSign = hangingSign('anvil')
  smithSign.position.set(5.9, 3.15, 5.65)
  smithSign.rotation.y = Math.PI
  root.add(smithSign)

  // Stalls spread onto the plaza wings so the street and fountain stay readable.
  // Wing stalls sit outside the cart loop; produce stays on the cobble, off the centerline.
  const plazaFocus = new THREE.Vector3(0, 0, 1.2)
  const stallSpecs: { x: number; z: number; id: StallId }[] = [
    { x: -10.0, z: 11.4, id: 'bakery' },
    { x: 10.0, z: 11.2, id: 'blacksmith' },
    { x: -3.6, z: 7.5, id: 'produce' },
  ]
  const stallAnchors: Record<StallId, THREE.Vector3> = {
    bakery: new THREE.Vector3(),
    blacksmith: new THREE.Vector3(),
    produce: new THREE.Vector3(),
  }
  for (const s of stallSpecs) {
    const yaw = Math.atan2(plazaFocus.x - s.x, plazaFocus.z - s.z)
    if (s.id !== 'produce') root.add(cobblePad(s.x, s.z, 2.6))
    root.add(marketStall(s.x, s.z, yaw))
    collision.addOrientedBox(s.x, s.z, 1.4, 0.85, yaw, `stall-${s.id}`)
    stallAnchors[s.id].set(s.x + Math.sin(yaw) * 2.05, 0, s.z + Math.cos(yaw) * 2.05)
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
  root.add(crateStack(-6.8, 5.2))
  root.add(crateStack(6.5, 4.8))
  root.add(crateStack(-4.8, -2.5))
  // Baskets by doorsteps
  root.add(cylinder(0.25, 0.2, 0.3, materials.woodPlain, -5.8, 0.2, 5.2, 8))
  root.add(cylinder(0.22, 0.18, 0.28, materials.wood, 5.9, 0.18, 5.0, 8))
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
    stalls: stallAnchors,
    church: new THREE.Vector3(0, 0, -21),
    castle: new THREE.Vector3(2, 6.5, -58),
    cartPath,
    barrel: new THREE.Vector3(3.8, 0, 3.4),
    chickenArea: new THREE.Vector3(3.8, 0, 9.2),
    restSpots: [
      new THREE.Vector3(-3.2, 0, -3.2),
      new THREE.Vector3(3.6, 0, -2.8),
      new THREE.Vector3(-1.6, 0, 4.2),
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

  for (const spot of anchors.restSpots) {
    root.add(bench(spot.x, spot.z, Math.atan2(-spot.x, -spot.z)))
  }

  const homes: NpcHome[] = houses.map((h) => {
    const mesh = houseMeshes.get(h.label)!
    const doorZ = h.d / 2 + 0.06
    const outX = Math.sin(h.yaw)
    const outZ = Math.cos(h.yaw)
    const lieYaw = h.yaw + Math.PI / 2
    const lieX = Math.sin(lieYaw)
    const lieZ = Math.cos(lieYaw)
    const approach = toWorld(h.x, h.z, h.yaw, 0, doorZ + 1.25)
    // Bed center matches the mesh: inside the room, not on the cobbles.
    const bedCenter = toWorld(h.x, h.z, h.yaw, 0, h.d / 2 - 1.05)
    const door = stepFree(collision, approach.x, approach.z, outX, outZ, 0.42)
    const feet = {
      x: bedCenter.x - lieX * 0.72,
      z: bedCenter.z - lieZ * 0.72,
    }
    const pivot = mesh.userData.doorPivot as THREE.Group
    const bedMesh = mesh.userData.bed as THREE.Object3D
    const lamp = mesh.userData.lamp as THREE.PointLight
    return {
      id: h.label,
      door: new THREE.Vector3(door.x, 0, door.z),
      bed: new THREE.Vector3(feet.x, 0, feet.z),
      lieYaw,
      setOpen(amount: number) {
        const k = THREE.MathUtils.clamp(amount, 0, 1)
        // Swing outward so the leaf stays clear of the bed and the opening reads from the street.
        pivot.rotation.y = -k * 1.15
        bedMesh.visible = k > 0.12
        lamp.visible = k > 0.05
        lamp.intensity = k * 1.6
      },
    }
  })

  return {
    root,
    anchors,
    homes,
    smokePuffs,
    hangingSigns: [bakerySign, smithSign],
    collision,
    cartCollider,
  }
}

export function findCartRig(root: THREE.Group): THREE.Object3D | null {
  return root.getObjectByName('cartRig') ?? null
}

/** Main-street house labels that get Hunyuan wall + gable volumes. */
export const HUNYUAN_HOUSE_LABELS = ['bakery', 'smith', 'houseC'] as const

/**
 * Attach Hunyuan half-timber wall + gable volumes onto named houses.
 * Colliders stay on the existing oriented boxes — visuals only.
 */
export function applyHunyuanFacades(
  root: THREE.Group,
  makeWall: (height: number, width: number) => THREE.Group,
  makeGable: (width: number, depth: number) => THREE.Group,
) {
  for (const label of HUNYUAN_HOUSE_LABELS) {
    const house = root.getObjectByName(`house-${label}`) as THREE.Group | undefined
    if (!house) continue
    const spec = house.userData.houseSpec as { w: number; h: number; d: number } | undefined
    if (!spec) continue

    // Upper facade only. The ground floor stays open so the doorway and the bed inside it read.
    const sill = 1.72
    const wall = makeWall(Math.max(1.15, spec.h - sill), spec.w * 0.96)
    wall.updateMatrixWorld(true)
    const wallSize = new THREE.Box3().setFromObject(wall).getSize(new THREE.Vector3())
    // Street front is local +Z — sit the thick wall on the facade
    wall.position.z += spec.d / 2 - wallSize.z * 0.4 + 0.2
    wall.position.y += sill
    house.add(wall)

    // Gable X matches wall X (v2 integration), then park on top of the wall
    const gable = makeGable(wallSize.x, wallSize.z)
    gable.updateMatrixWorld(true)
    const gableSize = new THREE.Box3().setFromObject(gable).getSize(new THREE.Vector3())
    gable.position.z += wall.position.z
    gable.position.y += wallSize.y - gableSize.y * 0.05 + sill
    house.add(gable)
  }
}
