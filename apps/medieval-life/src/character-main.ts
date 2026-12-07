import './style.css'
import * as THREE from 'three'
import { ReferenceCharacter, type CharacterMode } from './character/reference-character'

const app = document.querySelector<HTMLDivElement>('#app')!
app.innerHTML = ''

const renderer = new THREE.WebGLRenderer({ antialias: true })
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
renderer.setSize(window.innerWidth, window.innerHeight)
renderer.shadowMap.enabled = true
renderer.shadowMap.type = THREE.PCFSoftShadowMap
renderer.outputColorSpace = THREE.SRGBColorSpace
renderer.toneMapping = THREE.ACESFilmicToneMapping
renderer.toneMappingExposure = 1.05
app.appendChild(renderer.domElement)

const scene = new THREE.Scene()
scene.background = new THREE.Color(0xe7e2da)
scene.fog = new THREE.Fog(0xe7e2da, 12, 28)

const camera = new THREE.PerspectiveCamera(42, window.innerWidth / window.innerHeight, 0.1, 40)
camera.position.set(1.7, 1.15, 2.7)

scene.add(new THREE.HemisphereLight(0xfff4e8, 0x8a7a68, 0.55))
const sun = new THREE.DirectionalLight(0xfff0dd, 1.35)
sun.position.set(-4, 6, 3)
sun.castShadow = true
sun.shadow.mapSize.set(1024, 1024)
scene.add(sun)
scene.add(new THREE.DirectionalLight(0xc8d4e0, 0.35).translateX(4).translateY(3).translateZ(-2))

const floor = new THREE.Mesh(
  new THREE.CircleGeometry(6, 40),
  new THREE.MeshStandardMaterial({ color: 0xc2a078, roughness: 0.9 }),
)
floor.rotation.x = -Math.PI / 2
floor.receiveShadow = true
scene.add(floor)

const wall = new THREE.Mesh(
  new THREE.PlaneGeometry(8, 3.2),
  new THREE.MeshStandardMaterial({ color: 0xf4f1ec, roughness: 0.95 }),
)
wall.position.set(0, 1.6, -1.6)
wall.receiveShadow = true
scene.add(wall)

const character = new ReferenceCharacter()
scene.add(character.group)

const caption = document.createElement('div')
caption.style.cssText =
  'position:fixed;left:16px;top:16px;padding:10px 14px;background:rgba(20,16,12,0.78);color:#f3efe6;font:14px/1.4 system-ui,sans-serif;border-radius:8px;max-width:280px'
document.body.appendChild(caption)

const labels: Record<CharacterMode, string> = {
  tpose: 'Pose en T — le modèle de référence',
  idle: 'Au repos',
  walk: 'Marche',
}

const schedule: Array<{ mode: CharacterMode; seconds: number }> = [
  { mode: 'tpose', seconds: 2.4 },
  { mode: 'idle', seconds: 2.2 },
  { mode: 'walk', seconds: 8 },
]
let scheduleIndex = 0
let scheduleLeft = schedule[0].seconds
character.mode = 'tpose'

const home = new THREE.Vector3(0, 0, 0)
const clock = new THREE.Clock()
let walkDir = 1

function tick() {
  const dt = Math.min(clock.getDelta(), 0.05)
  scheduleLeft -= dt
  if (scheduleLeft <= 0) {
    scheduleIndex = (scheduleIndex + 1) % schedule.length
    const step = schedule[scheduleIndex]
    character.mode = step.mode
    scheduleLeft = step.seconds
    if (step.mode === 'walk') {
      character.group.position.copy(home)
      walkDir = 1
    }
  }
  caption.textContent = labels[character.mode]

  if (character.mode === 'walk') {
    if (character.group.position.z > 1.5) walkDir = -1
    if (character.group.position.z < -1.1) walkDir = 1
    character.face(walkDir > 0 ? 0 : Math.PI)
  } else {
    character.group.position.lerp(home, 1 - Math.pow(0.05, dt))
    character.face(0.35)
  }

  character.update(dt)
  camera.lookAt(0, 0.95, 0)
  renderer.render(scene, camera)
  requestAnimationFrame(tick)
}

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight
  camera.updateProjectionMatrix()
  renderer.setSize(window.innerWidth, window.innerHeight)
})

tick()
