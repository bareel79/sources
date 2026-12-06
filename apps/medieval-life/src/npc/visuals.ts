import * as THREE from 'three'
import { cloth, mat, materials, palette } from '../world/materials'

export type Occupation =
  | 'baker'
  | 'blacksmith'
  | 'merchant'
  | 'cart_driver'
  | 'townsfolk'

export type NpcStyle = 'feminine' | 'masculine'

export interface NpcLook {
  occupation: Occupation
  style: NpcStyle
  seed?: number
}

const LOOK: Record<
  Occupation,
  { tunic: number; accent: number; hose: number }
> = {
  baker: { tunic: palette.tunicCream, accent: palette.apron, hose: palette.hose },
  blacksmith: { tunic: 0x3a3836, accent: palette.apron, hose: 0x2e2a26 },
  merchant: { tunic: palette.tunicGreen, accent: palette.tunicOlive, hose: palette.hose },
  cart_driver: { tunic: palette.tunicBrown, accent: palette.cloakBrown, hose: palette.hose },
  townsfolk: { tunic: palette.tunicTan, accent: palette.skirtBrown, hose: palette.hose },
}

const FEM_TUNICS = [palette.tunicTan, palette.skirtBrown, palette.skirtGreen, palette.tunicRust]
const MASC_TUNICS = [palette.tunicBrown, palette.tunicGreen, palette.tunicOlive, palette.tunicTan]

/**
 * Stylized townsfolk coherent with half-timber buildings:
 * earth-tone cloth, aprons, kerchiefs / hats — not capsule primitives.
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

  const skin = mat(palette.skin, { rough: 0.88 })
  const tunic = cloth(tunicColor)
  const hose = cloth(look.hose)
  const apronMat = cloth(palette.apron)
  const hairCol = [palette.hairDark, palette.hairBrown, palette.hairAuburn][seed % 3]
  const hair = mat(hairCol, { rough: 0.9 })

  // --- Legs / hose ---
  const legL = new THREE.Mesh(new THREE.CapsuleGeometry(0.07, 0.48, 3, 6), hose)
  legL.position.set(-0.1, 0.4, 0)
  legL.castShadow = true
  const legR = legL.clone()
  legR.position.x = 0.1
  group.add(legL, legR)

  // Boots
  const boot = mat(palette.timber, { rough: 0.9 })
  for (const x of [-0.1, 0.1]) {
    const b = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.1, 0.22), boot)
    b.position.set(x, 0.06, 0.04)
    b.castShadow = true
    group.add(b)
  }

  // --- Torso ---
  if (style === 'feminine') {
    // Long dress / skirt silhouette
    const skirt = new THREE.Mesh(
      new THREE.CylinderGeometry(0.38, 0.48, 0.95, 10),
      tunic,
    )
    skirt.position.y = 0.72
    skirt.castShadow = true
    group.add(skirt)

    const bodice = new THREE.Mesh(new THREE.CapsuleGeometry(0.22, 0.42, 4, 8), tunic)
    bodice.position.y = 1.28
    bodice.castShadow = true
    group.add(bodice)

    // Cream apron (reference townsfolk)
    if (occupation !== 'blacksmith') {
      const apron = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.55, 0.04), apronMat)
      apron.position.set(0, 0.95, 0.22)
      apron.castShadow = true
      group.add(apron)
      // Apron ties
      const tie = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.04, 0.03), apronMat)
      tie.position.set(0, 1.2, 0.2)
      group.add(tie)
    }
  } else {
    // Hip-length tunic + hose
    const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.24, 0.55, 4, 8), tunic)
    body.position.y = 1.05
    body.castShadow = true
    group.add(body)

    // Tunic flare at hips
    const flare = new THREE.Mesh(
      new THREE.CylinderGeometry(0.28, 0.34, 0.35, 8),
      tunic,
    )
    flare.position.y = 0.72
    flare.castShadow = true
    group.add(flare)

    if (occupation === 'cart_driver') {
      const cloak = new THREE.Mesh(
        new THREE.BoxGeometry(0.55, 0.7, 0.12),
        cloth(palette.cloakBrown),
      )
      cloak.position.set(0, 1.15, -0.18)
      cloak.castShadow = true
      group.add(cloak)
    }
  }

  // Blacksmith leather apron (both styles)
  if (occupation === 'blacksmith') {
    const leather = cloth(0x3a3228)
    const apron = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.58, 0.05), leather)
    apron.position.set(0, 0.98, 0.24)
    apron.castShadow = true
    group.add(apron)
  }

  // --- Arms ---
  const sleeve = occupation === 'blacksmith' ? cloth(0x3a3836) : tunic
  const armL = new THREE.Mesh(new THREE.CapsuleGeometry(0.055, 0.42, 3, 6), sleeve)
  armL.position.set(-0.34, 1.18, 0)
  armL.rotation.z = 0.22
  armL.castShadow = true
  const armR = armL.clone()
  armR.position.x = 0.34
  armR.rotation.z = -0.22
  group.add(armL, armR)

  // Hands
  for (const x of [-0.4, 0.4]) {
    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.055, 6, 5), skin)
    hand.position.set(x, 0.92, 0.02)
    group.add(hand)
  }

  // --- Head ---
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.175, 12, 10), skin)
  head.position.y = 1.72
  head.castShadow = true
  group.add(head)

  const eyeMat = mat(0x1c1814, { rough: 0.55 })
  const eyeL = new THREE.Mesh(new THREE.SphereGeometry(0.025, 6, 5), eyeMat)
  eyeL.position.set(-0.055, 1.74, 0.15)
  const eyeR = eyeL.clone()
  eyeR.position.x = 0.055
  group.add(eyeL, eyeR)

  // Hair / head covering
  if (style === 'feminine') {
    // Kerchief / coif (reference women)
    const kerchief = cloth(palette.kerchief)
    const scarf = new THREE.Mesh(new THREE.SphereGeometry(0.19, 10, 8), kerchief)
    scarf.position.y = 1.78
    scarf.scale.set(1.05, 0.7, 1.05)
    scarf.castShadow = true
    group.add(scarf)
    // Drape at back
    const drape = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.28, 0.08), kerchief)
    drape.position.set(0, 1.62, -0.14)
    group.add(drape)
    // Hint of hair under kerchief
    const fringe = new THREE.Mesh(new THREE.SphereGeometry(0.08, 6, 5), hair)
    fringe.position.set(0, 1.7, 0.12)
    fringe.scale.set(1.6, 0.4, 0.5)
    group.add(fringe)
  } else if (occupation === 'cart_driver' || occupation === 'blacksmith') {
    const hat = new THREE.Mesh(
      new THREE.CylinderGeometry(0.16, 0.2, 0.14, 10),
      cloth(palette.cloakBrown),
    )
    hat.position.y = 1.9
    hat.castShadow = true
    group.add(hat)
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.03, 12), cloth(palette.timber))
    brim.position.y = 1.84
    group.add(brim)
  } else {
    const hairMesh = new THREE.Mesh(new THREE.SphereGeometry(0.185, 10, 8), hair)
    hairMesh.position.y = 1.78
    hairMesh.scale.set(1.05, 0.65, 1.08)
    hairMesh.castShadow = true
    group.add(hairMesh)
  }

  // Baker flour dusting / shoulder basket
  if (occupation === 'baker') {
    const flour = cloth(palette.apron)
    const dust = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.08, 0.2), flour)
    dust.position.set(0, 1.42, 0.18)
    group.add(dust)
  }

  if (occupation === 'baker' || occupation === 'merchant' || occupation === 'townsfolk') {
    const basket = new THREE.Mesh(
      new THREE.CylinderGeometry(0.14, 0.12, 0.16, 8),
      materials.woodPlain,
    )
    basket.position.set(style === 'feminine' ? 0.38 : 0.42, 0.95, 0.12)
    basket.castShadow = true
    group.add(basket)
    if (occupation === 'baker') {
      const loaf = new THREE.Mesh(
        new THREE.CapsuleGeometry(0.05, 0.08, 3, 6),
        materials.bread,
      )
      loaf.rotation.z = Math.PI / 2
      loaf.position.copy(basket.position)
      loaf.position.y += 0.12
      group.add(loaf)
    }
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
