import * as THREE from 'three'
import { mat, palette } from '../world/materials'
import type { CollisionWorld, CircleCollider } from '../world/collision'
import { makeHunyuanDonkey } from '../assets/hunyuan'

const RADIUS = 0.72

/**
 * Grazing donkey. The cast GLB replaces the placeholder after preload.
 * Shoulder height is set in the loader (~1.1 m). Nose-to-tail stays on local Z.
 */
export class TownDonkey {
  readonly group = new THREE.Group()
  private readonly collision: CollisionWorld
  private readonly collider: CircleCollider
  private readonly homeX: number
  private readonly homeZ: number
  private x: number
  private z: number
  private angle: number
  private view: THREE.Group

  constructor(collision: CollisionWorld, x: number, z: number) {
    this.collision = collision
    this.homeX = x
    this.homeZ = z
    const free = collision.resolve(x, z, RADIUS)
    this.x = free.x
    this.z = free.z
    this.angle = Math.random() * Math.PI * 2
    this.view = makePlaceholder()
    this.group.add(this.view)
    this.group.position.set(this.x, 0, this.z)
    this.collider = collision.addCircle(this.x, this.z, RADIUS, 'donkey')
  }

  mountHunyuan() {
    const next = makeHunyuanDonkey()
    this.group.remove(this.view)
    this.view = next
    this.group.add(next)
  }

  update(dt: number) {
    this.angle += dt * 0.18
    const tx = this.homeX + Math.cos(this.angle) * 0.85
    const tz = this.homeZ + Math.sin(this.angle * 0.7) * 0.55
    const dx = (tx - this.x) * (1 - Math.pow(0.08, dt))
    const dz = (tz - this.z) * (1 - Math.pow(0.08, dt))
    const next = this.collision.moveWithSlideExcluding(this.x, this.z, dx, dz, RADIUS, this.collider)
    const moved = Math.hypot(next.x - this.x, next.z - this.z)
    this.x = next.x
    this.z = next.z
    this.collider.x = this.x
    this.collider.z = this.z
    this.group.position.set(this.x, 0, this.z)
    if (moved > 0.002) {
      this.group.rotation.y = Math.atan2(dx, dz)
    }
    const t = performance.now() / 1000
    const baseY = typeof this.view.userData.baseY === 'number' ? this.view.userData.baseY : 0
    const bob = moved > 0.002 ? Math.abs(Math.sin(t * 6)) * 0.02 : Math.sin(t * 1.4) * 0.01
    this.view.position.y = baseY + bob
  }
}

function makePlaceholder() {
  const g = new THREE.Group()
  const hide = mat(palette.tunicBrown, { rough: 0.9 })
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.55, 1.15), hide)
  body.position.set(0, 0.85, 0)
  body.castShadow = true
  g.add(body)
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.32, 0.4), hide)
  head.position.set(0, 1.15, 0.7)
  head.castShadow = true
  g.add(head)
  return g
}
