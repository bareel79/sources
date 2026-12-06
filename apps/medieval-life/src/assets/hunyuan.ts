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
} as const

/** height = desired world Y height in metres. Feet end up on y = 0. */
export async function loadHunyuan(url: string, height: number) {
  const gltf = await loader.loadAsync(url)
  const root = gltf.scene
  groundAndScaleToHeight(root, height)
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
  if (prototypes.size >= 4) return

  // Full-body v2 figures — uniform height scale only (no slab/waist hacks)
  prototypes.set('townsman', await loadHunyuan(HUNYUAN.townsman, 1.7))
  prototypes.set('townswoman', await loadHunyuan(HUNYUAN.townswoman, 1.65))

  // Wall: height-normalized reference; makeHunyuanWall re-fits per house
  prototypes.set('wall', await loadHunyuan(HUNYUAN.wall, 4.0))

  // Gable: keep native proportions; makeHunyuanGable scales by matching wall X
  const gableGltf = await loader.loadAsync(HUNYUAN.gable)
  enableShadows(gableGltf.scene)
  prototypes.set('gable', gableGltf.scene)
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

/** Attach Hunyuan character under an NPC root (AI facing stays on the root). */
export function mountHunyuanCharacter(root: THREE.Group, style: NpcStyle) {
  while (root.children.length) root.remove(root.children[0])
  delete root.userData.armL
  delete root.userData.armR
  delete root.userData.legL
  delete root.userData.legR

  const key: CacheKey = style === 'feminine' ? 'townswoman' : 'townsman'
  const body = cloneProto(key)
  body.name = 'hunyuan-body'
  root.add(body)
  root.userData.hunyuan = true
  root.userData.hunyuanStyle = style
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
