import * as THREE from 'three'

/**
 * First-person walk / look camera. No player avatar — observe only.
 * WASD move, mouse look (pointer lock), Space/Shift for vertical fly-look.
 */
export class WalkControls {
  readonly camera: THREE.PerspectiveCamera
  readonly domElement: HTMLElement

  private readonly velocity = new THREE.Vector3()
  private readonly direction = new THREE.Vector3()
  private readonly keys = new Set<string>()
  private euler = new THREE.Euler(0, 0, 0, 'YXZ')
  private locked = false
  private readonly eyeHeight = 1.7
  private readonly walkSpeed = 6.5
  private readonly flySpeed = 5.5
  private readonly bounds = 70

  constructor(camera: THREE.PerspectiveCamera, domElement: HTMLElement) {
    this.camera = camera
    this.domElement = domElement
    this.camera.position.set(0, this.eyeHeight, 14)
    this.camera.lookAt(0, 1.5, 0)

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
    const flying = this.keys.has('Space') || this.keys.has('ShiftLeft') || this.keys.has('ShiftRight')
    const speed = flying ? this.flySpeed : this.walkSpeed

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
      if (!flying) forward.y = 0
      forward.normalize()
      right.crossVectors(forward, new THREE.Vector3(0, 1, 0)).normalize()

      this.velocity
        .copy(forward)
        .multiplyScalar(-this.direction.z * speed)
        .addScaledVector(right, this.direction.x * speed)
    } else {
      this.velocity.set(0, 0, 0)
    }

    if (this.keys.has('Space')) this.velocity.y = this.flySpeed
    else if (this.keys.has('ShiftLeft') || this.keys.has('ShiftRight')) this.velocity.y = -this.flySpeed
    else if (!flying) this.velocity.y = 0

    this.camera.position.addScaledVector(this.velocity, dt)

    // Soft ground clamp when not holding fly keys
    if (!this.keys.has('Space') && !this.keys.has('ShiftLeft') && !this.keys.has('ShiftRight')) {
      this.camera.position.y = THREE.MathUtils.lerp(this.camera.position.y, this.eyeHeight, 1 - Math.pow(0.001, dt))
    }

    this.camera.position.x = THREE.MathUtils.clamp(this.camera.position.x, -this.bounds, this.bounds)
    this.camera.position.z = THREE.MathUtils.clamp(this.camera.position.z, -this.bounds, this.bounds)
    this.camera.position.y = THREE.MathUtils.clamp(this.camera.position.y, 0.5, 35)
  }

  dispose() {
    window.removeEventListener('keydown', this.onKeyDown)
    window.removeEventListener('keyup', this.onKeyUp)
    document.removeEventListener('pointerlockchange', this.onLockChange)
    this.domElement.removeEventListener('mousemove', this.onMouseMove)
  }
}
