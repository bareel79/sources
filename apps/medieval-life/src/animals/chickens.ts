import * as THREE from 'three'
import { mat } from '../world/materials'

export class ChickenFlock {
  readonly group = new THREE.Group()
  hunger = 0.3
  private birds: { mesh: THREE.Group; angle: number; radius: number; speed: number }[] = []
  private center: THREE.Vector3

  constructor(center: THREE.Vector3, count = 5) {
    this.center = center.clone()
    this.group.position.copy(center)
    const colors = [0xc4a070, 0xe8e0d0, 0x8a6a40, 0xd0b090, 0xb09070]
    for (let i = 0; i < count; i++) {
      const mesh = makeChicken(colors[i % colors.length])
      this.group.add(mesh)
      this.birds.push({
        mesh,
        angle: (i / count) * Math.PI * 2,
        radius: 0.8 + Math.random() * 1.4,
        speed: 0.6 + Math.random() * 0.8,
      })
    }
  }

  feed() {
    this.hunger = Math.max(0, this.hunger - 0.7)
  }

  update(dt: number) {
    this.hunger = Math.min(1, this.hunger + dt * 0.02)
    const roam = this.hunger > 0.7 ? 1.6 : 1.0
    for (const b of this.birds) {
      b.angle += b.speed * dt * (0.4 + this.hunger)
      const x = Math.cos(b.angle) * b.radius * roam
      const z = Math.sin(b.angle * 1.1) * b.radius * roam
      b.mesh.position.x = THREE.MathUtils.lerp(b.mesh.position.x, x, 1 - Math.pow(0.02, dt))
      b.mesh.position.z = THREE.MathUtils.lerp(b.mesh.position.z, z, 1 - Math.pow(0.02, dt))
      b.mesh.position.y = Math.abs(Math.sin(performance.now() / 200 + b.angle)) * 0.05
      b.mesh.rotation.y = Math.atan2(
        Math.cos(b.angle + 0.2) - Math.cos(b.angle),
        Math.sin(b.angle * 1.1 + 0.2) - Math.sin(b.angle * 1.1),
      )
    }
    void this.center
  }
}

function makeChicken(color: number): THREE.Group {
  const g = new THREE.Group()
  const body = new THREE.Mesh(
    new THREE.SphereGeometry(0.14, 8, 6),
    mat(color, { rough: 0.9 }),
  )
  body.scale.set(1.2, 0.9, 1)
  body.position.y = 0.14
  body.castShadow = true
  g.add(body)
  const head = new THREE.Mesh(
    new THREE.SphereGeometry(0.07, 6, 5),
    mat(color, { rough: 0.9 }),
  )
  head.position.set(0.12, 0.22, 0)
  g.add(head)
  const beak = new THREE.Mesh(
    new THREE.ConeGeometry(0.025, 0.06, 4),
    mat(0xd4a020, { rough: 0.8 }),
  )
  beak.rotation.z = -Math.PI / 2
  beak.position.set(0.18, 0.2, 0)
  g.add(beak)
  return g
}
