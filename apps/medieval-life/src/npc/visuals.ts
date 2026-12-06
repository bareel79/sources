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
  const skin = mat(0xc4a07a, { rough: 0.85 })
  const cloth = mat(tunicColor, { rough: 0.9 })
  const hair = mat(seed % 2 === 0 ? 0x2a2218 : 0x5a4030, { rough: 0.9 })

  const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.28, 0.7, 4, 8), cloth)
  body.position.y = 0.95
  body.castShadow = true
  group.add(body)

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 8), skin)
  head.position.y = 1.65
  head.castShadow = true
  group.add(head)

  const hairMesh = new THREE.Mesh(new THREE.SphereGeometry(0.23, 8, 6), hair)
  hairMesh.position.y = 1.72
  hairMesh.scale.set(1, 0.6, 1)
  group.add(hairMesh)

  // Simple arms
  const armL = new THREE.Mesh(new THREE.CapsuleGeometry(0.07, 0.35, 3, 6), cloth)
  armL.position.set(-0.38, 1.05, 0)
  armL.rotation.z = 0.2
  group.add(armL)
  const armR = armL.clone()
  armR.position.x = 0.38
  armR.rotation.z = -0.2
  group.add(armR)

  // Legs
  const legL = new THREE.Mesh(
    new THREE.CapsuleGeometry(0.09, 0.4, 3, 6),
    mat(0x3a3028, { rough: 0.9 }),
  )
  legL.position.set(-0.12, 0.35, 0)
  group.add(legL)
  const legR = legL.clone()
  legR.position.x = 0.12
  group.add(legR)

  // Occupation props
  if (occupation === 'baker' || occupation === 'townsfolk') {
    const basket = new THREE.Mesh(
      new THREE.CylinderGeometry(0.16, 0.14, 0.18, 8),
      mat(palette.wood, { rough: 0.85 }),
    )
    basket.position.set(0.42, 0.95, 0.15)
    group.add(basket)
  }
  if (occupation === 'blacksmith') {
    const apron = new THREE.Mesh(
      new THREE.BoxGeometry(0.45, 0.5, 0.08),
      mat(palette.apron, { rough: 0.9 }),
    )
    apron.position.set(0, 0.95, 0.22)
    group.add(apron)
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
