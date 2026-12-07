import * as THREE from 'three'

/**
 * Stylised character from the T-pose photo: dark long-sleeve shirt,
 * dark trousers, black socks, short curly light-brown hair.
 * Limbs are separate pivots so the walk is procedural — no skeleton file.
 * About 1.78 m tall.
 */

const skin = new THREE.MeshStandardMaterial({ color: 0xd7b39a, roughness: 0.72 })
const shirt = new THREE.MeshStandardMaterial({ color: 0x1a2230, roughness: 0.84 })
const pants = new THREE.MeshStandardMaterial({ color: 0x151922, roughness: 0.88 })
const socks = new THREE.MeshStandardMaterial({ color: 0x121212, roughness: 0.9 })
const hairMat = new THREE.MeshStandardMaterial({ color: 0xc4a06a, roughness: 0.8 })
const hairDark = new THREE.MeshStandardMaterial({ color: 0xa68448, roughness: 0.85 })
const eyeMat = new THREE.MeshStandardMaterial({ color: 0x2a2420, roughness: 0.4 })

function mesh(geo: THREE.BufferGeometry, material: THREE.Material) {
  const m = new THREE.Mesh(geo, material)
  m.castShadow = true
  m.receiveShadow = true
  return m
}

/** Capsule hanging from the group's origin toward -Y. Returns the distance to the next joint. */
function hang(group: THREE.Group, radius: number, length: number, material: THREE.Material) {
  const piece = mesh(new THREE.CapsuleGeometry(radius, length, 4, 10), material)
  piece.position.y = -(length / 2 + radius * 0.35)
  group.add(piece)
  return length + radius
}

export type CharacterMode = 'tpose' | 'idle' | 'walk'

export class ReferenceCharacter {
  readonly group = new THREE.Group()
  mode: CharacterMode = 'tpose'

  private readonly torso: THREE.Group
  private readonly head: THREE.Group
  private readonly armL: THREE.Group
  private readonly armR: THREE.Group
  private readonly elbowL: THREE.Group
  private readonly elbowR: THREE.Group
  private readonly thighL: THREE.Group
  private readonly thighR: THREE.Group
  private readonly kneeL: THREE.Group
  private readonly kneeR: THREE.Group
  private phase = 0

  constructor() {
    const hips = new THREE.Group()
    hips.position.y = 0.94
    this.group.add(hips)

    this.torso = new THREE.Group()
    hips.add(this.torso)
    const chest = mesh(new THREE.CapsuleGeometry(0.17, 0.4, 5, 12), shirt)
    chest.position.y = 0.3
    chest.scale.set(1.28, 1, 0.86)
    this.torso.add(chest)
    const shoulderBar = mesh(new THREE.CapsuleGeometry(0.07, 0.36, 3, 8), shirt)
    shoulderBar.rotation.z = Math.PI / 2
    shoulderBar.position.y = 0.5
    this.torso.add(shoulderBar)
    // Hem of the shirt over the hips
    const hem = mesh(new THREE.CylinderGeometry(0.18, 0.17, 0.16, 12), shirt)
    hem.position.y = 0.02
    this.torso.add(hem)
    this.torso.add(this.chestMark())

    this.head = new THREE.Group()
    this.head.position.y = 0.62
    this.torso.add(this.head)
    const skull = mesh(new THREE.SphereGeometry(0.115, 16, 14), skin)
    skull.scale.set(0.92, 1.05, 0.96)
    this.head.add(skull)
    this.addFace()
    this.addHair()

    const armSpan = this.makeArm('L')
    this.armL = armSpan.shoulder
    this.elbowL = armSpan.elbow
    const armSpanR = this.makeArm('R')
    this.armR = armSpanR.shoulder
    this.elbowR = armSpanR.elbow
    this.armL.position.set(-0.24, 0.5, 0)
    this.armR.position.set(0.24, 0.5, 0)
    this.torso.add(this.armL, this.armR)

    const legL = this.makeLeg()
    const legR = this.makeLeg()
    this.thighL = legL.thigh
    this.kneeL = legL.knee
    this.thighR = legR.thigh
    this.kneeR = legR.knee
    this.thighL.position.set(-0.09, 0, 0)
    this.thighR.position.set(0.09, 0, 0)
    hips.add(this.thighL, this.thighR)

    this.applyPose(0, 'tpose')
  }

  update(dt: number) {
    if (this.mode === 'walk') this.phase += dt * 5.2
    const moving = this.mode === 'walk'
    this.applyPose(this.phase, this.mode)

    if (!moving) return
    const speed = 1.15
    const dir = new THREE.Vector3(Math.sin(this.group.rotation.y), 0, Math.cos(this.group.rotation.y))
    this.group.position.addScaledVector(dir, speed * dt)
  }

  face(yaw: number) {
    this.group.rotation.y = yaw
  }

  private applyPose(phase: number, mode: CharacterMode) {
    const idle = mode !== 'walk'
    const breath = idle ? Math.sin(phase + performance.now() * 0.002) : Math.sin(phase)
    this.torso.position.y = idle ? breath * 0.008 : Math.abs(Math.sin(phase)) * 0.02
    this.torso.rotation.x = idle ? 0.02 : Math.sin(phase) * 0.04
    this.torso.rotation.y = idle ? breath * 0.03 : Math.sin(phase) * 0.06
    this.head.rotation.y = idle ? breath * 0.08 : Math.sin(phase * 0.5) * 0.05
    this.head.rotation.x = idle ? -0.04 : 0.02

    // Arms are built hanging. T-pose swings them out to the sides.
    this.armL.rotation.z = mode === 'tpose' ? -1.35 : -0.12
    this.armR.rotation.z = mode === 'tpose' ? 1.35 : 0.12
    this.elbowL.rotation.x = mode === 'tpose' ? 0 : -0.25
    this.elbowR.rotation.x = mode === 'tpose' ? 0 : -0.25

    if (mode === 'walk') {
      const s = Math.sin(phase)
      this.thighL.rotation.x = s * 0.55
      this.thighR.rotation.x = -s * 0.55
      this.kneeL.rotation.x = -Math.max(0, -Math.cos(phase)) * 0.75
      this.kneeR.rotation.x = -Math.max(0, Math.cos(phase)) * 0.75
      this.armL.rotation.x = -s * 0.7
      this.armR.rotation.x = s * 0.7
      this.elbowL.rotation.x = -0.35 - Math.max(0, s) * 0.25
      this.elbowR.rotation.x = -0.35 - Math.max(0, -s) * 0.25
      this.armL.rotation.z = -0.08
      this.armR.rotation.z = 0.08
    } else {
      this.thighL.rotation.x = 0
      this.thighR.rotation.x = 0
      this.kneeL.rotation.x = mode === 'tpose' ? 0 : -0.04
      this.kneeR.rotation.x = mode === 'tpose' ? 0 : -0.04
      this.armL.rotation.x = 0
      this.armR.rotation.x = 0
    }
  }

  private makeArm(side: 'L' | 'R') {
    const shoulder = new THREE.Group()
    shoulder.add(mesh(new THREE.SphereGeometry(0.07, 10, 8), shirt))
    const upperLen = hang(shoulder, 0.058, 0.24, shirt)
    const elbow = new THREE.Group()
    elbow.position.y = -upperLen
    elbow.add(mesh(new THREE.SphereGeometry(0.055, 10, 8), shirt))
    const foreLen = hang(elbow, 0.05, 0.2, shirt)
    const wrist = new THREE.Group()
    wrist.position.y = -foreLen
    const hand = mesh(new THREE.SphereGeometry(0.045, 10, 8), skin)
    hand.scale.set(0.85, 1.15, 0.55)
    hand.position.y = -0.02
    wrist.add(hand)
    elbow.add(wrist)
    shoulder.add(elbow)
    void side
    return { shoulder, elbow }
  }

  private makeLeg() {
    const thigh = new THREE.Group()
    thigh.add(mesh(new THREE.SphereGeometry(0.08, 10, 8), pants))
    const thighLen = hang(thigh, 0.078, 0.32, pants)
    const knee = new THREE.Group()
    knee.position.y = -thighLen
    knee.add(mesh(new THREE.SphereGeometry(0.065, 10, 8), pants))
    const shinLen = hang(knee, 0.06, 0.3, pants)
    const ankle = new THREE.Group()
    ankle.position.y = -shinLen
    const sock = mesh(new THREE.CapsuleGeometry(0.048, 0.05, 3, 8), socks)
    sock.position.y = -0.04
    ankle.add(sock)
    const foot = mesh(new THREE.BoxGeometry(0.09, 0.04, 0.18), socks)
    foot.position.set(0, -0.07, 0.04)
    ankle.add(foot)
    knee.add(ankle)
    thigh.add(knee)
    return { thigh, knee }
  }

  private addFace() {
    const eyeL = mesh(new THREE.SphereGeometry(0.016, 8, 8), eyeMat)
    const eyeR = eyeL.clone()
    eyeL.position.set(-0.04, 0.015, 0.105)
    eyeR.position.set(0.04, 0.015, 0.105)
    const nose = mesh(new THREE.SphereGeometry(0.016, 8, 8), skin)
    nose.scale.set(0.8, 0.7, 1.2)
    nose.position.set(0, -0.01, 0.11)
    this.head.add(eyeL, eyeR, nose)
  }

  private addHair() {
    const cap = mesh(new THREE.SphereGeometry(0.12, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.58), hairMat)
    cap.position.y = 0.035
    this.head.add(cap)
    const curls: Array<[number, number, number, number]> = [
      [-0.06, 0.09, 0.03, 0.032],
      [0.05, 0.1, 0.02, 0.03],
      [0.0, 0.12, -0.01, 0.034],
      [-0.03, 0.08, -0.07, 0.028],
      [0.07, 0.06, -0.03, 0.026],
      [-0.08, 0.04, 0.0, 0.026],
    ]
    for (const [x, y, z, r] of curls) {
      const curl = mesh(new THREE.SphereGeometry(r, 8, 8), hairDark)
      curl.position.set(x, y, z)
      this.head.add(curl)
    }
  }

  private chestMark() {
    const canvas = document.createElement('canvas')
    canvas.width = 256
    canvas.height = 128
    const ctx = canvas.getContext('2d')!
    ctx.clearRect(0, 0, 256, 128)
    ctx.strokeStyle = '#8d4034'
    ctx.lineWidth = 6
    ctx.beginPath()
    ctx.ellipse(128, 58, 70, 36, 0, 0, Math.PI * 2)
    ctx.stroke()
    ctx.beginPath()
    ctx.moveTo(78, 58)
    ctx.quadraticCurveTo(128, 28, 178, 58)
    ctx.stroke()
    const tex = new THREE.CanvasTexture(canvas)
    tex.colorSpace = THREE.SRGBColorSpace
    const mat = new THREE.MeshStandardMaterial({
      map: tex,
      transparent: true,
      roughness: 0.8,
      depthWrite: false,
    })
    const badge = mesh(new THREE.PlaneGeometry(0.22, 0.11), mat)
    badge.position.set(0, 0.34, 0.125)
    return badge
  }
}
