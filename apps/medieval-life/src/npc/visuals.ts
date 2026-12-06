import * as THREE from 'three'
import { cloth, mat, materials, palette } from '../world/materials'

export type Occupation =
  | 'baker'
  | 'blacksmith'
  | 'merchant'
  | 'cart_driver'
  | 'townsfolk'

export type NpcStyle = 'feminine' | 'masculine'

const LOOK: Record<Occupation, { tunic: number; hose: number }> = {
  baker: { tunic: palette.tunicCream, hose: palette.hose },
  blacksmith: { tunic: 0x3a3836, hose: 0x2e2a26 },
  merchant: { tunic: palette.tunicGreen, hose: palette.hose },
  cart_driver: { tunic: palette.tunicBrown, hose: palette.hose },
  townsfolk: { tunic: palette.tunicTan, hose: palette.hose },
}

const FEM_TUNICS = [palette.tunicTan, palette.skirtBrown, palette.skirtGreen, palette.tunicRust]
const MASC_TUNICS = [palette.tunicBrown, palette.tunicGreen, palette.tunicOlive, palette.tunicTan]

function addShadow(mesh: THREE.Mesh) {
  mesh.castShadow = true
  mesh.receiveShadow = true
  return mesh
}

function limb(
  r: number,
  len: number,
  material: THREE.Material,
  x: number,
  y: number,
  z: number,
) {
  const m = addShadow(new THREE.Mesh(new THREE.CapsuleGeometry(r, len, 4, 8), material))
  m.position.set(x, y, z)
  return m
}

function boxMesh(
  w: number,
  h: number,
  d: number,
  material: THREE.Material,
  x: number,
  y: number,
  z: number,
) {
  const m = addShadow(new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material))
  m.position.set(x, y, z)
  return m
}

/**
 * High-detail stylized townsfolk (~3× previous mesh density):
 * folds, belts, aprons, headwear, faces, hands, job tools.
 */
export function createNpcMesh(
  occupation: Occupation,
  seed = 0,
  style: NpcStyle = seed % 2 === 0 ? 'feminine' : 'masculine',
): THREE.Group {
  const group = new THREE.Group()
  const look = LOOK[occupation]
  const tunicColor =
    occupation === 'townsfolk'
      ? (style === 'feminine' ? FEM_TUNICS : MASC_TUNICS)[seed % 4]
      : look.tunic

  const skin = mat(palette.skin, { rough: 0.86 })
  const skinDark = mat(palette.skinShadow, { rough: 0.88 })
  const tunic = cloth(tunicColor)
  const tunicDark = cloth(tunicColor)
  // Slightly darker fold strips share the same hue language as timber/stone
  const hose = cloth(look.hose)
  const apronMat = cloth(palette.apron)
  const leather = cloth(0x3a3228)
  const beltMat = mat(palette.timber, { rough: 0.75 })
  const hairCol = [palette.hairDark, palette.hairBrown, palette.hairAuburn][seed % 3]
  const hair = mat(hairCol, { rough: 0.88 })
  const boot = mat(0x2a2218, { rough: 0.9 })

  // --- Legs ---
  const legL = limb(0.065, 0.5, hose, -0.11, 0.42, 0)
  const legR = limb(0.065, 0.5, hose, 0.11, 0.42, 0)
  group.add(legL, legR)
  // Knee patches / wrap
  group.add(boxMesh(0.14, 0.08, 0.14, cloth(palette.cloakBrown), -0.11, 0.55, 0.02))
  group.add(boxMesh(0.14, 0.08, 0.14, cloth(palette.cloakBrown), 0.11, 0.55, 0.02))
  for (const x of [-0.11, 0.11]) {
    group.add(boxMesh(0.13, 0.12, 0.26, boot, x, 0.07, 0.05))
    group.add(boxMesh(0.1, 0.06, 0.08, boot, x, 0.14, -0.06))
  }

  // --- Body / clothing ---
  if (style === 'feminine') {
    // Layered skirt with fold panels
    const skirt = addShadow(
      new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.5, 1.0, 12), tunic),
    )
    skirt.position.y = 0.72
    group.add(skirt)
    // Over-skirt panel (fold)
    const panel = addShadow(
      new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.46, 0.55, 10, 1, true), tunicDark),
    )
    panel.position.set(0, 0.85, 0.08)
    panel.scale.set(1, 1, 0.55)
    group.add(panel)
    // Bodice
    const bodice = addShadow(
      new THREE.Mesh(new THREE.CapsuleGeometry(0.2, 0.4, 5, 10), tunic),
    )
    bodice.position.y = 1.3
    group.add(bodice)
    // Neckline / chemise
    group.add(boxMesh(0.28, 0.1, 0.18, cloth(palette.kerchief), 0, 1.48, 0.12))
    // Lace / lace-up
    for (let i = 0; i < 3; i++) {
      group.add(boxMesh(0.04, 0.03, 0.02, beltMat, 0, 1.22 + i * 0.08, 0.22))
    }
    // Cream apron with pocket
    if (occupation !== 'blacksmith') {
      const apron = boxMesh(0.36, 0.62, 0.035, apronMat, 0, 0.98, 0.26)
      group.add(apron)
      group.add(boxMesh(0.48, 0.045, 0.03, apronMat, 0, 1.28, 0.24))
      group.add(boxMesh(0.2, 0.16, 0.04, apronMat, 0.05, 0.85, 0.28))
      // Apron hem stitch line
      group.add(boxMesh(0.34, 0.02, 0.02, cloth(0xc8bcA0), 0, 0.68, 0.27))
    }
  } else {
    // Tunics with hem flare + sleeve cuffs
    const body = addShadow(
      new THREE.Mesh(new THREE.CapsuleGeometry(0.22, 0.58, 5, 10), tunic),
    )
    body.position.y = 1.08
    group.add(body)
    const flare = addShadow(
      new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.36, 0.42, 10), tunic),
    )
    flare.position.y = 0.7
    group.add(flare)
    // Hem fold ring
    const hem = addShadow(new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.03, 6, 14), tunicDark))
    hem.position.set(0, 0.52, 0)
    hem.rotation.x = Math.PI / 2
    group.add(hem)
    // Collar
    group.add(boxMesh(0.3, 0.08, 0.2, cloth(palette.kerchief), 0, 1.45, 0.08))
    // Belt with buckle
    group.add(boxMesh(0.5, 0.07, 0.08, beltMat, 0, 0.92, 0))
    group.add(boxMesh(0.08, 0.09, 0.05, materials.iron, 0, 0.92, 0.12))

    if (occupation === 'cart_driver') {
      // Cloak with draped panels
      const cloak = boxMesh(0.58, 0.85, 0.1, cloth(palette.cloakBrown), 0, 1.15, -0.2)
      group.add(cloak)
      group.add(boxMesh(0.2, 0.7, 0.08, cloth(palette.cloakBrown), -0.28, 1.05, -0.12))
      group.add(boxMesh(0.2, 0.7, 0.08, cloth(palette.cloakBrown), 0.28, 1.05, -0.12))
      group.add(boxMesh(0.35, 0.05, 0.2, cloth(palette.kerchief), 0, 1.52, -0.05))
    }
  }

  // Shared belt for feminine styles
  if (style === 'feminine') {
    group.add(boxMesh(0.48, 0.06, 0.08, beltMat, 0, 1.18, 0.05))
  }

  // Blacksmith heavy leather apron + straps
  if (occupation === 'blacksmith') {
    group.add(boxMesh(0.42, 0.65, 0.05, leather, 0, 0.98, 0.26))
    group.add(boxMesh(0.08, 0.45, 0.04, leather, -0.18, 1.35, 0.1))
    group.add(boxMesh(0.08, 0.45, 0.04, leather, 0.18, 1.35, 0.1))
    group.add(boxMesh(0.35, 0.05, 0.05, leather, 0, 1.52, 0.12))
  }

  // --- Arms with sleeves + cuffs ---
  const sleeveMat = occupation === 'blacksmith' ? cloth(0x3a3836) : tunic
  const armL = limb(0.055, 0.44, sleeveMat, -0.34, 1.2, 0)
  armL.rotation.z = 0.25
  const armR = limb(0.055, 0.44, sleeveMat, 0.34, 1.2, 0)
  armR.rotation.z = -0.25
  group.add(armL, armR)
  // Cuffs
  group.add(boxMesh(0.1, 0.06, 0.1, cloth(palette.kerchief), -0.4, 0.96, 0.02))
  group.add(boxMesh(0.1, 0.06, 0.1, cloth(palette.kerchief), 0.4, 0.96, 0.02))
  // Hands with thumb hint
  for (const x of [-0.42, 0.42]) {
    const hand = addShadow(new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 6), skin))
    hand.position.set(x, 0.9, 0.03)
    group.add(hand)
    const thumb = addShadow(new THREE.Mesh(new THREE.SphereGeometry(0.022, 5, 4), skinDark))
    thumb.position.set(x + (x < 0 ? -0.03 : 0.03), 0.9, 0.06)
    group.add(thumb)
  }

  // --- Head / face ---
  const head = addShadow(new THREE.Mesh(new THREE.SphereGeometry(0.17, 14, 12), skin))
  head.position.y = 1.72
  group.add(head)
  // Ears
  group.add(boxMesh(0.04, 0.06, 0.03, skinDark, -0.16, 1.72, 0))
  group.add(boxMesh(0.04, 0.06, 0.03, skinDark, 0.16, 1.72, 0))
  // Brow ridge
  group.add(boxMesh(0.16, 0.03, 0.04, skinDark, 0, 1.78, 0.13))
  // Eyes with whites
  const white = mat(0xece6dc, { rough: 0.55 })
  const iris = mat(0x2a2218, { rough: 0.4 })
  for (const x of [-0.05, 0.05]) {
    const w = addShadow(new THREE.Mesh(new THREE.SphereGeometry(0.028, 6, 5), white))
    w.position.set(x, 1.735, 0.145)
    group.add(w)
    const i = addShadow(new THREE.Mesh(new THREE.SphereGeometry(0.015, 5, 4), iris))
    i.position.set(x, 1.735, 0.165)
    group.add(i)
  }
  // Nose + mouth
  const nose = addShadow(new THREE.Mesh(new THREE.ConeGeometry(0.025, 0.06, 5), skinDark))
  nose.rotation.x = Math.PI / 2
  nose.position.set(0, 1.7, 0.175)
  group.add(nose)
  group.add(boxMesh(0.06, 0.015, 0.02, mat(0x8a5a50, { rough: 0.8 }), 0, 1.64, 0.16))

  // --- Headwear / hair ---
  if (style === 'feminine') {
    const kerchief = cloth(palette.kerchief)
    const cap = addShadow(new THREE.Mesh(new THREE.SphereGeometry(0.185, 12, 10), kerchief))
    cap.position.y = 1.8
    cap.scale.set(1.08, 0.72, 1.08)
    group.add(cap)
    // Side folds
    group.add(boxMesh(0.12, 0.22, 0.08, kerchief, -0.14, 1.68, -0.05))
    group.add(boxMesh(0.12, 0.22, 0.08, kerchief, 0.14, 1.68, -0.05))
    // Back drape + chin ties
    group.add(boxMesh(0.24, 0.32, 0.07, kerchief, 0, 1.58, -0.15))
    group.add(boxMesh(0.04, 0.18, 0.03, kerchief, -0.1, 1.58, 0.12))
    group.add(boxMesh(0.04, 0.18, 0.03, kerchief, 0.1, 1.58, 0.12))
    const fringe = addShadow(new THREE.Mesh(new THREE.SphereGeometry(0.07, 7, 5), hair))
    fringe.position.set(0, 1.7, 0.12)
    fringe.scale.set(1.7, 0.35, 0.45)
    group.add(fringe)
  } else if (occupation === 'cart_driver') {
    const hat = cloth(palette.cloakBrown)
    const crown = addShadow(new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.19, 0.16, 12), hat))
    crown.position.set(0, 1.92, 0)
    group.add(crown)
    const brim = addShadow(new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.26, 0.035, 14), hat))
    brim.position.set(0, 1.85, 0)
    group.add(brim)
    group.add(boxMesh(0.38, 0.025, 0.05, cloth(palette.tunicRust), 0, 1.86, 0.18))
  } else if (occupation === 'blacksmith') {
    // Soft coif / skullcap under soot
    const coif = addShadow(new THREE.Mesh(new THREE.SphereGeometry(0.175, 10, 8), cloth(0x2a2826)))
    coif.position.set(0, 1.8, 0)
    coif.scale.set(1.05, 0.55, 1.05)
    group.add(coif)
    const hairMesh = addShadow(new THREE.Mesh(new THREE.SphereGeometry(0.12, 8, 6), hair))
    hairMesh.position.set(0, 1.68, -0.1)
    hairMesh.scale.set(1.2, 0.6, 0.7)
    group.add(hairMesh)
  } else if (occupation === 'baker') {
    // Baker's white cap
    const capMat = cloth(palette.apron)
    const cap = addShadow(new THREE.Mesh(new THREE.SphereGeometry(0.19, 10, 8), capMat))
    cap.position.set(0, 1.86, 0)
    cap.scale.set(1.05, 0.85, 1.05)
    group.add(cap)
    group.add(boxMesh(0.28, 0.06, 0.28, capMat, 0, 1.72, 0))
  } else {
    const hairMesh = addShadow(new THREE.Mesh(new THREE.SphereGeometry(0.18, 12, 10), hair))
    hairMesh.position.y = 1.8
    hairMesh.scale.set(1.08, 0.7, 1.1)
    group.add(hairMesh)
    // Side locks
    group.add(boxMesh(0.08, 0.2, 0.08, hair, -0.14, 1.62, -0.02))
    group.add(boxMesh(0.08, 0.2, 0.08, hair, 0.14, 1.62, -0.02))
  }

  // --- Occupation tools / props ---
  if (occupation === 'baker') {
    // Flour-dusted apron strip already; add peel / basket of loaves
    const basket = addShadow(
      new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.13, 0.18, 10), materials.woodPlain),
    )
    basket.position.set(0.4, 0.98, 0.15)
    group.add(basket)
    for (let i = 0; i < 3; i++) {
      const loaf = addShadow(
        new THREE.Mesh(new THREE.CapsuleGeometry(0.04, 0.07, 3, 6), materials.bread),
      )
      loaf.rotation.z = Math.PI / 2
      loaf.position.set(0.4 + (i - 1) * 0.02, 1.1, 0.12 + i * 0.02)
      group.add(loaf)
    }
  }

  if (occupation === 'blacksmith') {
    // Hammer in right hand
    const handle = boxMesh(0.04, 0.28, 0.04, materials.woodPlain, 0.48, 0.95, 0.08)
    handle.rotation.z = -0.4
    group.add(handle)
    group.add(boxMesh(0.14, 0.08, 0.08, materials.iron, 0.55, 1.08, 0.1))
  }

  if (occupation === 'merchant') {
    const pouch = boxMesh(0.12, 0.14, 0.08, leather, 0.22, 0.9, 0.2)
    group.add(pouch)
    group.add(boxMesh(0.04, 0.08, 0.02, beltMat, 0.22, 0.98, 0.2))
    const basket = addShadow(
      new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.11, 0.15, 9), materials.woodPlain),
    )
    basket.position.set(-0.38, 0.95, 0.12)
    group.add(basket)
    const apple = addShadow(
      new THREE.Mesh(new THREE.SphereGeometry(0.05, 6, 5), mat(palette.tunicRust, { rough: 0.9 })),
    )
    apple.position.set(-0.38, 1.05, 0.12)
    group.add(apple)
  }

  if (occupation === 'cart_driver') {
    // Riding crop / whip stub
    group.add(boxMesh(0.03, 0.35, 0.03, materials.woodPlain, 0.45, 1.05, 0.05))
  }

  if (occupation === 'townsfolk') {
    const basket = addShadow(
      new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.11, 0.15, 9), materials.woodPlain),
    )
    basket.position.set(style === 'feminine' ? 0.38 : 0.4, 0.95, 0.14)
    group.add(basket)
    // Cloth cover on basket
    group.add(boxMesh(0.18, 0.03, 0.18, cloth(palette.kerchief), basket.position.x, 1.04, 0.14))
  }

  // Shoulder strap for basket carriers
  if (occupation === 'baker' || occupation === 'townsfolk' || occupation === 'merchant') {
    group.add(boxMesh(0.04, 0.5, 0.03, leather, 0.2, 1.25, 0.05))
  }

  group.userData.armL = armL
  group.userData.armR = armR
  group.userData.legL = legL
  group.userData.legR = legR

  return group
}

export function animateWalk(mesh: THREE.Group, t: number, moving: boolean) {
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
