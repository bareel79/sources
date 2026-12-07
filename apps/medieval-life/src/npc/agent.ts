import * as THREE from 'three'
import type { Market } from '../economy/market'
import type { TownAnchors } from '../world/town'
import type { CollisionWorld } from '../world/collision'
import {
  LearningLedger,
  MemoryBank,
  SOLUTION_RECIPES,
  type ProblemKind,
} from './memory'
import type { NpcHome } from '../world/town'
import {
  animateNpc,
  createNpcMesh,
  isFeminine,
  type NpcPose,
  type NpcStyle,
  type Occupation,
} from './visuals'

const NPC_RADIUS = 0.38

export interface AgentConfig {
  id: string
  name: string
  occupation: Occupation
  position: THREE.Vector3
  style?: NpcStyle
  homeId: string
  /** Optional drive overrides to stage concrete town problems. */
  drives?: Partial<Drives>
}

export interface NeedRow {
  name: string
  hunger: number
  thirst: number
  fatigue: number
  state: string
}

export interface LifeEvent {
  time: number
  text: string
  kind: 'action' | 'learn' | 'help' | 'economy'
}

export interface Drives {
  hunger: number
  thirst: number
  fatigue: number
  sociability: number
  workNeed: number
}

type Phase = 'idle' | 'move' | 'act' | 'talk' | 'cooperate' | 'watch' | 'enter' | 'sleep' | 'leave'

interface Intent {
  problem: ProblemKind
  target: THREE.Vector3
  stepIndex: number
  cooperatingWith?: NpcAgent
  /** True when attempting a problem without prior memory (trial & error). */
  discovering?: boolean
  /** Watching this peer perform a known solution. */
  watching?: NpcAgent
}

export class NpcAgent {
  readonly id: string
  readonly name: string
  readonly occupation: Occupation
  readonly style: NpcStyle
  readonly home: NpcHome
  readonly mesh: THREE.Group
  readonly memory = new MemoryBank()
  readonly drives: Drives

  private intent: Intent | null = null
  private phase: Phase = 'idle'
  private sleepStage: 'none' | 'enter' | 'asleep' | 'leave' = 'none'
  private enterFrom = new THREE.Vector3()
  private badge: THREE.Sprite | null = null
  private actTimer = 0
  private walkSeed = Math.random() * 100
  private thinkCooldown = 0
  private stuckTimer = 0
  private readonly speed: number
  private collision: CollisionWorld | null = null
  private ledger: LearningLedger | null = null

  constructor(cfg: AgentConfig, home: NpcHome) {
    this.id = cfg.id
    this.name = cfg.name
    this.occupation = cfg.occupation
    this.home = home
    this.style = cfg.style ?? (cfg.id.length % 2 === 0 ? 'feminine' : 'masculine')
    this.mesh = createNpcMesh(cfg.occupation, cfg.id.length + cfg.name.length, this.style)
    this.mesh.position.copy(cfg.position)
    this.mesh.position.y = 0
    this.speed = 1.4 + Math.random() * 0.6
    this.drives = {
      hunger: 0.25 + Math.random() * 0.25,
      thirst: 0.2 + Math.random() * 0.2,
      fatigue: Math.random() * 0.2,
      sociability: 0.3 + Math.random() * 0.35,
      workNeed: 0.35 + Math.random() * 0.35,
      ...cfg.drives,
    }

    // Seed occupational knowledge only (durable métier skills)
    if (occupationKnows(cfg.occupation, 'restock_bread')) {
      this.seedKnow('restock_bread')
    }
    if (occupationKnows(cfg.occupation, 'tend_forge')) {
      this.seedKnow('tend_forge')
    }
    if (occupationKnows(cfg.occupation, 'drive_cart')) {
      this.seedKnow('drive_cart')
    }
    if (occupationKnows(cfg.occupation, 'restock_produce')) {
      this.seedKnow('restock_produce')
    }
  }

  needRow(): NeedRow {
    return {
      name: this.name,
      hunger: this.drives.hunger,
      thirst: this.drives.thirst,
      fatigue: this.drives.fatigue,
      state: this.activityLabel(),
    }
  }

  private activityLabel(): string {
    const fem = isFeminine(this.style)
    if (this.sleepStage === 'asleep') return fem ? 'endormie' : 'endormi'
    if (this.sleepStage === 'enter') return 'rentre'
    if (this.sleepStage === 'leave') return 'sort'
    if (this.intent?.problem === 'rest' && this.phase === 'act') return fem ? 'assise' : 'assis'
    switch (this.intent?.problem) {
      case 'browse_market':
        return this.phase === 'act' ? 'mange' : 'a faim'
      case 'fetch_water':
        return this.phase === 'act' ? 'boit' : 'a soif'
      case 'restock_bread':
        return 'cuit le pain'
      case 'tend_forge':
        return 'forge'
      case 'restock_produce':
        return 'apporte des légumes'
      case 'feed_chickens':
        return 'nourrit les poules'
      case 'drive_cart':
        return 'conduit'
      case 'move_barrel':
        return 'pousse le tonneau'
      case 'socialize':
        return 'discute'
      case 'empty_stall':
        return 'étal vide'
      case 'sleep_home':
        return fem ? 'rentre chez elle' : 'rentre chez lui'
      default:
        return this.phase === 'move' ? 'marche' : 'regarde'
    }
  }

  private seedKnow(problem: ProblemKind) {
    this.memory.remember({
      problem,
      ...SOLUTION_RECIPES[problem],
      learnedAt: 0,
      successCount: 2,
      origin: 'seed',
    })
  }

  get position() {
    return this.mesh.position
  }

  get currentProblem(): ProblemKind | null {
    return this.intent?.problem ?? null
  }

  get isPerforming(): boolean {
    return (
      this.phase === 'act' ||
      this.phase === 'cooperate' ||
      this.phase === 'sleep' ||
      this.phase === 'enter' ||
      (this.phase === 'move' && this.intent != null && !this.intent.discovering && !this.intent.watching)
    )
  }

  setCollision(world: CollisionWorld) {
    this.collision = world
    const fixed = world.resolve(this.mesh.position.x, this.mesh.position.z, NPC_RADIUS)
    this.mesh.position.x = fixed.x
    this.mesh.position.z = fixed.z
  }

  setLedger(ledger: LearningLedger) {
    this.ledger = ledger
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

    // Opportunistic watching: if a peer is solving something we don't know, go learn
    if (!this.intent && this.thinkCooldown <= 0) {
      const watched = this.tryStartWatching(peers, time, log)
      if (!watched) {
        this.selectAction(anchors, market, peers, extras, time, log)
      }
      this.thinkCooldown = 0.45 + Math.random() * 0.55
    }

    if (this.intent) {
      this.pursue(dt, time, anchors, market, peers, log, extras)
    } else {
      this.wander(dt, anchors.plaza, 3)
    }

    const pose = this.currentPose()
    animateNpc(this.mesh, time + this.walkSeed, pose, this.home.lieYaw)
    this.syncBadge(pose)
  }

  private currentPose(): NpcPose {
    if (this.sleepStage === 'asleep') return 'sleep'
    if (this.intent?.problem === 'rest' && this.phase === 'act') return 'sit'
    if (
      this.phase === 'move' ||
      this.phase === 'enter' ||
      this.phase === 'leave' ||
      this.phase === 'watch'
    ) {
      return 'walk'
    }
    return 'idle'
  }

  private syncBadge(pose: NpcPose) {
    const show = pose === 'sit' || pose === 'sleep'
    if (!show) {
      if (this.badge) this.badge.visible = false
      return
    }
    const text = pose === 'sleep' ? (isFeminine(this.style) ? 'endormie' : 'endormi') : isFeminine(this.style) ? 'assise' : 'assis'
    if (!this.badge || this.badge.userData.caption !== text) {
      if (this.badge) this.badge.removeFromParent()
      this.badge = makeCaption(text)
      this.badge.userData.caption = text
      this.mesh.parent?.add(this.badge)
    }
    this.badge.visible = true
    const lift = pose === 'sleep' ? 1.15 : 2.35
    this.badge.position.set(this.mesh.position.x, this.mesh.position.y + lift, this.mesh.position.z)
  }

  private tickDrives(dt: number) {
    this.drives.hunger = Math.min(1, this.drives.hunger + dt * 0.018)
    this.drives.thirst = Math.min(1, this.drives.thirst + dt * 0.02)
    this.drives.fatigue = Math.min(1, this.drives.fatigue + dt * 0.01)
    this.drives.sociability = Math.min(1, this.drives.sociability + dt * 0.01)
    this.drives.workNeed = Math.min(1, this.drives.workNeed + dt * 0.016)
  }

  private noteLearn(
    problem: ProblemKind,
    origin: 'discovery' | 'watch' | 'help',
    time: number,
    log: (e: Omit<LifeEvent, 'time'>) => void,
    teacher?: { id: string; name: string },
  ) {
    const label = SOLUTION_RECIPES[problem].label
    const via = teacher ? ` (via ${teacher.name})` : ''
    const verb =
      origin === 'discovery' ? 'découvre' : origin === 'watch' ? 'imite et retient' : 'apprend en aidant'
    log({
      kind: origin === 'help' ? 'help' : 'learn',
      text: `${this.name} ${verb} : ${label}${via}`,
    })
    this.ledger?.record({
      time,
      learnerId: this.id,
      learnerName: this.name,
      problem,
      label,
      origin,
      teacherId: teacher?.id,
      teacherName: teacher?.name,
    })
  }

  private tryStartWatching(
    peers: NpcAgent[],
    time: number,
    log: (e: Omit<LifeEvent, 'time'>) => void,
  ): boolean {
    // Only auto-watch shared town problems (not other people's métiers)
    const watchable: ProblemKind[] = [
      'fetch_water',
      'feed_chickens',
      'move_barrel',
      'rest',
      'sleep_home',
      'empty_stall',
      'browse_market',
    ]
    for (const peer of peers) {
      if (peer.id === this.id || !peer.intent) continue
      const problem = peer.intent.problem
      if (!watchable.includes(problem)) continue
      if (this.memory.knows(problem)) continue
      if (peer.phase !== 'act' && peer.phase !== 'cooperate' && peer.phase !== 'move') continue
      if (peer.intent.discovering) continue
      if (peer.position.distanceTo(this.position) > 10) continue
      this.intent = {
        problem,
        target: peer.position.clone(),
        stepIndex: 0,
        watching: peer,
      }
      this.phase = 'watch'
      this.actTimer = 3.2
      log({
        kind: 'learn',
        text: `${this.name} observe ${peer.name} (${SOLUTION_RECIPES[problem].label})…`,
      })
      void time
      return true
    }
    return false
  }

  private selectAction(
    anchors: TownAnchors,
    market: Market,
    peers: NpcAgent[],
    extras: { chickenHunger: number; barrelMoved: { value: boolean } },
    time: number,
    log: (e: Omit<LifeEvent, 'time'>) => void,
  ) {
    const candidates: { problem: ProblemKind; score: number; target: THREE.Vector3 }[] = []

    // --- Concrete town problems (high priority when present) ---

    // Empty bakery stall
    if (market.stalls.bakery.amount <= 0) {
      if (this.occupation === 'baker') {
        candidates.push({
          problem: 'restock_bread',
          score: 1.4,
          target: anchors.bakery.clone(),
        })
      } else if (this.drives.hunger > 0.45) {
        candidates.push({
          problem: 'empty_stall',
          score: 0.95 + this.drives.hunger * 0.3,
          target: anchors.stalls.bakery.clone(),
        })
      }
    }

    // Thirst → fountain (high for staged thirsty townsfolk)
    if (this.drives.thirst > 0.5) {
      candidates.push({
        problem: 'fetch_water',
        score: this.drives.thirst * 1.45,
        target: anchors.fountain.clone(),
      })
    }

    // Hungry chickens (anyone can notice; work-oriented NPCs prefer it)
    if (extras.chickenHunger > 0.55) {
      candidates.push({
        problem: 'feed_chickens',
        score: 0.7 + extras.chickenHunger * 0.35 + this.drives.workNeed * 0.35,
        target: anchors.chickenArea.clone(),
      })
    }

    // Heavy barrel still in the way
    if (!extras.barrelMoved.value) {
      candidates.push({
        problem: 'move_barrel',
        score: 0.95 + this.drives.workNeed * 0.45,
        target: anchors.barrel.clone(),
      })
    }

    // Very tired → own house. Moderately tired → sit on a bench.
    if (this.drives.fatigue >= 0.72) {
      candidates.push({
        problem: 'sleep_home',
        score: 2.4 + this.drives.fatigue,
        target: this.home.door.clone(),
      })
    } else if (this.drives.fatigue >= 0.46) {
      let spot = anchors.restSpots[0]
      let bestD = Infinity
      for (const s of anchors.restSpots) {
        const d = s.distanceTo(this.position)
        if (d < bestD) {
          bestD = d
          spot = s
        }
      }
      candidates.push({
        problem: 'rest',
        score: 1.22 + this.drives.fatigue * 0.35,
        target: spot.clone(),
      })
    }

    if (this.drives.hunger > 0.55) {
      const bread = market.stalls.bakery.amount > 0
      const veg = market.stalls.produce.amount > 0
      const target = bread
        ? anchors.stalls.bakery.clone()
        : veg
          ? anchors.stalls.produce.clone()
          : anchors.stalls.bakery.clone()
      candidates.push({
        problem: 'browse_market',
        score: (bread || veg ? 1.35 : 0.45) + this.drives.hunger,
        target,
      })
    }
    if (this.drives.sociability > 0.65) {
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
        score: 0.95 + this.drives.workNeed,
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
    if (
      this.occupation === 'merchant' &&
      (market.stalls.produce.amount <= 8 || this.drives.workNeed > 0.4)
    ) {
      candidates.push({
        problem: 'restock_produce',
        score: 0.85 + this.drives.workNeed,
        target: anchors.stalls.produce.clone(),
      })
    }
    if (this.occupation === 'cart_driver') {
      candidates.push({
        problem: 'drive_cart',
        score: 0.95,
        target: anchors.cartPath[0].clone(),
      })
    }

    if (candidates.length === 0) {
      const stalls = Object.values(anchors.stalls)
      const t = stalls[Math.floor(Math.random() * stalls.length)]
      candidates.push({ problem: 'browse_market', score: 0.2, target: t.clone() })
    }

    candidates.sort((a, b) => b.score - a.score)
    const best = candidates[0]
    const knows = this.memory.knows(best.problem)

    if (!knows) {
      // Prefer learning from a nearby peer who already solved it
      const teacher = peers.find(
        (p) =>
          p.id !== this.id &&
          p.memory.knows(best.problem) &&
          p.position.distanceTo(this.position) < 9,
      )
      if (teacher && Math.random() < 0.7) {
        const learned = this.memory.learnFrom(
          teacher.memory,
          best.problem,
          { id: teacher.id, name: teacher.name },
          time,
          'watch',
        )
        if (learned) {
          this.noteLearn(best.problem, 'watch', time, log, {
            id: teacher.id,
            name: teacher.name,
          })
        }
      } else {
        // Trial: attempt without memory; remember only on success
        this.intent = {
          problem: best.problem,
          target: best.target,
          stepIndex: 0,
          discovering: true,
        }
        this.phase = 'move'
        log({
          kind: 'action',
          text: `${this.name} cherche comment ${SOLUTION_RECIPES[best.problem].label}…`,
        })
        return
      }
    } else if ((this.memory.recall(best.problem)?.successCount ?? 0) >= 1 && Math.random() < 0.35) {
      log({
        kind: 'action',
        text: `${this.name} réutilise : ${SOLUTION_RECIPES[best.problem].label}`,
      })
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

    if (
      intent.problem === 'sleep_home' &&
      (this.phase === 'enter' || this.phase === 'sleep' || this.phase === 'leave')
    ) {
      this.pursueHome(dt, time, market, log, extras, anchors)
      return
    }

    if (this.phase === 'watch' && intent.watching) {
      const peer = intent.watching
      intent.target.copy(peer.position)
      const near = this.moveToward(intent.target, dt)
      this.actTimer -= dt
      if (near || this.actTimer <= 0) {
        if (!this.memory.knows(intent.problem)) {
          if (peer.memory.knows(intent.problem)) {
            const learned = this.memory.learnFrom(
              peer.memory,
              intent.problem,
              { id: peer.id, name: peer.name },
              time,
              'watch',
            )
            if (learned) {
              this.noteLearn(intent.problem, 'watch', time, log, {
                id: peer.id,
                name: peer.name,
              })
            }
          } else {
            // Situational discovery (e.g. empty stall while watching the baker)
            this.memory.remember({
              problem: intent.problem,
              ...SOLUTION_RECIPES[intent.problem],
              learnedAt: time,
              successCount: 1,
              origin: 'discovery',
              teacherId: peer.id,
              teacherName: peer.name,
            })
            this.noteLearn(intent.problem, 'discovery', time, log, {
              id: peer.id,
              name: peer.name,
            })
          }
        }
        // After watching, reuse immediately (shared problems only)
        if (
          intent.problem === 'restock_bread' ||
          intent.problem === 'tend_forge' ||
          intent.problem === 'drive_cart'
        ) {
          if (!occupationKnows(this.occupation, intent.problem)) {
            this.intent = null
            this.phase = 'idle'
            return
          }
        }
        const nextProblem =
          intent.problem === 'empty_stall' && this.drives.thirst > 0.45
            ? ('fetch_water' as const)
            : intent.problem
        this.intent = {
          problem: nextProblem,
          target: targetFor(nextProblem, anchors, market, peers, this),
          stepIndex: 0,
        }
        this.phase = 'move'
      }
      return
    }

    if (this.phase === 'move') {
      const arrived = this.moveToward(intent.target, dt)
      if (arrived) {
        if (intent.problem === 'sleep_home') {
          this.phase = 'enter'
          this.sleepStage = 'enter'
          this.actTimer = 1.15
          this.enterFrom.copy(this.mesh.position)
          const chez = isFeminine(this.style) ? 'elle' : 'lui'
          log({
            kind: 'action',
            text: `${this.name} ouvre sa porte et rentre chez ${chez}`,
          })
          return
        }
        this.phase = intent.problem === 'socialize' ? 'talk' : 'act'
        this.actTimer =
          intent.problem === 'drive_cart' ? 12 : intent.problem === 'rest' ? 4.8 : 2.0 + Math.random() * 1.2
        if (intent.problem === 'rest') {
          this.mesh.position.x = intent.target.x
          this.mesh.position.z = intent.target.z
          this.mesh.rotation.y = Math.atan2(-intent.target.x, -intent.target.z)
          const fem = isFeminine(this.style)
          log({
            kind: 'action',
            text: `${this.name} s'assoit sur un banc, ${fem ? 'fatiguée' : 'fatigué'}`,
          })
        }
        if (intent.problem === 'move_barrel') {
          const helper = nearestPeer(this, peers, 10)
          if (helper) {
            intent.cooperatingWith = helper
            if (!helper.memory.knows('move_barrel')) {
              const learned = helper.memory.learnFrom(
                this.memory.knows('move_barrel')
                  ? this.memory
                  : seedTempMemory('move_barrel'),
                'move_barrel',
                { id: this.id, name: this.name },
                time,
                'help',
              )
              // Ensure teacher also knows (discovery through cooperation)
              if (!this.memory.knows('move_barrel')) {
                this.memory.remember({
                  problem: 'move_barrel',
                  ...SOLUTION_RECIPES.move_barrel,
                  learnedAt: time,
                  successCount: 1,
                  origin: 'discovery',
                })
                this.noteLearn('move_barrel', 'discovery', time, log)
              }
              if (learned) {
                helper.noteLearn('move_barrel', 'help', time, log, {
                  id: this.id,
                  name: this.name,
                })
              }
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
          this.actTimer = 3
        }
        if (intent.problem === 'empty_stall') {
          // Seek baker and learn restock / empty_stall by watching
          const baker = peers.find((p) => p.occupation === 'baker')
          if (baker) {
            intent.target.copy(baker.position)
            intent.watching = baker
            this.phase = 'watch'
            this.actTimer = 4
            log({
              kind: 'action',
              text: `${this.name} trouve l’étal vide — observe ${baker.name}`,
            })
          }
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
        if (Math.random() < dt * 0.55) {
          const known = this.memory.all().filter((s) => s.origin !== 'seed' || Math.random() < 0.3)
          if (known.length > 0) {
            const tip = known[Math.floor(Math.random() * known.length)]
            if (!other.memory.knows(tip.problem)) {
              const learned = other.memory.learnFrom(
                this.memory,
                tip.problem,
                { id: this.id, name: this.name },
                time,
                'watch',
              )
              if (learned) {
                other.noteLearn(tip.problem, 'watch', time, log, {
                  id: this.id,
                  name: this.name,
                })
              }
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
        this.driveCart(extras.cartRig)
      }
      if (intent.problem === 'rest') {
        this.drives.fatigue = Math.max(0.14, this.drives.fatigue - dt * 0.055)
      }
      if (this.actTimer <= 0) {
        this.completeIntent(time, market, log, extras, anchors)
      }
    }
  }

  private pursueHome(
    dt: number,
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
    const home = this.home
    const fem = isFeminine(this.style)
    if (this.phase === 'enter') {
      const dur = 1.15
      const k = 1 - Math.max(this.actTimer, 0) / dur
      home.setOpen(Math.min(1, k * 1.25))
      this.mesh.position.lerpVectors(this.enterFrom, home.bed, Math.min(1, k))
      this.actTimer -= dt
      if (this.actTimer <= 0) {
        this.mesh.position.copy(home.bed)
        home.setOpen(1)
        this.phase = 'sleep'
        this.sleepStage = 'asleep'
        log({
          kind: 'action',
          text: `${this.name} s'endort ${fem ? 'chez elle' : 'chez lui'}`,
        })
      }
      return
    }
    if (this.phase === 'sleep') {
      this.mesh.position.copy(home.bed)
      this.drives.fatigue = Math.max(0.12, this.drives.fatigue - dt * 0.11)
      if (this.drives.fatigue <= 0.2) {
        this.phase = 'leave'
        this.sleepStage = 'leave'
        this.actTimer = 1.3
        this.enterFrom.copy(this.mesh.position)
      }
      return
    }
    const dur = 1.3
    const k = 1 - Math.max(this.actTimer, 0) / dur
    this.mesh.position.lerpVectors(this.enterFrom, home.door, Math.min(1, k))
    home.setOpen(1 - Math.min(1, k))
    this.actTimer -= dt
    if (this.actTimer <= 0) {
      this.mesh.position.copy(home.door)
      this.mesh.position.y = 0
      home.setOpen(0)
      this.sleepStage = 'none'
      this.completeIntent(time, market, log, extras, anchors)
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
    const firstTime = !this.memory.knows(intent.problem)

    if (firstTime || intent.discovering) {
      this.memory.remember({
        problem: intent.problem,
        steps: recipe.steps,
        placeHint: recipe.placeHint,
        learnedAt: time,
        successCount: 1,
        origin: 'discovery',
      })
      if (firstTime) {
        this.noteLearn(intent.problem, 'discovery', time, log)
      }
    } else {
      this.memory.markSuccess(intent.problem)
    }

    switch (intent.problem) {
      case 'restock_bread': {
        const added = market.restock('bakery', 5)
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
      case 'restock_produce': {
        const added = market.restock('produce', 4)
        this.drives.workNeed = Math.max(0, this.drives.workNeed - 0.5)
        log({ kind: 'economy', text: `${this.name} dépose ${added} paniers de légumes au marché` })
        break
      }
      case 'browse_market': {
        const bread = market.stalls.bakery.amount
        const veg = market.stalls.produce.amount
        if (bread <= 0 && !this.memory.knows('empty_stall')) {
          this.memory.remember({
            problem: 'empty_stall',
            ...SOLUTION_RECIPES.empty_stall,
            learnedAt: time,
            successCount: 1,
            origin: 'discovery',
          })
          this.noteLearn('empty_stall', 'discovery', time, log)
        }
        if (bread > 0 && market.browse('bakery', 1)) {
          this.drives.hunger = Math.max(0, this.drives.hunger - 0.48)
          log({ kind: 'action', text: `${this.name} mange un pain de la boulangerie` })
        } else if (veg > 0 && market.browse('produce', 1)) {
          this.drives.hunger = Math.max(0, this.drives.hunger - 0.42)
          log({
            kind: 'action',
            text:
              bread <= 0
                ? `${this.name} trouve le pain épuisé et mange des légumes du marché`
                : `${this.name} mange des légumes du marché`,
          })
        } else {
          log({ kind: 'action', text: `${this.name} a faim — les étals sont vides` })
          if (!this.memory.knows('empty_stall')) {
            this.memory.remember({
              problem: 'empty_stall',
              ...SOLUTION_RECIPES.empty_stall,
              learnedAt: time,
              successCount: 1,
              origin: 'discovery',
            })
            this.noteLearn('empty_stall', 'discovery', time, log)
          }
        }
        this.drives.workNeed = Math.max(0, this.drives.workNeed - 0.15)
        break
      }
      case 'empty_stall': {
        // After watching baker, learn restock_bread as knowledge of the solution path
        const baker = anchors.bakery
        void baker
        if (!this.memory.knows('restock_bread')) {
          // Understanding only — townsfolk don't restock, but know the baker does
          log({
            kind: 'learn',
            text: `${this.name} comprend : c’est la boulangère qui remplit l’étal`,
          })
        }
        market.restock('produce', 1)
        this.drives.hunger = Math.max(0, this.drives.hunger - 0.1)
        break
      }
      case 'fetch_water':
        this.drives.thirst = Math.max(0, this.drives.thirst - 0.7)
        this.drives.hunger = Math.max(0, this.drives.hunger - 0.08)
        log({ kind: 'action', text: `${this.name} boit à la fontaine` })
        break
      case 'feed_chickens':
        extras.feedChickens()
        this.drives.workNeed = Math.max(0, this.drives.workNeed - 0.3)
        log({ kind: 'action', text: `${this.name} nourrit les poules` })
        break
      case 'move_barrel':
        extras.barrelMoved.value = true
        this.drives.workNeed = Math.max(0, this.drives.workNeed - 0.4)
        log({ kind: 'help', text: `${this.name} a déplacé le tonneau lourd` })
        break
      case 'rest':
        log({
          kind: 'action',
          text: `${this.name} se relève, ${isFeminine(this.style) ? 'reposée' : 'reposé'}`,
        })
        break
      case 'sleep_home':
        log({
          kind: 'action',
          text: `${this.name} se réveille et sort de chez ${isFeminine(this.style) ? 'elle' : 'lui'}`,
        })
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
  }

  private driveCart(cartRig: THREE.Object3D) {
    this.mesh.position.x = cartRig.position.x
    this.mesh.position.z = cartRig.position.z
    this.mesh.position.y = 0
    this.mesh.rotation.y = cartRig.rotation.y
  }

  private moveToward(target: THREE.Vector3, dt: number): boolean {
    const pos = this.mesh.position
    let goalX = target.x
    let goalZ = target.z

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
    const arriveR = this.intent?.problem === 'fetch_water' ? 1.35 : 0.55
    if (dist < arriveR) {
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

function seedTempMemory(problem: ProblemKind): MemoryBank {
  const bank = new MemoryBank()
  bank.remember({
    problem,
    ...SOLUTION_RECIPES[problem],
    learnedAt: 0,
    successCount: 1,
    origin: 'discovery',
  })
  return bank
}

function targetFor(
  problem: ProblemKind,
  anchors: TownAnchors,
  market: Market,
  peers: NpcAgent[],
  self: NpcAgent,
): THREE.Vector3 {
  switch (problem) {
    case 'fetch_water':
      return anchors.fountain.clone()
    case 'feed_chickens':
      return anchors.chickenArea.clone()
    case 'move_barrel':
      return anchors.barrel.clone()
    case 'restock_bread':
    case 'empty_stall':
      return anchors.bakery.clone()
    case 'tend_forge':
      return anchors.blacksmith.clone()
    case 'rest':
      return anchors.restSpots[0].clone()
    case 'sleep_home':
      return self.home.door.clone()
    case 'restock_produce':
      return anchors.stalls.produce.clone()
    case 'browse_market':
      return market.stalls.bakery.amount > 0
        ? anchors.stalls.bakery.clone()
        : anchors.stalls.produce.clone()
    case 'socialize': {
      const p = nearestPeer(self, peers, 20)
      return p ? p.position.clone() : anchors.plaza.clone()
    }
    case 'drive_cart':
      return anchors.cartPath[0].clone()
    default:
      return anchors.plaza.clone()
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
  if (occ === 'merchant' && problem === 'restock_produce') return true
  return false
}

function makeCaption(text: string) {
  const canvas = document.createElement('canvas')
  canvas.width = 256
  canvas.height = 64
  const ctx = canvas.getContext('2d')!
  ctx.fillStyle = 'rgba(26, 24, 20, 0.78)'
  ctx.fillRect(0, 8, 256, 48)
  ctx.strokeStyle = 'rgba(196, 163, 90, 0.9)'
  ctx.lineWidth = 3
  ctx.strokeRect(2, 10, 252, 44)
  ctx.fillStyle = '#f0e6d0'
  ctx.font = '28px Palatino, Georgia, serif'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText(text, 128, 32)
  const map = new THREE.CanvasTexture(canvas)
  const sprite = new THREE.Sprite(
    new THREE.SpriteMaterial({ map, transparent: true, depthTest: false }),
  )
  sprite.scale.set(1.4, 0.35, 1)
  sprite.renderOrder = 12
  return sprite
}

export function createTownsfolk(
  scene: THREE.Scene,
  anchors: TownAnchors,
  homes: NpcHome[],
): NpcAgent[] {
  const configs: AgentConfig[] = [
    {
      id: 'baker-1',
      name: 'Marta',
      occupation: 'baker',
      style: 'feminine',
      homeId: 'bakery',
      position: anchors.bakery.clone(),
      // Exhausted at dawn — she goes home to sleep, then bakes.
      drives: { fatigue: 0.9, workNeed: 0.62, thirst: 0.22, hunger: 0.28, sociability: 0.2 },
    },
    {
      id: 'smith-1',
      name: 'Jonas',
      occupation: 'blacksmith',
      style: 'masculine',
      homeId: 'smith',
      position: anchors.blacksmith.clone(),
      drives: { workNeed: 0.72, fatigue: 0.18, hunger: 0.3, thirst: 0.24 },
    },
    {
      id: 'merchant-1',
      name: 'Elise',
      occupation: 'merchant',
      style: 'feminine',
      homeId: 'houseA',
      position: new THREE.Vector3(1.4, 0, 4.2),
      drives: { workNeed: 0.7, hunger: 0.32, fatigue: 0.2, thirst: 0.28 },
    },
    {
      id: 'driver-1',
      name: 'Hugo',
      occupation: 'cart_driver',
      style: 'masculine',
      homeId: 'houseB',
      position: anchors.cartPath[0].clone(),
      drives: { fatigue: 0.12, thirst: 0.2, hunger: 0.24, workNeed: 0.35 },
    },
    {
      id: 'town-1',
      name: 'Claire',
      occupation: 'townsfolk',
      style: 'feminine',
      homeId: 'houseD',
      position: new THREE.Vector3(-0.4, 0, 3.4),
      // Hungry — bread stall is empty, so she eats market vegetables and notices.
      drives: { hunger: 0.84, thirst: 0.3, fatigue: 0.16, workNeed: 0.2 },
    },
    {
      id: 'town-2',
      name: 'Pierre',
      occupation: 'townsfolk',
      style: 'masculine',
      homeId: 'houseC',
      position: new THREE.Vector3(2.2, 0, 4.4),
      // Moderately tired — sits, does not yet go home.
      drives: { fatigue: 0.54, hunger: 0.22, thirst: 0.2, workNeed: 0.22, sociability: 0.25 },
    },
    {
      id: 'town-3',
      name: 'Anne',
      occupation: 'townsfolk',
      style: 'feminine',
      homeId: 'houseE',
      position: new THREE.Vector3(0.6, 0, 6.6),
      // Very thirsty — fountain, as at dawn.
      drives: { thirst: 0.9, hunger: 0.26, fatigue: 0.18, workNeed: 0.2 },
    },
    {
      id: 'child-boy',
      name: 'Luc',
      occupation: 'townsfolk',
      style: 'boy',
      homeId: 'houseF',
      position: new THREE.Vector3(-1.8, 0, 5.6),
      drives: { workNeed: 0.78, hunger: 0.28, thirst: 0.24, fatigue: 0.16 },
    },
    {
      id: 'child-girl',
      name: 'Jeanne',
      occupation: 'townsfolk',
      style: 'girl',
      homeId: 'houseG',
      position: new THREE.Vector3(2.1, 0, 7.2),
      drives: { hunger: 0.34, thirst: 0.3, fatigue: 0.18, sociability: 0.4, workNeed: 0.16 },
    },
  ]

  return configs.map((cfg) => {
    const home = homes.find((h) => h.id === cfg.homeId)
    if (!home) throw new Error(`Maison manquante pour ${cfg.name} (${cfg.homeId})`)
    const agent = new NpcAgent(cfg, home)
    scene.add(agent.mesh)
    return agent
  })
}
