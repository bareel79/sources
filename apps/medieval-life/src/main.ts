import './style.css'
import * as THREE from 'three'
import { buildTown, findCartRig, applyHunyuanFacades } from './world/town'
import { CartNavigator } from './world/cart'
import { WalkControls } from './player/controls'
import { Market } from './economy/market'
import { createTownsfolk, type LifeEvent } from './npc/agent'
import { LearningLedger } from './npc/memory'
import { ChickenFlock } from './animals/chickens'
import { Hud, createStartOverlay } from './ui/hud'
import {
  makeHunyuanGable,
  makeHunyuanWall,
  mountHunyuanCharacter,
  preloadHunyuan,
} from './assets/hunyuan'

const app = document.querySelector<HTMLDivElement>('#app')!
app.innerHTML = ''

const renderer = new THREE.WebGLRenderer({ antialias: true })
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
renderer.setSize(window.innerWidth, window.innerHeight)
renderer.shadowMap.enabled = true
renderer.shadowMap.type = THREE.PCFSoftShadowMap
renderer.outputColorSpace = THREE.SRGBColorSpace
renderer.toneMapping = THREE.ACESFilmicToneMapping
renderer.toneMappingExposure = 1.18
app.appendChild(renderer.domElement)

const scene = new THREE.Scene()
scene.background = new THREE.Color(0xd4c8b0)
scene.fog = new THREE.Fog(0xcfc2a8, 42, 115)

const camera = new THREE.PerspectiveCamera(62, window.innerWidth / window.innerHeight, 0.1, 200)

// Golden-hour key from the left (matches reference), warm bounce from stone/plaster
const hemi = new THREE.HemisphereLight(0xffe8c8, 0x5a6a48, 0.5)
scene.add(hemi)

const sun = new THREE.DirectionalLight(0xffc878, 1.75)
sun.position.set(-30, 22, 12)
sun.castShadow = true
sun.shadow.mapSize.set(2048, 2048)
sun.shadow.bias = -0.0002
sun.shadow.normalBias = 0.035
sun.shadow.camera.near = 2
sun.shadow.camera.far = 130
sun.shadow.camera.left = -45
sun.shadow.camera.right = 45
sun.shadow.camera.top = 45
sun.shadow.camera.bottom = -45
scene.add(sun)

const fill = new THREE.DirectionalLight(0xc8d0d8, 0.28)
fill.position.set(20, 12, -14)
scene.add(fill)

const bounce = new THREE.DirectionalLight(0xe8d4b0, 0.25)
bounce.position.set(8, 4, 18)
scene.add(bounce)

const town = buildTown(scene)
const market = new Market()
// Concrete problem: empty bakery stall at dawn
market.stalls.bakery.amount = 0

const ledger = new LearningLedger()
const agents = createTownsfolk(scene, town.anchors)
for (const agent of agents) {
  agent.setCollision(town.collision)
  agent.setLedger(ledger)
}

const chickens = new ChickenFlock(town.anchors.chickenArea, 5)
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
market.onChange(() => hud.syncMarket(market))

const eventLog = (partial: Omit<LifeEvent, 'time'>) => {
  hud.pushEvent({ ...partial, time: performance.now() / 1000 })
}

createStartOverlay(document.body, () => {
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

function animateSmoke(t: number) {
  for (let i = 0; i < town.smokePuffs.length; i++) {
    const puff = town.smokePuffs[i]
    const base = 5.4 + i * 0.55
    puff.position.y = base + ((t * 0.35 + i) % 2.5)
    puff.position.x = 9.0 + Math.sin(t * 0.4 + i) * 0.28
    const m = puff.material as THREE.MeshStandardMaterial
    m.opacity = 0.32 * (1 - (((t * 0.35 + i) % 2.5) / 2.5))
    puff.scale.setScalar(0.7 + ((t * 0.35 + i) % 2.5) * 0.28)
  }
  for (const sign of town.hangingSigns) {
    sign.rotation.z = Math.sin(t * 1.15) * 0.05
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
    if (heavyBarrelCollider && heavyBarrelCollider.kind === 'circle') {
      heavyBarrelCollider.x = heavyBarrel.position.x
      heavyBarrelCollider.z = heavyBarrel.position.z
    }
  }

  // Cart follows a street loop around the fountain; never lerps through solids
  cartNav?.update(dt)

  for (const agent of agents) {
    agent.update(dt, t, town.anchors, market, agents, eventLog, {
      chickenHunger: chickens.hunger,
      feedChickens: () => chickens.feed(),
      cartRig,
      barrelMoved,
    })
  }

  if (controls.isLocked && camera.position.y < 2.2) {
    camera.position.y += Math.sin(t * 9) * 0.003
  }

  renderer.render(scene, camera)
  requestAnimationFrame(tick)
}

async function bootHunyuan() {
  try {
    await preloadHunyuan()
    for (const agent of agents) {
      mountHunyuanCharacter(agent.mesh, agent.style)
    }
    applyHunyuanFacades(town.root, makeHunyuanWall, makeHunyuanGable)
    chickens.mountHunyuan()
    eventLog({
      kind: 'action',
      text: 'Modèles Hunyuan chargés — habitants, poules et façades colombages.',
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
