import * as THREE from 'three'

/** Axis-aligned footprint collider (XZ). Height is ignored for ground agents. */
export interface BoxCollider {
  kind: 'box'
  minX: number
  maxX: number
  minZ: number
  maxZ: number
  /** Optional label for debugging */
  label?: string
}

export interface CircleCollider {
  kind: 'circle'
  x: number
  z: number
  radius: number
  label?: string
}

export type Collider = BoxCollider | CircleCollider

export class CollisionWorld {
  readonly colliders: Collider[] = []

  addBox(
    cx: number,
    cz: number,
    halfW: number,
    halfD: number,
    label?: string,
  ): BoxCollider {
    const c: BoxCollider = {
      kind: 'box',
      minX: cx - halfW,
      maxX: cx + halfW,
      minZ: cz - halfD,
      maxZ: cz + halfD,
      label,
    }
    this.colliders.push(c)
    return c
  }

  /** World-space AABB for a yawed rectangle footprint. */
  addOrientedBox(
    cx: number,
    cz: number,
    halfW: number,
    halfD: number,
    yaw: number,
    label?: string,
  ): BoxCollider {
    const corners: [number, number][] = [
      [-halfW, -halfD],
      [halfW, -halfD],
      [halfW, halfD],
      [-halfW, halfD],
    ]
    const cos = Math.cos(yaw)
    const sin = Math.sin(yaw)
    let minX = Infinity
    let maxX = -Infinity
    let minZ = Infinity
    let maxZ = -Infinity
    for (const [lx, lz] of corners) {
      const wx = cx + lx * cos - lz * sin
      const wz = cz + lx * sin + lz * cos
      minX = Math.min(minX, wx)
      maxX = Math.max(maxX, wx)
      minZ = Math.min(minZ, wz)
      maxZ = Math.max(maxZ, wz)
    }
    const c: BoxCollider = { kind: 'box', minX, maxX, minZ, maxZ, label }
    this.colliders.push(c)
    return c
  }

  addCircle(x: number, z: number, radius: number, label?: string): CircleCollider {
    const c: CircleCollider = { kind: 'circle', x, z, radius, label }
    this.colliders.push(c)
    return c
  }

  /** Move a dynamic box collider (e.g. cart) by rewriting its AABB. */
  setBox(c: BoxCollider, cx: number, cz: number, halfW: number, halfD: number) {
    c.minX = cx - halfW
    c.maxX = cx + halfW
    c.minZ = cz - halfD
    c.maxZ = cz + halfD
  }

  isBlocked(x: number, z: number, radius: number, skip?: Collider): boolean {
    return this.isBlockedExcluding(x, z, radius, skip)
  }

  isBlockedExcluding(
    x: number,
    z: number,
    radius: number,
    skip?: Collider,
  ): boolean {
    for (const c of this.colliders) {
      if (skip && c === skip) continue
      if (overlaps(c, x, z, radius)) return true
    }
    return false
  }

  /**
   * Resolve a circular agent against all colliders.
   * Separates along the shallowest axis (boxes) or radially (circles).
   */
  resolve(x: number, z: number, radius: number, skip?: Collider): { x: number; z: number } {
    return this.resolveExcluding(x, z, radius, skip)
  }

  resolveExcluding(
    x: number,
    z: number,
    radius: number,
    skip?: Collider,
  ): { x: number; z: number } {
    let px = x
    let pz = z
    // Multiple iterations for stacked overlaps
    for (let iter = 0; iter < 4; iter++) {
      let hit = false
      for (const c of this.colliders) {
        if (skip && c === skip) continue
        if (c.kind === 'circle') {
          const dx = px - c.x
          const dz = pz - c.z
          const dist = Math.hypot(dx, dz)
          const minDist = radius + c.radius
          if (dist < minDist && dist > 1e-6) {
            const push = (minDist - dist) / dist
            px += dx * push
            pz += dz * push
            hit = true
          } else if (dist <= 1e-6) {
            px += minDist
            hit = true
          }
        } else {
          const nearestX = THREE.MathUtils.clamp(px, c.minX, c.maxX)
          const nearestZ = THREE.MathUtils.clamp(pz, c.minZ, c.maxZ)
          const dx = px - nearestX
          const dz = pz - nearestZ
          const distSq = dx * dx + dz * dz
          if (distSq >= radius * radius) continue

          // Inside the AABB (center inside solid): push out via shallowest face
          if (px >= c.minX && px <= c.maxX && pz >= c.minZ && pz <= c.maxZ) {
            const left = px - c.minX + radius
            const right = c.maxX - px + radius
            const near = pz - c.minZ + radius
            const far = c.maxZ - pz + radius
            const m = Math.min(left, right, near, far)
            if (m === left) px = c.minX - radius
            else if (m === right) px = c.maxX + radius
            else if (m === near) pz = c.minZ - radius
            else pz = c.maxZ + radius
            hit = true
            continue
          }

          if (distSq < 1e-10) {
            px = c.maxX + radius
            hit = true
            continue
          }
          const dist = Math.sqrt(distSq)
          const push = (radius - dist) / dist
          px += dx * push
          pz += dz * push
          hit = true
        }
      }
      if (!hit) break
    }
    return { x: px, z: pz }
  }

  /**
   * Slide move: try full delta, then X-only, then Z-only.
   * Returns final position.
   */
  moveWithSlide(
    x: number,
    z: number,
    dx: number,
    dz: number,
    radius: number,
    skip?: Collider,
  ): { x: number; z: number } {
    return this.moveWithSlideExcluding(x, z, dx, dz, radius, skip)
  }

  moveWithSlideExcluding(
    x: number,
    z: number,
    dx: number,
    dz: number,
    radius: number,
    skip?: Collider,
  ): { x: number; z: number } {
    const full = this.resolveExcluding(x + dx, z + dz, radius, skip)
    if (!this.isBlockedExcluding(full.x, full.z, radius * 0.98, skip)) {
      return full
    }
    const onlyX = this.resolveExcluding(x + dx, z, radius, skip)
    const onlyZ = this.resolveExcluding(x, z + dz, radius, skip)
    const scoreX = Math.abs(onlyX.x - x)
    const scoreZ = Math.abs(onlyZ.z - z)
    if (scoreX >= scoreZ) return onlyX
    return onlyZ
  }

  /** Find a nearby free point (for NPC retargeting when blocked). */
  findFreeNear(
    x: number,
    z: number,
    radius: number,
    preferX: number,
    preferZ: number,
  ): { x: number; z: number } | null {
    const dirX = preferX - x
    const dirZ = preferZ - z
    const len = Math.hypot(dirX, dirZ) || 1
    const fx = dirX / len
    const fz = dirZ / len
    // Try sides perpendicular to intent
    const px = -fz
    const pz = fx
    const offsets: [number, number][] = [
      [px * 2.2, pz * 2.2],
      [-px * 2.2, -pz * 2.2],
      [fx * -1.5, fz * -1.5],
      [px * 3.5, pz * 3.5],
      [-px * 3.5, -pz * 3.5],
    ]
    for (const [ox, oz] of offsets) {
      const nx = x + ox
      const nz = z + oz
      if (!this.isBlocked(nx, nz, radius)) return { x: nx, z: nz }
    }
    return null
  }
}

function overlaps(c: Collider, x: number, z: number, radius: number): boolean {
  if (c.kind === 'circle') {
    const dx = x - c.x
    const dz = z - c.z
    const minDist = radius + c.radius
    return dx * dx + dz * dz < minDist * minDist
  }
  const nearestX = THREE.MathUtils.clamp(x, c.minX, c.maxX)
  const nearestZ = THREE.MathUtils.clamp(z, c.minZ, c.maxZ)
  const dx = x - nearestX
  const dz = z - nearestZ
  return dx * dx + dz * dz < radius * radius
}
