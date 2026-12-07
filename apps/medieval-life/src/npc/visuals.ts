import * as THREE from 'three'
import { cloth, mat, materials, palette } from '../world/materials'

export type Occupation =
  | 'baker'
  | 'blacksmith'
  | 'merchant'
  | 'cart_driver'
  | 'townsfolk'

export type NpcStyle = 'feminine' | 'masculine' | 'girl' | 'boy'

export function isFeminine(style: NpcStyle) {
  return style === 'feminine' || style === 'girl'
}

const LOOK: Record<Occupation, { tunic: number; hose: number }> = {
  baker: { tunic: palette.tunicCream, hose: palette.hose },
  blacksmith: { tunic: 0x3a3836, hose: 0x2e2a26 },
  merchant: { tunic: palette.tunicGreen, hose: palette.hose },
  cart_driver: { tunic: palette.tunicBrown, hose: palette.hose },
  townsfolk: { tunic: palette.tunicTan, hose: palette.hose },
}

const FEM = [palette.tunicTan, palette.skirtBrown, palette.skirtGreen, palette.tunicRust]
const MASC = [palette.tunicBrown, palette.tunicGreen, palette.tunicOlive, palette.tunicTan]

function sh(m: THREE.Mesh) {
  m.castShadow = true
  m.receiveShadow = true
  return m
}

function box(
  w: number,
  h: number,
  d: number,
  material: THREE.Material,
  x: number,
  y: number,
  z: number,
) {
  const m = sh(new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material))
  m.position.set(x, y, z)
  return m
}

function sph(r: number, material: THREE.Material, x: number, y: number, z: number, seg = 10) {
  const m = sh(new THREE.Mesh(new THREE.SphereGeometry(r, seg, seg - 2), material))
  m.position.set(x, y, z)
  return m
}

function cap(r: number, len: number, material: THREE.Material, x: number, y: number, z: number) {
  const m = sh(new THREE.Mesh(new THREE.CapsuleGeometry(r, len, 4, 8), material))
  m.position.set(x, y, z)
  return m
}

function cyl(
  rT: number,
  rB: number,
  h: number,
  material: THREE.Material,
  x: number,
  y: number,
  z: number,
  seg = 10,
) {
  const m = sh(new THREE.Mesh(new THREE.CylinderGeometry(rT, rB, h, seg), material))
  m.position.set(x, y, z)
  return m
}

function addFingers(group: THREE.Group, skin: THREE.Material, hx: number, hy: number, hz: number) {
  const hand = sph(0.048, skin, hx, hy, hz, 8)
  group.add(hand)
  const dir = hx < 0 ? -1 : 1
  for (let i = 0; i < 4; i++) {
    const f = box(0.018, 0.055, 0.016, skin, hx + dir * 0.02, hy - 0.02, hz + 0.04 + i * 0.012)
    f.rotation.x = 0.35
    group.add(f)
  }
  group.add(box(0.02, 0.04, 0.016, skin, hx + dir * 0.04, hy - 0.01, hz + 0.02))
}

function addFace(group: THREE.Group, skin: THREE.Material, skinDark: THREE.Material) {
  group.add(sph(0.168, skin, 0, 1.72, 0, 14))
  group.add(box(0.035, 0.055, 0.025, skinDark, -0.155, 1.72, 0))
  group.add(box(0.035, 0.055, 0.025, skinDark, 0.155, 1.72, 0))
  group.add(box(0.15, 0.025, 0.035, skinDark, 0, 1.785, 0.125))
  const white = mat(0xf2ece4, { rough: 0.5 })
  const iris = mat(0x3a2a18, { rough: 0.35 })
  const pupil = mat(0x0a0806, { rough: 0.3 })
  for (const x of [-0.048, 0.048]) {
    group.add(sph(0.028, white, x, 1.738, 0.148, 8))
    group.add(sph(0.016, iris, x, 1.738, 0.168, 6))
    group.add(sph(0.008, pupil, x, 1.738, 0.178, 5))
    // eyelid
    group.add(box(0.05, 0.012, 0.02, skinDark, x, 1.755, 0.155))
  }
  const nose = sh(new THREE.Mesh(new THREE.ConeGeometry(0.022, 0.055, 6), skinDark))
  nose.rotation.x = Math.PI / 2
  nose.position.set(0, 1.7, 0.178)
  group.add(nose)
  group.add(box(0.055, 0.012, 0.018, mat(0x8a5a52, { rough: 0.75 }), 0, 1.635, 0.162))
  const cheekL = sph(0.032, skinDark, -0.09, 1.68, 0.1, 6)
  cheekL.scale.set(1, 0.7, 0.7)
  const cheekR = sph(0.032, skinDark, 0.09, 1.68, 0.1, 6)
  cheekR.scale.set(1, 0.7, 0.7)
  group.add(cheekL, cheekR)
}

/**
 * High-fidelity stylized townsfolk (~10× v5 mesh/accessory density).
 * Shared materials keep draw cost manageable.
 */
export function createNpcMesh(
  occupation: Occupation,
  seed = 0,
  style: NpcStyle = seed % 2 === 0 ? 'feminine' : 'masculine',
): THREE.Group {
  const group = new THREE.Group()
  const look = LOOK[occupation]
  const feminine = isFeminine(style)
  const tunicColor =
    occupation === 'townsfolk' ? (feminine ? FEM : MASC)[seed % 4] : look.tunic

  const skin = mat(palette.skin, { rough: 0.86 })
  const skinDark = mat(palette.skinShadow, { rough: 0.88 })
  const tunic = cloth(tunicColor)
  const tunicShade = cloth(tunicColor)
  const hose = cloth(look.hose)
  const apronMat = cloth(palette.apron)
  const leather = cloth(0x3a3228)
  const belt = mat(palette.timber, { rough: 0.72 })
  const hairCol = [palette.hairDark, palette.hairBrown, palette.hairAuburn][seed % 3]
  const hair = mat(hairCol, { rough: 0.88 })
  const boot = mat(0x2a2218, { rough: 0.9 })
  const linen = cloth(palette.kerchief)

  // Legs with wraps + laced boots
  const legL = cap(0.06, 0.52, hose, -0.11, 0.42, 0)
  const legR = cap(0.06, 0.52, hose, 0.11, 0.42, 0)
  group.add(legL, legR)
  for (const x of [-0.11, 0.11]) {
    group.add(box(0.13, 0.07, 0.13, cloth(palette.cloakBrown), x, 0.58, 0.02))
    group.add(box(0.12, 0.06, 0.12, cloth(palette.cloakBrown), x, 0.38, 0.02))
    group.add(box(0.14, 0.13, 0.28, boot, x, 0.08, 0.06))
    group.add(box(0.1, 0.08, 0.1, boot, x, 0.16, -0.05))
    // laces
    for (let i = 0; i < 3; i++) {
      group.add(box(0.08, 0.012, 0.02, linen, x, 0.1 + i * 0.035, 0.18))
    }
  }

  if (feminine) {
    // Multi-layer skirt
    group.add(cyl(0.32, 0.52, 1.05, tunic, 0, 0.7, 0, 14))
    const over = sh(new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.48, 0.7, 12, 1, true), tunicShade))
    over.position.set(0, 0.88, 0.06)
    over.scale.set(1, 1, 0.6)
    group.add(over)
    // Vertical fold panels
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2
      if (Math.cos(a) < 0.2) continue
      group.add(
        box(0.06, 0.7, 0.04, tunicShade, Math.cos(a) * 0.38, 0.75, Math.sin(a) * 0.38 + 0.05),
      )
    }
    group.add(cap(0.19, 0.42, tunic, 0, 1.3, 0))
    // Chemise neckline + lace-up
    group.add(box(0.3, 0.12, 0.2, linen, 0, 1.5, 0.12))
    for (let i = 0; i < 5; i++) {
      group.add(box(0.035, 0.025, 0.02, belt, 0, 1.18 + i * 0.06, 0.22))
      group.add(box(0.02, 0.05, 0.01, linen, -0.04, 1.18 + i * 0.06, 0.21))
      group.add(box(0.02, 0.05, 0.01, linen, 0.04, 1.18 + i * 0.06, 0.21))
    }
    if (occupation !== 'blacksmith') {
      group.add(box(0.38, 0.68, 0.04, apronMat, 0, 0.95, 0.28))
      group.add(box(0.5, 0.05, 0.035, apronMat, 0, 1.28, 0.26))
      group.add(box(0.22, 0.18, 0.045, apronMat, 0.06, 0.82, 0.3))
      // apron ruffle
      for (let i = 0; i < 5; i++) {
        group.add(box(0.06, 0.08, 0.03, apronMat, -0.14 + i * 0.07, 0.62, 0.3))
      }
    }
    group.add(box(0.5, 0.055, 0.08, belt, 0, 1.2, 0.06))
    group.add(box(0.06, 0.07, 0.04, materials.iron, 0, 1.2, 0.14))
  } else {
    group.add(cap(0.21, 0.6, tunic, 0, 1.08, 0))
    group.add(cyl(0.24, 0.38, 0.45, tunic, 0, 0.68, 0, 12))
    // Hem gathers
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2
      group.add(
        box(0.05, 0.2, 0.04, tunicShade, Math.cos(a) * 0.32, 0.52, Math.sin(a) * 0.32),
      )
    }
    const hem = sh(new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.025, 6, 16), tunicShade))
    hem.rotation.x = Math.PI / 2
    hem.position.y = 0.48
    group.add(hem)
    group.add(box(0.32, 0.1, 0.22, linen, 0, 1.48, 0.08))
    // Buttons
    for (let i = 0; i < 4; i++) {
      group.add(sph(0.018, materials.woodPlain, 0, 1.15 - i * 0.08, 0.22, 6))
    }
    group.add(box(0.52, 0.07, 0.09, belt, 0, 0.9, 0))
    group.add(box(0.09, 0.1, 0.05, materials.iron, 0, 0.9, 0.12))
    group.add(box(0.04, 0.12, 0.02, leather, 0.12, 0.88, 0.1))

    if (occupation === 'cart_driver') {
      group.add(box(0.6, 0.9, 0.1, cloth(palette.cloakBrown), 0, 1.15, -0.22))
      group.add(box(0.22, 0.75, 0.08, cloth(palette.cloakBrown), -0.3, 1.05, -0.12))
      group.add(box(0.22, 0.75, 0.08, cloth(palette.cloakBrown), 0.3, 1.05, -0.12))
      group.add(box(0.4, 0.06, 0.22, linen, 0, 1.55, -0.05))
      // cloak clasp
      group.add(sph(0.03, materials.iron, 0, 1.5, 0.05, 6))
    }
  }

  if (occupation === 'blacksmith') {
    group.add(box(0.44, 0.7, 0.055, leather, 0, 0.95, 0.28))
    group.add(box(0.09, 0.5, 0.04, leather, -0.2, 1.35, 0.08))
    group.add(box(0.09, 0.5, 0.04, leather, 0.2, 1.35, 0.08))
    group.add(box(0.38, 0.05, 0.05, leather, 0, 1.55, 0.14))
    // soot patches
    group.add(box(0.15, 0.12, 0.02, cloth(0x1a1816), -0.1, 1.1, 0.31))
  }

  // Arms
  const sleeve = occupation === 'blacksmith' ? cloth(0x3a3836) : tunic
  const armL = cap(0.052, 0.46, sleeve, -0.35, 1.2, 0)
  armL.rotation.z = 0.28
  const armR = cap(0.052, 0.46, sleeve, 0.35, 1.2, 0)
  armR.rotation.z = -0.28
  group.add(armL, armR)
  group.add(box(0.11, 0.07, 0.11, linen, -0.42, 0.95, 0.02))
  group.add(box(0.11, 0.07, 0.11, linen, 0.42, 0.95, 0.02))
  addFingers(group, skin, -0.44, 0.88, 0.04)
  addFingers(group, skin, 0.44, 0.88, 0.04)

  addFace(group, skin, skinDark)

  // Headwear
  if (feminine) {
    const kerchief = linen
    const capMesh = sph(0.185, kerchief, 0, 1.82, 0, 12)
    capMesh.scale.set(1.1, 0.75, 1.1)
    group.add(capMesh)
    group.add(box(0.14, 0.28, 0.08, kerchief, -0.15, 1.65, -0.06))
    group.add(box(0.14, 0.28, 0.08, kerchief, 0.15, 1.65, -0.06))
    group.add(box(0.26, 0.36, 0.08, kerchief, 0, 1.55, -0.16))
    group.add(box(0.04, 0.22, 0.03, kerchief, -0.1, 1.55, 0.14))
    group.add(box(0.04, 0.22, 0.03, kerchief, 0.1, 1.55, 0.14))
    // hair fringe + braid tip
    const fringe = sph(0.07, hair, 0, 1.7, 0.12, 8)
    fringe.scale.set(1.8, 0.35, 0.5)
    group.add(fringe)
    group.add(cyl(0.035, 0.03, 0.25, hair, 0.12, 1.45, -0.12, 6))
  } else if (occupation === 'cart_driver') {
    const hat = cloth(palette.cloakBrown)
    group.add(cyl(0.14, 0.19, 0.18, hat, 0, 1.94, 0, 12))
    group.add(cyl(0.27, 0.27, 0.035, hat, 0, 1.86, 0, 14))
    group.add(box(0.4, 0.03, 0.05, cloth(palette.tunicRust), 0, 1.87, 0.2))
    // feather
    group.add(box(0.03, 0.2, 0.02, cloth(palette.tunicOlive), 0.12, 2.05, -0.05))
  } else if (occupation === 'blacksmith') {
    const coif = sph(0.175, cloth(0x2a2826), 0, 1.82, 0, 10)
    coif.scale.set(1.08, 0.55, 1.08)
    group.add(coif)
    const bun = sph(0.1, hair, 0, 1.68, -0.12, 8)
    bun.scale.set(1.3, 0.7, 0.8)
    group.add(bun)
  } else if (occupation === 'baker') {
    const capMat = apronMat
    const puff = sph(0.2, capMat, 0, 1.9, 0, 12)
    puff.scale.set(1.1, 0.95, 1.1)
    group.add(puff)
    group.add(box(0.3, 0.07, 0.3, capMat, 0, 1.72, 0))
    group.add(cyl(0.22, 0.22, 0.04, linen, 0, 1.74, 0, 12))
  } else if (occupation === 'merchant') {
    // Soft beret
    group.add(cyl(0.2, 0.22, 0.08, cloth(palette.tunicRust), 0, 1.88, 0, 12))
    const flop = sph(0.12, cloth(palette.tunicRust), 0.08, 1.92, 0.05, 8)
    flop.scale.set(1.4, 0.5, 1.2)
    group.add(flop)
    const underHair = sph(0.16, hair, 0, 1.78, -0.05, 10)
    underHair.scale.set(1.1, 0.55, 1)
    group.add(underHair)
  } else {
    const hairMesh = sph(0.18, hair, 0, 1.82, 0, 12)
    hairMesh.scale.set(1.1, 0.72, 1.12)
    group.add(hairMesh)
    group.add(box(0.08, 0.22, 0.08, hair, -0.14, 1.6, -0.02))
    group.add(box(0.08, 0.22, 0.08, hair, 0.14, 1.6, -0.02))
    group.add(box(0.2, 0.12, 0.08, hair, 0, 1.62, -0.14))
  }

  // Job props
  if (occupation === 'baker') {
    const basket = cyl(0.15, 0.13, 0.18, materials.woodPlain, 0.42, 0.98, 0.16, 10)
    group.add(basket)
    for (let i = 0; i < 4; i++) {
      const loaf = sh(new THREE.Mesh(new THREE.CapsuleGeometry(0.035, 0.07, 3, 6), materials.bread))
      loaf.rotation.z = Math.PI / 2
      loaf.position.set(0.38 + (i % 2) * 0.06, 1.1 + Math.floor(i / 2) * 0.05, 0.12 + (i % 2) * 0.04)
      group.add(loaf)
    }
    // Peel (paddle)
    group.add(box(0.04, 0.55, 0.03, materials.woodPlain, -0.45, 1.15, 0.05))
    group.add(box(0.16, 0.08, 0.04, materials.wood, -0.45, 1.4, 0.05))
  }

  if (occupation === 'blacksmith') {
    const handle = box(0.035, 0.32, 0.035, materials.woodPlain, 0.5, 0.98, 0.1)
    handle.rotation.z = -0.45
    group.add(handle)
    group.add(box(0.16, 0.09, 0.09, materials.iron, 0.58, 1.12, 0.12))
    // tongs on belt
    group.add(box(0.03, 0.2, 0.03, materials.iron, -0.28, 0.85, 0.15))
  }

  if (occupation === 'merchant') {
    group.add(box(0.14, 0.16, 0.09, leather, 0.24, 0.88, 0.22))
    group.add(box(0.04, 0.08, 0.02, belt, 0.24, 0.98, 0.22))
    // coin glints
    group.add(sph(0.015, mat(0xc4a35a, { rough: 0.4, metal: 0.5 }), 0.24, 0.92, 0.27, 5))
    const basket = cyl(0.13, 0.11, 0.15, materials.woodPlain, -0.4, 0.95, 0.14, 9)
    group.add(basket)
    group.add(sph(0.045, mat(palette.tunicRust, { rough: 0.9 }), -0.4, 1.06, 0.14, 6))
    group.add(sph(0.04, mat(palette.tunicOlive, { rough: 0.9 }), -0.36, 1.05, 0.1, 6))
    // ledger
    group.add(box(0.12, 0.02, 0.16, cloth(0x4a3020), 0.35, 1.05, 0.05))
  }

  if (occupation === 'cart_driver') {
    group.add(box(0.03, 0.4, 0.03, materials.woodPlain, 0.48, 1.1, 0.05))
    group.add(box(0.08, 0.04, 0.04, leather, 0.48, 0.92, 0.05))
  }

  if (occupation === 'townsfolk') {
    const basket = cyl(0.14, 0.12, 0.16, materials.woodPlain, 0.4, 0.95, 0.15, 9)
    group.add(basket)
    group.add(box(0.2, 0.03, 0.2, linen, 0.4, 1.05, 0.15))
    group.add(sph(0.04, mat(palette.tunicOlive, { rough: 0.9 }), 0.38, 1.08, 0.12, 6))
  }

  if (occupation === 'baker' || occupation === 'townsfolk' || occupation === 'merchant') {
    group.add(box(0.04, 0.55, 0.03, leather, 0.22, 1.25, 0.04))
  }

  // Shoulder capelet for merchant / townsfolk variety
  if (occupation === 'merchant' || (occupation === 'townsfolk' && seed % 2 === 1)) {
    group.add(box(0.5, 0.2, 0.35, cloth(palette.cloakBrown), 0, 1.42, -0.05))
  }

  group.userData.armL = armL
  group.userData.armR = armR
  group.userData.legL = legL
  group.userData.legR = legR
  // Fallback proportions if the cast GLB has not loaded yet. Hunyuan mount resets this.
  if (style === 'boy' || style === 'girl') group.scale.setScalar(0.74)
  return group
}

export type NpcPose = 'idle' | 'walk' | 'sit' | 'sleep'

type HunyuanRig = {
  body: THREE.Group
  torso: THREE.Group
  legL: THREE.Group
  legR: THREE.Group
  armL: THREE.Group
  armR: THREE.Group
}

export function animateWalk(mesh: THREE.Group, t: number, moving: boolean) {
  // Procedural limb swing on split Hunyuan meshes (no skeleton)
  if (mesh.userData.hunyuan) {
    const rig = mesh.userData.hunyuanRig as HunyuanRig | undefined
    const body = rig?.body ?? (mesh.getObjectByName('hunyuan-body') as THREE.Group | null)
    if (!body) return
    if (body.userData.baseY == null) body.userData.baseY = body.position.y
    const base = body.userData.baseY as number

    if (rig?.legL && rig.legL !== body) {
      if (moving) {
        const phase = Math.sin(t * 9.2)
        const swing = phase * 0.55
        const arm = phase * 0.95
        rig.legL.rotation.x = -swing
        rig.legR.rotation.x = swing
        rig.armL.rotation.x = arm
        rig.armR.rotation.x = -arm
        rig.armL.rotation.z = 0.2
        rig.armR.rotation.z = -0.2
        rig.torso.rotation.y = phase * 0.05
        rig.torso.rotation.z = phase * 0.025
        // Soft bob — keep feet near the cobbles (no big lift)
        body.position.y = base + Math.abs(phase) * 0.025
      } else {
        const breath = Math.sin(t * 2.1)
        const sway = Math.sin(t * 1.4)
        rig.legL.rotation.x = 0
        rig.legR.rotation.x = 0
        rig.armL.rotation.x = sway * 0.1
        rig.armR.rotation.x = -sway * 0.1
        rig.armL.rotation.z = 0.1 + breath * 0.02
        rig.armR.rotation.z = -0.1 - breath * 0.02
        rig.torso.rotation.y = sway * 0.02
        rig.torso.rotation.z = 0
        body.position.y = base + breath * 0.012
      }
      return
    }

    // Fallback if split failed: bob only
    body.position.y = base + (moving ? Math.abs(Math.sin(t * 8)) * 0.03 : Math.sin(t * 2) * 0.01)
    return
  }

  const armL = mesh.userData.armL as THREE.Mesh | undefined
  const armR = mesh.userData.armR as THREE.Mesh | undefined
  const legL = mesh.userData.legL as THREE.Mesh | undefined
  const legR = mesh.userData.legR as THREE.Mesh | undefined
  if (!armL || !armR || !legL || !legR) return
  const amp = moving ? 0.4 : 0.04
  const swing = Math.sin(t * 8) * amp
  armL.rotation.x = swing
  armR.rotation.x = -swing
  legL.rotation.x = -swing * 0.9
  legR.rotation.x = swing * 0.9
}

type PoseRig = {
  body: THREE.Group
  torso: THREE.Group
  legL: THREE.Group
  legR: THREE.Group
  armL: THREE.Group
  armR: THREE.Group
}

/** Walk, idle, sit, or sleep. Sit and sleep are procedural — no skeleton. */
export function animateNpc(mesh: THREE.Group, t: number, pose: NpcPose, lieYaw = 0) {
  const rig = mesh.userData.hunyuanRig as PoseRig | undefined
  const posed = rig && rig.legL !== rig.body

  if (pose === 'sleep') {
    // Yaw first, then pitch, so the body lies along lieYaw instead of world +Z.
    mesh.rotation.order = 'YXZ'
    mesh.rotation.set(Math.PI / 2, lieYaw, 0)
    mesh.position.y = 0.4
    if (posed && rig) {
      rig.legL.rotation.set(0.2, 0, 0)
      rig.legR.rotation.set(0.12, 0, 0)
      rig.armL.rotation.set(0.25, 0, 0.15)
      rig.armR.rotation.set(0.18, 0, -0.15)
      rig.torso.rotation.x = Math.sin(t * 1.5) * 0.035
      rig.torso.rotation.z = 0
    }
    return
  }

  mesh.rotation.order = 'XYZ'
  mesh.rotation.x = 0
  mesh.rotation.z = 0
  if (pose === 'sit') {
    // The torso pivot is at the feet, so don't pitch it — that tears the waist.
    // Drop the hips onto the bench and fold both legs forward from the hip.
    const body = posed && rig ? rig.body : null
    const hip =
      body != null
        ? body.position.y + body.scale.y * rig!.legL.position.y
        : 0.82
    const seat = 0.52
    mesh.position.y = seat - hip
    if (posed && rig) {
      rig.legL.rotation.set(-1.05, 0.03, 0.02)
      rig.legR.rotation.set(-1.05, -0.03, -0.02)
      rig.armL.rotation.set(0.35, 0, 0.15)
      rig.armR.rotation.set(0.32, 0, -0.15)
      rig.torso.rotation.set(0, Math.sin(t * 1.4) * 0.02, 0)
      return
    }
    mesh.rotation.x = 0.35
    return
  }

  mesh.position.y = 0
  animateWalk(mesh, t, pose === 'walk')
}
