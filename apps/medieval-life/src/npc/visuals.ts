import * as THREE from 'three'
import { mat, palette } from '../world/materials'

export type Occupation =
  | 'baker'
  | 'blacksmith'
  | 'merchant'
  | 'cart_driver'
  | 'townsfolk'

const TUNIC: Record<Occupation, number> = {
  baker: palette.apron,
  blacksmith: 0x3a3a3a,
  merchant: palette.tunicGreen,
  cart_driver: palette.tunicBrown,
  townsfolk: palette.tunicTan,
}

export function createNpcMesh(occupation: Occupation, seed = 0): THREE.Group {
  const group = new THREE.Group()
  const tunicColor = TUNIC[occupation]
  const skin = mat(0xcbb08a, { rough: 0.85 })
  const cloth = mat(tunicColor, { rough: 0.9 })
  const hair = mat(seed % 2 === 0 ? 0x2a2218 : 0x5a4030, { rough: 0.9 })
  const pants = mat(0x3a3028, { rough: 0.9 })

  const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.26, 0.72, 4, 10), cloth)
  body.position.y = 0.98
  body.castShadow = true
  group.add(body)

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.2, 12, 10), skin)
  head.position.y = 1.68
  head.castShadow = true
  group.add(head)

  // Simple face
  const eyeMat = mat(0x1a1814, { rough: 0.6 })
  const eyeL = new THREE.Mesh(new THREE.SphereGeometry(0.03, 6, 5), eyeMat)
  eyeL.position.set(-0.06, 1.7, 0.17)
  const eyeR = eyeL.clone()
  eyeR.position.x = 0.06
  group.add(eyeL, eyeR)

  const hairMesh = new THREE.Mesh(new THREE.SphereGeometry(0.21, 10, 8), hair)
  hairMesh.position.y = 1.76
  hairMesh.scale.set(1.05, 0.55, 1.05)
  group.add(hairMesh)

  const armL = new THREE.Mesh(new THREE.CapsuleGeometry(0.065, 0.38, 3, 6), cloth)
  armL.position.set(-0.36, 1.08, 0)
  armL.rotation.z = 0.18
  armL.castShadow = true
  group.add(armL)
  const armR = armL.clone()
  armR.position.x = 0.36
  armR.rotation.z = -0.18
  group.add(armR)

  const legL = new THREE.Mesh(new THREE.CapsuleGeometry(0.085, 0.42, 3, 6), pants)
  legL.position.set(-0.11, 0.36, 0)
  legL.castShadow = true
  group.add(legL)
  const legR = legL.clone()
  legR.position.x = 0.11
  group.add(legR)

  if (occupation === 'baker' || occupation === 'townsfolk' || occupation === 'merchant') {
    const basket = new THREE.Mesh(
      new THREE.CylinderGeometry(0.15, 0.13, 0.16, 8),
      mat(palette.wood, { rough: 0.85 }),
    )
    basket.position.set(0.4, 0.98, 0.12)
    basket.castShadow = true
    group.add(basket)
  }
  if (occupation === 'blacksmith') {
    const apron = new THREE.Mesh(
      new THREE.BoxGeometry(0.42, 0.48, 0.06),
      mat(palette.apron, { rough: 0.9 }),
    )
    apron.position.set(0, 0.98, 0.2)
    group.add(apron)
  }
  if (occupation === 'cart_driver') {
    const hat = new THREE.Mesh(
      new THREE.CylinderGeometry(0.18, 0.2, 0.12, 10),
      mat(0x4a3428, { rough: 0.85 }),
    )
    hat.position.y = 1.88
    group.add(hat)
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
  const amp = moving ? 0.45 : 0.05
  const swing = Math.sin(t * 8) * amp
  armL.rotation.x = swing
  armR.rotation.x = -swing
  legL.rotation.x = -swing
  legR.rotation.x = swing
}
