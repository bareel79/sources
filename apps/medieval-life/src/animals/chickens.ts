import * as THREE from 'three'
import { mat } from '../world/materials'
import { makeHunyuanChicken } from '../assets/hunyuan'
import type { CollisionWorld } from '../world/collision'

const CHICKEN_RADIUS = 0.2

export class ChickenFlock {
  readonly group = new THREE.Group()
  hunger = 0.3
  private birds: {
    mesh: THREE.Group
    angle: number
    radius: number
    speed: number
    x: number
    z: number
    seed: number
  }[] = []
  private center: THREE.Vector3
  private collision: CollisionWorld | null = null

  constructor(center: THREE.Vector3, count = 5) {
    this.center = center.clone()
    this.group.position.set(0, 0, 0)
    const colors = [0xc4a070, 0xe8e0d0, 0x8a6a40, 0xd0b090, 0xb09070]
    for (let i = 0; i < count; i++) {
      const mesh = makeProceduralChicken(colors[i % colors.length])
      const angle = (i / count) * Math.PI * 2
      const radius = 0.55 + Math.random() * 0.75
      const x = center.x + Math.cos(angle) * radius
      const z = center.z + Math.sin(angle) * radius
      mesh.position.set(x, 0, z)
      this.group.add(mesh)
      this.birds.push({
        mesh,
        angle,
        radius,
        speed: 0.55 + Math.random() * 0.7,
        x,
        z,
        seed: Math.random() * Math.PI * 2,
      })
    }
  }

  /** Swap procedural placeholders for Hunyuan GLB hens (after preload). */
  mountHunyuan() {
    for (const b of this.birds) {
      const next = makeHunyuanChicken()
      next.position.set(b.x, 0, b.z)
      next.rotation.y = b.mesh.rotation.y
      this.group.remove(b.mesh)
      this.group.add(next)
      b.mesh = next
    }
    if (this.collision) this.setCollision(this.collision)
  }

  setCollision(world: CollisionWorld) {
    this.collision = world
    for (const b of this.birds) {
      const fixed = world.resolve(b.x, b.z, CHICKEN_RADIUS)
      b.x = fixed.x
      b.z = fixed.z
      b.mesh.position.x = fixed.x
      b.mesh.position.z = fixed.z
    }
  }

  feed() {
    this.hunger = Math.max(0, this.hunger - 0.7)
  }

  update(dt: number) {
    this.hunger = Math.min(1, this.hunger + dt * 0.02)
    const roam = this.hunger > 0.7 ? 1.25 : 0.9
    const t = performance.now() / 1000
    for (const b of this.birds) {
      b.angle += b.speed * dt * (0.35 + this.hunger * 0.5)
      const wantX = this.center.x + Math.cos(b.angle) * b.radius * roam
      const wantZ = this.center.z + Math.sin(b.angle * 1.1) * b.radius * roam
      const dx = (wantX - b.x) * (1 - Math.pow(0.04, dt))
      const dz = (wantZ - b.z) * (1 - Math.pow(0.04, dt))

      if (this.collision) {
        const next = this.collision.moveWithSlide(b.x, b.z, dx, dz, CHICKEN_RADIUS)
        b.x = next.x
        b.z = next.z
      } else {
        b.x += dx
        b.z += dz
      }

      const moving = Math.abs(dx) + Math.abs(dz) > 0.00015
      b.mesh.position.x = b.x
      b.mesh.position.z = b.z
      const baseY =
        typeof b.mesh.userData.baseY === 'number' ? (b.mesh.userData.baseY as number) : 0
      // Small walk bob; feet stay near cobbles
      b.mesh.position.y =
        baseY + (moving ? Math.abs(Math.sin(t * 10 + b.seed)) * 0.03 : Math.sin(t * 2 + b.seed) * 0.008)
      if (moving) {
        b.mesh.rotation.y = Math.atan2(dx, dz)
        b.mesh.rotation.x = Math.sin(t * 10 + b.seed) * 0.06
      } else {
        b.mesh.rotation.x *= 0.85
      }
    }
  }
}

function makeProceduralChicken(color: number): THREE.Group {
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
  const comb = new THREE.Mesh(
    new THREE.SphereGeometry(0.035, 5, 4),
    mat(0xb03030, { rough: 0.85 }),
  )
  comb.position.set(0.1, 0.28, 0)
  comb.scale.set(1, 0.7, 0.6)
  g.add(comb)
  g.userData.baseY = 0
  return g
}
