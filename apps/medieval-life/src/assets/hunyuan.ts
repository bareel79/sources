import * as THREE from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import type { NpcStyle } from '../npc/visuals'

const loader = new GLTFLoader()

/** Hunyuan v2 — full-body figures / solid wall volumes (no gray backdrop cards). */
export const HUNYUAN = {
  townsman: '/models/hunyuan/townsman-v2.glb',
  townswoman: '/models/hunyuan/townswoman-v2.glb',
  wall: '/models/hunyuan/half-timber-wall-v2.glb',
  gable: '/models/hunyuan/half-timber-gable-v2.glb',
  chicken: '/models/hunyuan/chicken.glb',
} as const

/** height = desired world Y height in metres. Feet end up on y = 0. */
export async function loadHunyuan(url: string, height: number) {
  const gltf = await loader.loadAsync(url)
  const root = gltf.scene
  groundAndScaleToHeight(root, height)
  enableShadows(root)
  return root
}

/**
 * Scale so the model's X extent (length) becomes `length` metres.
 * Yaw so the beak faces local +Z (flock forward), feet on y = 0.
 */
export async function loadHunyuanByLength(url: string, length: number) {
  const gltf = await loader.loadAsync(url)
  const root = gltf.scene
  root.updateMatrixWorld(true)
  const box = new THREE.Box3().setFromObject(root)
  const size = box.getSize(new THREE.Vector3())
  const scale = length / Math.max(size.x, 1e-4)
  root.scale.setScalar(scale)
  // Length was along X; face flock forward (+Z)
  root.rotation.y = Math.PI / 2
  root.updateMatrixWorld(true)
  const box2 = new THREE.Box3().setFromObject(root)
  const center = box2.getCenter(new THREE.Vector3())
  root.position.x += -center.x
  root.position.z += -center.z
  root.position.y += -box2.min.y
  root.updateMatrixWorld(true)
  enableShadows(root)
  return root
}

function groundAndScaleToHeight(root: THREE.Object3D, height: number) {
  root.updateMatrixWorld(true)
  const box = new THREE.Box3().setFromObject(root)
  const size = box.getSize(new THREE.Vector3())
  const scale = height / Math.max(size.y, 1e-4)
  root.scale.setScalar(scale)
  root.updateMatrixWorld(true)
  const box2 = new THREE.Box3().setFromObject(root)
  const center = box2.getCenter(new THREE.Vector3())
  root.position.x += -center.x
  root.position.z += -center.z
  root.position.y += -box2.min.y
  root.updateMatrixWorld(true)
}

function enableShadows(root: THREE.Object3D) {
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh
    if (mesh.isMesh) {
      mesh.castShadow = true
      mesh.receiveShadow = true
    }
  })
}

type CacheKey = keyof typeof HUNYUAN

const prototypes = new Map<CacheKey, THREE.Group>()

export async function preloadHunyuan(): Promise<void> {
  if (prototypes.size >= 5) return

  // Full-body v2 figures — uniform height scale only (no slab/waist hacks)
  prototypes.set('townsman', await loadHunyuan(HUNYUAN.townsman, 1.7))
  prototypes.set('townswoman', await loadHunyuan(HUNYUAN.townswoman, 1.65))

  // Wall: height-normalized reference; makeHunyuanWall re-fits per house
  prototypes.set('wall', await loadHunyuan(HUNYUAN.wall, 4.0))

  // Gable: keep native proportions; makeHunyuanGable scales by matching wall X
  const gableGltf = await loader.loadAsync(HUNYUAN.gable)
  enableShadows(gableGltf.scene)
  prototypes.set('gable', gableGltf.scene)

  // Hen ~0.40 m long, feet on cobbles (integration.md)
  prototypes.set('chicken', await loadHunyuanByLength(HUNYUAN.chicken, 0.4))
}

export function makeHunyuanChicken(): THREE.Group {
  const chicken = cloneProto('chicken')
  chicken.name = 'hunyuan-chicken'
  if (chicken.userData.baseY == null) chicken.userData.baseY = chicken.position.y
  return chicken
}

function cloneProto(key: CacheKey): THREE.Group {
  const proto = prototypes.get(key)
  if (!proto) throw new Error(`Hunyuan prototype missing: ${key}`)
  const clone = proto.clone(true)
  clone.traverse((obj) => {
    const mesh = obj as THREE.Mesh
    if (mesh.isMesh) {
      mesh.castShadow = true
      mesh.receiveShadow = true
      if (mesh.material) {
        mesh.material = Array.isArray(mesh.material)
          ? mesh.material.map((m) => m.clone())
          : mesh.material.clone()
      }
    }
  })
  return clone
}

export type HunyuanWalkRig = {
  body: THREE.Group
  torso: THREE.Group
  legL: THREE.Group
  legR: THREE.Group
  armL: THREE.Group
  armR: THREE.Group
}

/**
 * Split the single Hunyuan mesh into torso / legs / arms with hip & shoulder
 * pivots so we can drive a procedural walk without a skeleton.
 */
function buildProceduralRig(body: THREE.Group, style: NpcStyle): HunyuanWalkRig {
  const meshes: THREE.Mesh[] = []
  body.traverse((obj) => {
    const mesh = obj as THREE.Mesh
    if (mesh.isMesh && mesh.geometry) meshes.push(mesh)
  })
  const sourceMesh = meshes[0]
  if (!sourceMesh) {
    return {
      body,
      torso: body,
      legL: body,
      legR: body,
      armL: body,
      armR: body,
    }
  }

  body.updateMatrixWorld(true)
  const invBody = new THREE.Matrix4().copy(body.matrixWorld).invert()
  let geo = sourceMesh.geometry.clone()
  if (geo.index) geo = geo.toNonIndexed()
  geo.applyMatrix4(new THREE.Matrix4().multiplyMatrices(invBody, sourceMesh.matrixWorld))
  geo.computeBoundingBox()

  const pos = geo.attributes.position as THREE.BufferAttribute
  const box = geo.boundingBox ?? new THREE.Box3().setFromBufferAttribute(pos)
  const size = box.getSize(new THREE.Vector3())
  const midX = (box.min.x + box.max.x) * 0.5
  const height = Math.max(size.y, 1e-4)
  // Dresses keep more skirt on the torso; men show clearer leg swing
  const hipFrac = style === 'feminine' ? 0.42 : 0.48
  const shoulderFrac = 0.7
  const armTopFrac = 0.92
  const armOut = size.x * 0.18
  const hipY = box.min.y + height * hipFrac
  const shoulderY = box.min.y + height * shoulderFrac

  type Part = 'torso' | 'legL' | 'legR' | 'armL' | 'armR'
  const buckets: Record<Part, number[]> = {
    torso: [],
    legL: [],
    legR: [],
    armL: [],
    armR: [],
  }

  const triCount = pos.count / 3
  const c = new THREE.Vector3()
  for (let t = 0; t < triCount; t++) {
    const i = t * 3
    c.set(0, 0, 0)
    for (let k = 0; k < 3; k++) {
      c.x += pos.getX(i + k)
      c.y += pos.getY(i + k)
      c.z += pos.getZ(i + k)
    }
    c.multiplyScalar(1 / 3)
    const ny = (c.y - box.min.y) / height
    const dx = c.x - midX
    let part: Part = 'torso'
    if (ny < hipFrac) {
      part = dx < 0 ? 'legL' : 'legR'
    } else if (
      ny >= shoulderFrac - 0.08 &&
      ny < armTopFrac &&
      Math.abs(dx) > armOut
    ) {
      part = dx < 0 ? 'armL' : 'armR'
    }
    buckets[part].push(i, i + 1, i + 2)
  }

  const material = sourceMesh.material
  const makePartMesh = (indices: number[]): THREE.Mesh | null => {
    if (!indices.length) return null
    const partGeo = new THREE.BufferGeometry()
    const copyAttr = (name: string) => {
      const attr = geo.getAttribute(name) as THREE.BufferAttribute | undefined
      if (!attr) return
      const itemSize = attr.itemSize
      const arr = new Float32Array(indices.length * itemSize)
      for (let i = 0; i < indices.length; i++) {
        const src = indices[i] * itemSize
        const dst = i * itemSize
        for (let k = 0; k < itemSize; k++) arr[dst + k] = attr.array[src + k] as number
      }
      partGeo.setAttribute(name, new THREE.BufferAttribute(arr, itemSize))
    }
    copyAttr('position')
    copyAttr('normal')
    copyAttr('uv')
    partGeo.computeVertexNormals()
    const mesh = new THREE.Mesh(
      partGeo,
      Array.isArray(material) ? material.map((m) => m.clone()) : material.clone(),
    )
    mesh.castShadow = true
    mesh.receiveShadow = true
    return mesh
  }

  while (body.children.length) body.remove(body.children[0])

  const torso = new THREE.Group()
  torso.name = 'hunyuan-torso'
  const torsoMesh = makePartMesh(buckets.torso)
  if (torsoMesh) torso.add(torsoMesh)

  const makeLimb = (
    name: string,
    indices: number[],
    pivot: THREE.Vector3,
  ): THREE.Group => {
    const g = new THREE.Group()
    g.name = name
    g.position.copy(pivot)
    const mesh = makePartMesh(indices)
    if (mesh) {
      mesh.position.set(-pivot.x, -pivot.y, -pivot.z)
      g.add(mesh)
    }
    return g
  }

  const legL = makeLimb(
    'hunyuan-legL',
    buckets.legL,
    new THREE.Vector3(midX - size.x * 0.12, hipY, 0),
  )
  const legR = makeLimb(
    'hunyuan-legR',
    buckets.legR,
    new THREE.Vector3(midX + size.x * 0.12, hipY, 0),
  )
  const armL = makeLimb(
    'hunyuan-armL',
    buckets.armL,
    new THREE.Vector3(midX - size.x * 0.28, shoulderY, 0),
  )
  const armR = makeLimb(
    'hunyuan-armR',
    buckets.armR,
    new THREE.Vector3(midX + size.x * 0.28, shoulderY, 0),
  )

  body.add(torso, legL, legR, armL, armR)
  return { body, torso, legL, legR, armL, armR }
}

/** Attach Hunyuan character under an NPC root (AI facing stays on the root). */
export function mountHunyuanCharacter(root: THREE.Group, style: NpcStyle) {
  while (root.children.length) root.remove(root.children[0])
  delete root.userData.armL
  delete root.userData.armR
  delete root.userData.legL
  delete root.userData.legR
  delete root.userData.hunyuanRig

  const key: CacheKey = style === 'feminine' ? 'townswoman' : 'townsman'
  const body = cloneProto(key)
  body.name = 'hunyuan-body'
  body.userData.baseY = body.position.y
  const rig = buildProceduralRig(body, style)
  root.add(body)
  root.userData.hunyuan = true
  root.userData.hunyuanStyle = style
  root.userData.hunyuanRig = rig
}

export function makeHunyuanWall(targetHeight: number, targetWidth: number): THREE.Group {
  const wall = cloneProto('wall')
  const box = new THREE.Box3().setFromObject(wall)
  const size = box.getSize(new THREE.Vector3())
  const sy = targetHeight / Math.max(size.y, 1e-4)
  const sx = targetWidth / Math.max(size.x, 1e-4)
  // Keep thickness proportional to height (solid volume, not a sheet)
  const sz = sy
  wall.scale.set(wall.scale.x * sx, wall.scale.y * sy, wall.scale.z * sz)
  wall.updateMatrixWorld(true)
  const box2 = new THREE.Box3().setFromObject(wall)
  wall.position.x += -(box2.min.x + box2.max.x) / 2
  wall.position.z += -(box2.min.z + box2.max.z) / 2
  wall.position.y += -box2.min.y
  wall.name = 'hunyuan-wall'
  return wall
}

/**
 * Scale gable so its X matches the wall width (integration.md).
 * Do not height-normalize alone — X is the gable's width axis.
 */
export function makeHunyuanGable(matchWallWidth: number, _matchWallDepth?: number): THREE.Group {
  const gable = cloneProto('gable')
  gable.scale.set(1, 1, 1)
  gable.position.set(0, 0, 0)
  gable.updateMatrixWorld(true)
  const box = new THREE.Box3().setFromObject(gable)
  const size = box.getSize(new THREE.Vector3())
  const s = matchWallWidth / Math.max(size.x, 1e-4)
  gable.scale.setScalar(s)
  gable.updateMatrixWorld(true)
  const box2 = new THREE.Box3().setFromObject(gable)
  gable.position.x += -(box2.min.x + box2.max.x) / 2
  gable.position.z += -(box2.min.z + box2.max.z) / 2
  gable.position.y += -box2.min.y
  gable.name = 'hunyuan-gable'
  return gable
}
