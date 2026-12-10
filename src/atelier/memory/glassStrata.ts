import {
  AdditiveBlending,
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  Color,
  DoubleSide,
  EdgesGeometry,
  FrontSide,
  Group,
  LineBasicMaterial,
  LineSegments,
  Mesh,
  NormalBlending,
  PerspectiveCamera,
  PlaneGeometry,
  Points,
  Raycaster,
  Scene,
  ShaderMaterial,
  Vector2,
  Vector3,
  WebGLRenderer,
} from 'three'
import { evidence, graphEdges, recallFixture, type Evidence, type QueryId } from '../model'

export const QUERY_APERTURE_SCREEN = { x: 0.068, y: 0.5 } as const
export const QUIET_SAMPLE_TIME = 3.6

const CAMERA_FOV = 34
const BASE_CAMERA_POS = new Vector3(0.0, 0.24, 10.6)
const BASE_CAMERA_LOOK = new Vector3(-0.08, -0.02, -0.25)

const PLATE_BASE_WIDTH = 1.46
const PLATE_BASE_HEIGHT = 0.94
const PLATE_THICKNESS = 0.055

const FILAMENT_SEGMENTS = 22
const FILAMENT_SIDES = 4
const FILAMENT_RADIUS = 0.011

const DUST_COUNT = 136

/** Base Z-depth strata for the 9 glass negatives so depth parallax reads immediately. */
export const BASE_DEPTH_BY_ID: Readonly<Record<string, number>> = {
  cube: -1.7,
  meaning: -0.95,
  sources: -0.62,
  motion: -0.36,
  base: -0.08,
  assets: 0.22,
  type: 0.46,
  canvas: 0.72,
  touch: 0.96,
}

const PLATE_SEED_BY_ID: Readonly<Record<string, number>> = {
  canvas: 1.17,
  meaning: 2.31,
  sources: 3.49,
  base: 4.13,
  assets: 5.27,
  touch: 6.41,
  motion: 7.53,
  type: 8.69,
  cube: 9.83,
}

export type ScreenPercent = { left: number; top: number }

export type MemoryStrataState = {
  query: QueryId
  stage: number
  budget: number
  inspected: string
}

export type PlateOpticalTarget = {
  id: string
  targetZ: number
  blur: number
  active: number
  selected: number
  neighbor: number
  stale: number
  inspect: number
}

export type StageOpticalPlan = {
  focalZ: number
  aperture: number
  beamIntensity: number
  filamentOpacity: number
  plates: Record<string, PlateOpticalTarget>
}

export type MemoryGlassStrata = {
  resize(width: number, height: number): Record<string, ScreenPercent>
  setState(next: MemoryStrataState): void
  setQuiet(quiet: boolean): void
  setVisible(visible: boolean): void
  setPointerNormalized(nx: number, ny: number, active: boolean): string | null
  pickSlideAtNormalized(nx: number, ny: number): string | null
  focusSlide(id: string, strength?: number): void
  getSlidePositions(): Record<string, ScreenPercent>
  dispose(): void
  /** Releases the WebGL context once the canvas leaves the page. */
  loseContext(): void
}

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v))
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1)
  return t * t * (3 - 2 * t)
}

/**
 * Analytical optical circle-of-confusion blur model:
 * returns normalized blur in [0, 1] from the distance between a glass plate and
 * the active lens focal plane, with a narrow depth-of-field bracket deadzone.
 */
export function computeOpticalBlur(
  plateZ: number,
  focalZ: number,
  aperture: number,
  deadzone = 0.24,
): number {
  const dist = Math.max(0, Math.abs(plateZ - focalZ) - deadzone)
  return clamp(dist * aperture, 0, 1)
}

/**
 * Calibrates each evidence fixture's normalized screen coordinates into optical rail
 * coordinates so plates stay clear of the top-right inspector on desktop/tablet while
 * using full horizontal span on phone screens.
 */
export function mapEvidenceToScreen(
  item: Pick<Evidence, 'x' | 'y'>,
  aspect: number,
): { x: number; y: number } {
  const minX = 0.17
  const maxX = 0.8
  const minY = 0.23
  const maxY = 0.83
  const tx = clamp((item.x - minX) / (maxX - minX), 0, 1)
  const ty = clamp((item.y - minY) / (maxY - minY), 0, 1)
  const wide = aspect >= 1.15
  return {
    x: wide ? 0.145 + tx * 0.61 : 0.16 + tx * 0.68,
    y: wide ? 0.19 + ty * 0.61 : 0.17 + ty * 0.63,
  }
}

/** Creates a calibrated perspective camera viewing the darkroom optical rail. */
export function createOpticalCamera(aspect: number): PerspectiveCamera {
  const safeAspect = Number.isFinite(aspect) && aspect > 0.1 ? aspect : 16 / 9
  const camera = new PerspectiveCamera(CAMERA_FOV, safeAspect, 0.1, 60)
  camera.position.copy(BASE_CAMERA_POS)
  camera.lookAt(BASE_CAMERA_LOOK)
  camera.updateMatrixWorld()
  camera.updateProjectionMatrix()
  return camera
}

/** Intersects a ray from normalized viewport coordinates `(nx, ny)` onto `z = targetZ`. */
export function unprojectToDepthZ(
  nx: number,
  ny: number,
  targetZ: number,
  camera: PerspectiveCamera,
): Vector3 {
  const ndc = new Vector3(nx * 2 - 1, 1 - ny * 2, 0.5)
  ndc.unproject(camera)
  const dir = ndc.sub(camera.position).normalize()
  const denom = Math.abs(dir.z) > 1e-5 ? dir.z : -1e-5
  const t = (targetZ - camera.position.z) / denom
  return new Vector3(
    camera.position.x + dir.x * t,
    camera.position.y + dir.y * t,
    targetZ,
  )
}

const _projTmp = new Vector3()

/** Projects a 3D world coordinate to CSS viewport percentages `(left%, top%)`. */
export function projectToScreenPercent(
  worldPos: Vector3,
  camera: PerspectiveCamera,
): ScreenPercent {
  _projTmp.copy(worldPos).project(camera)
  return {
    left: (_projTmp.x + 1) * 50,
    top: (1 - _projTmp.y) * 50,
  }
}

/** Computes base 3D world centers for all 9 glass slides at their natural strata depths. */
export function computePlateBasePositions(
  camera: PerspectiveCamera,
  aspect: number,
): Record<string, Vector3> {
  const out: Record<string, Vector3> = {}
  for (let i = 0; i < evidence.length; i++) {
    const item = evidence[i]
    const screen = mapEvidenceToScreen(item, aspect)
    const baseZ = BASE_DEPTH_BY_ID[item.id] ?? 0
    out[item.id] = unprojectToDepthZ(screen.x, screen.y, baseZ, camera)
  }
  return out
}

type RecallSets = {
  activeIds: ReadonlySet<string>
  selectedIds: ReadonlySet<string>
  selectedRank: ReadonlyMap<string, number>
  selectedCount: number
  neighborIds: ReadonlySet<string>
}

const recallCache = new Map<string, RecallSets>()

function getCachedRecall(query: QueryId, budget: number): RecallSets {
  const key = `${query}:${budget}`
  const cached = recallCache.get(key)
  if (cached) return cached

  const { candidates, selected } = recallFixture(query, budget)
  const activeIds = new Set<string>()
  for (let i = 0; i < candidates.length; i++) {
    if (candidates[i].current) activeIds.add(candidates[i].id)
  }
  const selectedIds = new Set<string>()
  const selectedRank = new Map<string, number>()
  for (let i = 0; i < selected.length; i++) {
    selectedIds.add(selected[i].id)
    selectedRank.set(selected[i].id, i)
  }
  const neighborIds = new Set<string>()
  for (let i = 0; i < graphEdges.length; i++) {
    const [a, b] = graphEdges[i]
    if (activeIds.has(a) && !activeIds.has(b)) neighborIds.add(b)
    if (activeIds.has(b) && !activeIds.has(a)) neighborIds.add(a)
  }

  const entry: RecallSets = {
    activeIds,
    selectedIds,
    selectedRank,
    selectedCount: selected.length,
    neighborIds,
  }
  recallCache.set(key, entry)
  return entry
}

/**
 * Pure 5-stage optical storytelling plan:
 *  - Stage 0 (Ask): all 9 glass plates float in gentle staggered archive depth; front query beam switches on.
 *  - Stage 1 (Scope): superseded plates slide deep backward and fall out of focus; current plates sit in the focal bracket.
 *  - Stage 2 (Candidates): matching current plates glide toward the focal plane and catch warm amber transmitted light.
 *  - Stage 3 (Links): 3D optical filaments connect related plates along graphEdges; linked current neighbors step softly closer.
 *  - Stage 4 (Budget): budget-selected plates glide into the sharp front focal plane (blur = 0), while unchosen candidates drop into soft bokeh.
 */
export function computeStageOpticalPlan(
  state: MemoryStrataState,
  hoveredId: string | null = null,
): StageOpticalPlan {
  const stage = clamp(Math.floor(state.stage), 0, 4)
  const {
    activeIds: activeCurrentIds,
    selectedRank,
    selectedCount,
    neighborIds,
  } = getCachedRecall(state.query, state.budget)

  let focalZ = 0.25
  let aperture = 0.22
  let beamIntensity = 0.52
  let filamentOpacity = 0

  if (stage === 1) {
    focalZ = 0.22
    aperture = 0.34
    beamIntensity = 0.62
  } else if (stage === 2) {
    focalZ = 0.88
    aperture = 0.42
    beamIntensity = 0.82
  } else if (stage === 3) {
    focalZ = 0.92
    aperture = 0.4
    beamIntensity = 0.9
    filamentOpacity = 1.0
  } else if (stage === 4) {
    focalZ = 1.5
    aperture = 0.56
    beamIntensity = 1.0
    filamentOpacity = 0.85
  }

  const plates: Record<string, PlateOpticalTarget> = {}
  for (let i = 0; i < evidence.length; i++) {
    const item = evidence[i]
    const baseZ = BASE_DEPTH_BY_ID[item.id] ?? 0
    const isCurrent = item.current
    const isCandidate = isCurrent && activeCurrentIds.has(item.id)
    const isNeighbor = isCurrent && neighborIds.has(item.id)
    const rank = selectedRank.get(item.id)
    const isSelected = stage === 4 && rank !== undefined
    const isInspected = state.inspected === item.id || hoveredId === item.id

    let targetZ = baseZ
    let active = 0
    let selectedVal = 0
    let neighbor = 0

    if (stage === 0) {
      targetZ = baseZ
    } else if (stage === 1) {
      targetZ = isCurrent ? lerp(baseZ, 0.22, 0.25) : -2.85
    } else if (stage === 2) {
      if (!isCurrent) {
        targetZ = -2.95
      } else if (isCandidate) {
        targetZ = 0.78 + clamp(baseZ * 0.22, -0.14, 0.22)
        active = 1
      } else {
        targetZ = -0.88 + baseZ * 0.36
      }
    } else if (stage === 3) {
      if (!isCurrent) {
        targetZ = -2.95
      } else if (isCandidate) {
        targetZ = 0.84 + clamp(baseZ * 0.2, -0.14, 0.22)
        active = 1
      } else if (isNeighbor) {
        targetZ = -0.12 + baseZ * 0.25
        neighbor = 0.72
      } else {
        targetZ = -1.35 + baseZ * 0.28
      }
    } else {
      // stage === 4
      if (!isCurrent) {
        targetZ = -3.1
      } else if (isSelected) {
        const count = Math.max(1, selectedCount)
        const offset = ((count - 1) * 0.5 - rank) * 0.08
        targetZ = focalZ + offset
        active = 1
        selectedVal = 1
      } else if (isCandidate) {
        targetZ = -0.38 + baseZ * 0.18
        active = 0.38
      } else {
        targetZ = -1.72 + baseZ * 0.22
      }
    }

    let blur = computeOpticalBlur(targetZ, focalZ, aperture, stage === 4 ? 0.2 : 0.26)
    if (isSelected) blur = 0
    if (isInspected) blur = Math.min(blur, blur * 0.45)

    plates[item.id] = {
      id: item.id,
      targetZ,
      blur,
      active,
      selected: selectedVal,
      neighbor,
      stale: isCurrent ? 0 : 1,
      inspect: isInspected ? 1 : 0,
    }
  }

  return {
    focalZ,
    aperture,
    beamIntensity,
    filamentOpacity,
    plates,
  }
}

/* -------------------------------------------------------------------------- */
/*                                GLSL SHADERS                                */
/* -------------------------------------------------------------------------- */

const GLASS_PLATE_VERT = /* glsl */ `
varying vec2 vUv;
varying vec3 vNormalView;
varying vec3 vViewDir;
varying float vWorldZ;

void main() {
  vUv = uv;
  vec4 worldPos = modelMatrix * vec4(position, 1.0);
  vWorldZ = worldPos.z;
  vec4 mvPos = viewMatrix * worldPos;
  vNormalView = normalize(normalMatrix * normal);
  vViewDir = normalize(-mvPos.xyz);
  gl_Position = projectionMatrix * mvPos;
}
`

const GLASS_PLATE_FRAG = /* glsl */ `
uniform float uTime;
uniform float uBlur;
uniform float uActive;
uniform float uSelected;
uniform float uNeighbor;
uniform float uStale;
uniform float uInspect;
uniform float uPulse;
uniform float uSeed;
uniform float uWeight;
uniform vec2 uPointer;

varying vec2 vUv;
varying vec3 vNormalView;
varying vec3 vViewDir;
varying float vWorldZ;

float hash21(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

float sdRoundBox(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + vec2(r);
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}

void main() {
  vec2 p = vUv - 0.5;
  float blur = clamp(uBlur, 0.0, 1.0);
  float sharpness = 1.0 - blur;

  // Optical glass plate outer silhouette with circle-of-confusion edge bokeh
  float boxDist = sdRoundBox(p, vec2(0.472, 0.458), 0.014);
  float edgeSoft = mix(0.009, 0.088, blur * blur);
  float plateMask = 1.0 - smoothstep(-edgeSoft * 0.25, edgeSoft, boxDist);
  if (plateMask < 0.004) discard;

  // Inner aperture frame border (glass negative carrier mask)
  float innerDist = sdRoundBox(p, vec2(0.418, 0.372), 0.008);
  float lineSoft = mix(0.005, 0.045, blur);
  float innerFrame = 1.0 - smoothstep(0.0, lineSoft, abs(innerDist));

  // Precision darkroom registration ruler ticks along top & bottom edges
  float tickBand = smoothstep(0.382, 0.398, abs(p.y)) * (1.0 - smoothstep(0.436, 0.454, abs(p.y)));
  float tickX = abs(fract((vUv.x + uSeed * 0.07) * 18.0) - 0.5);
  float tickWidth = mix(0.055, 0.22, blur);
  float ticks = tickBand * (1.0 - smoothstep(tickWidth, tickWidth + mix(0.02, 0.14, blur), tickX))
    * step(abs(p.x), 0.425) * mix(0.68, 0.16, blur);

  // Corner reticle hairlines
  float cx = abs(p.x);
  float cy = abs(p.y);
  float cornerBox = step(0.355, cx) * step(cx, 0.425) * step(0.31, cy) * step(cy, 0.375);
  float cornerLineX = 1.0 - smoothstep(0.0, mix(0.006, 0.032, blur), abs(cy - 0.372));
  float cornerLineY = 1.0 - smoothstep(0.0, mix(0.006, 0.032, blur), abs(cx - 0.418));
  float reticles = cornerBox * max(cornerLineX, cornerLineY) * mix(0.85, 0.2, blur);

  // Seeded archival exposure striations (representing recorded lines on the glass negative)
  float insideEmulsion = 1.0 - smoothstep(-0.01, mix(0.012, 0.06, blur), innerDist);
  float bars = 0.0;
  float barBlur = mix(0.009, 0.068, blur);
  for (int i = 0; i < 5; i++) {
    float fi = float(i);
    float yCenter = 0.23 - fi * 0.115;
    float barLen = 0.20 + 0.17 * fract(sin(uSeed * 19.3 + fi * 11.7) * 43758.5453);
    float leftEdge = -0.34;
    float rightEdge = leftEdge + barLen * (0.72 + 0.28 * clamp(uWeight / 5.0, 0.3, 1.0));
    float yMask = 1.0 - smoothstep(0.011, 0.011 + barBlur, abs(p.y - yCenter));
    float xMask = smoothstep(leftEdge - barBlur, leftEdge + 0.015, p.x)
      * (1.0 - smoothstep(rightEdge - 0.015, rightEdge + barBlur, p.x));
    float density = mix(0.45, 0.95, fract(sin(uSeed * 7.1 + fi * 23.4) * 1923.7));
    bars += yMask * xMask * density * (i == 0 ? 1.15 : 0.72);
  }
  bars = clamp(bars, 0.0, 1.0) * insideEmulsion * mix(0.68, 0.24, blur);

  // Superseded diagonal cancel hairline
  float diagDist = abs(p.x * 0.78 + p.y * 0.98);
  float cancelLine = uStale * insideEmulsion * (1.0 - smoothstep(0.004, mix(0.012, 0.07, blur), diagDist));

  // Fine darkroom silver-halide emulsion grain (dissolves as blur increases)
  float grain = (hash21(floor(vUv * 190.0) + vec2(uSeed * 13.0, floor(uTime * 0.5) * 0.0)) - 0.5)
    * 0.09 * sharpness;

  // Fresnel rim reflection + moving oblique glass specular sweep
  float ndotv = abs(dot(normalize(vNormalView), normalize(vViewDir)));
  float fresnel = pow(1.0 - ndotv, 2.3);
  float outerRim = 1.0 - smoothstep(0.0, mix(0.016, 0.055, blur), abs(boxDist));
  float sheenCoord = (p.x * 0.85 + p.y * 0.58) + (uPointer.x - 0.5) * 0.42 - (uPointer.y - 0.5) * 0.28;
  float sheen = exp(-pow((sheenCoord - 0.06) * 4.2, 2.0)) * mix(0.24, 0.08, blur);

  // Interactive focus light sweep pulse
  float sweepX = -0.6 + (1.0 - uPulse) * 1.25;
  float pulseSweep = exp(-abs(p.x - sweepX) * 7.5) * uPulse * 0.55;

  // Base optical glass & darkroom transmitted color palette (matches --a-night #0f1c33 + warm amber/ivory)
  vec3 dormantGlass = vec3(0.095, 0.165, 0.265);
  vec3 staleGlass = vec3(0.09, 0.125, 0.175);
  vec3 neighborTint = vec3(0.24, 0.34, 0.42);
  vec3 activeAmber = vec3(0.56, 0.41, 0.20);
  vec3 selectedIvory = vec3(0.84, 0.69, 0.43);

  vec3 glassColor = mix(dormantGlass, staleGlass, uStale);
  glassColor = mix(glassColor, neighborTint, uNeighbor * 0.55);
  glassColor = mix(glassColor, activeAmber, uActive * 0.68);
  glassColor = mix(glassColor, selectedIvory, uSelected * 0.62);

  // Subtle radial transmittance vignette (warmer center when lit by the query beam)
  float centerTrans = exp(-dot(p * vec2(1.5, 1.9), p * vec2(1.5, 1.9)));
  vec3 transLight = mix(vec3(0.18, 0.31, 0.46), vec3(0.95, 0.78, 0.46), clamp(uActive * 0.75 + uSelected * 0.45, 0.0, 1.0));
  glassColor += transLight * centerTrans * (0.14 + 0.26 * uActive + 0.28 * uSelected) * (1.0 - uStale * 0.65);

  // Combine emulsion marks, registration ticks, and Fresnel rim
  vec3 markColor = mix(vec3(0.58, 0.71, 0.82), vec3(0.98, 0.89, 0.68), clamp(uActive * 0.65 + uSelected * 0.5 + uInspect * 0.35, 0.0, 1.0));
  markColor = mix(markColor, vec3(0.45, 0.53, 0.60), uStale);

  vec3 col = glassColor;
  col += markColor * (bars * (0.36 + 0.34 * uActive + 0.35 * uSelected) + ticks * 0.32 + reticles * 0.42 + innerFrame * (0.16 + 0.18 * uSelected));
  col += vec3(0.62, 0.50, 0.48) * cancelLine * 0.45;
  col += mix(vec3(0.55, 0.72, 0.88), vec3(1.0, 0.91, 0.70), clamp(uSelected + uInspect * 0.6 + uActive * 0.4, 0.0, 1.0))
    * (outerRim * (0.32 + 0.42 * uSelected + 0.46 * uInspect + 0.22 * uActive) + fresnel * 0.35);
  col += vec3(0.86, 0.92, 0.98) * sheen;
  col += vec3(0.98, 0.86, 0.62) * pulseSweep;
  col += vec3(grain);

  // Atmospheric depth blending into --a-night (#0f1c33)
  float depthFade = clamp((-vWorldZ - 0.5) / 3.8, 0.0, 0.62);
  col = mix(col, vec3(0.059, 0.11, 0.20), depthFade * (1.0 - uInspect * 0.55));

  // Translucent glass alpha: crisp plates hold clear optical density; blurred plates soften smoothly
  float baseAlpha = mix(0.56, 0.30, blur);
  baseAlpha = mix(baseAlpha, 0.72, uActive * 0.55 + uSelected * 0.45);
  baseAlpha = mix(baseAlpha, 0.28, uStale * (1.0 - uInspect * 0.4));
  baseAlpha += outerRim * 0.28 + innerFrame * 0.08 + uInspect * 0.14;
  float alpha = clamp(baseAlpha, 0.0, 0.92) * plateMask;

  gl_FragColor = vec4(col, alpha);
}
`

const HALO_VERT = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`

const HALO_FRAG = /* glsl */ `
uniform float uGlow;
uniform vec3 uColor;
varying vec2 vUv;
void main() {
  vec2 p = (vUv - 0.5) * 2.0;
  float r2 = dot(p, p);
  float falloff = exp(-r2 * 2.6) * smoothstep(1.0, 0.15, sqrt(r2));
  gl_FragColor = vec4(uColor, falloff * uGlow);
}
`

const BEAM_VERT = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`

const BEAM_FRAG = /* glsl */ `
uniform float uTime;
uniform float uIntensity;
varying vec2 vUv;

void main() {
  // vUv.x runs 0 (aperture) -> 1 (deep strata); vUv.y runs 0..1 across beam height
  float axial = smoothstep(0.0, 0.08, vUv.x) * pow(1.0 - vUv.x, 1.45);
  float spread = mix(0.14, 0.48, vUv.x);
  float radial = exp(-pow((vUv.y - 0.5) / spread, 2.0) * 1.4);
  float shaft = 0.84 + 0.16 * sin((vUv.y - 0.5) * 26.0 + uTime * 0.45) * sin(vUv.x * 8.0 - uTime * 0.65);
  float alpha = axial * radial * shaft * uIntensity * 0.24;
  vec3 col = mix(vec3(0.95, 0.78, 0.46), vec3(0.45, 0.62, 0.78), vUv.x * 0.65);
  gl_FragColor = vec4(col, alpha);
}
`

const FILAMENT_VERT = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`

const FILAMENT_FRAG = /* glsl */ `
uniform float uTime;
uniform float uOpacity;
uniform float uStrength;
uniform float uPhase;
uniform vec3 uColor;
varying vec2 vUv;

void main() {
  if (uOpacity <= 0.005) discard;
  float endFade = smoothstep(0.0, 0.12, vUv.x) * smoothstep(1.0, 0.88, vUv.x);
  float pulseA = 0.5 + 0.5 * sin(vUv.x * 16.0 - uTime * 3.1 + uPhase);
  float pulseB = pow(0.5 + 0.5 * sin(vUv.x * 6.0 - uTime * 1.85 + uPhase * 1.7), 4.0);
  float core = 0.34 + 0.32 * pulseA + 0.62 * pulseB * uStrength;
  vec3 col = mix(uColor, vec3(1.0, 0.94, 0.78), pulseB * 0.55 * uStrength);
  gl_FragColor = vec4(col * core, endFade * uOpacity * (0.28 + 0.52 * uStrength));
}
`

const DUST_VERT = /* glsl */ `
uniform float uTime;
uniform float uFocalZ;
uniform float uAperture;
uniform float uPixelRatio;

attribute float aPhase;
attribute float aSpeed;

varying float vBlur;
varying float vWarmth;

void main() {
  vec3 pos = position;
  pos.x += sin(uTime * aSpeed * 0.35 + aPhase) * 0.28;
  pos.y += cos(uTime * aSpeed * 0.28 + aPhase * 1.3) * 0.22;
  pos.z += sin(uTime * aSpeed * 0.22 + aPhase * 0.7) * 0.18;

  vec4 worldPos = modelMatrix * vec4(pos, 1.0);
  vec4 mvPos = viewMatrix * worldPos;

  float dist = max(0.0, abs(worldPos.z - uFocalZ) - 0.25);
  vBlur = clamp(dist * uAperture * 0.95, 0.0, 1.0);
  vWarmth = smoothstep(3.5, -4.5, worldPos.x) * smoothstep(2.2, 0.0, abs(worldPos.y));

  float size = mix(2.8, 12.5, vBlur * vBlur) * uPixelRatio;
  gl_PointSize = clamp(size * (9.5 / max(1.0, -mvPos.z)), 1.5, 22.0);
  gl_Position = projectionMatrix * mvPos;
}
`

const DUST_FRAG = /* glsl */ `
varying float vBlur;
varying float vWarmth;

void main() {
  vec2 c = gl_PointCoord - 0.5;
  float r = length(c) * 2.0;
  if (r > 1.0) discard;
  // Crisp speck in focus; soft circular bokeh disc out of focus
  float disc = smoothstep(1.0, mix(0.18, 0.62, vBlur), r);
  float ring = 1.0 + vBlur * 0.25 * smoothstep(0.45, 0.82, r) * (1.0 - smoothstep(0.82, 1.0, r));
  vec3 col = mix(vec3(0.48, 0.64, 0.80), vec3(0.95, 0.80, 0.52), vWarmth * 0.75);
  float alpha = disc * ring * mix(0.44, 0.11, vBlur);
  gl_FragColor = vec4(col, alpha);
}
`

/* -------------------------------------------------------------------------- */
/*                          FILAMENT GEOMETRY HELPER                          */
/* -------------------------------------------------------------------------- */

function createFilamentGeometry(): BufferGeometry {
  const vertexCount = (FILAMENT_SEGMENTS + 1) * (FILAMENT_SIDES + 1)
  const positions = new Float32Array(vertexCount * 3)
  const uvs = new Float32Array(vertexCount * 2)
  const indices: number[] = []

  for (let i = 0; i <= FILAMENT_SEGMENTS; i++) {
    const u = i / FILAMENT_SEGMENTS
    for (let j = 0; j <= FILAMENT_SIDES; j++) {
      const idx = i * (FILAMENT_SIDES + 1) + j
      uvs[idx * 2] = u
      uvs[idx * 2 + 1] = j / FILAMENT_SIDES
    }
  }

  for (let i = 0; i < FILAMENT_SEGMENTS; i++) {
    for (let j = 0; j < FILAMENT_SIDES; j++) {
      const a = i * (FILAMENT_SIDES + 1) + j
      const b = (i + 1) * (FILAMENT_SIDES + 1) + j
      const c = (i + 1) * (FILAMENT_SIDES + 1) + (j + 1)
      const d = i * (FILAMENT_SIDES + 1) + (j + 1)
      indices.push(a, b, d, b, c, d)
    }
  }

  const geom = new BufferGeometry()
  geom.setAttribute('position', new BufferAttribute(positions, 3))
  geom.setAttribute('uv', new BufferAttribute(uvs, 2))
  geom.setIndex(indices)
  return geom
}

const _pTmp = new Vector3()
const _tTmp = new Vector3()
const _nTmp = new Vector3()
const _bTmp = new Vector3()
const _upTmp = new Vector3(0, 1, 0)
const _altUpTmp = new Vector3(1, 0, 0)
const _midTmp = new Vector3()

function updateFilamentGeometry(
  geom: BufferGeometry,
  start: Vector3,
  end: Vector3,
  archY: number,
  archZ: number,
  radius: number,
): void {
  const posAttr = geom.getAttribute('position') as BufferAttribute
  const arr = posAttr.array as Float32Array

  _midTmp.copy(start).add(end).multiplyScalar(0.5)
  _midTmp.y += archY
  _midTmp.z += archZ

  for (let i = 0; i <= FILAMENT_SEGMENTS; i++) {
    const t = i / FILAMENT_SEGMENTS
    const mt = 1 - t
    // Quadratic Bezier point: mt^2 * start + 2*mt*t * mid + t^2 * end
    const px = mt * mt * start.x + 2 * mt * t * _midTmp.x + t * t * end.x
    const py = mt * mt * start.y + 2 * mt * t * _midTmp.y + t * t * end.y
    const pz = mt * mt * start.z + 2 * mt * t * _midTmp.z + t * t * end.z
    _pTmp.set(px, py, pz)

    // Quadratic Bezier tangent
    const tx = 2 * mt * (_midTmp.x - start.x) + 2 * t * (end.x - _midTmp.x)
    const ty = 2 * mt * (_midTmp.y - start.y) + 2 * t * (end.y - _midTmp.y)
    const tz = 2 * mt * (_midTmp.z - start.z) + 2 * t * (end.z - _midTmp.z)
    _tTmp.set(tx, ty, tz)
    if (_tTmp.lengthSq() < 1e-8) _tTmp.set(1, 0, 0)
    else _tTmp.normalize()

    const refUp = Math.abs(_tTmp.y) > 0.92 ? _altUpTmp : _upTmp
    _nTmp.crossVectors(_tTmp, refUp).normalize()
    _bTmp.crossVectors(_tTmp, _nTmp).normalize()

    for (let j = 0; j <= FILAMENT_SIDES; j++) {
      const ang = (j / FILAMENT_SIDES) * Math.PI * 2
      const ca = Math.cos(ang) * radius
      const sa = Math.sin(ang) * radius
      const idx = (i * (FILAMENT_SIDES + 1) + j) * 3
      arr[idx] = _pTmp.x + _nTmp.x * ca + _bTmp.x * sa
      arr[idx + 1] = _pTmp.y + _nTmp.y * ca + _bTmp.y * sa
      arr[idx + 2] = _pTmp.z + _nTmp.z * ca + _bTmp.z * sa
    }
  }

  posAttr.needsUpdate = true
}

/* -------------------------------------------------------------------------- */
/*                         OPTICAL BENCH RAIL HELPER                          */
/* -------------------------------------------------------------------------- */

function buildOpticalRailGeometry(): BufferGeometry {
  const verts: number[] = []
  const yRail = -2.62
  const zMin = -3.4
  const zMax = 2.1
  const railHalfX = 4.6

  // Two parallel longitudinal optical bench rails receding along Z
  verts.push(-railHalfX, yRail, zMin, -railHalfX, yRail, zMax)
  verts.push(railHalfX, yRail, zMin, railHalfX, yRail, zMax)
  // Center optical axis line
  verts.push(0, yRail - 0.08, zMin, 0, yRail - 0.08, zMax)

  // Calibrated depth tick marks along the rails
  for (let z = -3.2; z <= 2.01; z += 0.4) {
    const major = Math.abs(Math.round(z) - z) < 0.05
    const tickLen = major ? 0.36 : 0.16
    verts.push(-railHalfX, yRail, z, -railHalfX + tickLen, yRail, z)
    verts.push(railHalfX, yRail, z, railHalfX - tickLen, yRail, z)
    if (major) {
      verts.push(-0.18, yRail - 0.08, z, 0.18, yRail - 0.08, z)
    }
  }

  const geom = new BufferGeometry()
  geom.setAttribute('position', new BufferAttribute(new Float32Array(verts), 3))
  return geom
}

function buildFocalBracketGeometry(): BufferGeometry {
  const verts: number[] = []
  const w = 4.55
  const h = 2.52
  const arm = 0.42
  // Four delicate corner brackets marking the active lens focal plane at z = 0 (group translates to focalZ)
  // Top-left
  verts.push(-w, h, 0, -w + arm, h, 0, -w, h, 0, -w, h - arm, 0)
  // Top-right
  verts.push(w, h, 0, w - arm, h, 0, w, h, 0, w, h - arm, 0)
  // Bottom-left
  verts.push(-w, -h, 0, -w + arm, -h, 0, -w, -h, 0, -w, -h + arm, 0)
  // Bottom-right
  verts.push(w, -h, 0, w - arm, -h, 0, w, -h, 0, w, -h + arm, 0)
  // Subtle rail caliper ticks at bottom
  verts.push(-w, -2.62, 0, -w, -2.42, 0, w, -2.62, 0, w, -2.42, 0)

  const geom = new BufferGeometry()
  geom.setAttribute('position', new BufferAttribute(new Float32Array(verts), 3))
  return geom
}

/* -------------------------------------------------------------------------- */
/*                            MAIN THREE.JS SCENE                             */
/* -------------------------------------------------------------------------- */

type PlateRuntime = {
  item: Evidence
  group: Group
  glassMesh: Mesh
  glassMat: ShaderMaterial
  rimLine: LineSegments
  rimMat: LineBasicMaterial
  haloMesh: Mesh
  haloMat: ShaderMaterial
  basePos: Vector3
  currentZ: number
  currentBlur: number
  currentActive: number
  currentSelected: number
  currentNeighbor: number
  currentInspect: number
  pulse: number
  phase: number
}

type FilamentRuntime = {
  aId: string
  bId: string
  mesh: Mesh
  geom: BufferGeometry
  mat: ShaderMaterial
  archY: number
  archZ: number
  currentOpacity: number
  currentStrength: number
}

export function createMemoryGlassStrata(
  canvas: HTMLCanvasElement,
  initialState: MemoryStrataState,
  initialQuiet: boolean,
  onFrameProject?: (positions: Record<string, ScreenPercent>) => void,
): MemoryGlassStrata {
  const renderer = new WebGLRenderer({
    canvas,
    antialias: false,
    alpha: true,
    powerPreference: 'high-performance',
  })
  const initialDpr = Math.min(window.devicePixelRatio || 1, 1.5)
  renderer.setClearColor(0x0a1428, 0)
  renderer.setPixelRatio(initialDpr)

  const scene = new Scene()
  let aspect = 16 / 9
  const camera = createOpticalCamera(aspect)
  const raycaster = new Raycaster()
  const rayNdc = new Vector2()

  let state: MemoryStrataState = { ...initialState }
  let quiet = initialQuiet
  let visible = true
  let disposed = false
  let contextLost = false
  let rafId = 0
  let lastFrameMs = 0
  let simTime = quiet ? QUIET_SAMPLE_TIME : 0
  let idleSeconds = 0

  let pointerX = 0.5
  let pointerY = 0.5
  let pointerActive = false
  let smoothPointerX = 0.5
  let smoothPointerY = 0.5
  let hoveredId: string | null = null
  let lastRayX = 0.5
  let lastRayY = 0.5
  let lastRayTime = 0
  let hasRayCache = false

  let currentFocalZ = 0.25
  let currentAperture = 0.22
  let currentBeamIntensity = 0.52
  let plateScale = 1

  const disposableGeoms: BufferGeometry[] = []
  const disposableMats: (ShaderMaterial | LineBasicMaterial)[] = []

  // 1. Optical bench rail & sliding focal plane bracket
  const railGeom = buildOpticalRailGeometry()
  const railMat = new LineBasicMaterial({
    color: new Color('#587696'),
    transparent: true,
    opacity: 0.2,
    depthWrite: false,
  })
  const railLines = new LineSegments(railGeom, railMat)
  railLines.renderOrder = 1
  scene.add(railLines)
  disposableGeoms.push(railGeom)
  disposableMats.push(railMat)

  const bracketGeom = buildFocalBracketGeometry()
  const bracketMat = new LineBasicMaterial({
    color: new Color('#d6b273'),
    transparent: true,
    opacity: 0.34,
    depthWrite: false,
  })
  const focalBracket = new LineSegments(bracketGeom, bracketMat)
  focalBracket.renderOrder = 3
  scene.add(focalBracket)
  disposableGeoms.push(bracketGeom)
  disposableMats.push(bracketMat)

  // 2. Collimated warm amber volumetric query light cone
  const beamGeom = new PlaneGeometry(11.4, 5.2, 1, 1)
  beamGeom.translate(5.7, 0, 0)
  const beamMat = new ShaderMaterial({
    vertexShader: BEAM_VERT,
    fragmentShader: BEAM_FRAG,
    uniforms: {
      uTime: { value: simTime },
      uIntensity: { value: currentBeamIntensity },
    },
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
    side: DoubleSide,
  })
  const beamGroup = new Group()
  const beamPlaneA = new Mesh(beamGeom, beamMat)
  const beamPlaneB = new Mesh(beamGeom, beamMat)
  beamPlaneB.rotation.x = Math.PI * 0.46
  beamPlaneA.renderOrder = 2
  beamPlaneB.renderOrder = 2
  beamGroup.add(beamPlaneA, beamPlaneB)
  scene.add(beamGroup)
  disposableGeoms.push(beamGeom)
  disposableMats.push(beamMat)

  // 3. Nine translucent 3D darkroom glass negative slides
  const sharedPlateGeom = new PlaneGeometry(PLATE_BASE_WIDTH, PLATE_BASE_HEIGHT, 1, 1)
  const sharedRimBox = new BoxGeometry(PLATE_BASE_WIDTH, PLATE_BASE_HEIGHT, PLATE_THICKNESS)
  const sharedRimEdges = new EdgesGeometry(sharedRimBox)
  sharedRimBox.dispose()
  const sharedHaloGeom = new PlaneGeometry(PLATE_BASE_WIDTH * 1.95, PLATE_BASE_HEIGHT * 2.05, 1, 1)
  disposableGeoms.push(sharedPlateGeom, sharedRimEdges, sharedHaloGeom)

  const plates: PlateRuntime[] = []
  const plateById: Record<string, PlateRuntime> = {}
  const pickMeshes: Mesh[] = []

  const initialBasePos = computePlateBasePositions(camera, aspect)
  const initialPlan = computeStageOpticalPlan(state, hoveredId)

  for (let i = 0; i < evidence.length; i++) {
    const item = evidence[i]
    const target = initialPlan.plates[item.id]
    const basePos = initialBasePos[item.id]

    const group = new Group()
    group.position.set(basePos.x, basePos.y, target.targetZ)

    const glassMat = new ShaderMaterial({
      vertexShader: GLASS_PLATE_VERT,
      fragmentShader: GLASS_PLATE_FRAG,
      uniforms: {
        uTime: { value: simTime },
        uBlur: { value: target.blur },
        uActive: { value: target.active },
        uSelected: { value: target.selected },
        uNeighbor: { value: target.neighbor },
        uStale: { value: target.stale },
        uInspect: { value: target.inspect },
        uPulse: { value: 0 },
        uSeed: { value: PLATE_SEED_BY_ID[item.id] ?? i + 1 },
        uWeight: { value: item.weight },
        uPointer: { value: new Vector2(0.5, 0.5) },
      },
      transparent: true,
      depthWrite: false,
      blending: NormalBlending,
      side: FrontSide,
    })

    const glassMesh = new Mesh(sharedPlateGeom, glassMat)
    glassMesh.userData.slideId = item.id
    group.add(glassMesh)

    const rimMat = new LineBasicMaterial({
      color: new Color('#7f9db5'),
      transparent: true,
      opacity: 0.35,
      depthWrite: false,
    })
    const rimLine = new LineSegments(sharedRimEdges, rimMat)
    group.add(rimLine)

    const haloMat = new ShaderMaterial({
      vertexShader: HALO_VERT,
      fragmentShader: HALO_FRAG,
      uniforms: {
        uGlow: { value: 0 },
        uColor: { value: new Color('#d9ad60') },
      },
      transparent: true,
      depthWrite: false,
      blending: AdditiveBlending,
      side: FrontSide,
    })
    const haloMesh = new Mesh(sharedHaloGeom, haloMat)
    haloMesh.position.z = -0.06
    haloMesh.visible = false
    group.add(haloMesh)

    scene.add(group)
    disposableMats.push(glassMat, rimMat, haloMat)
    pickMeshes.push(glassMesh)

    const rt: PlateRuntime = {
      item,
      group,
      glassMesh,
      glassMat,
      rimLine,
      rimMat,
      haloMesh,
      haloMat,
      basePos: basePos.clone(),
      currentZ: target.targetZ,
      currentBlur: target.blur,
      currentActive: target.active,
      currentSelected: target.selected,
      currentNeighbor: target.neighbor,
      currentInspect: target.inspect,
      pulse: 0,
      phase: i * 0.91 + 0.4,
    }
    plates.push(rt)
    plateById[item.id] = rt
  }

  // 4. 3D Refracted optical filaments along graphEdges
  const filaments: FilamentRuntime[] = []
  for (let i = 0; i < graphEdges.length; i++) {
    const [aId, bId] = graphEdges[i]
    const geom = createFilamentGeometry()
    const mat = new ShaderMaterial({
      vertexShader: FILAMENT_VERT,
      fragmentShader: FILAMENT_FRAG,
      uniforms: {
        uTime: { value: simTime },
        uOpacity: { value: 0 },
        uStrength: { value: 0.5 },
        uPhase: { value: i * 1.15 },
        uColor: { value: new Color('#dfb76d') },
      },
      transparent: true,
      depthWrite: false,
      blending: AdditiveBlending,
      side: DoubleSide,
    })
    const mesh = new Mesh(geom, mat)
    mesh.renderOrder = 25
    scene.add(mesh)
    disposableGeoms.push(geom)
    disposableMats.push(mat)

    filaments.push({
      aId,
      bId,
      mesh,
      geom,
      mat,
      archY: (i % 2 === 0 ? 1 : -1) * (0.2 + (i % 3) * 0.1),
      archZ: 0.18 + (i % 3) * 0.08,
      currentOpacity: 0,
      currentStrength: 0.5,
    })
  }

  // 5. Suspended 3D darkroom dust motes with optical bokeh
  const dustPositions = new Float32Array(DUST_COUNT * 3)
  const dustPhases = new Float32Array(DUST_COUNT)
  const dustSpeeds = new Float32Array(DUST_COUNT)
  for (let i = 0; i < DUST_COUNT; i++) {
    const s1 = Math.sin(i * 12.9898 + 1.23) * 43758.5453
    const s2 = Math.sin(i * 78.233 + 4.56) * 29173.1234
    const s3 = Math.sin(i * 39.425 + 7.89) * 18421.7712
    const rx = s1 - Math.floor(s1)
    const ry = s2 - Math.floor(s2)
    const rz = s3 - Math.floor(s3)
    dustPositions[i * 3] = (rx - 0.5) * 12.2
    dustPositions[i * 3 + 1] = (ry - 0.5) * 5.8
    dustPositions[i * 3 + 2] = -3.4 + rz * 5.8
    dustPhases[i] = rx * Math.PI * 2
    dustSpeeds[i] = 0.55 + ry * 0.9
  }
  const dustGeom = new BufferGeometry()
  dustGeom.setAttribute('position', new BufferAttribute(dustPositions, 3))
  dustGeom.setAttribute('aPhase', new BufferAttribute(dustPhases, 1))
  dustGeom.setAttribute('aSpeed', new BufferAttribute(dustSpeeds, 1))
  const dustMat = new ShaderMaterial({
    vertexShader: DUST_VERT,
    fragmentShader: DUST_FRAG,
    uniforms: {
      uTime: { value: simTime },
      uFocalZ: { value: currentFocalZ },
      uAperture: { value: currentAperture },
      uPixelRatio: { value: initialDpr },
    },
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
  })
  const dustPoints = new Points(dustGeom, dustMat)
  dustPoints.renderOrder = 30
  scene.add(dustPoints)
  disposableGeoms.push(dustGeom)
  disposableMats.push(dustMat)

  const _anchorVec = new Vector3()
  const _colDormantRim = new Color('#627e96')
  const _colStaleRim = new Color('#3f4f5c')
  const _colActiveRim = new Color('#d7ad62')
  const _colSelectedRim = new Color('#f6e4ba')
  const _colInspectRim = new Color('#fff3d6')
  const _colWorkRim = new Color()
  const _colGoldFil = new Color('#e4be73')
  const _colSoftFil = new Color('#86a5bc')
  const _colStaleFil = new Color('#4c6070')

  function positionBeamFromCamera(): void {
    const aperturePos = unprojectToDepthZ(
      QUERY_APERTURE_SCREEN.x,
      QUERY_APERTURE_SCREEN.y,
      1.35,
      camera,
    )
    beamGroup.position.copy(aperturePos)
    beamGroup.rotation.set(0, -0.24, -0.02)
  }

  const projectedCache: Record<string, ScreenPercent> = {}
  for (let i = 0; i < evidence.length; i++) {
    projectedCache[evidence[i].id] = { left: 50, top: 50 }
  }

  let cachedPlan: StageOpticalPlan | null = null
  let cachedPlanQuery: QueryId | null = null
  let cachedPlanStage = -1
  let cachedPlanBudget = -1
  let cachedPlanInspected = ''
  let cachedPlanHovered: string | null = null

  function getOpticalPlan(): StageOpticalPlan {
    if (
      cachedPlan
      && cachedPlanQuery === state.query
      && cachedPlanStage === state.stage
      && cachedPlanBudget === state.budget
      && cachedPlanInspected === state.inspected
      && cachedPlanHovered === hoveredId
    ) {
      return cachedPlan
    }
    cachedPlan = computeStageOpticalPlan(state, hoveredId)
    cachedPlanQuery = state.query
    cachedPlanStage = state.stage
    cachedPlanBudget = state.budget
    cachedPlanInspected = state.inspected
    cachedPlanHovered = hoveredId
    return cachedPlan
  }

  function cloneProjectedPositions(
    src: Record<string, ScreenPercent>,
  ): Record<string, ScreenPercent> {
    const copy: Record<string, ScreenPercent> = {}
    for (let i = 0; i < evidence.length; i++) {
      const id = evidence[i].id
      const p = src[id]
      copy[id] = { left: p.left, top: p.top }
    }
    return copy
  }

  function computeProjectedAnchors(): Record<string, ScreenPercent> {
    const anchorDropY = PLATE_BASE_HEIGHT * plateScale * 0.54
    for (let i = 0; i < plates.length; i++) {
      const rt = plates[i]
      _anchorVec.set(
        rt.group.position.x,
        rt.group.position.y - anchorDropY,
        rt.group.position.z,
      )
      _projTmp.copy(_anchorVec).project(camera)
      const slot = projectedCache[rt.item.id]
      slot.left = clamp((_projTmp.x + 1) * 50, 5.5, 94.5)
      slot.top = clamp((1 - _projTmp.y) * 50, 8, 92)
    }
    return projectedCache
  }

  function applyStep(dt: number, snap: boolean): boolean {
    const plan = getOpticalPlan()
    const k = snap ? 1 : 1 - Math.exp(-dt * 5.2)
    const kSlow = snap ? 1 : 1 - Math.exp(-dt * 3.4)

    currentFocalZ = lerp(currentFocalZ, plan.focalZ, k)
    currentAperture = lerp(currentAperture, plan.aperture, k)
    currentBeamIntensity = lerp(currentBeamIntensity, plan.beamIntensity, k)

    // Gentle pointer-driven camera parallax (disabled when quiet)
    const targetPx = quiet || !pointerActive ? 0.5 : pointerX
    const targetPy = quiet || !pointerActive ? 0.5 : pointerY
    smoothPointerX = lerp(smoothPointerX, targetPx, kSlow)
    smoothPointerY = lerp(smoothPointerY, targetPy, kSlow)

    const inspectPlate = plateById[hoveredId ?? state.inspected]
    const focusBiasX = inspectPlate ? clamp(inspectPlate.basePos.x * 0.045, -0.24, 0.24) : 0
    const focusBiasY = inspectPlate ? clamp(inspectPlate.basePos.y * 0.04, -0.14, 0.14) : 0

    const camShiftX = (smoothPointerX - 0.5) * 0.85 + focusBiasX
    const camShiftY = -(smoothPointerY - 0.5) * 0.46 + focusBiasY
    camera.position.set(
      BASE_CAMERA_POS.x + camShiftX,
      BASE_CAMERA_POS.y + camShiftY,
      BASE_CAMERA_POS.z,
    )
    camera.lookAt(
      BASE_CAMERA_LOOK.x + focusBiasX * 0.35,
      BASE_CAMERA_LOOK.y + focusBiasY * 0.35,
      BASE_CAMERA_LOOK.z,
    )
    camera.updateMatrixWorld()

    // Update focal plane caliper & volumetric beam
    focalBracket.position.z = currentFocalZ
    bracketMat.opacity = state.stage === 0 ? 0.16 : state.stage === 4 ? 0.48 : 0.32
    beamMat.uniforms.uTime.value = simTime
    beamMat.uniforms.uIntensity.value = currentBeamIntensity

    // Update dust motes
    dustMat.uniforms.uTime.value = simTime
    dustMat.uniforms.uFocalZ.value = currentFocalZ
    dustMat.uniforms.uAperture.value = currentAperture

    // Smoothly damp ambient floating motion to rest after ~2.6s of inactivity.
    const breathAmp = quiet ? 0 : 1 - smoothstep(1.6, 2.6, idleSeconds)
    const minIdle = state.stage >= 3 ? 3.2 : 2.6
    let isSettled = idleSeconds >= minIdle
      && Math.abs(currentFocalZ - plan.focalZ) < 0.0015
      && Math.abs(currentAperture - plan.aperture) < 0.0015
      && Math.abs(currentBeamIntensity - plan.beamIntensity) < 0.0015
      && Math.abs(smoothPointerX - targetPx) < 0.0015
      && Math.abs(smoothPointerY - targetPy) < 0.0015

    // Update all 9 glass negative plates
    for (let i = 0; i < plates.length; i++) {
      const rt = plates[i]
      const target = plan.plates[rt.item.id]

      rt.currentZ = lerp(rt.currentZ, target.targetZ, k)
      rt.currentBlur = lerp(rt.currentBlur, target.blur, k)
      rt.currentActive = lerp(rt.currentActive, target.active, k)
      rt.currentSelected = lerp(rt.currentSelected, target.selected, k)
      rt.currentNeighbor = lerp(rt.currentNeighbor, target.neighbor, k)
      rt.currentInspect = lerp(rt.currentInspect, target.inspect, k)
      rt.pulse = snap ? 0 : Math.max(0, rt.pulse - dt * 1.45)

      if (
        isSettled
        && (Math.abs(rt.currentZ - target.targetZ) >= 0.0015
          || Math.abs(rt.currentBlur - target.blur) >= 0.0015
          || Math.abs(rt.currentActive - target.active) >= 0.0015
          || Math.abs(rt.currentSelected - target.selected) >= 0.0015
          || Math.abs(rt.currentNeighbor - target.neighbor) >= 0.0015
          || Math.abs(rt.currentInspect - target.inspect) >= 0.0015
          || rt.pulse >= 0.002)
      ) {
        isSettled = false
      }

      const floatY = Math.sin(simTime * 0.62 + rt.phase) * 0.045 * breathAmp
      const floatX = Math.cos(simTime * 0.44 + rt.phase * 1.2) * 0.024 * breathAmp
      rt.group.position.set(
        rt.basePos.x + floatX,
        rt.basePos.y + floatY,
        rt.currentZ,
      )
      rt.group.scale.setScalar(plateScale)

      // Subtle optical tilt so glass plates catch grazing Fresnel light
      const baseYaw = clamp(-rt.basePos.x * 0.032, -0.16, 0.16)
      const inspectTiltY = rt.currentInspect * 0.045 * (smoothPointerX - 0.5)
      const inspectTiltX = rt.currentInspect * -0.04 * (smoothPointerY - 0.5)
      rt.group.rotation.set(
        inspectTiltX + Math.sin(simTime * 0.5 + rt.phase) * 0.012 * breathAmp,
        baseYaw + inspectTiltY,
        0,
      )

      // Back-to-front draw ordering by live Z
      const orderBase = 10 + Math.round((rt.currentZ + 4.0) * 2.2)
      rt.haloMesh.renderOrder = orderBase
      rt.glassMesh.renderOrder = orderBase + 1
      rt.rimLine.renderOrder = orderBase + 2

      const u = rt.glassMat.uniforms
      u.uTime.value = simTime
      u.uBlur.value = rt.currentBlur
      u.uActive.value = rt.currentActive
      u.uSelected.value = rt.currentSelected
      u.uNeighbor.value = rt.currentNeighbor
      u.uStale.value = target.stale
      u.uInspect.value = rt.currentInspect
      u.uPulse.value = rt.pulse
      ;(u.uPointer.value as Vector2).set(smoothPointerX, smoothPointerY)

      // Glass bevel frame color & crispness
      _colWorkRim.copy(target.stale > 0.5 ? _colStaleRim : _colDormantRim)
      _colWorkRim.lerp(_colActiveRim, rt.currentActive * 0.85)
      _colWorkRim.lerp(_colSelectedRim, rt.currentSelected * 0.9)
      _colWorkRim.lerp(_colInspectRim, rt.currentInspect * 0.55)
      rt.rimMat.color.copy(_colWorkRim)
      rt.rimMat.opacity = clamp(
        (0.24 + 0.44 * rt.currentSelected + 0.25 * rt.currentActive + 0.34 * rt.currentInspect)
          * (1 - rt.currentBlur * 0.65)
          * (target.stale > 0.5 ? 0.5 : 1),
        0.04,
        0.92,
      )

      // Rear transmitted glow halo for illuminated/selected plates (culled when dark)
      const haloGlow =
        (rt.currentActive * 0.16 + rt.currentSelected * 0.26 + rt.currentInspect * 0.1)
        * (1 - target.stale * 0.8)
      rt.haloMat.uniforms.uGlow.value = haloGlow
      rt.haloMesh.visible = haloGlow > 0.004
    }

    // Update 3D refracted optical filaments using cached recall sets
    const { activeIds, selectedIds } = getCachedRecall(state.query, state.budget)

    for (let i = 0; i < filaments.length; i++) {
      const f = filaments[i]
      const pa = plateById[f.aId]
      const pb = plateById[f.bId]
      if (!pa || !pb) continue

      let targetOp = 0
      let targetStr = 0.25
      let color = _colSoftFil

      if (state.stage >= 3) {
        const aCurrent = pa.item.current
        const bCurrent = pb.item.current
        const aActive = activeIds.has(f.aId)
        const bActive = activeIds.has(f.bId)
        const bothSel = selectedIds.has(f.aId) && selectedIds.has(f.bId)
        const oneSel = selectedIds.has(f.aId) || selectedIds.has(f.bId)

        if (!aCurrent || !bCurrent) {
          // Historical link to a superseded plate: faint slate trace if attached to an active record
          if (aActive || bActive) {
            targetOp = state.stage === 3 ? 0.24 : 0.12
            targetStr = 0.1
            color = _colStaleFil
          }
        } else if (state.stage === 3) {
          if (aActive && bActive) {
            targetOp = 0.92
            targetStr = 0.95
            color = _colGoldFil
          } else if (aActive || bActive) {
            targetOp = 0.42
            targetStr = 0.45
            color = _colSoftFil
          }
        } else {
          // stage === 4
          if (bothSel) {
            targetOp = 0.98
            targetStr = 1.0
            color = _colGoldFil
          } else if (oneSel && (aActive || bActive)) {
            targetOp = 0.26
            targetStr = 0.32
            color = _colSoftFil
          }
        }
      }

      f.currentOpacity = lerp(f.currentOpacity, targetOp, k)
      f.currentStrength = lerp(f.currentStrength, targetStr, k)
      if (
        isSettled
        && (Math.abs(f.currentOpacity - targetOp) >= 0.002
          || Math.abs(f.currentStrength - targetStr) >= 0.002)
      ) {
        isSettled = false
      }
      f.mat.uniforms.uTime.value = simTime
      f.mat.uniforms.uOpacity.value = f.currentOpacity
      f.mat.uniforms.uStrength.value = f.currentStrength
      ;(f.mat.uniforms.uColor.value as Color).copy(color)

      if (f.currentOpacity > 0.01) {
        f.mesh.visible = true
        updateFilamentGeometry(
          f.geom,
          pa.group.position,
          pb.group.position,
          f.archY,
          f.archZ,
          FILAMENT_RADIUS * (0.75 + 0.45 * f.currentStrength),
        )
      } else {
        f.mesh.visible = false
      }
    }

    scene.updateMatrixWorld()
    return isSettled
  }

  function renderOnce(snap: boolean): void {
    if (disposed) return
    applyStep(0.016, snap)
    renderer.render(scene, camera)
    onFrameProject?.(computeProjectedAnchors())
  }

  function stopLoop(): void {
    if (rafId) {
      cancelAnimationFrame(rafId)
      rafId = 0
    }
    lastFrameMs = 0
  }

  function tick(nowMs: number): void {
    rafId = 0
    if (disposed || !visible || quiet) return
    const dt = lastFrameMs ? clamp((nowMs - lastFrameMs) / 1000, 0.004, 0.05) : 0.016
    lastFrameMs = nowMs
    simTime += dt
    idleSeconds += dt

    const isSettled = applyStep(dt, false)
    renderer.render(scene, camera)
    onFrameProject?.(computeProjectedAnchors())

    if (isSettled) {
      lastFrameMs = 0
      return
    }
    rafId = requestAnimationFrame(tick)
  }

  function startLoopIfNeeded(): void {
    if (disposed || quiet || !visible || rafId) return
    lastFrameMs = 0
    rafId = requestAnimationFrame(tick)
  }

  function raycastAt(nx: number, ny: number): string | null {
    if (disposed) return null
    rayNdc.set(nx * 2 - 1, 1 - ny * 2)
    raycaster.setFromCamera(rayNdc, camera)
    const hits = raycaster.intersectObjects(pickMeshes, false)
    if (!hits.length) return null
    const id = hits[0].object.userData.slideId
    return typeof id === 'string' ? id : null
  }

  positionBeamFromCamera()

  return {
    resize(width: number, height: number): Record<string, ScreenPercent> {
      if (disposed) return {}
      const w = Math.max(1, Math.round(width))
      const h = Math.max(1, Math.round(height))
      aspect = w / h
      plateScale = clamp(aspect / 1.55, 0.56, 1.05)
      hasRayCache = false
      idleSeconds = 0

      camera.aspect = aspect
      camera.updateProjectionMatrix()
      camera.position.copy(BASE_CAMERA_POS)
      camera.lookAt(BASE_CAMERA_LOOK)
      camera.updateMatrixWorld()

      const dpr = Math.min(window.devicePixelRatio || 1, 1.5)
      renderer.setPixelRatio(dpr)
      renderer.setSize(w, h, false)
      dustMat.uniforms.uPixelRatio.value = dpr

      // Recompute base X/Y anchors calibrated to the new aspect ratio
      const nextBase = computePlateBasePositions(camera, aspect)
      for (let i = 0; i < plates.length; i++) {
        const rt = plates[i]
        rt.basePos.copy(nextBase[rt.item.id])
      }
      positionBeamFromCamera()

      if (quiet) {
        renderOnce(true)
      } else {
        applyStep(0.016, false)
        renderer.render(scene, camera)
        startLoopIfNeeded()
      }

      return cloneProjectedPositions(computeProjectedAnchors())
    },

    setState(next: MemoryStrataState): void {
      if (disposed) return
      const stateChanged =
        next.stage !== state.stage
        || next.query !== state.query
        || next.budget !== state.budget
        || next.inspected !== state.inspected
      if (!stateChanged) return

      const stageChanged = next.stage !== state.stage || next.query !== state.query
      const inspectChanged = next.inspected !== state.inspected
      state = { ...next }
      hasRayCache = false
      idleSeconds = 0

      if (stageChanged || inspectChanged) {
        const target = plateById[state.inspected]
        if (target) target.pulse = 1.0
      }

      if (quiet) {
        renderOnce(true)
      } else if (visible) {
        startLoopIfNeeded()
      }
    },

    setQuiet(nextQuiet: boolean): void {
      if (disposed || nextQuiet === quiet) return
      quiet = nextQuiet
      if (quiet) {
        stopLoop()
        simTime = QUIET_SAMPLE_TIME
        renderOnce(true)
      } else {
        idleSeconds = 0
        startLoopIfNeeded()
      }
    },

    setVisible(nextVisible: boolean): void {
      if (disposed || nextVisible === visible) return
      visible = nextVisible
      if (!visible) {
        stopLoop()
      } else if (!quiet) {
        idleSeconds = 0
        startLoopIfNeeded()
      }
    },

    setPointerNormalized(nx: number, ny: number, active: boolean): string | null {
      if (disposed) return null
      const clampedX = clamp(nx, 0, 1)
      const clampedY = clamp(ny, 0, 1)
      const moved = Math.hypot(clampedX - pointerX, clampedY - pointerY) > 0.0015
      const activeChanged = active !== pointerActive

      pointerX = clampedX
      pointerY = clampedY
      pointerActive = active

      if (!active) {
        hoveredId = null
        hasRayCache = false
      } else {
        const now = typeof performance !== 'undefined' ? performance.now() : Date.now()
        if (
          !hasRayCache
          || Math.hypot(clampedX - lastRayX, clampedY - lastRayY) >= 0.012
          || now - lastRayTime >= 28
        ) {
          hoveredId = raycastAt(clampedX, clampedY)
          lastRayX = clampedX
          lastRayY = clampedY
          lastRayTime = now
          hasRayCache = true
        }
      }

      if ((moved || activeChanged) && !quiet && visible) {
        idleSeconds = 0
        startLoopIfNeeded()
      }
      return hoveredId
    },

    pickSlideAtNormalized(nx: number, ny: number): string | null {
      if (disposed) return null
      return raycastAt(clamp(nx, 0, 1), clamp(ny, 0, 1))
    },

    focusSlide(id: string, strength = 1): void {
      if (disposed) return
      const rt = plateById[id]
      if (!rt) return
      rt.pulse = Math.max(rt.pulse, clamp(strength, 0.25, 1))
      if (quiet) {
        renderOnce(true)
      } else if (visible) {
        idleSeconds = 0
        startLoopIfNeeded()
      }
    },

    getSlidePositions(): Record<string, ScreenPercent> {
      if (disposed) return {}
      return cloneProjectedPositions(computeProjectedAnchors())
    },

    dispose(): void {
      if (disposed) return
      disposed = true
      stopLoop()
      for (let i = 0; i < disposableGeoms.length; i++) disposableGeoms[i].dispose()
      for (let i = 0; i < disposableMats.length; i++) disposableMats[i].dispose()
      renderer.dispose()
    },

    loseContext(): void {
      if (contextLost) return
      contextLost = true
      renderer.forceContextLoss()
    },
  }
}
