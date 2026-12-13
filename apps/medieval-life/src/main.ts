import './style.css'
import * as THREE from 'three'
import { buildTown, findCartRig } from './world/town'
import { CartNavigator } from './world/cart'
import { WalkControls } from './player/controls'
import { Market } from './economy/market'
import { createTownsfolk, type LifeEvent } from './npc/agent'
import { LearningLedger } from './npc/memory'
import { ChickenFlock } from './animals/chickens'
import { TownDonkey } from './animals/donkey'
import { Hud, createStartOverlay } from './ui/hud'
import { mountHunyuanCharacter, preloadHunyuan } from './assets/hunyuan'

const app = document.querySelector<HTMLDivElement>('#app')!
app.innerHTML = ''

const renderer = new THREE.WebGLRenderer({ antialias: true })
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
renderer.setSize(window.innerWidth, window.innerHeight)
renderer.shadowMap.enabled = true
renderer.shadowMap.type = THREE.PCFSoftShadowMap
renderer.outputColorSpace = THREE.SRGBColorSpace
renderer.toneMapping = THREE.ACESFilmicToneMapping
renderer.toneMappingExposure = 1.08
app.appendChild(renderer.domElement)

const scene = new THREE.Scene()
const camera = new THREE.PerspectiveCamera(48, window.innerWidth / window.innerHeight, 0.1, 240)

// Pale sky over a warm horizon — golden hour, not a flat beige wash.
scene.background = new THREE.Color(0x8eb6d2)
scene.fog = new THREE.Fog(0xe7d4b4, 70, 150)
scene.add(makeSky())

// Key light from the left of the street view, low enough for long warm shadows.
const hemi = new THREE.HemisphereLight(0xc5daf0, 0x6a5a3c, 0.42)
scene.add(hemi)

const sun = new THREE.DirectionalLight(0xffb15e, 2.25)
sun.position.set(-26, 14, 18)
sun.castShadow = true
sun.shadow.mapSize.set(2048, 2048)
sun.shadow.bias = -0.00025
sun.shadow.normalBias = 0.04
sun.shadow.camera.near = 2
sun.shadow.camera.far = 150
sun.shadow.camera.left = -50
sun.shadow.camera.right = 50
sun.shadow.camera.top = 40
sun.shadow.camera.bottom = -40
sun.target.position.set(0, 1, -4)
scene.add(sun)
scene.add(sun.target)

const fill = new THREE.DirectionalLight(0xc9d4e0, 0.32)
fill.position.set(18, 10, -8)
scene.add(fill)

const bounce = new THREE.DirectionalLight(0xf0d2a4, 0.34)
bounce.position.set(6, 3, 16)
scene.add(bounce)

const town = buildTown(scene)
const market = new Market()
// Concrete dawn problems: empty bread stall, vegetables still for sale, tools low.
market.stalls.bakery.amount = 0
market.stalls.produce.amount = 6
market.stalls.blacksmith.amount = 3

const ledger = new LearningLedger()
const agents = createTownsfolk(scene, town.anchors, town.homes)
for (const agent of agents) {
  agent.setCollision(town.collision)
  agent.setLedger(ledger)
}

const chickens = new ChickenFlock(town.anchors.chickenArea, 5)
const donkey = new TownDonkey(town.collision, 2.7, 11.4)
scene.add(donkey.group)
// Concrete problem: hungry chickens
chickens.hunger = 0.85
chickens.setCollision(town.collision)
scene.add(chickens.group)

const cartRig = findCartRig(town.root)
const cartNav =
  cartRig != null
    ? new CartNavigator(cartRig, town.anchors.cartPath, town.collision, town.cartCollider)
    : null
// Concrete problem: heavy barrel still blocking
const barrelMoved = { value: false }
const heavyBarrel = town.root.getObjectByName('heavyBarrel')
const heavyBarrelCollider = town.collision.colliders.find((c) => c.label === 'heavyBarrel')

const controls = new WalkControls(camera, renderer.domElement)
controls.collision = town.collision

const hud = new Hud(document.body)
hud.bindLedger(ledger)
hud.syncMarket(market)
hud.syncNeeds(agents.map((agent) => agent.needRow()))
market.onChange(() => hud.syncMarket(market))

const eventLog = (partial: Omit<LifeEvent, 'time'>) => {
  hud.pushEvent({ ...partial, time: performance.now() / 1000 })
}

createStartOverlay(document.body, () => {
  running = true
  controls.requestLock()
  eventLog({
    kind: 'action',
    text: 'Aube : étal de pain vide, poules affamées, tonneau lourd, Marta épuisée, soif à la fontaine.',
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
let running = false

function animateSmoke(t: number) {
  for (let i = 0; i < town.smokePuffs.length; i++) {
    const puff = town.smokePuffs[i]
    const base = (puff.userData.base as THREE.Vector3 | undefined) ?? puff.position
    const phase = (puff.userData.phase as number | undefined) ?? i * 0.4
    const cycle = (t * 0.32 + phase) % 2.6
    puff.position.set(
      base.x + Math.sin(t * 0.45 + phase) * 0.22,
      base.y + cycle,
      base.z + Math.cos(t * 0.28 + phase) * 0.16,
    )
    const m = puff.material as THREE.MeshStandardMaterial
    m.opacity = 0.28 * (1 - cycle / 2.6)
    puff.scale.setScalar(0.65 + (cycle / 2.6) * 0.4)
  }
  for (const sign of town.hangingSigns) {
    sign.rotation.z = Math.sin(t * 1.15) * 0.05
  }
}

function stepSim(dt: number, t: number) {
  controls.update(dt)
  hud.setLocked(controls.isLocked)
  animateSmoke(t)
  if (running) {
    chickens.update(dt)
    donkey.update(dt)
    hud.syncNeeds(agents.map((agent) => agent.needRow()))
  }

  if (running && barrelMoved.value && heavyBarrel) {
    heavyBarrel.position.lerp(new THREE.Vector3(5.2, 0.35, 1.0), 1 - Math.pow(0.05, dt))
    if (heavyBarrelCollider && heavyBarrelCollider.kind === 'circle') {
      heavyBarrelCollider.x = heavyBarrel.position.x
      heavyBarrelCollider.z = heavyBarrel.position.z
    }
  }

  // Cart follows a street loop around the fountain; never lerps through solids
  if (running) cartNav?.update(dt)

  if (running) {
    for (const agent of agents) {
      agent.update(dt, t, town.anchors, market, agents, eventLog, {
        chickenHunger: chickens.hunger,
        feedChickens: () => chickens.feed(),
        cartRig,
        barrelMoved,
      })
    }
  }

  if (controls.isLocked && camera.position.y < 2.2) {
    camera.position.y += Math.sin(t * 9) * 0.003
  }

  renderer.render(scene, camera)
}

function tick() {
  const dt = Math.min(clock.getDelta(), 0.05)
  stepSim(dt, clock.elapsedTime)
  requestAnimationFrame(tick)
}

async function bootHunyuan() {
  try {
    await preloadHunyuan()
    for (const agent of agents) {
      mountHunyuanCharacter(agent.mesh, agent.style)
    }
    chickens.mountHunyuan()
    donkey.mountHunyuan()
    eventLog({
      kind: 'action',
      text: 'Figurants chargés — habitants, enfants, poules et âne.',
    })
  } catch (err) {
    console.error('Hunyuan load failed; keeping procedural visuals', err)
    eventLog({
      kind: 'action',
      text: 'Chargement Hunyuan impossible — maillages procéduraux conservés.',
    })
  }
}

tick()
void bootHunyuan()

/** Gradient sky: cool zenith, warm golden horizon. */
function makeSky() {
  const canvas = document.createElement('canvas')
  canvas.width = 8
  canvas.height = 512
  const ctx = canvas.getContext('2d')!
  const gradient = ctx.createLinearGradient(0, 0, 0, 512)
  // Equator is the horizon. Blue arrives within a few degrees so a level view sees sky, not haze.
  gradient.addColorStop(0, '#5b94be')
  gradient.addColorStop(0.42, '#7eafd2')
  gradient.addColorStop(0.478, '#e8c48a')
  gradient.addColorStop(0.5, '#f6e4c4')
  gradient.addColorStop(0.522, '#e8c48a')
  gradient.addColorStop(0.58, '#7eafd2')
  gradient.addColorStop(1, '#5b94be')
  ctx.fillStyle = gradient
  ctx.fillRect(0, 0, 8, 512)
  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  const sky = new THREE.Mesh(
    new THREE.SphereGeometry(190, 28, 20),
    new THREE.MeshBasicMaterial({ map: tex, side: THREE.BackSide, depthWrite: false, fog: false }),
  )
  sky.frustumCulled = false
  return sky
}
