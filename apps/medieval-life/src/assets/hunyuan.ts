import * as THREE from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import type { NpcStyle } from '../npc/visuals'

const loader = new GLTFLoader()

export const HUNYUAN = {
  townsman: '/models/hunyuan/townsman.glb',
  townswoman: '/models/hunyuan/townswoman.glb',
  wall: '/models/hunyuan/half-timber-wall.glb',
  gable: '/models/hunyuan/half-timber-gable.glb',
} as const

/** height = desired world height in metres. */
export async function loadHunyuan(url: string, height: number) {
  const gltf = await loader.loadAsync(url)
  const root = gltf.scene
  normalizeToHeight(root, height)
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh
    if (mesh.isMesh) {
      mesh.castShadow = true
      mesh.receiveShadow = true
    }
  })
  return root
}

function normalizeToHeight(root: THREE.Object3D, height: number) {
  root.updateMatrixWorld(true)
  const box = new THREE.Box3().setFromObject(root)
  const size = box.getSize(new THREE.Vector3())
  const scale = height / Math.max(size.y, 1e-4)
  root.scale.multiplyScalar(scale)
  root.updateMatrixWorld(true)
  const box2 = new THREE.Box3().setFromObject(root)
  const center = box2.getCenter(new THREE.Vector3())
  root.position.x += -center.x
  root.position.z += -center.z
  root.position.y += -box2.min.y
  root.updateMatrixWorld(true)
}

/**
 * Orient so the broad painted face looks toward local +Z (agent forward),
 * and thicken depth so they don't read as paper cards.
 */
function prepareCharacter(root: THREE.Object3D, height: number) {
  // Do not strip geometry: Hunyuan figures are shallow reliefs — legs live on the
  // card plane. Stripping the "backdrop" chops them off at the waist.
  normalizeToHeight(root, height)

  const box = new THREE.Box3().setFromObject(root)
  const size = box.getSize(new THREE.Vector3())

  // If X is thinner than Z, yaw so the face plane is XY with +Z forward
  if (size.x < size.z * 0.85) {
    root.rotation.y += Math.PI / 2
    root.updateMatrixWorld(true)
  }

  // Prefer the painted face toward +Z (agent forward). If the mesh is thicker
  // toward -Z, flip 180°.
  const boxFace = new THREE.Box3().setFromObject(root)
  const center = boxFace.getCenter(new THREE.Vector3())
  if (Math.abs(boxFace.min.z - center.z) > Math.abs(boxFace.max.z - center.z)) {
    root.rotation.y += Math.PI
    root.updateMatrixWorld(true)
  }

  const box2 = new THREE.Box3().setFromObject(root)
  const size2 = box2.getSize(new THREE.Vector3())
  // Slight depth only — heavy Z-scale warps normals and can hide limbs
  const targetDepth = Math.max(0.35, Math.min(0.5, size2.y * 0.24))
  if (size2.z > 1e-4 && size2.z < targetDepth) {
    root.scale.z *= targetDepth / size2.z
  }

  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh
    if (!mesh.isMesh || !mesh.geometry) return
    mesh.geometry.computeVertexNormals()
    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material]
    for (const m of mats) {
      if (m) {
        // Double-sided so relief limbs stay visible after non-uniform scale
        m.side = THREE.DoubleSide
        m.needsUpdate = true
      }
    }
  })

  root.updateMatrixWorld(true)
  const box3 = new THREE.Box3().setFromObject(root)
  const c = box3.getCenter(new THREE.Vector3())
  root.position.x += -c.x
  root.position.z += -c.z
  root.position.y += -box3.min.y
}

type CacheKey = keyof typeof HUNYUAN

const prototypes = new Map<CacheKey, THREE.Group>()

export async function preloadHunyuan(): Promise<void> {
  if (prototypes.size >= 4) return

  const man = (await loader.loadAsync(HUNYUAN.townsman)).scene
  prepareCharacter(man, 1.7)
  enableShadows(man)
  prototypes.set('townsman', man)

  const woman = (await loader.loadAsync(HUNYUAN.townswoman)).scene
  prepareCharacter(woman, 1.65)
  enableShadows(woman)
  prototypes.set('townswoman', woman)

  // Walls/gables are thick volumes — do not strip (would carve the solid)
  const wall = (await loader.loadAsync(HUNYUAN.wall)).scene
  normalizeToHeight(wall, 4.2)
  enableShadows(wall)
  prototypes.set('wall', wall)

  const gable = (await loader.loadAsync(HUNYUAN.gable)).scene
  normalizeToHeight(gable, 2.35)
  enableShadows(gable)
  prototypes.set('gable', gable)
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

/** Attach Hunyuan character under an NPC root (keeps root for AI / facing). */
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
  const maxDepth = Math.min(targetWidth * 0.45, targetHeight * 0.55)
  const sz = Math.min(sy, maxDepth / Math.max(size.z, 1e-4))
  wall.scale.set(
    wall.scale.x * sx,
    wall.scale.y * sy,
    wall.scale.z * sz,
  )
  wall.updateMatrixWorld(true)
  const box2 = new THREE.Box3().setFromObject(wall)
  wall.position.x += -(box2.min.x + box2.max.x) / 2
  wall.position.z += -(box2.min.z + box2.max.z) / 2
  wall.position.y += -box2.min.y
  wall.name = 'hunyuan-wall'
  return wall
}

export function makeHunyuanGable(matchWallWidth: number, matchWallDepth: number): THREE.Group {
  const gable = cloneProto('gable')
  const box = new THREE.Box3().setFromObject(gable)
  const size = box.getSize(new THREE.Vector3())
  const sx = matchWallWidth / Math.max(size.x, 1e-4)
  const sz = Math.max(0.35, matchWallDepth) / Math.max(size.z, 1e-4)
  const sy = (sx + sz) * 0.5
  gable.scale.set(gable.scale.x * sx, gable.scale.y * sy, gable.scale.z * sz)
  gable.updateMatrixWorld(true)
  const box2 = new THREE.Box3().setFromObject(gable)
  gable.position.x += -(box2.min.x + box2.max.x) / 2
  gable.position.z += -(box2.min.z + box2.max.z) / 2
  gable.position.y += -box2.min.y
  gable.name = 'hunyuan-gable'
  return gable
}
