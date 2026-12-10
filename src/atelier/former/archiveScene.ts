import {
  AmbientLight,
  Box3,
  BoxGeometry,
  Color,
  CylinderGeometry,
  DirectionalLight,
  DodecahedronGeometry,
  ExtrudeGeometry,
  Group,
  HemisphereLight,
  LatheGeometry,
  LinearMipmapLinearFilter,
  Mesh,
  MeshStandardMaterial,
  Object3D,
  OrthographicCamera,
  PCFSoftShadowMap,
  PerspectiveCamera,
  PlaneGeometry,
  PointLight,
  Raycaster,
  RingGeometry,
  Scene,
  Shape,
  SphereGeometry,
  TorusGeometry,
  Vector2,
  Vector3,
  WebGLRenderer,
  WebGLRenderTarget,
} from 'three'
import { createPaintMaterial } from '../machine/paintPass'
import type { EraId } from './data'
import { disposeModelResources, loadIslandModels } from './sites/lake/island/models'

type CameraGoal = {
  pos: Vector3
  look: Vector3
}

/**
 * Curated camera poses along a 6-monument curved coastal shoal.
 * Each focus frames its sculpture in the foreground while neighboring monuments
 * recede along the shoreline arc.
 */
const ERA_CAMERA: Record<EraId, CameraGoal> = {
  cube: {
    pos: new Vector3(-6.7, 3.05, 5.85),
    look: new Vector3(-4.75, 0.96, 0.78),
  },
  field: {
    pos: new Vector3(-3.85, 3.3, 5.05),
    look: new Vector3(-2.9, 1.32, -0.22),
  },
  atelier: {
    pos: new Vector3(-1.15, 3.15, 4.7),
    look: new Vector3(-1.05, 1.18, -0.78),
  },
  pond: {
    pos: new Vector3(1.25, 3.15, 4.7),
    look: new Vector3(1.05, 0.92, -0.78),
  },
  pool: {
    pos: new Vector3(3.85, 3.15, 5.05),
    look: new Vector3(2.95, 0.88, -0.22),
  },
  lake: {
    pos: new Vector3(6.75, 2.95, 5.85),
    look: new Vector3(4.8, 0.92, 0.78),
  },
}

export type ArchiveStageHandle = {
  resize(w: number, h: number): void
  setEra(era: EraId): void
  point(nx: number, ny: number): void
  hitTest(x: number, y: number): EraId | null
  setVisible(visible: boolean): void
  dispose(): void
  loseContext(): void
}

type Disposable = { dispose(): void }

function roundedRectShape(w: number, h: number, r: number): Shape {
  const s = new Shape()
  const hw = w * 0.5
  const hh = h * 0.5
  s.moveTo(-hw + r, -hh)
  s.lineTo(hw - r, -hh)
  s.quadraticCurveTo(hw, -hh, hw, -hh + r)
  s.lineTo(hw, hh - r)
  s.quadraticCurveTo(hw, hh, hw - r, hh)
  s.lineTo(-hw + r, hh)
  s.quadraticCurveTo(-hw, hh, -hw, hh - r)
  s.lineTo(-hw, -hh + r)
  s.quadraticCurveTo(-hw, -hh, -hw + r, -hh)
  return s
}

function lilyPadShape(radius: number): Shape {
  const s = new Shape()
  const notch = 0.26
  s.moveTo(0, 0)
  s.absarc(0, 0, radius, notch, Math.PI * 2 - notch, false)
  s.lineTo(0, 0)
  return s
}

function paletteShape(): Shape {
  const s = new Shape()
  s.moveTo(-0.34, -0.05)
  s.bezierCurveTo(-0.38, 0.24, -0.08, 0.34, 0.2, 0.26)
  s.bezierCurveTo(0.42, 0.2, 0.44, -0.1, 0.24, -0.24)
  s.bezierCurveTo(0.08, -0.34, -0.04, -0.16, -0.14, -0.22)
  s.bezierCurveTo(-0.26, -0.28, -0.32, -0.18, -0.34, -0.05)
  return s
}

function normalizeModel(root: Object3D, targetSpan: number): Object3D {
  const box = new Box3().setFromObject(root)
  const size = new Vector3()
  const center = new Vector3()
  box.getSize(size)
  box.getCenter(center)
  const maxDim = Math.max(size.x, size.y, size.z, 0.001)
  const scale = targetSpan / maxDim
  const wrapper = new Group()
  root.scale.setScalar(scale)
  root.position.set(-center.x * scale, -box.min.y * scale, -center.z * scale)
  root.traverse((obj) => {
    if (obj instanceof Mesh) {
      obj.castShadow = true
      obj.receiveShadow = true
    }
  })
  wrapper.add(root)
  return wrapper
}

function buildArchiveWorld(onAssetsReady: () => void) {
  const scene = new Scene()
  const disposables: Disposable[] = []
  const hitMeshes: Mesh[] = []
  const loadedRoots: Object3D[] = []
  let cancelled = false

  const trackGeo = <T extends Disposable>(g: T): T => {
    disposables.push(g)
    return g
  }
  const trackMat = <T extends Disposable>(m: T): T => {
    disposables.push(m)
    return m
  }

  // Rich coastal oil-paint palette
  const limestoneMat = trackMat(
    new MeshStandardMaterial({ color: 0xe4dac6, roughness: 0.86, metalness: 0.04 }),
  )
  const limestoneShadeMat = trackMat(
    new MeshStandardMaterial({ color: 0xc8bba3, roughness: 0.9, metalness: 0.04 }),
  )
  const graniteMat = trackMat(
    new MeshStandardMaterial({ color: 0x7e8386, roughness: 0.92, metalness: 0.06 }),
  )
  const wetRockMat = trackMat(
    new MeshStandardMaterial({ color: 0x455364, roughness: 0.52, metalness: 0.14 }),
  )
  const brassMat = trackMat(
    new MeshStandardMaterial({ color: 0xd4a450, roughness: 0.36, metalness: 0.68 }),
  )
  const bronzeMat = trackMat(
    new MeshStandardMaterial({ color: 0x8f6b3e, roughness: 0.5, metalness: 0.52 }),
  )
  const siennaMat = trackMat(
    new MeshStandardMaterial({ color: 0xb1663d, roughness: 0.64, metalness: 0.08 }),
  )
  const cobaltMat = trackMat(
    new MeshStandardMaterial({ color: 0x2c5c94, roughness: 0.44, metalness: 0.16 }),
  )
  const ultramarineMat = trackMat(
    new MeshStandardMaterial({ color: 0x395898, roughness: 0.48, metalness: 0.16 }),
  )
  const viridianMat = trackMat(
    new MeshStandardMaterial({ color: 0x47776c, roughness: 0.58, metalness: 0.08 }),
  )
  const ironMat = trackMat(
    new MeshStandardMaterial({ color: 0x1d2b44, roughness: 0.56, metalness: 0.38 }),
  )
  const walnutMat = trackMat(
    new MeshStandardMaterial({ color: 0x674b36, roughness: 0.82, metalness: 0.04 }),
  )
  const driftwoodMat = trackMat(
    new MeshStandardMaterial({ color: 0x8a755f, roughness: 0.88, metalness: 0.03 }),
  )
  const oliveMat = trackMat(
    new MeshStandardMaterial({ color: 0x5c7749, roughness: 0.68, metalness: 0.06 }),
  )
  const lotusMat = trackMat(
    new MeshStandardMaterial({ color: 0xebd7cc, roughness: 0.55, metalness: 0.04 }),
  )
  const creamMat = trackMat(
    new MeshStandardMaterial({ color: 0xf6f0e2, roughness: 0.66, metalness: 0.02 }),
  )
  const canvasWarmMat = trackMat(
    new MeshStandardMaterial({ color: 0xefe6d4, roughness: 0.85, metalness: 0.02 }),
  )
  const yellowFloatMat = trackMat(
    new MeshStandardMaterial({ color: 0xe4b54a, roughness: 0.46, metalness: 0.12 }),
  )
  const tideMat = trackMat(
    new MeshStandardMaterial({
      color: 0x285483,
      roughness: 0.26,
      metalness: 0.22,
      transparent: true,
      opacity: 0.9,
    }),
  )
  const shallowTideMat = trackMat(
    new MeshStandardMaterial({
      color: 0x3c7198,
      roughness: 0.24,
      metalness: 0.18,
      transparent: true,
      opacity: 0.62,
    }),
  )
  const basinWaterMat = trackMat(
    new MeshStandardMaterial({ color: 0x1d4066, roughness: 0.16, metalness: 0.28 }),
  )
  const sandBarMat = trackMat(
    new MeshStandardMaterial({ color: 0xdccfb7, roughness: 0.93, metalness: 0.02 }),
  )
  const wetSandMat = trackMat(
    new MeshStandardMaterial({ color: 0xbdaea0, roughness: 0.62, metalness: 0.08 }),
  )
  const hitMat = trackMat(new MeshStandardMaterial({ visible: false }))

  // Warm golden coastal sun + cool ultramarine sky bounce + crisp back rim
  scene.add(new AmbientLight(0xd9e5f6, 0.52))
  scene.add(new HemisphereLight(0xfaf0dd, 0x22436d, 0.95))

  const sun = new DirectionalLight(0xffecc9, 2.25)
  sun.position.set(-7.5, 10.5, 6.8)
  sun.castShadow = true
  sun.shadow.mapSize.set(1024, 1024)
  sun.shadow.camera.near = 2
  sun.shadow.camera.far = 28
  sun.shadow.camera.left = -10.5
  sun.shadow.camera.right = 10.5
  sun.shadow.camera.top = 7
  sun.shadow.camera.bottom = -7
  sun.shadow.bias = -0.0007
  scene.add(sun)

  const rim = new DirectionalLight(0x6fa1de, 0.85)
  rim.position.set(8.5, 4.8, -6.2)
  scene.add(rim)

  const focusLight = new PointLight(0xf9d58f, 1.5, 7.2, 1.5)
  focusLight.position.set(-5.15, 2.6, 1.2)
  scene.add(focusLight)

  // -------------------------------------------------------------------------
  // Coastal Tidal Flat, Shoals, Organic Outcrops & Shoreline Foam
  // -------------------------------------------------------------------------
  const flatGroup = new Group()

  const tidalDisc = new Mesh(trackGeo(new CylinderGeometry(8.4, 8.75, 0.16, 56)), tideMat)
  tidalDisc.scale.set(1.06, 1, 0.52)
  tidalDisc.position.set(0, -0.09, 0.05)
  tidalDisc.receiveShadow = true
  flatGroup.add(tidalDisc)

  const shallowApron = new Mesh(trackGeo(new CylinderGeometry(7.2, 7.45, 0.08, 48)), shallowTideMat)
  shallowApron.scale.set(1.04, 1, 0.48)
  shallowApron.position.set(0, -0.03, 0.04)
  shallowApron.receiveShadow = true
  flatGroup.add(shallowApron)

  // 6 terraced wet-sand & dry-sand shoals along the curved coastal arc
  const shoalPositions: [number, number][] = [
    [-5.15, 0.92],
    [-3.1, -0.18],
    [-1.05, -0.78],
    [1.05, -0.78],
    [3.1, -0.18],
    [5.15, 0.92],
  ]
  const wetShoalGeo = trackGeo(new CylinderGeometry(1.42, 1.78, 0.12, 32))
  const dryShoalGeo = trackGeo(new CylinderGeometry(1.08, 1.38, 0.14, 28))
  for (const [sx, sz] of shoalPositions) {
    const wet = new Mesh(wetShoalGeo, wetSandMat)
    wet.position.set(sx, -0.04, sz)
    wet.receiveShadow = true
    flatGroup.add(wet)

    const dry = new Mesh(dryShoalGeo, sandBarMat)
    dry.position.set(sx, -0.01, sz)
    dry.receiveShadow = true
    flatGroup.add(dry)
  }

  // Organic coastal granite & wet basalt rock outcrops around the shoal edge
  const rockGeo = trackGeo(new DodecahedronGeometry(0.42, 1))
  const rockSeeds: [number, number, number, number, number, number, boolean][] = [
    [-6.65, 0.06, 0.42, 1.4, 0.65, 1.0, false],
    [-6.1, 0.02, 1.62, 0.85, 0.48, 0.72, true],
    [-4.15, 0.04, -1.55, 1.15, 0.55, 0.88, false],
    [-2.05, 0.02, -2.02, 1.05, 0.52, 0.82, true],
    [0.0, 0.05, -2.08, 1.22, 0.58, 0.88, false],
    [2.1, 0.03, -1.96, 1.12, 0.52, 0.82, true],
    [4.2, 0.04, -1.5, 1.02, 0.5, 0.78, false],
    [6.55, 0.07, 0.3, 1.38, 0.68, 1.02, false],
    [6.05, 0.01, 1.68, 0.78, 0.42, 0.68, true],
    [-0.1, 0.0, 1.45, 0.72, 0.34, 0.58, true],
  ]
  for (const [rx, ry, rz, sx, sy, sz, wet] of rockSeeds) {
    const rock = new Mesh(rockGeo, wet ? wetRockMat : graniteMat)
    rock.position.set(rx, ry, rz)
    rock.scale.set(sx, sy, sz)
    rock.rotation.set(rx * 0.4, rz * 0.7, sx * 0.3)
    rock.castShadow = true
    rock.receiveShadow = true
    flatGroup.add(rock)
  }

  // Gentle painted shoreline foam ripples
  const waveRingGeo = trackGeo(new RingGeometry(0.95, 1.02, 40))
  const waveRingMat = trackMat(
    new MeshStandardMaterial({
      color: 0xe6edf2,
      roughness: 0.45,
      metalness: 0.04,
      transparent: true,
      opacity: 0.34,
    }),
  )
  const tideRings: Mesh[] = []
  const ringSeeds: [number, number, number][] = [
    [-3.15, 0.45, 0.92],
    [-1.0, 0.52, 1.15],
    [1.2, 0.48, 1.05],
    [3.2, 0.42, 0.92],
  ]
  for (const [rx, rz, sc] of ringSeeds) {
    const r = new Mesh(waveRingGeo, waveRingMat)
    r.rotation.x = -Math.PI / 2
    r.position.set(rx, 0.008, rz)
    r.scale.setScalar(sc)
    flatGroup.add(r)
    tideRings.push(r)
  }
  scene.add(flatGroup)

  const addHitVolume = (parent: Object3D, eraId: EraId, radius: number, height: number) => {
    const hit = new Mesh(trackGeo(new CylinderGeometry(radius, radius, height, 14)), hitMat)
    hit.position.y = height * 0.5
    hit.userData.eraId = eraId
    parent.add(hit)
    hitMeshes.push(hit)
  }

  const pedestals = {} as Record<
    EraId,
    { group: Group; anchor: Vector3; glow: MeshStandardMaterial }
  >

  // -------------------------------------------------------------------------
  // Monument I (cube): Multi-Tiered Beveled Limestone Plinth + Chamfered Monolith
  // -------------------------------------------------------------------------
  const cubeGroup = new Group()
  cubeGroup.position.set(-5.15, 0, 0.92)

  const lowerPlinthGeo = trackGeo(
    new ExtrudeGeometry(roundedRectShape(1.92, 1.72, 0.14), {
      depth: 0.14,
      bevelEnabled: true,
      bevelThickness: 0.04,
      bevelSize: 0.04,
      bevelSegments: 3,
    }),
  )
  lowerPlinthGeo.rotateX(-Math.PI / 2)
  const lowerPlinth = new Mesh(lowerPlinthGeo, limestoneShadeMat)
  lowerPlinth.position.y = 0.04
  lowerPlinth.castShadow = true
  lowerPlinth.receiveShadow = true
  cubeGroup.add(lowerPlinth)

  const upperPlinthGeo = trackGeo(
    new ExtrudeGeometry(roundedRectShape(1.52, 1.36, 0.1), {
      depth: 0.12,
      bevelEnabled: true,
      bevelThickness: 0.03,
      bevelSize: 0.03,
      bevelSegments: 3,
    }),
  )
  upperPlinthGeo.rotateX(-Math.PI / 2)
  const upperPlinth = new Mesh(upperPlinthGeo, limestoneMat)
  upperPlinth.position.y = 0.21
  upperPlinth.castShadow = true
  upperPlinth.receiveShadow = true
  cubeGroup.add(upperPlinth)

  // Floor S-direction inlaid ink arrow plate in front of the cube
  const arrowShape = new Shape()
  arrowShape.moveTo(0, 0.24)
  arrowShape.lineTo(0.11, 0.08)
  arrowShape.lineTo(0.035, 0.08)
  arrowShape.lineTo(0.035, -0.22)
  arrowShape.lineTo(-0.035, -0.22)
  arrowShape.lineTo(-0.035, 0.08)
  arrowShape.lineTo(-0.11, 0.08)
  arrowShape.closePath()
  const floorArrowGeo = trackGeo(
    new ExtrudeGeometry(arrowShape, { depth: 0.018, bevelEnabled: false }),
  )
  floorArrowGeo.rotateX(Math.PI / 2)
  const floorArrow = new Mesh(floorArrowGeo, ironMat)
  floorArrow.position.set(0, 0.365, 0.45)
  cubeGroup.add(floorArrow)

  // Chamfered gallery monolith cube with framed face reliefs
  const cubePivot = new Group()
  cubePivot.position.set(-0.02, 0.92, -0.06)
  cubePivot.rotation.set(0.18, 0.52, -0.2)

  const chamferGeo = trackGeo(
    new ExtrudeGeometry(roundedRectShape(0.84, 0.84, 0.07), {
      depth: 0.84,
      bevelEnabled: true,
      bevelThickness: 0.055,
      bevelSize: 0.055,
      bevelSegments: 3,
    }),
  )
  chamferGeo.translate(0, 0, -0.42)
  const monolith = new Mesh(chamferGeo, limestoneMat)
  monolith.castShadow = true
  monolith.receiveShadow = true
  cubePivot.add(monolith)

  const frameRimGeo = trackGeo(new BoxGeometry(0.68, 0.68, 0.03))
  const cubeAccentMat = trackMat(
    new MeshStandardMaterial({
      color: 0x2c5c94,
      emissive: new Color(0x2c5c94),
      emissiveIntensity: 0.1,
      roughness: 0.4,
      metalness: 0.22,
    }),
  )
  const frontFrame = new Mesh(frameRimGeo, bronzeMat)
  frontFrame.position.z = 0.468
  cubePivot.add(frontFrame)
  const frontPlaque = new Mesh(trackGeo(new BoxGeometry(0.56, 0.56, 0.035)), cubeAccentMat)
  frontPlaque.position.z = 0.48
  cubePivot.add(frontPlaque)

  const topFrame = new Mesh(trackGeo(new BoxGeometry(0.64, 0.03, 0.64)), bronzeMat)
  topFrame.position.y = 0.468
  cubePivot.add(topFrame)
  const topPlaque = new Mesh(trackGeo(new BoxGeometry(0.52, 0.035, 0.52)), brassMat)
  topPlaque.position.y = 0.48
  cubePivot.add(topPlaque)

  const sideFrame = new Mesh(trackGeo(new BoxGeometry(0.03, 0.64, 0.64)), bronzeMat)
  sideFrame.position.x = 0.468
  cubePivot.add(sideFrame)
  const sidePlaque = new Mesh(trackGeo(new BoxGeometry(0.035, 0.52, 0.52)), siennaMat)
  sidePlaque.position.x = 0.48
  cubePivot.add(sidePlaque)

  cubeGroup.add(cubePivot)
  addHitVolume(cubeGroup, 'cube', 1.28, 2.2)
  scene.add(cubeGroup)
  pedestals.cube = { group: cubeGroup, anchor: cubeGroup.position.clone(), glow: cubeAccentMat }

  // -------------------------------------------------------------------------
  // Monument II (field): Turned Stone Pedestal + Sculpted Brass Armillary Sphere
  // -------------------------------------------------------------------------
  const fieldGroup = new Group()
  fieldGroup.position.set(-3.1, 0, -0.18)

  // Classical turned stone column using LatheGeometry
  const columnProfile = [
    new Vector2(0.0, 0.0),
    new Vector2(0.84, 0.0),
    new Vector2(0.84, 0.12),
    new Vector2(0.72, 0.18),
    new Vector2(0.58, 0.24),
    new Vector2(0.32, 0.34),
    new Vector2(0.24, 0.52),
    new Vector2(0.21, 0.82),
    new Vector2(0.34, 0.9),
    new Vector2(0.36, 0.96),
    new Vector2(0.0, 0.96),
  ]
  const fieldColumn = new Mesh(trackGeo(new LatheGeometry(columnProfile, 28)), limestoneShadeMat)
  fieldColumn.castShadow = true
  fieldColumn.receiveShadow = true
  fieldGroup.add(fieldColumn)

  const cradleRing = new Mesh(trackGeo(new TorusGeometry(0.46, 0.026, 10, 32, Math.PI)), bronzeMat)
  cradleRing.position.y = 1.48
  cradleRing.rotation.z = Math.PI
  fieldGroup.add(cradleRing)

  const astrolabe = new Group()
  astrolabe.position.set(0, 1.54, 0)

  const outerRing = new Mesh(trackGeo(new TorusGeometry(0.74, 0.028, 14, 48)), brassMat)
  outerRing.rotation.set(0.42, 0.25, 0.08)
  outerRing.castShadow = true
  astrolabe.add(outerRing)

  const middleRing = new Mesh(trackGeo(new TorusGeometry(0.58, 0.022, 12, 40)), ultramarineMat)
  middleRing.rotation.set(-0.62, 0.45, 0.52)
  middleRing.castShadow = true
  astrolabe.add(middleRing)

  const innerRing = new Mesh(trackGeo(new TorusGeometry(0.4, 0.018, 10, 36)), brassMat)
  innerRing.rotation.set(0.95, -0.32, 0.25)
  innerRing.castShadow = true
  astrolabe.add(innerRing)

  // Slender polar axis & equatorial tension rods
  const axisRod = new Mesh(trackGeo(new CylinderGeometry(0.014, 0.014, 1.62, 10)), ironMat)
  axisRod.rotation.z = 0.42
  astrolabe.add(axisRod)

  const crossRod = new Mesh(trackGeo(new CylinderGeometry(0.011, 0.011, 1.22, 8)), ironMat)
  crossRod.rotation.set(0.78, 0.22, -0.55)
  astrolabe.add(crossRod)

  const fieldCoreMat = trackMat(
    new MeshStandardMaterial({
      color: 0xd4a14d,
      emissive: new Color(0xd4a14d),
      emissiveIntensity: 0.14,
      roughness: 0.34,
      metalness: 0.45,
    }),
  )
  const coreSphere = new Mesh(trackGeo(new SphereGeometry(0.15, 20, 16)), fieldCoreMat)
  coreSphere.castShadow = true
  astrolabe.add(coreSphere)

  const nodeGeo = trackGeo(new SphereGeometry(0.072, 14, 12))
  const satelliteSeeds: [number, number, number, MeshStandardMaterial][] = [
    [0.64, 0.22, 0.2, siennaMat],
    [-0.56, 0.3, -0.24, cobaltMat],
    [0.2, -0.42, 0.44, siennaMat],
    [-0.36, -0.2, 0.46, creamMat],
    [0.06, 0.52, -0.34, viridianMat],
  ]
  for (const [nx, ny, nz, mat] of satelliteSeeds) {
    const node = new Mesh(nodeGeo, mat)
    node.position.set(nx, ny, nz)
    node.castShadow = true
    astrolabe.add(node)
  }

  fieldGroup.add(astrolabe)
  addHitVolume(fieldGroup, 'field', 1.2, 2.55)
  scene.add(fieldGroup)
  pedestals.field = { group: fieldGroup, anchor: fieldGroup.position.clone(), glow: fieldCoreMat }

  // -------------------------------------------------------------------------
  // Monument III (atelier): Wooden Studio Easel, Stretched Canvases & Palette
  // -------------------------------------------------------------------------
  const atelierGroup = new Group()
  atelierGroup.position.set(-1.05, 0, -0.78)

  // Low flagstone studio hearth
  const hearthGeo = trackGeo(
    new ExtrudeGeometry(roundedRectShape(1.75, 1.48, 0.22), {
      depth: 0.16,
      bevelEnabled: true,
      bevelThickness: 0.04,
      bevelSize: 0.04,
      bevelSegments: 3,
    }),
  )
  hearthGeo.rotateX(-Math.PI / 2)
  const hearth = new Mesh(hearthGeo, limestoneMat)
  hearth.position.y = 0.04
  hearth.castShadow = true
  hearth.receiveShadow = true
  atelierGroup.add(hearth)

  const easel = new Group()
  easel.position.set(-0.08, 0.2, -0.04)
  easel.rotation.y = 0.14

  // Tapered A-frame legs + rear mast + painting tray ledge
  const frontLegGeo = trackGeo(new CylinderGeometry(0.028, 0.038, 1.85, 8))
  const legL = new Mesh(frontLegGeo, walnutMat)
  legL.position.set(-0.36, 0.9, 0.12)
  legL.rotation.set(-0.14, 0, -0.14)
  legL.castShadow = true
  easel.add(legL)

  const legR = new Mesh(frontLegGeo, walnutMat)
  legR.position.set(0.36, 0.9, 0.12)
  legR.rotation.set(-0.14, 0, 0.14)
  legR.castShadow = true
  easel.add(legR)

  const backLeg = new Mesh(trackGeo(new CylinderGeometry(0.026, 0.036, 1.88, 8)), walnutMat)
  backLeg.position.set(0, 0.88, -0.44)
  backLeg.rotation.x = 0.34
  backLeg.castShadow = true
  easel.add(backLeg)

  const trayLedge = new Mesh(trackGeo(new BoxGeometry(1.06, 0.06, 0.15)), walnutMat)
  trayLedge.position.set(0, 0.68, 0.2)
  trayLedge.rotation.x = -0.14
  trayLedge.castShadow = true
  easel.add(trayLedge)

  const topClamp = new Mesh(trackGeo(new BoxGeometry(0.32, 0.05, 0.08)), bronzeMat)
  topClamp.position.set(0, 1.72, 0.04)
  topClamp.rotation.x = -0.14
  easel.add(topClamp)

  // Main stretched canvas on the easel with painterly layered color blocks
  const canvasFrame = new Group()
  canvasFrame.position.set(0, 1.18, 0.12)
  canvasFrame.rotation.x = -0.14

  const stretcher = new Mesh(trackGeo(new BoxGeometry(1.04, 0.82, 0.065)), canvasWarmMat)
  stretcher.castShadow = true
  stretcher.receiveShadow = true
  canvasFrame.add(stretcher)

  const atelierGlowMat = trackMat(
    new MeshStandardMaterial({
      color: 0x3b6e84,
      emissive: new Color(0x3b6e84),
      emissiveIntensity: 0.12,
      roughness: 0.48,
      metalness: 0.1,
    }),
  )
  const paintBandSky = new Mesh(trackGeo(new BoxGeometry(0.92, 0.34, 0.02)), atelierGlowMat)
  paintBandSky.position.set(0, 0.18, 0.032)
  canvasFrame.add(paintBandSky)

  const paintBandLand = new Mesh(trackGeo(new BoxGeometry(0.92, 0.22, 0.022)), viridianMat)
  paintBandLand.position.set(0, -0.06, 0.034)
  canvasFrame.add(paintBandLand)

  const paintBandOchre = new Mesh(trackGeo(new BoxGeometry(0.66, 0.16, 0.024)), brassMat)
  paintBandOchre.position.set(0.11, -0.22, 0.036)
  canvasFrame.add(paintBandOchre)

  const paintAccentSienna = new Mesh(trackGeo(new BoxGeometry(0.24, 0.28, 0.026)), siennaMat)
  paintAccentSienna.position.set(-0.28, -0.12, 0.038)
  canvasFrame.add(paintAccentSienna)
  easel.add(canvasFrame)

  // Smaller finished study propped against the lower right leg
  const sideCanvas = new Mesh(trackGeo(new BoxGeometry(0.46, 0.56, 0.045)), canvasWarmMat)
  sideCanvas.position.set(0.54, 0.47, 0.18)
  sideCanvas.rotation.set(-0.18, -0.45, -0.08)
  sideCanvas.castShadow = true
  easel.add(sideCanvas)

  const sideStudyFace = new Mesh(trackGeo(new BoxGeometry(0.38, 0.44, 0.015)), ultramarineMat)
  sideStudyFace.position.set(0.52, 0.47, 0.21)
  sideStudyFace.rotation.set(-0.18, -0.45, -0.08)
  easel.add(sideStudyFace)

  // Sculpted painter's palette with pigment dabs resting on the stone hearth
  const paletteGeo = trackGeo(
    new ExtrudeGeometry(paletteShape(), {
      depth: 0.03,
      bevelEnabled: true,
      bevelThickness: 0.01,
      bevelSize: 0.01,
      bevelSegments: 2,
    }),
  )
  paletteGeo.rotateX(-Math.PI / 2)
  const palette = new Mesh(paletteGeo, driftwoodMat)
  palette.position.set(-0.46, 0.22, 0.44)
  palette.rotation.y = 0.5
  palette.castShadow = true
  atelierGroup.add(palette)

  const dabGeo = trackGeo(new SphereGeometry(0.042, 10, 8))
  const dabs: [number, number, MeshStandardMaterial][] = [
    [-0.58, 0.44, cobaltMat],
    [-0.48, 0.34, brassMat],
    [-0.36, 0.36, siennaMat],
    [-0.34, 0.48, viridianMat],
    [-0.46, 0.54, creamMat],
  ]
  for (const [dx, dz, mat] of dabs) {
    const dab = new Mesh(dabGeo, mat)
    dab.scale.set(1.2, 0.48, 1.0)
    dab.position.set(dx, 0.265, dz)
    atelierGroup.add(dab)
  }

  atelierGroup.add(easel)
  addHitVolume(atelierGroup, 'atelier', 1.22, 2.3)
  scene.add(atelierGroup)
  pedestals.atelier = { group: atelierGroup, anchor: atelierGroup.position.clone(), glow: atelierGlowMat }

  // -------------------------------------------------------------------------
  // Monument IV (pond): Turned Carved Stone Basin + Notched Lily Pads & Lotus
  // -------------------------------------------------------------------------
  const pondGroup = new Group()
  pondGroup.position.set(1.05, 0, -0.78)

  // LatheGeometry carved stone water basin (pedestal foot + bellied bowl + rolled lip)
  const basinProfile = [
    new Vector2(0.0, 0.0),
    new Vector2(0.76, 0.0),
    new Vector2(0.72, 0.1),
    new Vector2(0.62, 0.18),
    new Vector2(0.92, 0.32),
    new Vector2(1.06, 0.48),
    new Vector2(1.1, 0.56),
    new Vector2(0.96, 0.58),
    new Vector2(0.9, 0.48),
    new Vector2(0.0, 0.44),
  ]
  const stoneBasin = new Mesh(trackGeo(new LatheGeometry(basinProfile, 36)), limestoneMat)
  stoneBasin.castShadow = true
  stoneBasin.receiveShadow = true
  pondGroup.add(stoneBasin)

  const pondWater = new Mesh(trackGeo(new CylinderGeometry(0.91, 0.91, 0.04, 32)), basinWaterMat)
  pondWater.position.y = 0.51
  pondWater.receiveShadow = true
  pondGroup.add(pondWater)

  // Organic notched lily pads
  const padGeo = trackGeo(
    new ExtrudeGeometry(lilyPadShape(0.21), {
      depth: 0.018,
      bevelEnabled: true,
      bevelThickness: 0.005,
      bevelSize: 0.005,
      bevelSegments: 2,
    }),
  )
  padGeo.rotateX(-Math.PI / 2)
  const padSeeds: [number, number, number, number][] = [
    [-0.36, 0.22, 1.08, 0.6],
    [0.32, -0.26, 0.92, 2.4],
    [0.36, 0.28, 0.76, 4.1],
    [-0.18, -0.38, 0.68, 1.5],
    [-0.52, -0.14, 0.58, 5.2],
  ]
  for (const [px, pz, sc, rot] of padSeeds) {
    const pad = new Mesh(padGeo, oliveMat)
    pad.position.set(px, 0.535, pz)
    pad.scale.set(sc, 1, sc * 0.92)
    pad.rotation.y = rot
    pad.castShadow = true
    pondGroup.add(pad)
  }

  // Sculpted lotus blossom resting near the large lily pad
  const lotusGroup = new Group()
  lotusGroup.position.set(-0.22, 0.56, 0.16)
  const petalGeo = trackGeo(new SphereGeometry(0.065, 10, 8))
  for (let i = 0; i < 6; i++) {
    const angle = (i / 6) * Math.PI * 2
    const petal = new Mesh(petalGeo, lotusMat)
    petal.scale.set(0.65, 1.45, 0.4)
    petal.position.set(Math.cos(angle) * 0.055, 0.04, Math.sin(angle) * 0.055)
    petal.rotation.set(0.45 * Math.sin(angle), -angle, -0.45 * Math.cos(angle))
    lotusGroup.add(petal)
  }
  const lotusCore = new Mesh(trackGeo(new SphereGeometry(0.045, 10, 8)), brassMat)
  lotusCore.position.y = 0.055
  lotusGroup.add(lotusCore)
  pondGroup.add(lotusGroup)

  // Luminous expanding rain-ripple meniscus ring
  const pondGlowMat = trackMat(
    new MeshStandardMaterial({
      color: 0xebd7a8,
      emissive: new Color(0xd1b16f),
      emissiveIntensity: 0.18,
      roughness: 0.32,
      metalness: 0.1,
      transparent: true,
      opacity: 0.78,
    }),
  )
  const basinRipple = new Mesh(trackGeo(new TorusGeometry(0.26, 0.016, 8, 32)), pondGlowMat)
  basinRipple.rotation.x = Math.PI / 2
  basinRipple.position.set(0.06, 0.545, -0.02)
  pondGroup.add(basinRipple)

  // Weathered chamfered stone garden stele behind the basin
  const steleGeo = trackGeo(
    new ExtrudeGeometry(roundedRectShape(0.32, 1.02, 0.06), {
      depth: 0.1,
      bevelEnabled: true,
      bevelThickness: 0.025,
      bevelSize: 0.025,
      bevelSegments: 2,
    }),
  )
  const pondStele = new Mesh(steleGeo, limestoneShadeMat)
  pondStele.position.set(0.74, 0.64, -0.66)
  pondStele.rotation.set(-0.08, -0.48, 0.04)
  pondStele.castShadow = true
  pondGroup.add(pondStele)

  addHitVolume(pondGroup, 'pond', 1.25, 1.9)
  scene.add(pondGroup)
  pedestals.pond = { group: pondGroup, anchor: pondGroup.position.clone(), glow: pondGlowMat }

  // -------------------------------------------------------------------------
  // Monument V (pool): Cream Paper Slab + Cubic Water Block (TURN = -0.2) + Rain
  // -------------------------------------------------------------------------
  const poolGroup = new Group()
  poolGroup.position.set(3.1, 0, -0.18)

  // Sculpted cream limestone/paper sheet supporting the cubic pool
  const paperSlabGeo = trackGeo(
    new ExtrudeGeometry(roundedRectShape(1.92, 1.72, 0.08), {
      depth: 0.14,
      bevelEnabled: true,
      bevelThickness: 0.03,
      bevelSize: 0.03,
      bevelSegments: 2,
    }),
  )
  paperSlabGeo.rotateX(-Math.PI / 2)
  const paperSlab = new Mesh(paperSlabGeo, canvasWarmMat)
  paperSlab.position.y = 0.04
  paperSlab.castShadow = true
  paperSlab.receiveShadow = true
  poolGroup.add(paperSlab)

  // Crisp translucent cobalt-ultramarine square cubic water block rotated at TURN = -0.2 rad
  const poolBlockGroup = new Group()
  poolBlockGroup.position.set(0, 0.21, 0)
  poolBlockGroup.rotation.y = -0.2

  const poolOuterMat = trackMat(
    new MeshStandardMaterial({
      color: 0x356aa4,
      roughness: 0.18,
      metalness: 0.16,
      transparent: true,
      opacity: 0.72,
    }),
  )
  const poolCoreMat = trackMat(
    new MeshStandardMaterial({
      color: 0x1e4472,
      roughness: 0.28,
      metalness: 0.18,
      transparent: true,
      opacity: 0.88,
    }),
  )
  const poolWaterBlock = new Mesh(trackGeo(new BoxGeometry(1.06, 0.44, 1.06)), poolOuterMat)
  poolWaterBlock.position.y = 0.22
  poolWaterBlock.castShadow = true
  poolWaterBlock.receiveShadow = true
  poolBlockGroup.add(poolWaterBlock)

  const poolWaterCore = new Mesh(trackGeo(new BoxGeometry(0.96, 0.34, 0.96)), poolCoreMat)
  poolWaterCore.position.y = 0.19
  poolBlockGroup.add(poolWaterCore)

  // Subtle sketched ink rim strips around the square water block's top and bottom edges
  const rimEdgeH = trackGeo(new BoxGeometry(1.09, 0.018, 0.018))
  const rimEdgeD = trackGeo(new BoxGeometry(0.018, 0.018, 1.09))
  for (const ry of [0.01, 0.44]) {
    for (const rz of [-0.535, 0.535]) {
      const edge = new Mesh(rimEdgeH, ironMat)
      edge.position.set(0, ry, rz)
      poolBlockGroup.add(edge)
    }
    for (const rx of [-0.535, 0.535]) {
      const edge = new Mesh(rimEdgeD, ironMat)
      edge.position.set(rx, ry, 0)
      poolBlockGroup.add(edge)
    }
  }

  // Concentric luminous rain-ripple rings resting on the top water face
  const poolGlowMat = trackMat(
    new MeshStandardMaterial({
      color: 0xe9edf2,
      emissive: new Color(0x8cb8e4),
      emissiveIntensity: 0.18,
      roughness: 0.28,
      metalness: 0.1,
      transparent: true,
      opacity: 0.84,
    }),
  )
  const poolOuterRippleMat = trackMat(
    new MeshStandardMaterial({
      color: 0xdce6f0,
      emissive: new Color(0x76a6d8),
      emissiveIntensity: 0.14,
      roughness: 0.32,
      metalness: 0.08,
      transparent: true,
      opacity: 0.58,
    }),
  )
  const poolRippleInner = new Mesh(trackGeo(new TorusGeometry(0.18, 0.013, 8, 32)), poolGlowMat)
  poolRippleInner.rotation.x = Math.PI / 2
  poolRippleInner.position.set(-0.08, 0.45, 0.06)
  poolBlockGroup.add(poolRippleInner)

  const poolRippleOuter = new Mesh(
    trackGeo(new TorusGeometry(0.32, 0.01, 8, 36)),
    poolOuterRippleMat,
  )
  poolRippleOuter.rotation.x = Math.PI / 2
  poolRippleOuter.position.set(0.14, 0.45, -0.1)
  poolBlockGroup.add(poolRippleOuter)

  poolGroup.add(poolBlockGroup)

  // Delicate vertical silver-cream raindrop streaks suspended above the square pool
  const rainStreakMat = trackMat(
    new MeshStandardMaterial({
      color: 0xe6edf4,
      emissive: new Color(0xcbd9ea),
      emissiveIntensity: 0.18,
      roughness: 0.3,
      metalness: 0.1,
      transparent: true,
      opacity: 0.72,
    }),
  )
  const rainStreakGeo = trackGeo(new CylinderGeometry(0.008, 0.006, 0.34, 6))
  const rainSeeds: [number, number, number, number][] = [
    [-0.3, 1.02, -0.18, 0.0],
    [-0.08, 1.24, 0.06, 0.22],
    [0.14, 0.96, -0.1, 0.47],
    [0.32, 1.18, 0.2, 0.68],
    [-0.22, 1.38, 0.26, 0.85],
    [0.06, 1.48, -0.26, 0.35],
    [0.24, 1.32, 0.02, 0.12],
  ]
  const poolRainStreaks: { mesh: Mesh; baseY: number; phase: number }[] = []
  for (const [rx, ry, rz, phase] of rainSeeds) {
    const streak = new Mesh(rainStreakGeo, rainStreakMat)
    streak.position.set(rx, ry, rz)
    streak.rotation.z = -0.11
    poolGroup.add(streak)
    poolRainStreaks.push({ mesh: streak, baseY: ry, phase })
  }

  addHitVolume(poolGroup, 'pool', 1.25, 2.0)
  scene.add(poolGroup)
  pedestals.pool = { group: poolGroup, anchor: poolGroup.position.clone(), glow: poolGlowMat }

  // -------------------------------------------------------------------------
  // Monument VI (lake): Weathered Timber Jetty + Real GLB Aerator & Coots
  // -------------------------------------------------------------------------
  const lakeGroup = new Group()
  lakeGroup.position.set(5.15, 0, 0.92)

  // Multi-plank weathered timber jetty + pilings + iron cleats
  const jetty = new Group()
  jetty.position.set(-0.62, 0, -0.22)
  jetty.rotation.y = 0.24

  const plankGeo = trackGeo(new BoxGeometry(0.86, 0.06, 0.2))
  for (let i = 0; i < 6; i++) {
    const plank = new Mesh(plankGeo, i % 2 === 0 ? walnutMat : driftwoodMat)
    plank.position.set(0, 0.44, -0.62 + i * 0.24)
    plank.rotation.y = ((i % 3) - 1) * 0.02
    plank.castShadow = true
    plank.receiveShadow = true
    jetty.add(plank)
  }
  const stringerGeo = trackGeo(new BoxGeometry(0.08, 0.08, 1.46))
  for (const sx of [-0.32, 0.32]) {
    const beam = new Mesh(stringerGeo, walnutMat)
    beam.position.set(sx, 0.37, 0)
    jetty.add(beam)
  }

  const pilingGeo = trackGeo(new CylinderGeometry(0.075, 0.09, 0.94, 12))
  const ropeGeo = trackGeo(new TorusGeometry(0.085, 0.018, 8, 18))
  const pilings: [number, number, number][] = [
    [-0.36, 0.42, 0.56],
    [0.36, 0.38, 0.52],
    [-0.36, 0.5, -0.58],
    [0.36, 0.44, -0.56],
  ]
  for (const [px, py, pz] of pilings) {
    const post = new Mesh(pilingGeo, walnutMat)
    post.position.set(px, py, pz)
    post.castShadow = true
    jetty.add(post)

    const rope = new Mesh(ropeGeo, sandBarMat)
    rope.rotation.x = Math.PI / 2
    rope.position.set(px, py + 0.16, pz)
    jetty.add(rope)
  }
  lakeGroup.add(jetty)

  const motorGlowMat = trackMat(
    new MeshStandardMaterial({
      color: 0x2f5a8f,
      emissive: new Color(0x4b83bf),
      emissiveIntensity: 0.16,
      roughness: 0.38,
      metalness: 0.26,
    }),
  )

  // Aerator holder: starts with clean procedural fallback, upgrades seamlessly to aerator-painterly.glb
  const aeratorHolder = new Group()
  aeratorHolder.position.set(0.46, 0.12, -0.02)
  aeratorHolder.rotation.y = -0.42

  const fallbackAerator = new Group()
  const pontoonGeo = trackGeo(new CylinderGeometry(0.08, 0.08, 1.02, 12))
  pontoonGeo.rotateX(Math.PI / 2)
  for (const px of [-0.32, 0.32]) {
    const pontoon = new Mesh(pontoonGeo, yellowFloatMat)
    pontoon.position.set(px, 0.1, 0)
    pontoon.castShadow = true
    fallbackAerator.add(pontoon)
  }
  const motorHood = new Mesh(trackGeo(new BoxGeometry(0.32, 0.24, 0.36)), motorGlowMat)
  motorHood.position.y = 0.24
  motorHood.castShadow = true
  fallbackAerator.add(motorHood)

  const paddleGeo = trackGeo(new BoxGeometry(0.08, 0.3, 0.3))
  const fallbackPaddles: Mesh[] = []
  for (const [px, pz] of [
    [-0.48, -0.24],
    [-0.48, 0.24],
    [0.48, -0.24],
    [0.48, 0.24],
  ] as [number, number][]) {
    const wheel = new Mesh(paddleGeo, yellowFloatMat)
    wheel.position.set(px, 0.14, pz)
    wheel.castShadow = true
    fallbackAerator.add(wheel)
    fallbackPaddles.push(wheel)
  }
  aeratorHolder.add(fallbackAerator)
  lakeGroup.add(aeratorHolder)

  // Coot holder: starts with procedural fallback, upgrades seamlessly to coot-painterly.glb
  const cootHolder = new Group()
  cootHolder.position.set(-0.18, 0.08, 0.72)
  cootHolder.rotation.y = 0.85

  const fallbackCoot = new Group()
  const cootBody = new Mesh(trackGeo(new SphereGeometry(0.17, 14, 12)), ironMat)
  cootBody.scale.set(0.84, 0.66, 1.32)
  cootBody.position.y = 0.11
  cootBody.castShadow = true
  fallbackCoot.add(cootBody)
  const cootHead = new Mesh(trackGeo(new SphereGeometry(0.09, 12, 10)), ironMat)
  cootHead.position.set(0, 0.23, 0.17)
  fallbackCoot.add(cootHead)
  const cootShield = new Mesh(trackGeo(new BoxGeometry(0.05, 0.08, 0.085)), creamMat)
  cootShield.position.set(0, 0.23, 0.25)
  fallbackCoot.add(cootShield)
  cootHolder.add(fallbackCoot)
  lakeGroup.add(cootHolder)

  // Subtle glowing beacon cap on the front jetty post so active highlight reads clearly even with GLB models
  const beaconCap = new Mesh(trackGeo(new SphereGeometry(0.085, 14, 12)), motorGlowMat)
  beaconCap.position.set(-0.84, 0.92, 0.42)
  lakeGroup.add(beaconCap)

  // Async load the authentic painterly GLB models for the 5th monument
  let usingGlb = false
  void loadIslandModels()
    .then(({ coot, aerator }) => {
      if (cancelled) {
        disposeModelResources(coot, aerator)
        return
      }
      loadedRoots.push(coot, aerator)
      aeratorHolder.remove(fallbackAerator)
      cootHolder.remove(fallbackCoot)
      aeratorHolder.add(normalizeModel(aerator, 1.18))
      cootHolder.add(normalizeModel(coot, 0.56))
      usingGlb = true
      onAssetsReady()
    })
    .catch(() => {
      /* Keep procedural fallback cleanly if GLB fetch is unavailable */
    })

  addHitVolume(lakeGroup, 'lake', 1.4, 2.0)
  scene.add(lakeGroup)
  pedestals.lake = { group: lakeGroup, anchor: lakeGroup.position.clone(), glow: motorGlowMat }

  return {
    scene,
    hitMeshes,
    pedestals,
    focusLight,
    anim: {
      cubePivot,
      astrolabe,
      outerRing,
      middleRing,
      innerRing,
      easel,
      basinRipple,
      poolRippleInner,
      poolRippleOuter,
      poolRainStreaks,
      aeratorHolder,
      fallbackPaddles,
      cootHolder,
      tideRings,
      isUsingGlb: () => usingGlb,
    },
    dispose() {
      cancelled = true
      if (loadedRoots.length) disposeModelResources(...loadedRoots)
      for (const d of disposables) d.dispose()
    },
  }
}

export function createArchiveStage(
  canvas: HTMLCanvasElement,
  initialEra: EraId,
  quiet: boolean,
): ArchiveStageHandle {
  const renderer = new WebGLRenderer({
    canvas,
    alpha: true,
    antialias: false,
    premultipliedAlpha: true,
  })
  try {
    return mountArchiveStage(renderer, initialEra, quiet)
  } catch (err) {
    renderer.dispose()
    renderer.forceContextLoss()
    throw err
  }
}

const FOCUS_LIGHT_OFFSET = new Vector3(0, 2.4, 0.7)
const MAX_STAGE_DPR = 1.25
const STAGE_PIXEL_BUDGET = 1_600_000
const IDLE_DAMP_START = 2.0
const IDLE_SLEEP_SECONDS = 3.0
const POINTER_EPS = 0.002

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)))
  return t * t * (3 - 2 * t)
}

export function computeArchiveDpr(w: number, h: number, devicePixelRatio = 1): number {
  let dpr = Math.min(devicePixelRatio || 1, MAX_STAGE_DPR)
  const area = Math.max(1, w * h)
  if (area * dpr * dpr > STAGE_PIXEL_BUDGET) {
    dpr = Math.sqrt(STAGE_PIXEL_BUDGET / area)
  }
  return dpr
}

export function archiveAmbientAmp(idleTime: number, quiet: boolean): number {
  if (quiet) return 0
  return 1 - smoothstep(IDLE_DAMP_START, IDLE_SLEEP_SECONDS, idleTime)
}

function mountArchiveStage(
  renderer: WebGLRenderer,
  initialEra: EraId,
  quiet: boolean,
): ArchiveStageHandle {
  renderer.setClearColor(0x000000, 0)
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = PCFSoftShadowMap
  renderer.shadowMap.autoUpdate = false
  renderer.shadowMap.needsUpdate = true

  let invalidateRef: ((force?: boolean) => void) | null = null
  let idleTime = 0
  const world = buildArchiveWorld(() => {
    renderer.shadowMap.needsUpdate = true
    idleTime = 0
    invalidateRef?.(true)
  })
  const camera = new PerspectiveCamera(30, 16 / 9, 0.1, 70)

  const target = new WebGLRenderTarget(1, 1, {
    generateMipmaps: true,
    minFilter: LinearMipmapLinearFilter,
  })
  const paint = createPaintMaterial(target.texture)
  const post = new Scene()
  const quad = new Mesh(new PlaneGeometry(2, 2), paint)
  quad.frustumCulled = false
  post.add(quad)
  const postCamera = new OrthographicCamera(-1, 1, 1, -1, 0, 1)

  const size = { w: 1, h: 1 }
  let activeEra: EraId = initialEra
  let visible = true
  let ready = false
  let disposed = false
  let raf = 0
  let last = 0
  let elapsed = 0

  const pointer = new Vector2(0, 0)
  const aim = new Vector2(0, 0)

  const curPos = ERA_CAMERA[initialEra].pos.clone()
  const curLook = ERA_CAMERA[initialEra].look.clone()
  const curLightPos = world.pedestals[initialEra].anchor.clone().add(FOCUS_LIGHT_OFFSET)
  const scratchPos = new Vector3()
  const scratchLight = new Vector3()
  const pedestalIds = Object.keys(world.pedestals) as EraId[]

  const isDocHidden = () => typeof document !== 'undefined' && document.hidden

  const applyCamera = () => {
    const aspect = size.w / Math.max(1, size.h)
    const pull = aspect < 1.35 ? 1 + (1.35 - aspect) * 0.52 : 1
    scratchPos.copy(curPos)
    scratchPos.z *= pull
    scratchPos.y *= 1 + (pull - 1) * 0.35
    if (!quiet) {
      scratchPos.x += aim.x * 0.48
      scratchPos.y += -aim.y * 0.22
    }
    camera.position.copy(scratchPos)
    camera.lookAt(curLook)
    camera.updateMatrixWorld()
  }

  const renderFrame = (now: number) => {
    raf = 0
    if (disposed || isDocHidden()) {
      last = 0
      return
    }

    const dt = Math.min(0.05, last ? (now - last) / 1000 : 0.016)
    last = now
    idleTime += dt
    const ambientAmp = archiveAmbientAmp(idleTime, quiet)
    if (!quiet) elapsed += dt * ambientAmp

    const ease = quiet ? 1 : 1 - Math.exp(-dt * 3.8)
    const goal = ERA_CAMERA[activeEra]
    curPos.lerp(goal.pos, ease)
    curLook.lerp(goal.look, ease)
    aim.lerp(pointer, quiet ? 1 : 1 - Math.exp(-dt * 5.2))

    scratchLight.copy(world.pedestals[activeEra].anchor).add(FOCUS_LIGHT_OFFSET)
    curLightPos.lerp(scratchLight, ease)
    world.focusLight.position.copy(curLightPos)

    let glowSettled = true
    for (const id of pedestalIds) {
      const targetGlow = id === activeEra ? 0.34 : 0.06
      const mat = world.pedestals[id].glow
      mat.emissiveIntensity += (targetGlow - mat.emissiveIntensity) * ease
      if (Math.abs(targetGlow - mat.emissiveIntensity) >= 0.004) {
        glowSettled = false
      }
    }

    const t = quiet ? 0.6 : elapsed
    world.anim.cubePivot.rotation.y = 0.52 + Math.sin(t * 0.45) * 0.09
    world.anim.outerRing.rotation.y = 0.25 + t * 0.26
    world.anim.middleRing.rotation.x = -0.62 - t * 0.34
    world.anim.innerRing.rotation.z = 0.25 + t * 0.42
    world.anim.astrolabe.position.y = 1.54 + Math.sin(t * 1.1) * 0.032

    const rippleCycle = (t * 0.42) % 1
    world.anim.basinRipple.scale.setScalar(0.55 + rippleCycle * 1.65)
    ;(world.anim.basinRipple.material as MeshStandardMaterial).opacity = (1 - rippleCycle) * 0.78

    const poolCycleA = (t * 0.5) % 1
    const poolCycleB = (t * 0.5 + 0.5) % 1
    world.anim.poolRippleInner.scale.setScalar(0.45 + poolCycleA * 1.45)
    ;(world.anim.poolRippleInner.material as MeshStandardMaterial).opacity = (1 - poolCycleA) * 0.85
    world.anim.poolRippleOuter.scale.setScalar(0.45 + poolCycleB * 1.2)
    ;(world.anim.poolRippleOuter.material as MeshStandardMaterial).opacity = (1 - poolCycleB) * 0.65
    for (const drop of world.anim.poolRainStreaks) {
      const fall = (t * 0.65 + drop.phase) % 1
      drop.mesh.position.y = drop.baseY - fall * 0.42
    }

    world.anim.aeratorHolder.position.y = 0.12 + Math.sin(t * 2.1) * 0.016
    if (!world.anim.isUsingGlb()) {
      for (const paddle of world.anim.fallbackPaddles) {
        paddle.rotation.x = t * 3.6
      }
    }
    world.anim.cootHolder.position.y = 0.08 + Math.sin(t * 2.4 + 0.9) * 0.014
    world.anim.cootHolder.rotation.y = 0.85 + Math.sin(t * 0.85) * 0.2

    world.anim.tideRings.forEach((r, idx) => {
      const phase = (t * 0.22 + idx * 0.25) % 1
      r.scale.setScalar(0.75 + phase * 0.65)
    })

    applyCamera()

    renderer.setRenderTarget(target)
    renderer.render(world.scene, camera)
    renderer.setRenderTarget(null)
    renderer.render(post, postCamera)

    const settled =
      curPos.distanceTo(goal.pos) < 0.004 &&
      curLook.distanceTo(goal.look) < 0.004 &&
      aim.distanceTo(pointer) < 0.004 &&
      glowSettled
    if (visible && !isDocHidden() && (!settled || (!quiet && idleTime < IDLE_SLEEP_SECONDS))) {
      raf = requestAnimationFrame(renderFrame)
    } else {
      raf = 0
      last = 0
    }
  }

  const invalidate = (force = false) => {
    if (!raf && ready && !disposed && !isDocHidden() && (visible || force)) {
      raf = requestAnimationFrame(renderFrame)
    }
  }
  invalidateRef = invalidate

  const onVisibilityChange = () => {
    if (isDocHidden()) {
      if (raf) {
        cancelAnimationFrame(raf)
        raf = 0
      }
      last = 0
    } else if (visible) {
      idleTime = 0
      invalidate()
    }
  }
  if (typeof document !== 'undefined') {
    document.addEventListener('visibilitychange', onVisibilityChange)
  }

  renderer.setRenderTarget(target)
  const compiling = renderer.compileAsync(world.scene, camera)
  renderer.setRenderTarget(null)
  void Promise.all([compiling, renderer.compileAsync(post, postCamera)]).then(() => {
    if (disposed) return
    ready = true
    renderer.shadowMap.needsUpdate = true
    invalidate(true)
  })

  const raycaster = new Raycaster()
  const ndc = new Vector2()

  return {
    resize(w: number, h: number) {
      if (disposed || w < 2 || h < 2) return
      const dpr = computeArchiveDpr(w, h, window.devicePixelRatio || 1)
      size.w = w
      size.h = h
      renderer.setPixelRatio(dpr)
      renderer.setSize(w, h, false)
      target.setSize(Math.max(1, Math.round(w * dpr)), Math.max(1, Math.round(h * dpr)))
      paint.uniforms.uRes.value.set(w * dpr, h * dpr)
      paint.uniforms.uPx.value = dpr * Math.max(1, w / 860)
      camera.aspect = w / h
      camera.updateProjectionMatrix()
      applyCamera()
      idleTime = 0
      invalidate()
    },
    setEra(era: EraId) {
      activeEra = era
      idleTime = 0
      invalidate()
    },
    point(nx: number, ny: number) {
      if (Math.hypot(nx - pointer.x, ny - pointer.y) <= POINTER_EPS) return
      pointer.set(nx, ny)
      idleTime = 0
      invalidate()
    },
    hitTest(x: number, y: number): EraId | null {
      if (size.w < 2 || size.h < 2) return null
      ndc.set((x / size.w) * 2 - 1, -(y / size.h) * 2 + 1)
      raycaster.setFromCamera(ndc, camera)
      const hits = raycaster.intersectObjects(world.hitMeshes, false)
      const era = hits[0]?.object.userData.eraId as EraId | undefined
      return era ?? null
    },
    setVisible(v: boolean) {
      visible = v
      if (v) {
        idleTime = 0
        invalidate()
      } else if (raf) {
        cancelAnimationFrame(raf)
        raf = 0
        last = 0
      }
    },
    dispose() {
      disposed = true
      if (typeof document !== 'undefined') {
        document.removeEventListener('visibilitychange', onVisibilityChange)
      }
      if (raf) cancelAnimationFrame(raf)
      world.dispose()
      target.dispose()
      paint.dispose()
      quad.geometry.dispose()
      renderer.dispose()
    },
    loseContext() {
      renderer.forceContextLoss()
    },
  }
}
