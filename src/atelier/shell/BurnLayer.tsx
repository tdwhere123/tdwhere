import { useEffect, useLayoutEffect, useRef } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { noise } from '../paint/noise'
import { holdScroll, reducedMotion } from '../motion'
import {
  BURN_AMP,
  BURN_BUOYANCY,
  BURN_CLEAR_SCALE,
  BURN_DRIFT,
  BURN_FREQ,
  BURN_HARMONICS,
  BURN_STRETCH,
  DEFAULT_CLIP_STEPS,
  EXPAND_MS,
  IGNITE_MS,
  SETTLE_MS,
  buildKeyholeClipPath,
  burnExpandEase,
  burnable,
  computeBurnReach,
  createBurnPhases,
  onBurn,
  type Burn,
} from './burn'

/** Safety ceiling while waiting for a lazy route to commit during ignition. */
const ROUTE_WAIT_CAP_MS = 4500

/** Total fragment pixel budget so Retina/4K displays do not over-shade procedural fire. */
const MAX_PIXELS = 1_850_000

const vertex = `#version 300 es
in vec2 aPos;
void main() { gl_Position = vec4(aPos, 0.0, 1.0); }`

const harmonicGlsl = BURN_FREQ.map(
  (freq, k) =>
    `  m += ${BURN_AMP[k].toFixed(4)} * sin(${freq.toFixed(1)} * theta + uPhases[${k}] + ${BURN_DRIFT[k].toFixed(4)} * expand);`,
).join('\n')

const fragment = `#version 300 es
precision highp float;
uniform vec2 uRes;
uniform vec2 uOrigin;
uniform float uReach;
uniform float uIgnite;
uniform float uExpand;
uniform float uSettle;
uniform float uTime;
uniform float uPhases[${BURN_HARMONICS}];
out vec4 outColor;
${noise}

const mat2 OCT_ROT = mat2(0.80, -0.60, 0.60, 0.80);

float fbm2(vec2 p) {
  float v = 0.0, a = 0.5;
  for (int i = 0; i < 2; i++) {
    v += a * vnoise(p);
    p = OCT_ROT * p * 2.03 + vec2(17.3, 11.7);
    a *= 0.5;
  }
  return v / 0.75;
}

float fbm3(vec2 p) {
  float v = 0.0, a = 0.5;
  for (int i = 0; i < 3; i++) {
    v += a * vnoise(p);
    p = OCT_ROT * p * 2.03 + vec2(17.3, 11.7);
    a *= 0.5;
  }
  return v / 0.875;
}

float fbm5(vec2 p) {
  float v = 0.0, a = 0.5;
  for (int i = 0; i < 5; i++) {
    v += a * vnoise(p);
    p = OCT_ROT * p * 2.04 + vec2(17.3, 11.7);
    a *= 0.5;
  }
  return v / 0.96875;
}

// Divergence-free 2D curl-noise flow for organic upward convection & drifting embers.
vec2 curl2(vec2 p) {
  const float e = 0.045;
  float n1 = fbm2(p + vec2(0.0, e));
  float n2 = fbm2(p - vec2(0.0, e));
  float n3 = fbm2(p + vec2(e, 0.0));
  float n4 = fbm2(p - vec2(e, 0.0));
  return vec2(n1 - n2, -(n3 - n4)) / (2.0 * e);
}

// Identical polar Fourier-anisotropic radius as burnFrontRadius() in burn.ts.
float burnFront(float theta, float expand) {
  if (expand <= 0.0) return 0.0;
  float m = ${(-BURN_BUOYANCY).toFixed(4)} * sin(theta) + ${BURN_STRETCH.toFixed(4)} * cos(2.0 * theta);
${harmonicGlsl}
  return uReach * ${BURN_CLEAR_SCALE.toFixed(4)} * expand * (1.0 + m);
}

// Porter-Duff source-over for premultiplied RGBA.
vec4 over(vec4 dst, vec4 src) {
  return vec4(src.rgb + dst.rgb * (1.0 - src.a), src.a + dst.a * (1.0 - src.a));
}

// Non-grid-aligned 3D tumbling ash wisps & curl-convected micro-embers cooling through Beat 3.
vec4 addAshAndEmbers(vec4 col, vec2 p, vec2 conv, float wispMask) {
  vec2 advP = p + conv * 0.052 + vec2(0.0, uTime * 0.12);

  // Layer A: sparse 3D tumbling charred paper-ash flakes
  vec2 ashCoord = (mat2(0.91, -0.41, 0.41, 0.91) * advP) * 14.5 + vec2(0.0, uTime * 0.9);
  vec2 cell = floor(ashCoord);
  vec2 f = fract(ashCoord) - 0.5;
  float h = hash(cell + 3.17);
  if (h > 0.915) {
    vec2 jitter = (vec2(hash(cell + 11.4), hash(cell + 27.9)) - 0.5) * 0.58;
    vec2 lp = f - jitter;
    float ang = h * 62.83 + uTime * (1.7 + fract(h * 19.3) * 2.3);
    float cA = cos(ang), sA = sin(ang);
    vec2 rp = vec2(cA * lp.x - sA * lp.y, sA * lp.x + cA * lp.y);
    float tumble = uTime * (2.5 + fract(h * 31.7) * 2.9) + h * 41.0;
    float foreshorten = max(0.24, abs(cos(tumble)));
    float flakeDist = length(vec2(rp.x * 1.38, rp.y / foreshorten));
    float flakeSize = 0.062 + 0.042 * fract(h * 73.1);
    float flake = (1.0 - smoothstep(flakeSize * 0.35, flakeSize, flakeDist)) * wispMask;
    vec3 ashShade = mix(vec3(0.14, 0.10, 0.08), vec3(0.40, 0.32, 0.26), abs(sin(tumble)) * 0.65);
    float flakeA = flake * 0.68;
    col = over(col, vec4(ashShade * flakeA, flakeA));
  }

  // Layer B: two incommensurate curl-convected micro-ember streams cooling gold -> cinnabar -> umber
  float coolT = clamp(uSettle, 0.0, 1.0);
  vec3 emberPigment = mix(vec3(0.98, 0.62, 0.18), vec3(0.86, 0.26, 0.06), smoothstep(0.0, 0.55, coolT));
  emberPigment = mix(emberPigment, vec3(0.24, 0.11, 0.05), smoothstep(0.45, 1.0, coolT));
  vec3 emberEmit = mix(vec3(1.0, 0.86, 0.42), vec3(0.92, 0.28, 0.06), smoothstep(0.0, 0.58, coolT));
  emberEmit = mix(emberEmit, vec3(0.20, 0.08, 0.03), smoothstep(0.50, 1.0, coolT)) * (1.0 - coolT * 0.78);

  vec2 s1Coord = (mat2(0.82, 0.57, -0.57, 0.82) * advP) * 19.0 + vec2(0.0, uTime * 1.65);
  vec2 s1Cell = floor(s1Coord);
  vec2 s1f = fract(s1Coord) - 0.5;
  float s1h = hash(s1Cell + 19.73);
  if (s1h > 0.962) {
    vec2 sJitter = (vec2(hash(s1Cell + 5.1), hash(s1Cell + 14.3)) - 0.5) * 0.62;
    float sd = length(s1f - sJitter);
    float twinkle = 0.55 + 0.45 * sin(uTime * 15.0 + s1h * 90.0);
    float rMax = mix(0.072, 0.044, coolT);
    float ember = (1.0 - smoothstep(0.010, rMax, sd)) * wispMask * twinkle;
    float emberA = ember * 0.42;
    col = over(col, vec4(emberPigment * emberA, emberA));
    col.rgb += emberEmit * ember * 0.95;
  }

  vec2 s2Coord = (mat2(0.68, -0.73, 0.73, 0.68) * advP) * 29.0 + vec2(0.0, uTime * 2.25);
  vec2 s2Cell = floor(s2Coord);
  vec2 s2f = fract(s2Coord) - 0.5;
  float s2h = hash(s2Cell + 43.19);
  if (s2h > 0.970) {
    vec2 sJitter = (vec2(hash(s2Cell + 8.7), hash(s2Cell + 23.1)) - 0.5) * 0.64;
    float sd = length(s2f - sJitter);
    float twinkle = 0.50 + 0.50 * sin(uTime * 19.0 + s2h * 110.0);
    float rMax = mix(0.068, 0.038, coolT);
    float ember = (1.0 - smoothstep(0.008, rMax, sd)) * wispMask * twinkle;
    float emberA = ember * 0.36;
    col = over(col, vec4(emberPigment * emberA, emberA));
    col.rgb += emberEmit * ember * 0.85;
  }

  return col;
}

void main() {
  // Top-down UV matching CSS client coordinates (y = 0 at top, y = 1 at bottom).
  vec2 uv = vec2(gl_FragCoord.x / uRes.x, 1.0 - gl_FragCoord.y / uRes.y);
  float aspect = uRes.x / max(uRes.y, 1.0);
  vec2 p = vec2(uv.x * aspect, uv.y);
  vec2 dp = p - uOrigin;
  float dist = length(dp);

  float igniteHold = smoothstep(0.0, 0.12, uIgnite) * (1.0 - smoothstep(0.0, 0.055, uExpand));
  bool inIgnite = igniteHold > 0.001 && dist <= 0.155;

  // Beat 1 fast-path: skip ~97% of screen pixels before polar or FBM evaluation.
  if (uExpand <= 0.0) {
    if (!inIgnite) {
      outColor = vec4(0.0);
      return;
    }
  }

  float theta = dist > 1e-5 ? atan(dp.y, dp.x) : 0.0;
  float rFront = 0.0;
  float d = 0.0;
  if (uExpand > 0.0) {
    rFront = burnFront(theta, uExpand);
    d = dist - rFront;

    // Untouched outgoing paper outside the scorch band: early-out before FBM.
    if (d > 0.105 && !inIgnite) {
      outColor = vec4(0.0);
      return;
    }
  }

  bool inActiveRing = uExpand > 0.0 && d >= -0.108 && d <= 0.105;

  // Deep inside the opened hole: skip all 15 cotton-lace FBM & 3D heightfield calls.
  if (uExpand > 0.0 && !inActiveRing && !inIgnite) {
    if (!((d > -0.38 || uExpand > 0.65) && uSettle < 0.999)) {
      outColor = vec4(0.0);
      return;
    }
    vec4 col = vec4(0.0);
    float wake = smoothstep(-0.34, -0.018, d) * (1.0 - smoothstep(-0.006, 0.002, d));
    float lateDrift = smoothstep(0.68, 1.0, uExpand) * 0.58;
    float coolAlpha = 1.0 - smoothstep(0.0, 1.0, uSettle);
    float wispMask = max(wake, lateDrift) * coolAlpha;
    if (wispMask > 0.005) {
      vec2 conv = curl2(p * 4.5 + vec2(0.0, uTime * 0.62));
      col = addAshAndEmbers(col, p, conv, wispMask);
    }
    outColor = vec4(clamp(col.rgb, 0.0, 1.0), clamp(col.a, 0.0, 1.0));
    return;
  }

  // Two-stage domain-warped 5-octave FBM for fibrous cotton grain & 2D char lace.
  // Evaluated only inside the Beat 1 match-catch spot or the Beat 2/3 active ring [-0.108, +0.105].
  vec2 qWarp = vec2(
    fbm2(p * 10.5 + vec2(uPhases[0], uPhases[1])),
    fbm2(p * 10.5 + vec2(uPhases[2] + 7.3, uPhases[3] + 2.9))
  ) - 0.5;
  vec2 pWarped = p + qWarp * 0.048;

  vec2 rWarp = vec2(
    vnoise(pWarped * 25.0 + vec2(1.9, 5.4)),
    vnoise(pWarped * 25.0 + vec2(8.7, 3.1))
  ) - 0.5;
  vec2 pFine = pWarped + rWarp * 0.014;

  // Horizontally laid cotton-rag fibers + domain-warped lace heightfield + ember veins.
  float macroLace = fbm5(vec2(pWarped.x * 13.5, pWarped.y * 20.5));
  float fineLace = fbm2(vec2(pFine.x * 38.0, pFine.y * 54.0));
  float fineGrain = vnoise(vec2(pFine.x * 92.0, pFine.y * 136.0));
  float laceNoise = macroLace * 0.66 + fineLace * 0.34;

  float veinRaw = 1.0 - abs(vnoise(vec2(pFine.x * 46.0, pFine.y * 62.0)) * 2.0 - 1.0);
  float emberVeins = pow(clamp(veinRaw, 0.0, 1.0), 4.0);

  vec4 col = vec4(0.0);

  // ---------------------------------------------------------------------------
  // Beat 1: Match-catch & smoulder (IGNITE_MS = 620ms)
  // ---------------------------------------------------------------------------
  if (inIgnite) {
    float catchCurve = pow(clamp(uIgnite, 0.0, 1.0), 1.35);
    float breath = 0.86 + 0.14 * sin(uTime * 11.0 + macroLace * 4.2) * (0.72 + 0.28 * fineGrain);
    float spotR = 0.004 + 0.036 * catchCurve;

    // Irregular domain-warped blotch distance with subtle upward heat lick (-y).
    float blotchDist = dist - (laceNoise - 0.5) * (0.012 + 0.024 * catchCurve)
                     + 0.004 * catchCurve * sin(theta);

    // Faint translucent smoke/heat veil rising upward (-y) from the match catch.
    vec2 smFlow = curl2(p * 4.8 + vec2(0.0, uTime * 0.72));
    vec2 smP = (p - uOrigin) + vec2(smFlow.x * 0.016, 0.026 + 0.032 * uIgnite + smFlow.y * 0.010);
    vec2 smScaled = smP * vec2(1.45, 0.85);
    float smokePlume = exp(-dot(smScaled, smScaled) / max(1e-4, spotR * spotR * 5.5))
                     * fbm2(p * 14.0 + vec2(smFlow.x * 0.6, uTime * 1.15))
                     * smoothstep(0.04, 0.55, uIgnite) * igniteHold;
    float smokeA = clamp(smokePlume * 0.065, 0.0, 0.065);
    col = over(col, vec4(vec3(0.32, 0.24, 0.18) * smokeA, smokeA));

    // Cotton fibers toasting ivory (#ead3ae) -> caramel (#b9773b) -> roasted umber (#44200c).
    float toastMask = (1.0 - smoothstep(spotR * 0.15, spotR * 1.85, blotchDist))
                    * smoothstep(0.14, 0.85, uIgnite) * igniteHold;
    float toastTone = 1.0 - smoothstep(0.0, spotR * 1.45, blotchDist);
    vec3 toastCol = mix(vec3(0.918, 0.827, 0.682), vec3(0.725, 0.467, 0.231), smoothstep(0.08, 0.55, toastTone));
    toastCol = mix(toastCol, vec3(0.267, 0.125, 0.047), smoothstep(0.48, 0.92, toastTone));
    float toastA = clamp(toastMask * (0.58 + 0.42 * macroLace) * 0.74, 0.0, 0.78);
    col = over(col, vec4(toastCol * toastA, toastA));

    // Ragged carbonized pinhole core forming right before breakthrough.
    float charCore = (1.0 - smoothstep(spotR * 0.12, spotR * 0.54, blotchDist))
                   * smoothstep(0.52, 0.96, uIgnite) * igniteHold;
    vec3 coreCol = vec3(0.082, 0.055, 0.039) + (fineGrain - 0.5) * 0.035;
    col = over(col, vec4(coreCol * charCore, charCore));

    // Cluster of tiny crackling red-gold ember pinpoints inside the scorching blotch.
    float emberCluster = (1.0 - smoothstep(spotR * 0.15, spotR * 0.92, blotchDist))
                       * smoothstep(0.26, 0.90, uIgnite) * igniteHold;
    float crackle = smoothstep(0.34, 0.88, emberVeins * 0.75 + fineLace * 0.42)
                  * (0.55 + 0.45 * sin(uTime * 23.0 + fineGrain * 18.0));
    col.rgb += mix(vec3(0.94, 0.28, 0.05), vec3(1.0, 0.84, 0.42), emberVeins)
             * emberCluster * crackle * 0.95;

    // Incandescent amber pinprick + warm breathing match halo.
    float halo = exp(-dist * dist / max(1e-5, spotR * spotR * 1.15)) * igniteHold;
    float spark = exp(-dist * dist / max(1e-6, spotR * spotR * 0.11)) * igniteHold;
    float haloA = halo * 0.22 * breath;
    col = over(col, vec4(vec3(0.90, 0.42, 0.10) * haloA, haloA));
    col.rgb += vec3(1.0, 0.92, 0.68) * spark * 1.15 * breath
             + vec3(0.96, 0.46, 0.12) * halo * 0.44 * breath;
  }

  // ---------------------------------------------------------------------------
  // Beat 2 & Beat 3: Fractal char-lace dissolution, 3D buckled curl, curl-flow fire & cooling embers
  // ---------------------------------------------------------------------------
  if (inActiveRing) {
    // Scale band width smoothly during initial breakthrough so the center opens right away.
    float bandScale = mix(0.24, 1.0, smoothstep(0.0, 0.068, uExpand));
    float laceSpan = 0.052 * bandScale;

    // Per-pixel 2D domain-warped dissolution field:
    // At d == 0 (CSS keyhole seam), safeLace >= 0.07 guarantees dissolve >= +0.00087 > 0.0005,
    // sealing the polygon seam 100%, while inside d < 0 the band dissolves into true 2D fractal
    // peninsulas, fibrous teeth, char bridges, islands, and lacy pre-perforations.
    float safeLace = mix(0.07, 0.98, clamp(laceNoise, 0.0, 1.0));
    float dissolve = d + laceSpan * safeLace;

    float pinholeGate = 1.0 - smoothstep(-0.012, -0.0025, d);
    float pinholeField = pow(clamp(1.0 - fineLace, 0.0, 1.0), 2.05) * pinholeGate;
    float pinholeCut = smoothstep(0.34, 0.64, pinholeField) * 0.020 * bandScale;
    float dissolveLace = dissolve - pinholeCut;

    // 3D buckled/curled paper heightfield evaluated unconditionally across the wide
    // active ring [-0.108, +0.105] so dFdx/dFdy screen-space normals for rimAlpha
    // (living inside [-0.056, +0.030]) always have valid 2x2 quad neighbors.
    float curlSpan = 0.074 * bandScale;
    float curlU = clamp((curlSpan - dissolveLace) / max(curlSpan, 1e-4), 0.0, 1.0);
    float curlProfile = curlU * curlU * (1.56 - 0.56 * curlU);
    float buckle = 1.0
      + 0.24 * sin(theta * 11.0 + uPhases[2] + macroLace * 6.0)
      + 0.14 * sin(theta * 19.0 - uPhases[5] - uExpand * 3.1 + fineLace * 3.6)
      + 0.10 * (macroLace - 0.5);
    float microRelief = (fineLace - 0.5) * 0.11 + (emberVeins - 0.3) * 0.04;
    float height = (curlProfile * buckle * 0.036 + microRelief * curlU * 0.007) * bandScale;

    float dHx = clamp(dFdx(height) / max(abs(dFdx(p.x)), 1e-5), -4.0, 4.0);
    float dHy = clamp(-dFdy(height) / max(abs(dFdy(p.y)), 1e-5), -4.0, 4.0);
    vec3 N = normalize(vec3(-dHx, -dHy, 1.0));

    float fireMask = 1.0 - smoothstep(0.0, 0.45, uSettle);
    float revealFade = smoothstep(0.0, 0.025, uExpand) * fireMask;

    // 1. Soft 3D sepia cast shadow projected inside the main opening & lacy pinholes onto the incoming essay.
    float insideOpen = 1.0 - smoothstep(-0.0008, 0.0008, dissolveLace);
    if (insideOpen > 0.001 && revealFade > 0.001 && d > -0.095) {
      vec2 shadowOff = vec2(0.011, 0.015) * bandScale;
      vec2 pS = p - shadowOff;
      vec2 dpS = pS - uOrigin;
      float distS = length(dpS);
      float thetaS = distS > 1e-5 ? atan(dpS.y, dpS.x) : 0.0;
      vec2 pSW = pS + qWarp * 0.044;
      float laceS = fbm3(vec2(pSW.x * 13.5, pSW.y * 20.5));
      float dissolveS = (distS - burnFront(thetaS, uExpand)) + laceSpan * mix(0.07, 0.98, laceS);
      float castMask = smoothstep(-0.018 * bandScale, 0.004 * bandScale, dissolveS);
      float contactAO = smoothstep(-0.024 * bandScale, 0.0, dissolveLace) * 0.58;
      float shadowA = clamp(castMask * 0.22 + contactAO * 0.12, 0.0, 0.26) * insideOpen * revealFade;
      col = over(col, vec4(vec3(0.20, 0.13, 0.08) * shadowA, shadowA));
    }

    // 2. Translucent heat-browning scorch zone ahead of the curl, toasting outgoing text along fibers.
    if (d > -0.004 && d < 0.095 * bandScale && fireMask > 0.001) {
      float dScorch = d + (macroLace - 0.5) * 0.018 * bandScale + (fineLace - 0.5) * 0.006 * bandScale;
      float scorchIn = smoothstep(0.002 * bandScale, 0.014 * bandScale, dScorch);
      float scorchOut = 1.0 - smoothstep(0.016 * bandScale, 0.076 * bandScale, dScorch);
      float scorchBand = scorchIn * scorchOut * (0.64 + 0.46 * macroLace);
      float scorchT = smoothstep(0.010 * bandScale, 0.068 * bandScale, dScorch);
      vec3 scorchCol = mix(vec3(0.267, 0.125, 0.047), vec3(0.725, 0.467, 0.231), smoothstep(0.0, 0.48, scorchT));
      scorchCol = mix(scorchCol, vec3(0.918, 0.827, 0.682), smoothstep(0.45, 1.0, scorchT));
      float scorchA = clamp(scorchBand * 0.54, 0.0, 0.58) * fireMask;
      col = over(col, vec4(scorchCol * scorchA, scorchA));
    }

    // 3. Opaque 3D curled cotton-paper & 2D fractal char-lace rim (100% opaque across d == 0).
    float innerEdge = smoothstep(-0.0007, 0.0005, dissolveLace);
    float outerEdge = 1.0 - smoothstep(
      0.007 * bandScale,
      0.028 * bandScale,
      d + (macroLace - 0.5) * 0.009 * bandScale
    );
    float rimAlpha = innerEdge * outerEdge * fireMask;

    if (rimAlpha > 0.001) {
      vec3 L_study = normalize(vec3(-0.36, -0.52, 0.77));
      vec2 radDir = dist > 1e-5 ? dp / dist : vec2(1.0, 0.0);
      vec3 L_flame = normalize(vec3(-radDir.x, -radDir.y, 0.36));
      vec3 V = vec3(0.0, 0.0, 1.0);
      vec3 H_study = normalize(L_study + V);

      float ndlStudy = max(0.0, dot(N, L_study));
      float spec = pow(max(0.0, dot(N, H_study)), 14.0) * 0.17 * curlU;
      float flameBounce = max(0.0, dot(N, L_flame)) * pow(curlU, 1.12);

      // Exact cotton-paper (#fcf9f2) -> toasted ivory (#ead3ae) -> caramel (#b9773b) ->
      // deep roasted umber (#44200c) -> carbonized black-brown char (#150e0a) progression.
      vec3 cottonPaper = vec3(0.988, 0.976, 0.949) + (fineLace - 0.5) * 0.03;
      vec3 toastedIvory = vec3(0.918, 0.827, 0.682) + (macroLace - 0.5) * 0.05;
      vec3 caramel = vec3(0.725, 0.467, 0.231) + (macroLace - 0.5) * 0.06;
      vec3 roastedUmber = vec3(0.267, 0.125, 0.047) + (fineGrain - 0.5) * 0.04;
      vec3 charBlack = vec3(0.082, 0.055, 0.039) + (fineGrain - 0.5) * 0.035;

      float tChar = clamp(dissolveLace / max(0.054 * bandScale, 1e-4), 0.0, 1.0);
      vec3 albedo = mix(charBlack, roastedUmber, smoothstep(0.06, 0.22, tChar));
      albedo = mix(albedo, caramel, smoothstep(0.18, 0.42, tChar));
      albedo = mix(albedo, toastedIvory, smoothstep(0.36, 0.66, tChar));
      albedo = mix(albedo, cottonPaper, smoothstep(0.58, 0.90, tChar));

      // Study lamp shading + soft cotton sheen + warm ember bounce onto lifted lip.
      vec3 studyLight = vec3(0.57, 0.54, 0.50) + vec3(0.55, 0.52, 0.47) * ndlStudy;
      vec3 rimLit = albedo * studyLight + vec3(1.0, 0.97, 0.90) * spec * smoothstep(0.18, 0.68, tChar);
      rimLit += vec3(0.98, 0.50, 0.14) * flameBounce * 0.62 * (1.0 - smoothstep(0.45, 0.95, tChar));

      // Glowing crimson-gold ember-vein filigree threading through the charred cellulose lace.
      float charZone = 1.0 - smoothstep(0.08, 0.30, tChar);
      float veinPulse = 0.65 + 0.35 * sin(uTime * 9.5 + macroLace * 11.0 + theta * 5.0);
      float veinMask = charZone * smoothstep(0.28, 0.85, emberVeins) * veinPulse;
      vec3 veinCol = mix(vec3(0.86, 0.20, 0.03), vec3(1.0, 0.72, 0.24), smoothstep(0.55, 0.92, emberVeins));
      rimLit += veinCol * veinMask * 1.15;

      // Active incandescent ember lip hugging every fractal peninsula and pinhole edge.
      float hotLip = (1.0 - smoothstep(0.0, 0.085, tChar)) * (0.72 + 0.28 * fineLace);
      vec3 lipGlow = mix(vec3(0.95, 0.32, 0.05), vec3(1.0, 0.86, 0.48), 1.0 - smoothstep(0.0, 0.04, tChar));
      rimLit += lipGlow * hotLip * 0.92;

      col = over(col, vec4(rimLit * rimAlpha, rimAlpha));
    }

    // 4 & 5. Curl-noise upward convection: warm smoke veil, flame wisps & drifting cooling embers.
    vec2 conv = curl2(p * 4.5 + vec2(0.0, uTime * 0.62));

    // Whisper-subtle warm translucent smoke veil (alpha <= 0.08) rising upward from the fire line.
    vec2 pSmoke = p + vec2(conv.x * 0.024, 0.044 * bandScale + conv.y * 0.014);
    vec2 dpSm = pSmoke - uOrigin;
    float distSm = length(dpSm);
    float thetaSm = distSm > 1e-5 ? atan(dpSm.y, dpSm.x) : 0.0;
    float dSm = distSm - burnFront(thetaSm, uExpand);
    float smokeBand = smoothstep(-0.075 * bandScale, -0.005 * bandScale, dSm)
                    * (1.0 - smoothstep(0.005 * bandScale, 0.068 * bandScale, dSm));
    float smokeWisp = fbm2(p * 11.0 + conv * 0.55 + vec2(0.0, uTime * 0.85));
    float smokeFade = 1.0 - smoothstep(0.0, 0.9, uSettle);
    float smokeA = clamp(smokeBand * smokeWisp * 0.078 * smokeFade, 0.0, 0.08);
    if (smokeA > 0.001) {
      vec3 smokeCol = mix(vec3(0.30, 0.22, 0.17), vec3(0.54, 0.42, 0.32), smokeWisp);
      col = over(col, vec4(smokeCol * smokeA, smokeA));
    }

    // Slender flame wisps licking along the 2D fractal edge, boosted on the upper arc (-y).
    if (fireMask > 0.001 && dissolveLace > -0.028 * bandScale && dissolveLace < 0.026 * bandScale) {
      float upperBoost = 0.5 - 0.5 * sin(theta);
      vec2 flameWarp = vec2(conv.x * 0.012, (0.004 + 0.008 * upperBoost) + conv.y * 0.009);
      float tongueNoise = vnoise((p + flameWarp) * 26.0 + vec2(0.0, uTime * 5.2));
      float fineFlicker = vnoise((p + flameWarp) * 52.0 + vec2(0.0, uTime * 10.5));
      float flameSpan = (0.006 + 0.0075 * upperBoost) * bandScale * (0.55 + 0.72 * tongueNoise);

      float dFlame = dissolveLace + conv.y * 0.003 * bandScale - upperBoost * 0.002 * bandScale;
      float coreFilament = smoothstep(-0.0032 * bandScale, 0.0004 * bandScale, dFlame)
                         * (1.0 - smoothstep(0.0006 * bandScale, 0.0032 * bandScale + flameSpan * 0.35, dFlame));
      float outerTongue = smoothstep(-0.0048 * bandScale - flameSpan * 0.35, 0.0005 * bandScale, dFlame)
                        * (1.0 - smoothstep(0.0010 * bandScale, 0.0052 * bandScale + flameSpan, dFlame));

      float flickerAmp = (0.62 + 0.38 * fineFlicker) * (0.80 + 0.36 * upperBoost) * fireMask;
      float flamePigmentA = clamp(outerTongue * 0.22 * flickerAmp, 0.0, 0.28);
      col = over(col, vec4(vec3(0.92, 0.35, 0.08) * flamePigmentA, flamePigmentA));
      col.rgb += vec3(0.96, 0.38, 0.08) * outerTongue * 0.58 * flickerAmp
               + vec3(1.0, 0.92, 0.66) * coreFilament * 0.94 * flickerAmp;
    }

    float wake = smoothstep(-0.34, -0.018, d) * (1.0 - smoothstep(-0.006, 0.002, d));
    float lateDrift = smoothstep(0.68, 1.0, uExpand) * 0.58;
    float coolAlpha = 1.0 - smoothstep(0.0, 1.0, uSettle);
    float wispMask = max(wake, lateDrift) * coolAlpha;
    if (wispMask > 0.005) {
      col = addAshAndEmbers(col, p, conv, wispMask);
    }
  } else if (uExpand > 0.0 && d < -0.108 && (d > -0.38 || uExpand > 0.65) && uSettle < 0.999) {
    float wake = smoothstep(-0.34, -0.018, d) * (1.0 - smoothstep(-0.006, 0.002, d));
    float lateDrift = smoothstep(0.68, 1.0, uExpand) * 0.58;
    float coolAlpha = 1.0 - smoothstep(0.0, 1.0, uSettle);
    float wispMask = max(wake, lateDrift) * coolAlpha;
    if (wispMask > 0.005) {
      vec2 conv = curl2(p * 4.5 + vec2(0.0, uTime * 0.62));
      col = addAshAndEmbers(col, p, conv, wispMask);
    }
  }

  outColor = vec4(clamp(col.rgb, 0.0, 1.0), clamp(col.a, 0.0, 1.0));
}`

function setup(canvas: HTMLCanvasElement) {
  const gl = canvas.getContext('webgl2', {
    alpha: true,
    premultipliedAlpha: true,
    antialias: false,
    depth: false,
    stencil: false,
  })
  if (!gl) return null
  const compile = (type: number, source: string) => {
    const s = gl.createShader(type)
    if (!s) throw new Error('burn shader allocation failed')
    gl.shaderSource(s, source)
    gl.compileShader(s)
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
      const log = gl.getShaderInfoLog(s) || 'burn shader'
      gl.deleteShader(s)
      throw new Error(log)
    }
    return s
  }
  const vs = compile(gl.VERTEX_SHADER, vertex)
  const fs = compile(gl.FRAGMENT_SHADER, fragment)
  const program = gl.createProgram()
  if (!program) throw new Error('burn program allocation failed')
  gl.attachShader(program, vs)
  gl.attachShader(program, fs)
  gl.bindAttribLocation(program, 0, 'aPos')
  gl.linkProgram(program)
  gl.deleteShader(vs)
  gl.deleteShader(fs)
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    throw new Error(gl.getProgramInfoLog(program) || 'burn program')
  }
  const vao = gl.createVertexArray()
  const vbo = gl.createBuffer()
  gl.bindVertexArray(vao)
  gl.bindBuffer(gl.ARRAY_BUFFER, vbo)
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW)
  gl.enableVertexAttribArray(0)
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0)
  gl.clearColor(0, 0, 0, 0)

  const at = (name: string) => gl.getUniformLocation(program, name)
  const u = {
    res: at('uRes'),
    origin: at('uOrigin'),
    reach: at('uReach'),
    ignite: at('uIgnite'),
    expand: at('uExpand'),
    settle: at('uSettle'),
    time: at('uTime'),
    phases: at('uPhases'),
  }
  return { gl, program, u }
}

type Run = {
  from: string
  to: string
  cx: number
  cy: number
  ox: number
  oy: number
  aspect: number
  reach: number
  phases: Float32Array
  stage: 'ignite' | 'expand' | 'settle'
  start: number
  expandStart: number
  settleStart: number
}

function freezeOutgoingSheet(sheetEl: HTMLDivElement): { cx: number; cy: number } {
  const scrollY = window.scrollY
  const mainEl = document.getElementById('content')
  const footerEl = document.querySelector<HTMLElement>('.a-footer')
  const navH = document.querySelector<HTMLElement>('.a-nav')?.offsetHeight ?? 76

  // Center ignition horizontally on the essay sheet (or viewport center) and vertically
  // at the optical center of the reading area right above the incoming essay's <h1>.
  const essaySheet = mainEl?.querySelector<HTMLElement>('.a-essay-sheet')
  const sheetRect = essaySheet?.getBoundingClientRect()
  const cx =
    sheetRect && sheetRect.width > 0
      ? Math.round(sheetRect.left + sheetRect.width * 0.5)
      : Math.round(innerWidth * 0.5)
  const cy = Math.round(navH + (innerHeight - navH) * 0.45)

  // Measure sticky TOC position BEFORE cloning so we can pin it pixel-accurately.
  const liveToc = mainEl?.querySelector<HTMLElement>('.a-toc')
  const liveTocTop = liveToc ? liveToc.getBoundingClientRect().top : null

  const mover = document.createElement('div')
  mover.className = 'a-burn-mover'
  mover.style.transform = `translate3d(0, ${-scrollY}px, 0)`

  const sanitizeClone = (source: HTMLElement) => {
    const clone = source.cloneNode(true) as HTMLElement
    clone.removeAttribute('id')
    clone.querySelectorAll('[id]').forEach((node) => node.removeAttribute('id'))
    clone.querySelectorAll('.a-reading-progress').forEach((node) => node.remove())
    clone.querySelectorAll<HTMLElement>('[data-rise], [data-fade]').forEach((node) => {
      node.style.visibility = 'visible'
      node.style.opacity = '1'
    })
    return clone
  }

  if (mainEl) mover.appendChild(sanitizeClone(mainEl))
  if (footerEl) mover.appendChild(sanitizeClone(footerEl))

  sheetEl.replaceChildren(mover)
  sheetEl.style.clipPath = 'none'

  if (liveTocTop !== null) {
    const clonedToc = mover.querySelector<HTMLElement>('.a-toc')
    if (clonedToc) {
      clonedToc.style.position = 'static'
      const delta = liveTocTop - clonedToc.getBoundingClientRect().top
      if (Math.abs(delta) > 0.25) {
        clonedToc.style.transform = `translateY(${delta}px)`
      }
    }
  }

  return { cx, cy }
}

/**
 * Center-ignition 3D paper-burn reveal transition between notes:
 * freezes the outgoing sheet in a clipped overlay, navigates immediately underneath,
 * smoulders with an irregular match-catch blotch, opens a 2D domain-warped fractal
 * char-lace & 3D buckled cotton-paper lip over the live keyhole, then cools its drifting embers.
 * Without WebGL2 or with reduced motion, notes navigate directly.
 */
export default function BurnLayer() {
  const stageRef = useRef<HTMLDivElement>(null)
  const sheetRef = useRef<HTMLDivElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const where = useRef(pathname)
  const go = useRef(navigate)

  useLayoutEffect(() => {
    where.current = pathname
    go.current = navigate
  })

  useEffect(() => {
    const stageEl = stageRef.current
    const sheetEl = sheetRef.current
    const canvasEl = canvasRef.current
    if (!stageEl || !sheetEl || !canvasEl || reducedMotion()) return

    let gfx: ReturnType<typeof setup> = null
    try {
      gfx = setup(canvasEl)
    } catch (error) {
      console.error('Fire unavailable', error)
    }
    if (!gfx) return

    const { gl, program, u } = gfx
    burnable.value = true
    let raf = 0
    let run: Run | null = null
    let cachedVw = 0
    let cachedVh = 0
    let resizeDirty = true

    const onResize = () => {
      resizeDirty = true
    }

    const sizeCanvas = () => {
      if (resizeDirty || cachedVw <= 0 || cachedVh <= 0) {
        cachedVw = Math.max(1, sheetEl.clientWidth || innerWidth)
        cachedVh = Math.max(1, sheetEl.clientHeight || innerHeight)
        resizeDirty = false
        let dpr = Math.min(devicePixelRatio || 1, 1.25)
        const area = cachedVw * cachedVh
        if (area * dpr * dpr > MAX_PIXELS) {
          dpr = Math.sqrt(MAX_PIXELS / area)
        }
        const w = Math.max(1, Math.round(cachedVw * dpr))
        const h = Math.max(1, Math.round(cachedVh * dpr))
        if (canvasEl.width !== w || canvasEl.height !== h) {
          canvasEl.width = w
          canvasEl.height = h
        }
      }
      return { vw: cachedVw, vh: cachedVh }
    }

    const finish = () => {
      run = null
      window.removeEventListener('resize', onResize)
      resizeDirty = true
      if (raf) {
        cancelAnimationFrame(raf)
        raf = 0
      }
      sheetEl.dataset.on = 'false'
      sheetEl.replaceChildren()
      sheetEl.style.clipPath = 'none'
      canvasEl.dataset.on = 'false'
      stageEl.dataset.on = 'false'
      delete stageEl.dataset.settling
      gl.clearColor(0, 0, 0, 0)
      gl.clear(gl.COLOR_BUFFER_BIT)
      holdScroll(false)
    }

    const frame = (now: number) => {
      raf = 0
      if (!run) return

      // Abort cleanly if an external navigation (e.g. navbar or browser back) changed route.
      if (where.current !== run.from && where.current !== run.to) {
        finish()
        return
      }

      const { vw, vh } = sizeCanvas()
      const aspect = vw / vh
      if (Math.abs(aspect - run.aspect) > 1e-4) {
        run.aspect = aspect
        run.ox = (run.cx / vw) * aspect
        run.oy = run.cy / vh
        run.reach = computeBurnReach(run.ox, run.oy, aspect)
      }

      let ignite = 1
      let expand = 0
      let settle = 0

      if (run.stage === 'ignite') {
        ignite = Math.min(1, (now - run.start) / IGNITE_MS)
        if (ignite >= 1 && where.current === run.to) {
          run.stage = 'expand'
          run.expandStart = now
        } else if (now - run.start > ROUTE_WAIT_CAP_MS) {
          finish()
          return
        }
      } else if (run.stage === 'expand') {
        const raw = Math.min(1, (now - run.expandStart) / EXPAND_MS)
        expand = burnExpandEase(raw)
        sheetEl.style.clipPath = buildKeyholeClipPath(
          run.ox,
          run.oy,
          run.aspect,
          expand,
          run.reach,
          run.phases,
          DEFAULT_CLIP_STEPS,
        )
        if (raw >= 1) {
          run.stage = 'settle'
          run.settleStart = now
          sheetEl.dataset.on = 'false'
          sheetEl.replaceChildren()
          sheetEl.style.clipPath = 'none'
          stageEl.dataset.settling = 'true'
        }
      } else {
        expand = 1
        settle = Math.min(1, (now - run.settleStart) / SETTLE_MS)
        if (settle >= 1) {
          finish()
          return
        }
      }

      gl.viewport(0, 0, canvasEl.width, canvasEl.height)
      gl.useProgram(program)
      gl.uniform2f(u.res, canvasEl.width, canvasEl.height)
      gl.uniform2f(u.origin, run.ox, run.oy)
      gl.uniform1f(u.reach, run.reach)
      gl.uniform1f(u.ignite, ignite)
      gl.uniform1f(u.expand, expand)
      gl.uniform1f(u.settle, settle)
      gl.uniform1f(u.time, now / 1000)
      gl.uniform1fv(u.phases, run.phases)
      gl.drawArrays(gl.TRIANGLES, 0, 3)

      raf = requestAnimationFrame(frame)
    }

    const off = onBurn((burn: Burn) => {
      if (run || burn.to === where.current) return
      delete stageEl.dataset.settling
      stageEl.dataset.on = 'true'
      sheetEl.dataset.on = 'true'
      resizeDirty = true
      window.addEventListener('resize', onResize, { passive: true })
      const { vw, vh } = sizeCanvas()
      const { cx, cy } = freezeOutgoingSheet(sheetEl)
      const aspect = vw / vh
      const ox = (cx / vw) * aspect
      const oy = cy / vh
      const reach = computeBurnReach(ox, oy, aspect)
      const phases = createBurnPhases(burn.seed)

      run = {
        from: where.current,
        to: burn.to,
        cx,
        cy,
        ox,
        oy,
        aspect,
        reach,
        phases,
        stage: 'ignite',
        start: performance.now(),
        expandStart: 0,
        settleStart: 0,
      }
      canvasEl.dataset.on = 'true'
      holdScroll(true)
      go.current(burn.to)
      raf = requestAnimationFrame(frame)
    })

    return () => {
      off()
      finish()
      burnable.value = false
      gl.getExtension('WEBGL_lose_context')?.loseContext()
    }
  }, [])

  return (
    <div ref={stageRef} className="a-burn-stage" data-on="false" aria-hidden="true">
      <div ref={sheetRef} className="a-burn-sheet" data-on="false" aria-hidden="true" />
      <canvas ref={canvasRef} className="a-burn" data-on="false" aria-hidden="true" />
    </div>
  )
}
