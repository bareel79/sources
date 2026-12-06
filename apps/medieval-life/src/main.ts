import './style.css'
import * as THREE from 'three'
import { buildTown, findCartRig } from './world/town'
import { WalkControls } from './player/controls'
import { Market } from './economy/market'
import { createTownsfolk, type LifeEvent } from './npc/agent'
import { ChickenFlock } from './animals/chickens'
import { Hud, createStartOverlay } from './ui/hud'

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
scene.background = new THREE.Color(0xb8c4c8)
scene.fog = new THREE.Fog(0xb8c4c8, 45, 110)

const camera = new THREE.PerspectiveCamera(65, window.innerWidth / window.innerHeight, 0.1, 200)

// Soft overcast / golden-hour blend lighting from the reference
const hemi = new THREE.HemisphereLight(0xdde6ef, 0x4a5a3a, 0.85)
scene.add(hemi)
const sun = new THREE.DirectionalLight(0xffe2b8, 1.15)
sun.position.set(-25, 35, 20)
sun.castShadow = true
sun.shadow.mapSize.set(2048, 2048)
sun.shadow.camera.near = 1
sun.shadow.camera.far = 120
sun.shadow.camera.left = -40
sun.shadow.camera.right = 40
sun.shadow.camera.top = 40
sun.shadow.camera.bottom = -40
scene.add(sun)
const fill = new THREE.DirectionalLight(0xa8b8c8, 0.35)
fill.position.set(20, 15, -10)
scene.add(fill)

const town = buildTown(scene)
const market = new Market()
const agents = createTownsfolk(scene, town.anchors)
const chickens = new ChickenFlock(town.anchors.chickenArea, 5)
scene.add(chickens.group)
const cartRig = findCartRig(town.root)
const barrelMoved = { value: false }
const heavyBarrel = town.root.getObjectByName('heavyBarrel')

const controls = new WalkControls(camera, renderer.domElement)
const hud = new Hud(document.body)
hud.syncMarket(market)
market.onChange(() => hud.syncMarket(market))

const eventLog = (partial: Omit<LifeEvent, 'time'>) => {
  hud.pushEvent({ ...partial, time: performance.now() / 1000 })
}

createStartOverlay(document.body, () => {
  controls.requestLock()
  eventLog({
    kind: 'action',
    text: 'La ville s’éveille — Marta, Jonas et les autres reprennent leurs tâches.',
  })
})

renderer.domElement.addEventListener('click', () => {
  if (!controls.isLocked) controls.requestLock()
})

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight
  camera.updateProjectionMatrix()
  renderer.setSize(window.innerWidth, window.innerHeight)
})

const clock = new THREE.Clock()

function animateSmoke(t: number) {
  for (let i = 0; i < town.smokePuffs.length; i++) {
    const puff = town.smokePuffs[i]
    const base = 5.2 + i * 0.55
    puff.position.y = base + (t * 0.35 + i) % 2.5
    puff.position.x = 8.8 + Math.sin(t * 0.4 + i) * 0.25
    const mat = puff.material as THREE.MeshStandardMaterial
    mat.opacity = 0.35 * (1 - ((t * 0.35 + i) % 2.5) / 2.5)
    const s = 0.7 + ((t * 0.35 + i) % 2.5) * 0.25
    puff.scale.setScalar(s)
  }
  for (const sign of town.hangingSigns) {
    sign.rotation.z = Math.sin(t * 1.2) * 0.04
  }
}

function tick() {
  const dt = Math.min(clock.getDelta(), 0.05)
  const t = clock.elapsedTime

  controls.update(dt)
  hud.setLocked(controls.isLocked)
  animateSmoke(t)
  chickens.update(dt)

  if (barrelMoved.value && heavyBarrel) {
    heavyBarrel.position.lerp(new THREE.Vector3(5.2, 0.35, 1.0), 1 - Math.pow(0.05, dt))
  }

  for (const agent of agents) {
    agent.update(dt, t, town.anchors, market, agents, eventLog, {
      chickenHunger: chickens.hunger,
      feedChickens: () => chickens.feed(),
      cartRig,
      barrelMoved,
    })
  }

  // Gentle camera bob when walking near ground
  if (controls.isLocked && camera.position.y < 2.2) {
    camera.position.y += Math.sin(t * 9) * 0.004
  }

  renderer.render(scene, camera)
  requestAnimationFrame(tick)
}

tick()
