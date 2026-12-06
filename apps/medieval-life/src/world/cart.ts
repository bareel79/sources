import * as THREE from 'three'
import type { BoxCollider, CollisionWorld } from './collision'

/** Half-extents used for the cart's blocking box (player/NPC). */
export const CART_HALF_W = 2.2
export const CART_HALF_D = 1.0
/**
 * Clearance radius for cart center vs solids.
 * Fountain is r≈2.75 → keep centers ≥ ~5.5 from plaza origin.
 * Path stays outside stalls (x≈±5.5) by using |x|≈7.5 on the sides.
 */
export const CART_RADIUS = 1.85

/**
 * Street loop that stays clear of the fountain, stalls, and buildings.
 */
export function buildCartPath(): THREE.Vector3[] {
  return [
    new THREE.Vector3(0, 0, 14),
    new THREE.Vector3(7.5, 0, 8),
    new THREE.Vector3(7.5, 0, -6),
    new THREE.Vector3(0, 0, -16),
    new THREE.Vector3(-7.5, 0, -6),
    new THREE.Vector3(-7.5, 0, 8),
  ]
}

/** True if a cart-sized circle at (x,z) hits any non-cart collider. */
export function cartOverlapsObstacles(
  collision: CollisionWorld,
  x: number,
  z: number,
  skip?: BoxCollider,
): boolean {
  return collision.isBlockedExcluding(x, z, CART_RADIUS, skip)
}

/**
 * Push a cart-sized agent out of solids (ignores the cart's own collider).
 */
export function resolveCartPosition(
  collision: CollisionWorld,
  x: number,
  z: number,
  skip?: BoxCollider,
): { x: number; z: number } {
  return collision.resolveExcluding(x, z, CART_RADIUS, skip)
}

/**
 * Find the nearest path waypoint that is free of obstacles.
 */
export function snapCartToStreet(
  collision: CollisionWorld,
  path: THREE.Vector3[],
  skip?: BoxCollider,
): THREE.Vector3 {
  for (const p of path) {
    if (!cartOverlapsObstacles(collision, p.x, p.z, skip)) {
      return p.clone()
    }
  }
  // Fallback: south street, then resolve outward
  const fallback = resolveCartPosition(collision, 0, -14, skip)
  return new THREE.Vector3(fallback.x, 0, fallback.z)
}

/**
 * Sequential waypoint follower for the horse cart.
 * Moves along path edges (no cross-plaza lerps) and resolves against solids each step.
 */
export class CartNavigator {
  waypointIndex = 0
  readonly speed = 2.8
  readonly rig: THREE.Object3D
  readonly path: THREE.Vector3[]
  readonly collision: CollisionWorld
  readonly collider: BoxCollider

  constructor(
    rig: THREE.Object3D,
    path: THREE.Vector3[],
    collision: CollisionWorld,
    collider: BoxCollider,
  ) {
    this.rig = rig
    this.path = path
    this.collision = collision
    this.collider = collider
    const spawn = snapCartToStreet(collision, path, collider)
    this.rig.position.set(spawn.x, 0, spawn.z)
    // Face toward the next waypoint
    const next = path[1] ?? path[0]
    const dx = next.x - spawn.x
    const dz = next.z - spawn.z
    if (dx * dx + dz * dz > 1e-4) {
      this.rig.rotation.y = Math.atan2(dx, dz)
    }
    this.syncCollider()
  }

  /** Advance along the loop; call every frame whether or not a driver is "on duty". */
  update(dt: number) {
    if (this.path.length === 0) return

    const target = this.path[this.waypointIndex]
    const pos = this.rig.position
    const dx = target.x - pos.x
    const dz = target.z - pos.z
    const dist = Math.hypot(dx, dz)

    if (dist < 0.65) {
      this.waypointIndex = (this.waypointIndex + 1) % this.path.length
    } else {
      const step = Math.min(dist, this.speed * dt)
      const wantX = (dx / dist) * step
      const wantZ = (dz / dist) * step
      // Slide move ignoring the cart's own box
      const next = this.collision.moveWithSlideExcluding(
        pos.x,
        pos.z,
        wantX,
        wantZ,
        CART_RADIUS,
        this.collider,
      )
      pos.x = next.x
      pos.z = next.z

      // Hard safety: never remain inside fountain / buildings
      const fixed = resolveCartPosition(this.collision, pos.x, pos.z, this.collider)
      pos.x = fixed.x
      pos.z = fixed.z

      this.rig.rotation.y = Math.atan2(dx, dz)
    }

    this.syncCollider()
  }

  syncCollider() {
    const yaw = this.rig.rotation.y
    // Collider center slightly toward the horse (local +X)
    const cx = this.rig.position.x + Math.sin(yaw) * 0.4
    const cz = this.rig.position.z + Math.cos(yaw) * 0.4
    this.collision.setBox(this.collider, cx, cz, CART_HALF_W, CART_HALF_D)
  }
}
