import * as THREE from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import type { NpcStyle } from '../npc/visuals'

const loader = new GLTFLoader()

/**
 * Cast GLBs (copied into the app; store originals stay put).
 * People are Y-up and about 2 m in file space. The donkey's nose-to-tail axis is Z.
 */
export const HUNYUAN = {
  woman: '/models/hunyuan/cast-woman.glb',
  man: '/models/hunyuan/cast-man.glb',
  boy: '/models/hunyuan/cast-boy.glb',
  girl: '/models/hunyuan/cast-girl.glb',
  wall: '/models/hunyuan/half-timber-wall-v2.glb',
  gable: '/models/hunyuan/half-timber-gable-v2.glb',
  chicken: '/models/hunyuan/cast-chicken.glb',
  donkey: '/models/hunyuan/cast-donkey.glb',
} as const

/** World heights. Children are shorter; donkey full height puts the withers near 1.1 m. */
const CAST_HEIGHT = {
  woman: 1.66,
  man: 1.73,
  girl: 1.22,
  boy: 1.3,
  /** Ear-tip height. Model Y is 1.63; withers sit near 72% of that, so 1.52 m → shoulder ≈ 1.1 m. */
  donkey: 1.52,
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
  // Length is along X. Ry(-90°) brings +X (beak) onto local +Z so the flock faces travel.
  root.rotation.y = -Math.PI / 2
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

let preloadTask: Promise<void> | null = null

export function preloadHunyuan(): Promise<void> {
  if (prototypes.size >= 8) return Promise.resolve()
  if (preloadTask) return preloadTask
  preloadTask = (async () => {
    prototypes.set('woman', await loadHunyuan(HUNYUAN.woman, CAST_HEIGHT.woman))
    prototypes.set('man', await loadHunyuan(HUNYUAN.man, CAST_HEIGHT.man))
    prototypes.set('girl', await loadHunyuan(HUNYUAN.girl, CAST_HEIGHT.girl))
    prototypes.set('boy', await loadHunyuan(HUNYUAN.boy, CAST_HEIGHT.boy))

    // Wall: height-normalized reference; makeHunyuanWall re-fits per house
    prototypes.set('wall', await loadHunyuan(HUNYUAN.wall, 4.0))

    // Gable: keep native proportions; makeHunyuanGable scales by matching wall X
    const gableGltf = await loader.loadAsync(HUNYUAN.gable)
    enableShadows(gableGltf.scene)
    prototypes.set('gable', gableGltf.scene)

    // Hen ~0.40 m long (body axis is X), feet on the cobbles
    prototypes.set('chicken', await loadHunyuanByLength(HUNYUAN.chicken, 0.4))
    prototypes.set('donkey', await loadHunyuan(HUNYUAN.donkey, CAST_HEIGHT.donkey))
  })()
  return preloadTask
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
 * Forearm and hand triangles: at each height, the body is the occupied run
 * around the centre. A cluster sitting outside a gap is the hanging sleeve.
 * Hands reach below the hip line, so this is decided before the leg split.
 */
function sleeveSide(
  centroids: Array<{ x: number; y: number }>,
  box: THREE.Box3,
  size: THREE.Vector3,
  height: number,
): Array<'L' | 'R' | null> {
  const ySlices = 18
  const xBins = 28
  const counts = Array.from({ length: ySlices }, () => new Uint16Array(xBins))
  const iyOf = (y: number) =>
    Math.min(ySlices - 1, Math.max(0, Math.floor(((y - box.min.y) / height) * ySlices)))
  const ixOf = (x: number) =>
    Math.min(xBins - 1, Math.max(0, Math.floor(((x - box.min.x) / Math.max(size.x, 1e-4)) * xBins)))
  for (const c of centroids) counts[iyOf(c.y)][ixOf(c.x)]++

  const side: Array<Array<'L' | 'R' | null>> = Array.from({ length: ySlices }, () =>
    Array<'L' | 'R' | null>(xBins).fill(null),
  )
  for (let y = 0; y < ySlices; y++) {
    const ny = (y + 0.5) / ySlices
    if (ny < 0.36 || ny > 0.8) continue
    const row = counts[y]
    let sliceCount = 0
    for (let x = 0; x < xBins; x++) sliceCount += row[x]
    const minCount = Math.max(4, sliceCount * 0.015)
    const occupied = Array.from(row, (n) => n >= minCount)
    let lo = Math.floor((xBins - 1) / 2)
    let hi = lo
    let grew = true
    while (grew) {
      grew = false
      if (lo > 0 && occupied[lo - 1]) {
        lo--
        grew = true
      }
      if (hi < xBins - 1 && occupied[hi + 1]) {
        hi++
        grew = true
      }
    }
    for (let x = 0; x < xBins; x++) {
      if (!occupied[x] || (x >= lo && x <= hi)) continue
      side[y][x] = x * 2 < xBins ? 'L' : 'R'
    }
  }
  return centroids.map((c) => side[iyOf(c.y)][ixOf(c.x)])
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
  const hipFrac = style === 'masculine' || style === 'boy' ? 0.48 : 0.42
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
  const centroids: Array<{ x: number; y: number }> = []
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
    centroids.push({ x: c.x, y: c.y })
  }
  // Forearms hang against the dress, under the shoulder band. A cut that only
  // keeps the upper arm leaves the sleeve on the torso, so it stays behind
  // when the arm swings. Side clusters with a gap from the body are that sleeve.
  const sleeve = sleeveSide(centroids, box, size, height)

  for (let t = 0; t < triCount; t++) {
    const i = t * 3
    const ny = (centroids[t].y - box.min.y) / height
    const dx = centroids[t].x - midX
    let part: Part = 'torso'
    const hung = sleeve[t]
    if (hung === 'L' || hung === 'R') {
      part = hung === 'L' ? 'armL' : 'armR'
    } else if (ny < hipFrac) {
      part = dx < 0 ? 'legL' : 'legR'
    } else if (ny >= shoulderFrac - 0.08 && ny < armTopFrac && Math.abs(dx) > armOut) {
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

function castKey(style: NpcStyle): 'woman' | 'man' | 'girl' | 'boy' {
  if (style === 'boy') return 'boy'
  if (style === 'girl') return 'girl'
  if (style === 'masculine') return 'man'
  return 'woman'
}

export function makeHunyuanDonkey(): THREE.Group {
  const donkey = cloneProto('donkey')
  donkey.name = 'hunyuan-donkey'
  if (donkey.userData.baseY == null) donkey.userData.baseY = donkey.position.y
  return donkey
}

/** Attach a cast GLB under an NPC root (AI facing stays on the root). */
export function mountHunyuanCharacter(root: THREE.Group, style: NpcStyle) {
  while (root.children.length) root.remove(root.children[0])
  delete root.userData.armL
  delete root.userData.armR
  delete root.userData.legL
  delete root.userData.legR
  delete root.userData.hunyuanRig
  root.scale.set(1, 1, 1)

  const body = cloneProto(castKey(style))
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
