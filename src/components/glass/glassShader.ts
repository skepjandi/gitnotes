/**
 * SkSL port of the liquid-glass lens (https://github.com/bilalgursen/liquid-glass, MIT).
 *
 * The web kit draws its glass in WebGL2 against a texture of the page. Here the same optics run in a Skia
 * runtime effect against a snapshot of the screen (see GlassBackdrop):
 *
 *  - the rim bends the backdrop towards the centre along a convex bezel profile (Glisse's optics, as the kit),
 *  - the three colour channels are read slightly apart along the bend (dispersion),
 *  - the bent picture mixes into a blurred copy of itself (frost) and is saturated and tinted,
 *  - a height field gives the surface normal: rim light, fresnel, inner shading and a soft top sheen.
 *
 * Coordinates: `p` is in dp, origin at the glass's top-left corner. `uOrigin` is where that corner lies in
 * the snapshot (snapshot px), `uScale` snapshot px per dp, `uSoftScale` blurred-copy px per snapshot px.
 * Without a backdrop (`uHasBackdrop` = 0) the body is a translucent tint with the same lighting.
 */
export const GLASS_SKSL = `
uniform shader uSharp;
uniform shader uSoft;

uniform float2 uSize;
uniform float2 uOrigin;
uniform float uScale;
uniform float uSoftScale;
uniform float uHasBackdrop;
uniform float uRadius;
uniform float uBezel;
uniform float uPull;
uniform float uZoom;
uniform float uDisp;
uniform float uRefract;
uniform float uFrost;
uniform float uFrostEdge;
uniform float uSat;
uniform float3 uTint;
uniform float uTintAlpha;
uniform float3 uSurface;
uniform float uRim;
uniform float uRimWidth;
uniform float uInner;
uniform float uFresnel;
uniform float uSheen;
uniform float2 uLight;
uniform float uDark;
uniform float uPress;
uniform float2 uPressAt;

float sdBox(float2 q, float2 b, float r) {
  float2 d = abs(q) - b + r;
  return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0) - r;
}

float bevelHeight(float d, float bevel) {
  float t = pow(clamp(-d / bevel, 0.0, 1.0), 0.7142857);
  return sqrt(1.0 - (1.0 - t) * (1.0 - t));
}

float3 sharpAt(float2 q) {
  float4 c = uSharp.eval((uOrigin + q) * uScale);
  return c.rgb + (1.0 - c.a) * uSurface;
}

float3 softAt(float2 q) {
  float4 c = uSoft.eval((uOrigin + q) * uScale * uSoftScale);
  return c.rgb + (1.0 - c.a) * uSurface;
}

half4 main(float2 p) {
  float2 hs = 0.5 * uSize;
  float2 c = p - hs;
  float radius = min(uRadius, min(hs.x, hs.y));
  float d = sdBox(c, hs, radius);
  float dx = sdBox(c + float2(1.0, 0.0), hs, radius);
  float dy = sdBox(c + float2(0.0, 1.0), hs, radius);
  float2 way = normalize(float2(dx - d, dy - d) + 1e-5);

  float bezel = max(uBezel, 1.0);
  float x = clamp(-d / bezel, 0.0, 1.0);
  float pull = uPull * uRefract * (1.0 - sqrt((2.0 - x) * x));

  float3 glass = uSurface;
  if (uHasBackdrop > 0.5) {
    float2 base = hs + c / uZoom - way * pull;
    float3 sharp;
    if (uDisp > 0.001) {
      float2 spread = way * pull * uDisp;
      sharp = float3(sharpAt(base + spread).r, sharpAt(base).g, sharpAt(base - spread).b);
    } else {
      sharp = sharpAt(base);
    }
    float3 soft = softAt(base);
    float frost = uFrost * mix(uFrostEdge, 1.0, x);
    glass = mix(sharp, soft, clamp(frost, 0.0, 1.0));
    float luma = dot(glass, float3(0.2126, 0.7152, 0.0722));
    glass = max(mix(float3(luma), glass, uSat), 0.0);
    glass = mix(glass, uTint, uTintAlpha);
  } else {
    glass = uTint;
  }

  float h = bevelHeight(d, bezel);
  float2 grad = float2(bevelHeight(dx, bezel) - h, bevelHeight(dy, bezel) - h);
  float3 normal = normalize(float3(-grad * 12.0, 1.0));
  float lc = dot(way, uLight);

  float shade = smoothstep(-bezel * 0.6, 0.0, d) * (0.5 - 0.5 * lc);
  glass *= 1.0 - shade * uInner * 0.22;

  float ny = c.y / max(hs.y, 1.0);
  float sheen = (1.0 - smoothstep(-1.0, 0.25, ny)) * uSheen;
  glass += sheen * 0.1;

  float rimW = max(uRimWidth, 0.5);
  float rimLine = 1.0 - smoothstep(0.0, rimW * 1.6, abs(d + rimW * 1.2));
  float spec = pow(max(lc, 0.0), 2.0) + 0.45 * pow(max(-lc, 0.0), 2.0);
  float rim = rimLine * (0.28 + 0.72 * spec) * uRim;
  float fresnel = pow(clamp(1.0 - normal.z, 0.0, 1.0), 6.0) * uFresnel;
  float3 lightColor = mix(float3(1.0), float3(0.86, 0.92, 1.0), uDark);
  glass += lightColor * (rim * 0.55 + fresnel * 0.4);

  float2 g = (p - uPressAt) / max(hs.y * 1.6, 1.0);
  glass += uPress * exp(-dot(g, g)) * 0.2;

  float alpha = 1.0;
  if (uHasBackdrop < 0.5) {
    alpha = clamp(uTintAlpha + rim * 0.5 + fresnel * 0.4 + sheen * 0.1, 0.0, 1.0);
  }
  glass = clamp(glass, 0.0, 1.0);
  return half4(half3(glass * alpha), half(alpha));
}
`;
