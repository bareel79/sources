import * as THREE from 'three'
import type { Market } from '../economy/market'
import type { TownAnchors } from '../world/town'
import type { CollisionWorld } from '../world/collision'
import {
  MemoryBank,
  SOLUTION_RECIPES,
  type ProblemKind,
} from './memory'
import { animateWalk, createNpcMesh, type NpcStyle, type Occupation } from './visuals'

const NPC_RADIUS = 0.38

export interface AgentConfig {
  id: string
  name: string
  occupation: Occupation
  position: THREE.Vector3
  style?: NpcStyle
}

export interface LifeEvent {
  time: number
  text: string
  kind: 'action' | 'learn' | 'help' | 'economy'
}

interface Drives {
  hunger: number
  fatigue: number
  sociability: number
  workNeed: number
}

type Phase = 'idle' | 'move' | 'act' | 'talk' | 'cooperate'

interface Intent {
  problem: ProblemKind
  target: THREE.Vector3
  stepIndex: number
  cooperatingWith?: NpcAgent
}

export class NpcAgent {
  readonly id: string
  readonly name: string
  readonly occupation: Occupation
  readonly mesh: THREE.Group
  readonly memory = new MemoryBank()
  readonly drives: Drives = {
    hunger: 0.2 + Math.random() * 0.3,
    fatigue: Math.random() * 0.2,
    sociability: 0.3 + Math.random() * 0.4,
    workNeed: 0.4 + Math.random() * 0.4,
  }

  private intent: Intent | null = null
  private phase: Phase = 'idle'
  private actTimer = 0
  private walkSeed = Math.random() * 100
  private thinkCooldown = 0
  private stuckTimer = 0
  private readonly speed: number
  private collision: CollisionWorld | null = null

  constructor(cfg: AgentConfig) {
    this.id = cfg.id
    this.name = cfg.name
    this.occupation = cfg.occupation
    const style = cfg.style ?? (cfg.id.length % 2 === 0 ? 'feminine' : 'masculine')
    this.mesh = createNpcMesh(cfg.occupation, cfg.id.length + cfg.name.length, style)
    this.mesh.position.copy(cfg.position)
    this.mesh.position.y = 0
    this.speed = 1.4 + Math.random() * 0.6

    // Seed occupational knowledge
    if (occupationKnows(cfg.occupation, 'restock_bread')) {
      this.memory.remember({
        problem: 'restock_bread',
        ...SOLUTION_RECIPES.restock_bread,
        learnedAt: 0,
        successCount: 2,
      })
    }
    if (occupationKnows(cfg.occupation, 'tend_forge')) {
      this.memory.remember({
        problem: 'tend_forge',
        ...SOLUTION_RECIPES.tend_forge,
        learnedAt: 0,
        successCount: 2,
      })
    }
    if (occupationKnows(cfg.occupation, 'drive_cart')) {
      this.memory.remember({
        problem: 'drive_cart',
        ...SOLUTION_RECIPES.drive_cart,
        learnedAt: 0,
        successCount: 2,
      })
    }
  }

  get position() {
    return this.mesh.position
  }

  setCollision(world: CollisionWorld) {
    this.collision = world
    const fixed = world.resolve(this.mesh.position.x, this.mesh.position.z, NPC_RADIUS)
    this.mesh.position.x = fixed.x
    this.mesh.position.z = fixed.z
  }

  update(
    dt: number,
    time: number,
    anchors: TownAnchors,
    market: Market,
    peers: NpcAgent[],
    log: (e: Omit<LifeEvent, 'time'>) => void,
    extras: {
      chickenHunger: number
      feedChickens: () => void
      cartRig: THREE.Object3D | null
      barrelMoved: { value: boolean }
    },
  ) {
    this.tickDrives(dt)
    this.thinkCooldown -= dt

    if (!this.intent && this.thinkCooldown <= 0) {
      this.selectAction(anchors, market, peers, extras, time, log)
      this.thinkCooldown = 0.6 + Math.random() * 0.8
    }

    if (this.intent) {
      this.pursue(dt, time, anchors, market, peers, log, extras)
    } else {
      // Gentle wander near plaza
      this.wander(dt, anchors.plaza, 3)
    }

    const moving = this.phase === 'move' || this.phase === 'idle'
    animateWalk(this.mesh, time + this.walkSeed, this.phase === 'move')
    if (!moving && this.phase === 'talk') {
      animateWalk(this.mesh, time, false)
    }
  }

  private tickDrives(dt: number) {
    this.drives.hunger = Math.min(1, this.drives.hunger + dt * 0.012)
    this.drives.fatigue = Math.min(1, this.drives.fatigue + dt * 0.008)
    this.drives.sociability = Math.min(1, this.drives.sociability + dt * 0.01)
    this.drives.workNeed = Math.min(1, this.drives.workNeed + dt * 0.015)
  }

  private selectAction(
    anchors: TownAnchors,
    market: Market,
    peers: NpcAgent[],
    extras: { chickenHunger: number; barrelMoved: { value: boolean } },
    time: number,
    log: (e: Omit<LifeEvent, 'time'>) => void,
  ) {
    // Perceive problems ranked by drives + world state
    const candidates: { problem: ProblemKind; score: number; target: THREE.Vector3 }[] = []

    if (this.drives.hunger > 0.55) {
      candidates.push({
        problem: 'browse_market',
        score: this.drives.hunger * 1.2,
        target: anchors.stalls.bakery.clone(),
      })
    }
    if (this.drives.fatigue > 0.65) {
      const spot = anchors.restSpots[Math.floor(Math.random() * anchors.restSpots.length)]
      candidates.push({ problem: 'rest', score: this.drives.fatigue, target: spot.clone() })
    }
    if (this.drives.sociability > 0.6) {
      const other = nearestPeer(this, peers, 12)
      if (other) {
        candidates.push({
          problem: 'socialize',
          score: this.drives.sociability,
          target: other.position.clone(),
        })
      }
    }

    if (this.occupation === 'baker' && (market.isLow('bakery') || this.drives.workNeed > 0.45)) {
      candidates.push({
        problem: 'restock_bread',
        score: 0.9 + this.drives.workNeed,
        target: anchors.bakery.clone(),
      })
    }
    if (this.occupation === 'blacksmith' && (market.isLow('blacksmith') || this.drives.workNeed > 0.45)) {
      candidates.push({
        problem: 'tend_forge',
        score: 0.85 + this.drives.workNeed,
        target: anchors.blacksmith.clone(),
      })
    }
    if (this.occupation === 'merchant' && this.drives.workNeed > 0.4) {
      const stall = market.isLow('produce') ? anchors.stalls.produce : anchors.stalls.bakery
      candidates.push({
        problem: 'browse_market',
        score: 0.7 + this.drives.workNeed * 0.5,
        target: stall.clone(),
      })
    }
    if (this.occupation === 'cart_driver') {
      candidates.push({
        problem: 'drive_cart',
        score: 0.95,
        target: anchors.cartPath[0].clone(),
      })
    }

    // Shared problems anyone can notice
    if (extras.chickenHunger > 0.6 && Math.random() < 0.4) {
      candidates.push({
        problem: 'feed_chickens',
        score: 0.75,
        target: anchors.chickenArea.clone(),
      })
    }
    if (!extras.barrelMoved.value && this.drives.workNeed > 0.5 && Math.random() < 0.25) {
      candidates.push({
        problem: 'move_barrel',
        score: 0.7,
        target: anchors.barrel.clone(),
      })
    }
    if (this.drives.hunger < 0.3 && Math.random() < 0.15) {
      candidates.push({
        problem: 'fetch_water',
        score: 0.5,
        target: anchors.fountain.clone(),
      })
    }

    // Default flânerie
    if (candidates.length === 0) {
      const stalls = Object.values(anchors.stalls)
      const t = stalls[Math.floor(Math.random() * stalls.length)]
      candidates.push({ problem: 'browse_market', score: 0.2, target: t.clone() })
    }

    candidates.sort((a, b) => b.score - a.score)
    const best = candidates[0]

    // Imitation: if we don't know the solution, try learn from a nearby peer who does
    if (!this.memory.knows(best.problem)) {
      const teacher = peers.find(
        (p) => p.id !== this.id && p.memory.knows(best.problem) && p.position.distanceTo(this.position) < 8,
      )
      if (teacher) {
        this.memory.learnFrom(teacher.memory, best.problem, teacher.id, time)
        log({
          kind: 'learn',
          text: `${this.name} imite ${teacher.name} pour ${SOLUTION_RECIPES[best.problem].label}`,
        })
      } else if (Math.random() < 0.55) {
        // Discover by short-term problem solving
        this.memory.remember({
          problem: best.problem,
          ...SOLUTION_RECIPES[best.problem],
          learnedAt: time,
          successCount: 1,
        })
        log({
          kind: 'learn',
          text: `${this.name} découvre comment ${SOLUTION_RECIPES[best.problem].label}`,
        })
      } else {
        // Fail to solve this tick — bump alternative
        this.thinkCooldown = 1.5
        return
      }
    }

    this.intent = {
      problem: best.problem,
      target: best.target,
      stepIndex: 0,
    }
    this.phase = 'move'
  }

  private pursue(
    dt: number,
    time: number,
    anchors: TownAnchors,
    market: Market,
    peers: NpcAgent[],
    log: (e: Omit<LifeEvent, 'time'>) => void,
    extras: {
      chickenHunger: number
      feedChickens: () => void
      cartRig: THREE.Object3D | null
      barrelMoved: { value: boolean }
    },
  ) {
    const intent = this.intent!
    if (this.phase === 'move') {
      const arrived = this.moveToward(intent.target, dt)
      if (arrived) {
        this.phase = intent.problem === 'socialize' ? 'talk' : 'act'
        this.actTimer = intent.problem === 'drive_cart' ? 12 : 2.2 + Math.random() * 1.5
        if (intent.problem === 'move_barrel') {
          const helper = nearestPeer(this, peers, 10)
          if (helper) {
            intent.cooperatingWith = helper
            // Teach helper if needed
            if (!helper.memory.knows('move_barrel')) {
              helper.memory.learnFrom(this.memory, 'move_barrel', this.id, time)
              log({
                kind: 'help',
                text: `${this.name} montre à ${helper.name} comment déplacer le tonneau`,
              })
            } else {
              log({
                kind: 'help',
                text: `${this.name} et ${helper.name} poussent le tonneau ensemble`,
              })
            }
            helper.intent = {
              problem: 'move_barrel',
              target: anchors.barrel.clone(),
              stepIndex: 0,
              cooperatingWith: this,
            }
            helper.phase = 'cooperate'
            helper.actTimer = 3
          }
          this.phase = 'cooperate'
        }
      }
      return
    }

    if (this.phase === 'talk') {
      this.actTimer -= dt
      const other = nearestPeer(this, peers, 4)
      if (other) {
        faceToward(this.mesh, other.position)
        faceToward(other.mesh, this.position)
        // Knowledge transfer while chatting
        if (Math.random() < dt * 0.4) {
          const known = this.memory.all()
          if (known.length > 0) {
            const tip = known[Math.floor(Math.random() * known.length)]
            if (!other.memory.knows(tip.problem)) {
              other.memory.learnFrom(this.memory, tip.problem, this.id, time)
              log({
                kind: 'learn',
                text: `${this.name} enseigne à ${other.name}: ${SOLUTION_RECIPES[tip.problem].label}`,
              })
            }
          }
        }
      }
      if (this.actTimer <= 0) {
        this.drives.sociability = Math.max(0, this.drives.sociability - 0.45)
        this.completeIntent(time, market, log, extras, anchors)
      }
      return
    }

    if (this.phase === 'act' || this.phase === 'cooperate') {
      this.actTimer -= dt
      if (intent.problem === 'drive_cart' && extras.cartRig) {
        this.driveCart(dt, anchors, extras.cartRig)
      }
      if (this.actTimer <= 0) {
        this.completeIntent(time, market, log, extras, anchors)
      }
    }
  }

  private completeIntent(
    time: number,
    market: Market,
    log: (e: Omit<LifeEvent, 'time'>) => void,
    extras: {
      chickenHunger: number
      feedChickens: () => void
      cartRig: THREE.Object3D | null
      barrelMoved: { value: boolean }
    },
    anchors: TownAnchors,
  ) {
    const intent = this.intent!
    const recipe = SOLUTION_RECIPES[intent.problem]
    this.memory.remember({
      problem: intent.problem,
      steps: recipe.steps,
      placeHint: recipe.placeHint,
      learnedAt: time,
      successCount: (this.memory.recall(intent.problem)?.successCount ?? 0) + 1,
    })

    switch (intent.problem) {
      case 'restock_bread': {
        const added = market.restock('bakery', 4)
        this.drives.workNeed = Math.max(0, this.drives.workNeed - 0.55)
        log({ kind: 'economy', text: `${this.name} repose ${added} pains à l’étal` })
        break
      }
      case 'tend_forge': {
        const added = market.restock('blacksmith', 2)
        this.drives.workNeed = Math.max(0, this.drives.workNeed - 0.55)
        log({ kind: 'economy', text: `${this.name} forge ${added} outils` })
        break
      }
      case 'browse_market': {
        const stall = market.isLow('bakery') ? 'produce' : 'bakery'
        if (market.browse(stall as 'bakery' | 'produce', 1)) {
          this.drives.hunger = Math.max(0, this.drives.hunger - 0.4)
          log({ kind: 'action', text: `${this.name} achète aux étals` })
        } else {
          // Problem: empty stall — invent fetch/restock if baker nearby knowledge
          if (!this.memory.knows('restock_bread') && this.occupation !== 'baker') {
            // Seek teacher later; for now try fountain water as consolation
            log({ kind: 'action', text: `${this.name} trouve l’étal vide…` })
          }
          market.restock('produce', 1)
        }
        this.drives.workNeed = Math.max(0, this.drives.workNeed - 0.15)
        break
      }
      case 'fetch_water':
        this.drives.hunger = Math.max(0, this.drives.hunger - 0.15)
        log({ kind: 'action', text: `${this.name} remplit un seau à la fontaine` })
        break
      case 'feed_chickens':
        extras.feedChickens()
        this.drives.workNeed = Math.max(0, this.drives.workNeed - 0.3)
        log({ kind: 'action', text: `${this.name} nourrit les poules` })
        break
      case 'move_barrel':
        extras.barrelMoved.value = true
        // Nudge barrel mesh if present via anchors — handled visually by flag in main
        this.drives.workNeed = Math.max(0, this.drives.workNeed - 0.4)
        log({ kind: 'help', text: `${this.name} a déplacé le tonneau lourd` })
        break
      case 'rest':
        this.drives.fatigue = Math.max(0, this.drives.fatigue - 0.6)
        log({ kind: 'action', text: `${this.name} se repose sur la place` })
        break
      case 'socialize':
        this.drives.sociability = Math.max(0, this.drives.sociability - 0.5)
        break
      case 'drive_cart':
        this.drives.workNeed = Math.max(0, this.drives.workNeed - 0.4)
        log({ kind: 'action', text: `${this.name} termine sa tournée de charrette` })
        break
    }

    this.intent = null
    this.phase = 'idle'
    void anchors
  }

  private driveCart(_dt: number, _anchors: TownAnchors, cartRig: THREE.Object3D) {
    // Cart motion is owned by CartNavigator in main; driver just rides along.
    this.mesh.position.x = cartRig.position.x
    this.mesh.position.z = cartRig.position.z
    this.mesh.position.y = 0
    this.mesh.rotation.y = cartRig.rotation.y
  }

  private moveToward(target: THREE.Vector3, dt: number): boolean {
    const pos = this.mesh.position
    let goalX = target.x
    let goalZ = target.z

    // Keep goals outside solids
    if (this.collision?.isBlocked(goalX, goalZ, NPC_RADIUS)) {
      const free = this.collision.resolve(goalX, goalZ, NPC_RADIUS + 0.15)
      goalX = free.x
      goalZ = free.z
      target.x = goalX
      target.z = goalZ
    }

    const dx = goalX - pos.x
    const dz = goalZ - pos.z
    const dist = Math.hypot(dx, dz)
    if (dist < 0.55) {
      this.stuckTimer = 0
      return true
    }

    const step = Math.min(dist, this.speed * dt)
    const wantX = (dx / dist) * step
    const wantZ = (dz / dist) * step
    const beforeX = pos.x
    const beforeZ = pos.z

    if (this.collision) {
      const next = this.collision.moveWithSlide(pos.x, pos.z, wantX, wantZ, NPC_RADIUS)
      pos.x = next.x
      pos.z = next.z
    } else {
      pos.x += wantX
      pos.z += wantZ
    }

    const moved = Math.hypot(pos.x - beforeX, pos.z - beforeZ)
    if (moved < step * 0.15) {
      this.stuckTimer += dt
      if (this.stuckTimer > 0.7 && this.collision) {
        const detour = this.collision.findFreeNear(pos.x, pos.z, NPC_RADIUS, goalX, goalZ)
        if (detour && this.intent) {
          this.intent.target.set(detour.x, 0, detour.z)
        }
        this.stuckTimer = 0
      }
    } else {
      this.stuckTimer = 0
    }

    faceToward(this.mesh, new THREE.Vector3(goalX, 0, goalZ))
    return false
  }

  private wander(dt: number, center: THREE.Vector3, radius: number) {
    if (!this.intent) {
      const t = performance.now() / 1000 + this.walkSeed
      const tx = center.x + Math.cos(t * 0.2) * radius
      const tz = center.z + Math.sin(t * 0.25) * radius
      this.moveToward(new THREE.Vector3(tx, 0, tz), dt * 0.35)
      this.phase = 'move'
    }
  }
}

function faceToward(obj: THREE.Object3D, target: THREE.Vector3) {
  const dx = target.x - obj.position.x
  const dz = target.z - obj.position.z
  if (dx * dx + dz * dz < 1e-6) return
  obj.rotation.y = Math.atan2(dx, dz)
}

function nearestPeer(self: NpcAgent, peers: NpcAgent[], maxDist: number): NpcAgent | null {
  let best: NpcAgent | null = null
  let bestD = maxDist
  for (const p of peers) {
    if (p.id === self.id) continue
    const d = p.position.distanceTo(self.position)
    if (d < bestD) {
      bestD = d
      best = p
    }
  }
  return best
}

function occupationKnows(occ: Occupation, problem: ProblemKind): boolean {
  if (occ === 'baker' && problem === 'restock_bread') return true
  if (occ === 'blacksmith' && problem === 'tend_forge') return true
  if (occ === 'cart_driver' && problem === 'drive_cart') return true
  return false
}

export function createTownsfolk(
  scene: THREE.Scene,
  anchors: TownAnchors,
): NpcAgent[] {
  const configs: AgentConfig[] = [
    {
      id: 'baker-1',
      name: 'Marta',
      occupation: 'baker',
      style: 'feminine',
      position: anchors.bakery.clone(),
    },
    {
      id: 'smith-1',
      name: 'Jonas',
      occupation: 'blacksmith',
      style: 'masculine',
      position: anchors.blacksmith.clone(),
    },
    {
      id: 'merchant-1',
      name: 'Elise',
      occupation: 'merchant',
      style: 'feminine',
      position: anchors.stalls.produce.clone(),
    },
    {
      id: 'driver-1',
      name: 'Hugo',
      occupation: 'cart_driver',
      style: 'masculine',
      position: anchors.cartPath[0].clone(),
    },
    {
      id: 'town-1',
      name: 'Claire',
      occupation: 'townsfolk',
      style: 'feminine',
      position: new THREE.Vector3(-2, 0, 5),
    },
    {
      id: 'town-2',
      name: 'Pierre',
      occupation: 'townsfolk',
      style: 'masculine',
      position: new THREE.Vector3(2.5, 0, 4),
    },
    {
      id: 'town-3',
      name: 'Anne',
      occupation: 'townsfolk',
      style: 'feminine',
      position: new THREE.Vector3(1, 0, 7),
    },
  ]

  return configs.map((cfg) => {
    const agent = new NpcAgent(cfg)
    scene.add(agent.mesh)
    return agent
  })
}
