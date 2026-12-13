import * as THREE from 'three'
import type { CollisionWorld } from '../world/collision'

/**
 * First-person walk / look camera. No player avatar — observe only.
 * WASD move, mouse look (pointer lock), Space/Shift for vertical fly-look.
 * Horizontal motion is blocked by town colliders when near ground.
 */
export class WalkControls {
  readonly camera: THREE.PerspectiveCamera
  readonly domElement: HTMLElement
  collision: CollisionWorld | null = null

  private readonly velocity = new THREE.Vector3()
  private readonly direction = new THREE.Vector3()
  private readonly keys = new Set<string>()
  private euler = new THREE.Euler(0, 0, 0, 'YXZ')
  private locked = false
  private readonly eyeHeight = 1.7
  private readonly walkSpeed = 6.2
  private readonly flySpeed = 5.5
  private readonly bounds = 70
  private readonly radius = 0.4
  /** Above this height, skip ground collision (true fly). */
  private readonly collideCeil = 4.5

  constructor(camera: THREE.PerspectiveCamera, domElement: HTMLElement) {
    this.camera = camera
    this.domElement = domElement
    // Street mouth, looking down the cobbles toward the fountain and steeple.
    this.camera.position.set(0.15, this.eyeHeight, 16.6)
    this.camera.lookAt(0, 1.85, -2)

    window.addEventListener('keydown', this.onKeyDown)
    window.addEventListener('keyup', this.onKeyUp)
    document.addEventListener('pointerlockchange', this.onLockChange)
    this.domElement.addEventListener('mousemove', this.onMouseMove)
  }

  requestLock() {
    this.domElement.requestPointerLock()
  }

  get isLocked() {
    return this.locked
  }

  private onLockChange = () => {
    this.locked = document.pointerLockElement === this.domElement
  }

  private onKeyDown = (e: KeyboardEvent) => {
    this.keys.add(e.code)
  }

  private onKeyUp = (e: KeyboardEvent) => {
    this.keys.delete(e.code)
  }

  private onMouseMove = (e: MouseEvent) => {
    if (!this.locked) return
    const sensitivity = 0.0022
    this.euler.setFromQuaternion(this.camera.quaternion)
    this.euler.y -= e.movementX * sensitivity
    this.euler.x -= e.movementY * sensitivity
    this.euler.x = Math.max(-Math.PI / 2 + 0.05, Math.min(Math.PI / 2 - 0.05, this.euler.x))
    this.camera.quaternion.setFromEuler(this.euler)
  }

  update(dt: number) {
    const flyingUp = this.keys.has('Space')
    const flyingDown = this.keys.has('ShiftLeft') || this.keys.has('ShiftRight')
    const flying = flyingUp || flyingDown
    const speed = flying ? this.flySpeed : this.walkSpeed
    const applyCollision = !!this.collision && this.camera.position.y < this.collideCeil

    this.direction.set(0, 0, 0)
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) this.direction.z -= 1
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) this.direction.z += 1
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) this.direction.x -= 1
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) this.direction.x += 1

    if (this.direction.lengthSq() > 0) {
      this.direction.normalize()
      const forward = new THREE.Vector3()
      const right = new THREE.Vector3()
      this.camera.getWorldDirection(forward)
      if (!flying || applyCollision) forward.y = 0
      forward.normalize()
      right.crossVectors(forward, new THREE.Vector3(0, 1, 0)).normalize()

      this.velocity
        .copy(forward)
        .multiplyScalar(-this.direction.z * speed)
        .addScaledVector(right, this.direction.x * speed)
    } else {
      this.velocity.set(0, 0, 0)
    }

    if (flyingUp) this.velocity.y = this.flySpeed
    else if (flyingDown) this.velocity.y = -this.flySpeed
    else this.velocity.y = 0

    const prevX = this.camera.position.x
    const prevZ = this.camera.position.z
    const dx = this.velocity.x * dt
    const dz = this.velocity.z * dt

    if (applyCollision && this.collision) {
      const next = this.collision.moveWithSlide(prevX, prevZ, dx, dz, this.radius)
      this.camera.position.x = next.x
      this.camera.position.z = next.z
    } else {
      this.camera.position.x += dx
      this.camera.position.z += dz
    }

    this.camera.position.y += this.velocity.y * dt

    if (!flying) {
      this.camera.position.y = THREE.MathUtils.lerp(
        this.camera.position.y,
        this.eyeHeight,
        1 - Math.pow(0.001, dt),
      )
    }

    this.camera.position.x = THREE.MathUtils.clamp(this.camera.position.x, -this.bounds, this.bounds)
    this.camera.position.z = THREE.MathUtils.clamp(this.camera.position.z, -this.bounds, this.bounds)
    this.camera.position.y = THREE.MathUtils.clamp(this.camera.position.y, 0.5, 35)

    // Final ground collision snap if somehow inside
    if (applyCollision && this.collision) {
      const fixed = this.collision.resolve(
        this.camera.position.x,
        this.camera.position.z,
        this.radius,
      )
      this.camera.position.x = fixed.x
      this.camera.position.z = fixed.z
    }
  }

  dispose() {
    window.removeEventListener('keydown', this.onKeyDown)
    window.removeEventListener('keyup', this.onKeyUp)
    document.removeEventListener('pointerlockchange', this.onLockChange)
    this.domElement.removeEventListener('mousemove', this.onMouseMove)
  }
}
