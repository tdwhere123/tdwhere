import { PAINT_LIGHT_GLSL } from './light'
import { noise } from './noise'

export const vertexSource = `#version 300 es
in vec2 aPos;
out vec2 vUv;
void main() {
  vUv = aPos * 0.5 + 0.5;
  gl_Position = vec4(aPos, 0.0, 1.0);
}`

/**
 * Wet field, in canvas uv: xy = pigment displacement, z = glow or ink,
 * w = knife scrape. Positions use aspect-corrected space (x * aspect, y).
 */
export const fieldSource = `#version 300 es
precision highp float;
uniform sampler2D uField;
uniform vec2 uTexel;
uniform float uAspect;
uniform vec2 uP0;
uniform vec2 uP1;
uniform vec2 uVel;
uniform float uBrush;
uniform float uRadius;
uniform vec3 uGain;
uniform vec2 uAniso;
uniform vec3 uDecay;
uniform vec2 uDiffuse;
uniform int uMode;
uniform vec4 uPulse[8];
uniform int uPulseCount;
in vec2 vUv;
out vec4 outField;

float segment(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a, ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-8), 0.0, 1.0);
  return length(pa - ba * h);
}

void main() {
  vec4 here = texture(uField, vUv);
  vec2 uv = vUv - here.xy * 0.35;
  vec4 c = texture(uField, uv);
  vec4 n = (
    texture(uField, uv + vec2(uTexel.x, 0.0)) +
    texture(uField, uv - vec2(uTexel.x, 0.0)) +
    texture(uField, uv + vec2(0.0, uTexel.y)) +
    texture(uField, uv - vec2(0.0, uTexel.y))
  ) * 0.25;
  vec4 f;
  f.xy = mix(c.xy, n.xy, uDiffuse.x) * uDecay.x;
  f.z = mix(c.z, n.z, uDiffuse.y) * uDecay.y;
  f.w = mix(c.w, n.w, 0.04) * uDecay.z;

  vec2 p = vec2(vUv.x * uAspect, vUv.y);
  if (uBrush > 0.5) {
    float d = segment(p, vec2(uP0.x * uAspect, uP0.y), vec2(uP1.x * uAspect, uP1.y));
    float fall = exp(-d * d / (uRadius * uRadius));
    float speed = length(uVel * vec2(uAspect, 1.0));
    f.xy += uVel * uAniso * fall * uGain.x;
    f.z += fall * uGain.y * clamp(0.2 + speed * 16.0, 0.0, 1.0) * 0.14;
    f.w += fall * uGain.z * clamp(speed * 22.0, 0.0, 1.0) * 0.12;
  }
  for (int i = 0; i < 8; i++) {
    if (i >= uPulseCount) break;
    vec4 q = uPulse[i];
    vec2 center = vec2(q.x * uAspect, q.y);
    vec2 away = p - center;
    float fall = exp(-dot(away, away) / (q.z * q.z)) * q.w;
    if (uMode == 2) {
      f.w += fall;
    } else if (uMode == 0) {
      f.xy += normalize(away + 1e-5) * vec2(1.0 / uAspect, 1.0) * fall * 0.03;
      f.w += fall * 0.25;
    } else {
      f.z += fall;
    }
  }
  f.xy = clamp(f.xy, vec2(-0.12), vec2(0.12));
  f.zw = clamp(f.zw, 0.0, 1.6);
  outField = f;
}`

export const paintSource = `#version 300 es
precision highp float;
uniform sampler2D uImage;
uniform sampler2D uImageNext;
uniform float uMix;
uniform sampler2D uField;
uniform vec2 uScale;
uniform vec2 uOffset;
uniform vec2 uRes;
uniform float uAspect;
uniform float uTime;
uniform float uAngle;
uniform float uBias;
uniform float uLen;
uniform float uImpasto;
uniform float uDab;
uniform vec2 uLight;
uniform float uSky;
uniform float uPrepared;
uniform sampler2D uRelief;
uniform float uHasRelief;
uniform vec3 uLightTint;
uniform vec3 uSkyShade;
uniform vec2 uDay;
uniform vec3 uGlaze;
uniform vec3 uAccent;
uniform vec3 uGround;
uniform int uMode;
uniform vec4 uMarks[4];
uniform int uMarkCount;
// the tide: x is how far up the canvas it has run (canvas uv); z < 0 is off
uniform vec3 uPart;
// living water below the image's horizon (image uv, y up); uFlow 0 keeps the paint still
uniform float uFlow;
uniform float uHorizon;
// 0..1: how much of the painting has been laid on the paper, stroke by stroke
uniform float uReveal;
uniform vec3 uPaper;
// 0..1: how far into the painting the camera has zoomed / dived
uniform float uDepth;
uniform vec2 uPan;
// scroll velocity, dragging the wet paint along with the page
uniform float uSmear;
in vec2 vUv;
out vec4 outColor;

${noise}
${PAINT_LIGHT_GLSL}
float lum(vec3 c) { return dot(c, vec3(0.299, 0.587, 0.114)); }
// share of the next layer at this fragment; set once the dab cell is known
float gMix = 0.0;
vec3 img(vec2 uv, float lod) {
  vec2 c = clamp(uv, vec2(0.001), vec2(0.999));
  vec3 a = textureLod(uImage, c, lod).rgb;
  if (gMix <= 0.0) return a;
  return mix(a, textureLod(uImageNext, c, lod).rgb, gMix);
}
// canvas-space (aspect-corrected) offset to image uv
vec2 toImage(vec2 d) { return vec2(d.x / uAspect, d.y) * uScale; }

void main() {
  vec4 f = texture(uField, vUv);
  // The tide runs up the canvas and takes the paint with it: behind its front
  // the page shows through under a lace of foam; ahead of it the wet paint is
  // pushed up and catches the light along the edge of the water.
  vec2 pv = vUv;
  float pile = 0.0, lip = 0.0, drag = 0.5, cover = 1.0;
  if (uPart.z >= 0.0) {
    float t = uPart.x;
    float edge = t + (vnoise(vec2(vUv.x * 4.0, t * 2.5)) - 0.5) * 0.09
      + (vnoise(vec2(vUv.x * 17.0, t * 5.0 + 3.0)) - 0.5) * 0.03
      + sin(vUv.x * 7.0 + t * 6.0) * 0.012;
    float d = vUv.y - edge;
    if (d < 0.0) {
      float lace = vnoise(vUv * vec2(38.0, 64.0) + vec2(0.0, t * 6.0));
      float trail = exp(d / 0.06);
      float foam = smoothstep(0.5, 0.78, lace) * trail * 0.9 + smoothstep(-0.014, 0.0, d) * 0.92;
      foam = clamp(foam, 0.0, 1.0);
      outColor = vec4(vec3(0.97, 0.95, 0.9) * foam, foam);
      return;
    }
    pile = exp(-d / 0.035);
    lip = exp(-d / 0.006);
    drag = vnoise(vec2(vUv.x * 60.0, vUv.y * 4.0));
    pv.y -= pile * 0.028 * (0.5 + drag);
  }
  if (abs(uSmear) > 0.0005) {
    // the paint drags in bristle streaks, more in some than others
    float streak = 0.55 + 0.45 * vnoise(vec2(vUv.x * 90.0, 1.0)) * vnoise(vec2(vUv.x * 13.0, 4.0));
    pv.y -= uSmear * streak * 0.05;
  }
  float zEase = smoothstep(0.0, 1.0, uDepth);
  if (zEase > 0.0005) {
    // Spatial 2D camera zoom-in flight into the oil painting: glides across the breaking wave,
    // cobalt swell and sunlit reef while foreground water & thick impasto ridges open faster.
    vec2 baseUv = pv * uScale + uOffset;
    float nearDepth = uFlow > 0.5 ? clamp((uHorizon - baseUv.y) / max(uHorizon, 0.1), 0.0, 1.0) : 0.42;
    float relDepth = uHasRelief > 0.5 ? texture(uRelief, clamp(baseUv, vec2(0.002), vec2(0.998))).r : 0.42;
    float baseZoom = 1.0 + zEase * 1.72;
    float localZoom = baseZoom * (1.0 + zEase * (nearDepth * 0.17 + (relDepth - 0.42) * 0.06));
    vec2 rawFocus = vec2(
      0.5 + sin(zEase * 4.1) * 0.135 + uPan.x * 0.12 * zEase,
      0.5 - zEase * 0.075 + cos(zEase * 3.0) * 0.045 + uPan.y * 0.10 * zEase
    );
    vec2 margin = vec2(min(0.496, 0.5 / baseZoom + 0.004));
    vec2 focus = clamp(rawFocus, margin, 1.0 - margin);
    pv = (pv - focus) / localZoom + focus;
  }
  vec2 uv = (pv - f.xy) * uScale + uOffset;
  // below the horizon the water moves: small chop running toward the viewer, compressed with distance
  float sea = 0.0, near = 0.0;
  if (uFlow > 0.5) {
    sea = smoothstep(uHorizon + 0.005, uHorizon - 0.03, uv.y);
    near = clamp((uHorizon - uv.y) / max(uHorizon, 0.1), 0.0, 1.0);
    if (uFlow > 0.5) {
      vec2 q = vec2(uv.x * 3.2, uv.y * 10.0 / (0.22 + near));
      float w1 = vnoise(q + vec2(uTime * 0.12, uTime * 0.42)) - 0.5;
      float w2 = vnoise(q * 2.3 + vec2(-uTime * 0.2, uTime * 0.7)) - 0.5;
      float swell = sin(uv.y * 34.0 / (0.3 + near) - uTime * 1.1 + vnoise(vec2(uv.x * 2.0, 0.0)) * 3.0);
      float under = 1.0 + uDepth * 1.35;
      uv += vec2(w1 * 0.0035, (w1 + w2 * 0.6) * 0.005 + swell * 0.0016) * sea * (0.35 + near) * under;
    }
  }
  vec2 p = vec2(vUv.x * uAspect, vUv.y);
  vec3 col;
  float bristle, spec;
  if (uPrepared > 0.5) {
    // An authored painting: its strokes are shown as painted, and the paint they left is lit.
    col = img(uv, 0.0);
    float push = length(f.xy);
    // Where the pointer stirs the wet field, the paint is dragged along with it, as on the
    // photographic path: strokes smeared the way they were pushed, lit by the warped surface.
    float stirred = clamp(push * 40.0 + f.z * 1.5, 0.0, 1.0);
    if (push > 1e-4) {
      vec2 pd = toImage(normalize(f.xy * vec2(uAspect, 1.0)) * uLen * 1.4);
      vec3 smear = vec3(0.0);
      for (int i = -2; i <= 2; i++) smear += img(uv + pd * (float(i) / 2.0), 0.0) * (1.0 - abs(float(i)) * 0.25);
      col = mix(col, smear / 4.0, clamp(push * 18.0, 0.0, 0.85));
    }
    vec2 tx = 1.0 / vec2(textureSize(uRelief, 0));
    float hc = texture(uRelief, uv).r;
    vec2 dH = vec2(
      texture(uRelief, uv + vec2(tx.x, 0.0)).r - texture(uRelief, uv - vec2(tx.x, 0.0)).r,
      texture(uRelief, uv + vec2(0.0, tx.y)).r - texture(uRelief, uv - vec2(0.0, tx.y)).r
    ) * uHasRelief * uImpasto * 2.2;
    // the stirred surface: the displaced picture's own relief, and the field's wave fronts
    float warped = lum(img(uv, 1.0)) * 0.75 * stirred + push * 6.0 + pile * hc * 0.4;
    dH += vec2(dFdx(warped), dFdy(warped)) * uImpasto * 4.0 * (uRes.y / 800.0);
    if (zEase > 0.001) {
      // Zooming closer reveals painting-locked hog-bristle hair furrows & woven linen canvas tooth
      vec2 tang = normalize(vec2(-dH.y, dH.x) + vec2(0.08, 0.015));
      vec2 bitang = vec2(-tang.y, tang.x);
      vec2 paintCoord = vec2(uv.x * 1.5, uv.y);
      float along = dot(paintCoord, tang);
      float across = dot(paintCoord, bitang);
      float hairWarp = vnoise(vec2(along * 42.0, across * 14.0)) * 2.2;
      float bristleHair = sin(across * 660.0 + hairWarp) * 0.62 + sin(across * 1280.0 - hairWarp * 1.3) * 0.38;
      float thinPaint = 1.0 - smoothstep(0.22, 0.74, hc);
      float linenX = sin(paintCoord.x * 1160.0);
      float linenY = sin(paintCoord.y * 1160.0);
      vec2 microGrad =
        bitang * bristleHair * (0.26 + 0.74 * hc) * 0.54 +
        vec2(cos(paintCoord.x * 1160.0) * linenY, cos(paintCoord.y * 1160.0) * linenX) * thinPaint * 0.28;
      dH += microGrad * uImpasto * zEase;
    }
    vec3 N = normalize(vec3(-dH, 1.0));
    vec3 L = normalize(vec3(uLight, 0.9));
    float wet = clamp(push * 14.0 + f.z * 0.35 + pile * 0.8, 0.0, 1.0);
    bristle = hc;
    // thick paint shines; the thin wash between strokes does not
    spec = pow(max(dot(reflect(-L, N), vec3(0.0, 0.0, 1.0)), 0.0), 24.0) * (0.3 + smoothstep(0.35, 0.9, hc) * 0.7);
    col *= 0.84 + dot(N, L) * 0.22;
    col += spec * (0.05 + wet * 0.2);
    if (uFlow > 0.5) {
      // the light on the water winks: a few of the brightest strokes flare and go
      float l = lum(col);
      float wink = pow(vnoise(gl_FragCoord.xy * 0.07 + vec2(uTime * 1.6, -uTime * 0.9)), 7.0)
        * smoothstep(0.62, 0.9, l) * sea;
      col += vec3(1.0, 0.97, 0.88) * wink * 1.6;
    }
    // Film, under the paint: the lens wide open at the edges, red-orange halation around the
    // brightest light, and a toe and shoulder. Mip levels stand in for blur, one tap each.
    vec2 rim = abs(vUv - vec2(0.56, 0.5)) * vec2(1.6, 2.0);
    float soft = smoothstep(0.55, 1.25, length(rim)) * (1.0 - zEase * 0.88);
    col = mix(col, img(uv, 2.6), soft * 0.6);
    vec3 bloom = img(uv, 5.0);
    // halation rings the light: strongest just outside a bright stroke, not on top of it
    float glow = smoothstep(0.55, 0.95, lum(bloom)) * (1.0 - smoothstep(0.6, 0.95, lum(col)) * 0.6);
    col += (vec3(1.0, 0.42, 0.2) * 0.08 + bloom * 0.03) * glow;
    col = clamp(col, 0.0, 1.0);
    col = mix(col, col * col * (3.0 - 2.0 * col), 0.32);
  } else {
    gMix = uMix;
    // relief comes from the smooth blend: dab-by-dab layers would leave ridges at every dab edge
    float relief = lum(img(uv, 0.0));

    vec2 ex = toImage(vec2(uLen * 1.4, 0.0)), ey = toImage(vec2(0.0, uLen * 1.4));
    vec2 g = vec2(
      lum(img(uv + ex, 3.0)) - lum(img(uv - ex, 3.0)),
      lum(img(uv + ey, 3.0)) - lum(img(uv - ey, 3.0))
    );
    float edge = clamp(length(g) * 7.0, 0.0, 1.0);
    vec2 tangent = normalize(vec2(-g.y, g.x) + 1e-6);
    float a = uAngle + (vnoise(p * 2.6 + uTime * 0.025) - 0.5) * 0.9;
    vec2 fixedDir = vec2(cos(a), sin(a));
    if (dot(tangent, fixedDir) < 0.0) tangent = -tangent;
    vec2 dir = normalize(mix(fixedDir, tangent, edge * (1.0 - uBias)));
    float push = length(f.xy);
    if (push > 1e-4) {
      vec2 pushDir = normalize(f.xy * vec2(uAspect, 1.0));
      if (dot(pushDir, dir) < 0.0) pushDir = -pushDir;
      dir = normalize(mix(dir, pushDir, clamp(push * 30.0, 0.0, 0.85)));
    }
    vec2 perp = vec2(-dir.y, dir.x);

    vec2 sp = vec2(dot(p, dir), dot(p, perp)) * vec2(26.0, 62.0) / uDab;
    float row = floor(sp.y);
    sp.x += hash(vec2(row, 3.1)) * 7.0;
    vec2 cell = floor(sp);
    vec2 local = fract(sp);
    float h1 = hash(cell), h2 = hash(cell + 17.3), h3 = hash(cell + 5.1);

    // The next layer arrives stroke by stroke, in drifting patches. Its strokes
    // get their own grid on a slow direction field: the dab grid above follows
    // the image's edges and would scatter the arrival into per-pixel noise.
    float ma = uAngle + (vnoise(p * 1.1 + 7.0) - 0.5) * 0.7;
    vec2 md = vec2(cos(ma), sin(ma));
    vec2 msp = vec2(dot(p, md), dot(p, vec2(-md.y, md.x))) * vec2(15.0, 42.0);
    msp.x += hash(vec2(floor(msp.y), 1.7)) * 5.0;
    float due = hash(floor(msp)) * 0.45 + vnoise(p * 1.8 + 3.7) * 0.55
      + (vnoise(vec2(msp.x * 0.8, msp.y * 6.0)) - 0.5) * 0.08
      + smoothstep(0.55, 1.0, abs(fract(msp.x) - 0.5) * 2.0) * 0.12
      + smoothstep(0.7, 1.0, abs(fract(msp.y) - 0.5) * 2.0) * 0.06;
    // every stroke must have arrived by the end of the turn, and none before it
    due = clamp(due * 0.85 + 0.05, 0.06, 0.94);
    gMix = smoothstep(due - 0.04, due + 0.04, uMix * 1.2 - 0.1);
    float fresh = gMix * (1.0 - gMix) * 4.0;

    vec2 stroke = toImage(dir * uLen * (0.55 + h1 * 0.9));
    col = vec3(0.0);
    float wsum = 0.0;
    for (int i = -2; i <= 2; i++) {
      float t = float(i) / 2.0;
      float w = 1.0 - abs(t) * 0.5;
      col += img(uv + stroke * t, 0.0) * w;
      wsum += w;
    }
    col /= wsum;
    vec3 sharp = img(uv, 0.0);
    col = mix(col, sharp, clamp(0.6 - push * 12.0, 0.0, 0.6));

    float dabEdge = smoothstep(0.0, 0.3, local.y) * smoothstep(1.0, 0.7, local.y);
    col += vec3(h2 - 0.5, (h3 - 0.5) * 0.5, 0.5 - h2) * 0.012;

    bristle = vnoise(vec2(sp.x * 0.6, sp.y * 7.0) + h1 * 10.0);
    float height = relief * 0.75 + bristle * 0.2 + dabEdge * 0.03 + pile * bristle * 0.4;
    vec2 dH = vec2(dFdx(height), dFdy(height));
    vec3 N = normalize(vec3(-dH * uImpasto * 4.0 * (uRes.y / 800.0), 1.0));
    vec3 L = normalize(vec3(uLight, 0.9));
    float wet = clamp(push * 14.0 + f.z * 0.35 + fresh * 0.3 + pile * 0.8, 0.0, 1.0);
    spec = pow(max(dot(reflect(-L, N), vec3(0.0, 0.0, 1.0)), 0.0), 20.0);
    col *= 0.86 + dot(N, L) * 0.2;
    col += spec * (0.04 + wet * 0.2);
  }
  if (uSky > 0.5) col = lightPigment(col, uLightTint, uSkyShade, uDay.x, uDay.y);

  float scrape = f.w;
  for (int i = 0; i < 4; i++) {
    if (i >= uMarkCount) break;
    vec4 m = uMarks[i];
    float d = distance(p, vec2(m.x * uAspect, m.y));
    float rough = vnoise(vec2(p.x * 30.0, p.y * 140.0));
    scrape = max(scrape, smoothstep(m.z, m.z * 0.25, d + rough * m.z * 0.45) * m.w);
  }

  if (uMode == 1) {
    float lift = f.z * (0.3 + lum(col) * 0.9) * (0.6 + bristle * 0.6);
    col += uAccent * lift * 0.5;
  } else if (uMode == 3) {
    float thr = 0.16 + (vnoise(p * 55.0) - 0.5) * 0.14 + (vnoise(p * 9.0) - 0.5) * 0.1;
    float body = smoothstep(thr, thr + 0.14, f.z);
    float rim = smoothstep(thr, thr + 0.04, f.z) - smoothstep(thr + 0.05, thr + 0.22, f.z);
    col = mix(col, uAccent, body * 0.7);
    col *= 1.0 - rim * 0.2;
  }
  if (scrape > 0.002) {
    float streak = vnoise(vec2(p.x * 3.0, p.y * (uMode == 2 ? 220.0 : 110.0)));
    float s = clamp(scrape, 0.0, 1.0) * (0.5 + streak * 0.5);
    col = mix(col, uGround * (0.9 + streak * 0.14), s * 0.75);
    col += (smoothstep(0.3, 0.45, s) - smoothstep(0.45, 0.7, s)) * 0.05;
  }

  // the pushed paint darkens as it wets, and a lip of water catches the light
  col *= 1.0 - pile * (0.5 - drag) * 0.2;
  col += lip * (0.18 + spec * 0.5);
  col *= uGlaze;
  if (uDepth > 0.001) {
    // Deep nocturnal Prussian oil glaze as we zoom into the canvas: keeps every zoomed brushstroke crisp
    float sink = smoothstep(0.0, 0.82, uDepth);
    vec3 deepOil = vec3(0.024, 0.052, 0.135) + col * vec3(0.32, 0.42, 0.62);
    col = mix(col, deepOil, sink * 0.72);
    col += vec3(0.80, 0.88, 0.98) * spec * sink * 0.18;
    float shaft = pow(vnoise(vec2(vUv.x * 6.0 + vUv.y * 2.0, uTime * 0.07)), 3.0)
      * smoothstep(0.1, 1.0, vUv.y) * (1.0 - sink * 0.35);
    col += vec3(0.28, 0.46, 0.68) * shaft * sink * 0.22;
  }
  if (uReveal < 0.999) {
    // Four-stage oil-painting creation on raw linen/cotton paper:
    // 1. Charcoal/raw-umber & diluted-cobalt sketch underdrawing (0.00 -> 0.32)
    // 2. Broad gestural turpentine underwash / blocking-in (0.12 -> 0.54)
    // 3. Form-following curved impasto body brushstrokes with wet lip (0.32 -> 0.88)
    // 4. Palette-knife cream foam & sunlit ochre highlights last (0.68 -> 0.999)
    vec2 lp = p * 110.0;
    float warp = vnoise(vec2(lp.x * 0.22, lp.y * 1.15));
    float weft = vnoise(vec2(lp.x * 1.15, lp.y * 0.22) + 19.3);
    float fineGrain = vnoise(p * 260.0 + 7.1);
    float canvasTooth = warp * 0.42 + weft * 0.42 + fineGrain * 0.16;
    float paperRelief = (canvasTooth - 0.5) * 0.065 + (vnoise(p * 18.0 + 3.4) - 0.5) * 0.025;
    vec3 paperCol = uPaper * (0.985 + paperRelief) + vec3(0.008, 0.004, -0.004) * (canvasTooth - 0.5);

    // Stage 1: dry-media structural contour & loose hatching underdrawing
    float horizonY = uFlow > 0.5 ? uHorizon : 0.62;
    vec2 sx = toImage(vec2(0.0075, 0.0)), sy = toImage(vec2(0.0, 0.0075));
    vec2 sGrad = vec2(
      lum(img(uv + sx, 2.2)) - lum(img(uv - sx, 2.2)),
      lum(img(uv + sy, 2.2)) - lum(img(uv - sy, 2.2))
    );
    float gradMag = length(sGrad);
    float reliefRidge = 0.0;
    if (uHasRelief > 0.5) {
      vec2 rx = toImage(vec2(0.006, 0.0)), ry = toImage(vec2(0.0, 0.006));
      float rdx = texture(uRelief, clamp(uv + rx, vec2(0.001), vec2(0.999))).r
        - texture(uRelief, clamp(uv - rx, vec2(0.001), vec2(0.999))).r;
      float rdy = texture(uRelief, clamp(uv + ry, vec2(0.001), vec2(0.999))).r
        - texture(uRelief, clamp(uv - ry, vec2(0.001), vec2(0.999))).r;
      reliefRidge = length(vec2(rdx, rdy)) * 1.15 + smoothstep(0.55, 0.92, bristle) * 0.22;
    }
    float hWobble = (vnoise(vec2(p.x * 5.0, 2.7)) - 0.5) * 0.009;
    float hLine = exp(-abs(uv.y - horizonY + hWobble) * 190.0)
      * smoothstep(0.28, 0.72, vnoise(vec2(p.x * 26.0, 8.1)));
    float baseLum = lum(img(uv, 2.4));
    float shadowMass = 1.0 - smoothstep(0.16, 0.52, baseLum);
    vec2 hatchP = vec2(p.x * 0.92 + p.y * 0.38, -p.x * 0.38 + p.y * 0.92);
    float hatch = smoothstep(0.60, 0.88, vnoise(vec2(hatchP.x * 10.0, hatchP.y * 95.0)))
      * smoothstep(0.35, 0.75, vnoise(p * 6.5 + 4.2))
      * shadowMass * 0.46;
    float dryBreak = smoothstep(0.24, 0.78, canvasTooth * 0.55 + vnoise(p * 32.0 + 1.9) * 0.45);
    float strokeMod = smoothstep(0.22, 0.76, vnoise(p * 11.0 + vec2(3.1, 7.4)));
    float contour = smoothstep(0.035, 0.18, gradMag * 1.45 + reliefRidge * 0.55) * (0.45 + 0.55 * strokeMod);
    float sketchDensity = clamp((contour * 0.88 + hLine * 0.72 + hatch) * (0.35 + 0.65 * dryBreak), 0.0, 1.0);
    float distH = abs(uv.y - horizonY);
    float sketchDue = clamp(
      0.035 + vUv.x * 0.115 + distH * 0.095 + (vnoise(p * 3.8 + 1.3) - 0.5) * 0.045,
      0.035,
      0.25
    );
    float sketchDrawn = smoothstep(sketchDue - 0.03, sketchDue + 0.03, uReveal);
    float seaZone = 1.0 - smoothstep(horizonY - 0.06, horizonY + 0.04, uv.y);
    vec3 umberInk = vec3(0.31, 0.23, 0.18);
    vec3 cobaltInk = vec3(0.16, 0.27, 0.43);
    vec3 sketchTint = mix(umberInk, cobaltInk, seaZone * 0.65 + vnoise(p * 5.0) * 0.2);
    float sketchAmt = sketchDensity * sketchDrawn * 0.68;
    vec3 stageCol = mix(paperCol, sketchTint * (0.76 + 0.24 * canvasTooth), sketchAmt);

    // Stage 2: broad gestural turpentine underwash / blocking-in
    vec3 washRaw = img(uv, 3.2);
    if (uSky > 0.5) washRaw = lightPigment(washRaw, uLightTint, uSkyShade, uDay.x, uDay.y);
    washRaw *= uGlaze;
    float wLum = lum(washRaw);
    vec3 washToned = mix(vec3(wLum) * vec3(1.04, 0.99, 0.92), washRaw, 0.78);
    vec3 washCol = mix(paperCol, washToned, 0.58 + 0.25 * canvasTooth);
    float wa = 0.14 + (vnoise(p * 2.4 + 2.1) - 0.5) * 0.42;
    vec2 wDir = vec2(cos(wa), sin(wa));
    vec2 wPerp = vec2(-wDir.y, wDir.x);
    vec2 wp = vec2(dot(p, wDir), dot(p, wPerp)) * vec2(5.5, 14.0);
    float wRow = floor(wp.y);
    wp.x += hash(vec2(wRow, 4.7)) * 5.0;
    vec2 wCell = floor(wp);
    vec2 wLoc = fract(wp);
    float wFlip = step(0.5, hash(wCell + 9.2));
    float wAlong = mix(wLoc.x, 1.0 - wLoc.x, wFlip);
    float wBristle = vnoise(vec2(wp.x * 0.55, wp.y * 6.5 + hash(wCell) * 9.0));
    float wEdge = smoothstep(0.0, 0.18, wLoc.y) * (1.0 - smoothstep(0.82, 1.0, wLoc.y));
    float washStart = 0.12 + (1.0 - vUv.y) * 0.14 + hash(wCell) * 0.08 + vnoise(p * 2.2 + 5.1) * 0.06;
    float washDue = clamp(washStart + wAlong * 0.12 + (1.0 - wBristle) * 0.04 + (1.0 - wEdge) * 0.025, 0.12, 0.52);
    float washLaid = smoothstep(washDue - 0.032, washDue + 0.032, uReveal);
    float washAlpha = washLaid * (0.76 + 0.24 * washLaid) * (0.82 + 0.18 * wBristle);
    float washEdgeWet = washLaid * (1.0 - washLaid) * 4.0;
    stageCol = mix(stageCol, washCol * (1.0 - washEdgeWet * 0.06), clamp(washAlpha, 0.0, 1.0));

    // Stage 3: form-following curved impasto body brushstrokes
    vec2 bx = toImage(vec2(0.024, 0.0)), by = toImage(vec2(0.0, 0.024));
    vec2 bg = vec2(
      lum(img(uv + bx, 2.6)) - lum(img(uv - bx, 2.6)),
      lum(img(uv + by, 2.6)) - lum(img(uv - by, 2.6))
    );
    float formEdge = clamp(length(bg) * 6.0, 0.0, 1.0);
    vec2 bTangent = normalize(vec2(-bg.y, bg.x) + 1e-6);
    float driftAng = 0.18 + (vnoise(p * 2.2 + 11.4) - 0.5) * 0.44;
    vec2 sweepDir = normalize(mix(vec2(0.98, 0.18), vec2(cos(driftAng), sin(driftAng)), 0.52));
    if (dot(bTangent, sweepDir) < 0.0) bTangent = -bTangent;
    vec2 bDir = normalize(mix(sweepDir, bTangent, formEdge * 0.48));
    vec2 bPerp = vec2(-bDir.y, bDir.x);

    vec2 pc = p - vec2(0.5 * uAspect, 0.5);
    vec2 sp = vec2(dot(pc, bDir), dot(pc, bPerp)) * vec2(10.5, 28.0);
    float bRow = floor(sp.y);
    sp.x += hash(vec2(bRow, 2.3)) * 6.0;
    vec2 bCell = floor(sp);
    vec2 bLoc = fract(sp);
    float hCell = hash(bCell);
    float bAlong = mix(bLoc.x, 1.0 - bLoc.x, step(0.5, hash(bCell + 13.7)));
    float bristleFurrow = vnoise(vec2(sp.x * 0.8, sp.y * 8.5 + hCell * 17.0));
    float crossDist = abs(bLoc.y - 0.5) * 2.0;
    float tipShape = crossDist * crossDist * 0.24 + (1.0 - bristleFurrow) * 0.22 + (1.0 - canvasTooth) * 0.08;
    float strokeSweep = bAlong * 0.10 + tipShape * 0.045;
    float bodyDue = clamp(
      0.30 + (1.0 - vUv.y) * 0.18 + hCell * 0.11 + vnoise(p * 2.1 + 3.7) * 0.09 + strokeSweep,
      0.30,
      0.81
    );

    // Stage 4: thick palette-knife cream foam & sunlit ochre impasto highlights last
    float isHighlight = smoothstep(0.56, 0.86, max(lum(col), bristle * 0.92));
    vec2 kp = vec2(dot(pc, bDir), dot(pc, bPerp)) * vec2(15.0, 38.0);
    kp.x += hash(vec2(floor(kp.y), 7.9)) * 5.0;
    vec2 kCell = floor(kp);
    vec2 kLoc = fract(kp);
    float kHash = hash(kCell);
    float kAlong = mix(kLoc.x, 1.0 - kLoc.x, step(0.5, hash(kCell + 4.1)));
    float kBristle = vnoise(vec2(kp.x * 1.1, kp.y * 9.0 + kHash * 11.0));
    float kSweep = kAlong * 0.075 + abs(kLoc.y - 0.5) * 0.03 + (1.0 - kBristle) * 0.025;
    float highDue = clamp(
      0.66 + (1.0 - vUv.y) * 0.06 + kHash * 0.09 + vnoise(p * 3.0 + 9.2) * 0.04 + kSweep,
      0.66,
      0.945
    );

    float finalDue = mix(bodyDue, highDue, isHighlight);
    float edgeW = mix(0.028, 0.022, isHighlight);
    float bodyLaid = smoothstep(finalDue - edgeW, finalDue + edgeW, uReveal);
    // Guarantee zero brightness/color pop at uReveal = 0.999 -> 1.0
    float finishFade = 1.0 - smoothstep(0.955, 0.985, uReveal);
    float fresh = smoothstep(0.0, 0.25, bodyLaid) * (1.0 - smoothstep(0.55, 1.0, bodyLaid)) * finishFade;
    float lipShadow = smoothstep(0.0, 0.28, bodyLaid) * (1.0 - smoothstep(0.28, 0.65, bodyLaid)) * finishFade;
    stageCol *= 1.0 - lipShadow * (0.09 + 0.06 * isHighlight);
    float ridgeBristle = mix(bristleFurrow, kBristle, isHighlight);
    float lightCatch = 0.65 + 0.35 * clamp(dot(bPerp, normalize(uLight + vec2(0.0001))), -1.0, 1.0);
    vec3 wetSheen = vec3(1.0, 0.96, 0.88) * fresh * (0.075 + 0.085 * ridgeBristle) * lightCatch
      * (1.0 + isHighlight * 0.75);
    col = mix(stageCol, col + wetSheen, bodyLaid);
  }
  vec2 weave = gl_FragCoord.xy * 0.9;
  col += sin(weave.x) * sin(weave.y) * 0.012 + (hash(gl_FragCoord.xy) - 0.5) * 0.02;
  if (uPrepared > 0.5) {
    // grain clumps, and shows most in the middle tones, as on negative film
    float l = lum(col);
    float grain = (hash(floor(gl_FragCoord.xy / 1.6)) - 0.5) + (vnoise(gl_FragCoord.xy * 0.45) - 0.5) * 0.7;
    col += grain * 0.07 * (0.25 + l * (1.0 - l) * 3.0);
  }
  outColor = vec4(clamp(col, 0.0, 1.0) * cover, cover);
}`
