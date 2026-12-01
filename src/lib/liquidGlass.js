/**
 * Self-contained, zero-dependency WebGL2 Liquid Glass Optical Refraction Engine.
 * Renders an area's background directly in WebGL2 and refracts, magnifies,
 * disperses, and highlights up to 12 `[data-glass]` elements per area using
 * rounded-rectangle signed distance fields (SDF).
 */

const MAX_SHAPES = 12;

const DEFAULTS = {
  rimWidth: 38,
  bend: 1.4,
  dispersion: 0.22,
  zoom: 1.06,
  highlight: 0.9,
  backgroundImage: null,
  palette: [
    [0.045, 0.04, 0.075], // deep obsidian charcoal-plum
    [0.30, 0.17, 0.56],   // Apple iris violet
    [0.46, 0.15, 0.30],   // warm rose-magenta bloom
    [0.09, 0.34, 0.38],   // luminous seafoam teal
  ],
};

const VERTEX_SHADER = `#version 300 es
precision highp float;
const vec2 POS[3] = vec2[3](
  vec2(-1.0, -1.0),
  vec2( 3.0, -1.0),
  vec2(-1.0,  3.0)
);
void main() {
  gl_Position = vec4(POS[gl_VertexID], 0.0, 1.0);
}
`;

const FRAGMENT_SHADER = `#version 300 es
precision highp float;

out vec4 fragColor;

uniform vec2 u_res;
uniform float u_dpr;
uniform float u_time;
uniform vec2 u_pointer;
uniform float u_rimWidth;
uniform float u_bend;
uniform float u_dispersion;
uniform float u_zoom;
uniform float u_highlight;

uniform int u_count;
uniform vec4 u_rects[${MAX_SHAPES}];
uniform float u_radii[${MAX_SHAPES}];

uniform int u_hasImage;
uniform sampler2D u_bgTex;
uniform vec2 u_imgSize;

uniform vec3 u_palette[4];

float sdRoundedBox(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + vec2(r);
  return min(max(q.x, q.y), 0.0) + length(max(q, 0.0)) - r;
}

vec3 sampleBackground(vec2 px) {
  vec2 uv = clamp(px / max(u_res, vec2(1.0)), 0.0, 1.0);

  if (u_hasImage == 1) {
    float areaAspect = u_res.x / max(u_res.y, 1.0);
    float imgAspect = u_imgSize.x / max(u_imgSize.y, 1.0);
    vec2 coverUv = uv;
    if (areaAspect > imgAspect) {
      float scale = imgAspect / areaAspect;
      coverUv.y = (uv.y - 0.5) * scale + 0.5;
    } else {
      float scale = areaAspect / imgAspect;
      coverUv.x = (uv.x - 0.5) * scale + 0.5;
    }
    return texture(u_bgTex, clamp(coverUv, 0.0, 1.0)).rgb;
  }

  // Animated soft-colour stadium glow background
  float t = u_time * 0.22;
  vec2 aspectUv = vec2(uv.x * (u_res.x / max(u_res.y, 1.0)), uv.y);

  vec2 c1 = vec2(0.22 + 0.14 * sin(t * 1.1), 0.24 + 0.12 * cos(t * 0.9));
  vec2 c2 = vec2(0.78 + 0.14 * cos(t * 0.8), 0.30 + 0.16 * sin(t * 1.2));
  vec2 c3 = vec2(0.52 + 0.18 * sin(t * 0.7 + 1.5), 0.78 + 0.12 * cos(t * 1.05));

  float aspect = u_res.x / max(u_res.y, 1.0);
  c1.x *= aspect;
  c2.x *= aspect;
  c3.x *= aspect;

  float g1 = exp(-dot(aspectUv - c1, aspectUv - c1) * 2.4);
  float g2 = exp(-dot(aspectUv - c2, aspectUv - c2) * 2.1);
  float g3 = exp(-dot(aspectUv - c3, aspectUv - c3) * 1.9);

  vec3 base = u_palette[0];
  vec3 col = base;
  col = mix(col, u_palette[1], clamp(g1 * 0.85, 0.0, 1.0));
  col += u_palette[2] * (g2 * 0.58);
  col += u_palette[3] * (g3 * 0.42);

  // Subtle vertical studio depth gradient + micro vignette
  col *= 0.88 + 0.18 * (1.0 - uv.y);
  float vig = 1.0 - 0.22 * dot(uv - 0.5, uv - 0.5);
  return clamp(col * vig, 0.0, 1.0);
}

float shapeSdfAt(int idx, vec2 px, float extraRound) {
  vec4 rect = u_rects[idx];
  float r = min(u_radii[idx] + extraRound, min(rect.z, rect.w));
  return sdRoundedBox(px - rect.xy, rect.zw, r);
}

void main() {
  // CSS pixel space: origin top-left
  vec2 px = vec2(gl_FragCoord.x / u_dpr, u_res.y - (gl_FragCoord.y / u_dpr));

  vec3 bg = sampleBackground(px);

  if (u_count <= 0) {
    fragColor = vec4(bg, 1.0);
    return;
  }

  // Find nearest shape + accumulate soft shadows just below each shape
  int bestIdx = 0;
  float bestD = 1e6;
  float shadowAcc = 0.0;

  for (int i = 0; i < ${MAX_SHAPES}; i++) {
    if (i >= u_count) break;
    vec4 rect = u_rects[i];
    float r = min(u_radii[i], min(rect.z, rect.w));
    float d = sdRoundedBox(px - rect.xy, rect.zw, r);
    if (d < bestD) {
      bestD = d;
      bestIdx = i;
    }
    // Soft shadow slightly below each glass shape
    float dShadow = sdRoundedBox(px - (rect.xy + vec2(0.0, 10.0)), rect.zw + vec2(4.0), r + 4.0);
    float s = smoothstep(26.0, -4.0, dShadow) * smoothstep(-2.0, 10.0, d);
    shadowAcc = max(shadowAcc, s * 0.42);
  }

  vec3 outCol = bg * (1.0 - shadowAcc);

  // Anti-aliased mask over 1px at shape boundary
  float mask = smoothstep(0.5, -0.5, bestD);
  if (mask > 0.001) {
    vec4 rect = u_rects[bestIdx];
    float distInside = max(-bestD, 0.0);
    float rimW = max(u_rimWidth, 1.0);
    float t = clamp(distInside / rimW, 0.0, 1.0);
    float m = 1.0 - sqrt(max(1.0 - (1.0 - t) * (1.0 - t), 0.0));

    // Edge direction via finite differences on a slightly rounder copy of the shape
    float eps = 1.5;
    float extraR = rimW * 0.35;
    float dx = shapeSdfAt(bestIdx, px + vec2(eps, 0.0), extraR) - shapeSdfAt(bestIdx, px - vec2(eps, 0.0), extraR);
    float dy = shapeSdfAt(bestIdx, px + vec2(0.0, eps), extraR) - shapeSdfAt(bestIdx, px - vec2(0.0, eps), extraR);
    vec2 grad = vec2(dx, dy);
    float gLen = length(grad);
    vec2 n = gLen > 1e-4 ? (grad / gLen) : vec2(0.0, -1.0);

    vec2 localPos = px - rect.xy;
    vec2 baseSample = rect.xy + localPos / max(u_zoom, 0.01);
    vec2 bendOffset = -n * m * rimW * u_bend;

    // Chromatic rainbow dispersion across RGB channels
    float rCh = sampleBackground(baseSample + bendOffset * (1.0 - u_dispersion)).r;
    float gCh = sampleBackground(baseSample + bendOffset).g;
    float bCh = sampleBackground(baseSample + bendOffset * (1.0 + u_dispersion)).b;
    vec3 col = vec3(rCh, gCh, bCh);

    // Tame bright spots inside glass so crisp typography stays readable
    col -= max(col - 0.58, 0.0) * 0.7;

    // Subtle frosted luminous glass body
    col = mix(col, col + vec3(0.06, 0.08, 0.11), 0.38);

    // Directional rim highlight toward pointer + fainter opposite edge
    vec2 toPointer = u_pointer - rect.xy;
    vec2 lightDir = length(toPointer) > 1.0 ? normalize(toPointer) : normalize(vec2(-0.5, -0.85));

    float rimFactor = smoothstep(rimW * 0.95, 0.0, distInside);
    float edgeLine = smoothstep(3.5, 0.0, distInside);
    float primarySpec = pow(max(dot(n, lightDir), 0.0), 5.0);
    float oppSpec = pow(max(dot(-n, lightDir), 0.0), 5.0);

    float specStrength = (primarySpec * (0.42 * rimFactor + 0.85 * edgeLine) + oppSpec * (0.14 * rimFactor + 0.28 * edgeLine)) * u_highlight;
    col += vec3(0.88, 0.94, 1.0) * specStrength;

    // Delicate inner 1px glass lip for tactile physical edge
    col += vec3(0.22, 0.26, 0.34) * smoothstep(1.6, 0.0, distInside);

    outCol = mix(outCol, clamp(col, 0.0, 1.0), mask);
  }

  fragColor = vec4(outCol, 1.0);
}
`;

function compileShader(gl, type, source) {
  const shader = gl.createShader(type);
  if (!shader) return null;
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    console.warn('[LiquidGlass] Shader compile error:', gl.getShaderInfoLog(shader));
    gl.deleteShader(shader);
    return null;
  }
  return shader;
}

function createProgram(gl) {
  const vs = compileShader(gl, gl.VERTEX_SHADER, VERTEX_SHADER);
  const fs = compileShader(gl, gl.FRAGMENT_SHADER, FRAGMENT_SHADER);
  if (!vs || !fs) return null;

  const prog = gl.createProgram();
  if (!prog) return null;
  gl.attachShader(prog, vs);
  gl.attachShader(prog, fs);
  gl.linkProgram(prog);
  gl.deleteShader(vs);
  gl.deleteShader(fs);

  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
    console.warn('[LiquidGlass] Program link error:', gl.getProgramInfoLog(prog));
    gl.deleteProgram(prog);
    return null;
  }
  return prog;
}

function resolveRadiusPx(radiusStr, width, height) {
  if (!radiusStr) return 0;
  const firstToken = radiusStr.trim().split(/\s+/)[0] || '0';
  const minDim = Math.min(width, height);
  if (firstToken.endsWith('%')) {
    const pct = parseFloat(firstToken);
    return Number.isFinite(pct) ? Math.min((pct / 100) * minDim, minDim * 0.5) : 0;
  }
  const px = parseFloat(firstToken);
  return Number.isFinite(px) ? Math.min(Math.max(px, 0), minDim * 0.5) : 0;
}

function applyFallbackStyles(area) {
  const nodes = area.querySelectorAll('[data-glass]');
  const originals = [];
  nodes.forEach((el) => {
    originals.push({
      el,
      background: el.style.background,
      backdropFilter: el.style.backdropFilter,
      webkitBackdropFilter: el.style.webkitBackdropFilter,
      boxShadow: el.style.boxShadow,
    });
    el.dataset.glassFallback = 'true';
    el.style.background = 'rgba(255, 255, 255, 0.08)';
    el.style.backdropFilter = 'blur(18px) saturate(1.6)';
    el.style.webkitBackdropFilter = 'blur(18px) saturate(1.6)';
    el.style.boxShadow =
      'inset 0 1px 0 0 rgba(255, 255, 255, 0.26), 0 14px 36px rgba(0, 0, 0, 0.35)';
  });
  return () => {
    originals.forEach(({ el, background, backdropFilter, webkitBackdropFilter, boxShadow }) => {
      delete el.dataset.glassFallback;
      el.style.background = background;
      el.style.backdropFilter = backdropFilter;
      el.style.webkitBackdropFilter = webkitBackdropFilter;
      el.style.boxShadow = boxShadow;
    });
  };
}

export function initLiquidGlass(areaElement, initialOptions = {}) {
  if (typeof window === 'undefined' || !areaElement) {
    return { set() {}, refresh() {}, destroy() {} };
  }

  let options = { ...DEFAULTS, ...initialOptions };
  const areaStyle = window.getComputedStyle(areaElement);
  const prevPosition = areaElement.style.position;
  const prevIsolation = areaElement.style.isolation;

  if (areaStyle.position === 'static') {
    areaElement.style.position = 'relative';
  }
  areaElement.style.isolation = 'isolate';

  const canvas = document.createElement('canvas');
  canvas.setAttribute('aria-hidden', 'true');
  canvas.style.position = 'absolute';
  canvas.style.inset = '0';
  canvas.style.width = '100%';
  canvas.style.height = '100%';
  canvas.style.zIndex = '-1';
  canvas.style.pointerEvents = 'none';
  canvas.style.display = 'block';
  canvas.style.borderRadius = 'inherit';

  const gl = canvas.getContext('webgl2', {
    alpha: false,
    antialias: false,
    depth: false,
    stencil: false,
    powerPreference: 'high-performance',
  });

  if (!gl) {
    // Graceful CSS frosted-glass fallback when WebGL2 is unavailable
    const cleanupFallback = applyFallbackStyles(areaElement);
    return {
      set(nextOpts = {}) {
        options = { ...options, ...nextOpts };
      },
      refresh() {
        applyFallbackStyles(areaElement);
      },
      destroy() {
        cleanupFallback();
        areaElement.style.position = prevPosition;
        areaElement.style.isolation = prevIsolation;
      },
    };
  }

  const program = createProgram(gl);
  if (!program) {
    const cleanupFallback = applyFallbackStyles(areaElement);
    return {
      set(nextOpts = {}) {
        options = { ...options, ...nextOpts };
      },
      refresh() {
        applyFallbackStyles(areaElement);
      },
      destroy() {
        cleanupFallback();
        areaElement.style.position = prevPosition;
        areaElement.style.isolation = prevIsolation;
      },
    };
  }

  areaElement.prepend(canvas);

  const vao = gl.createVertexArray();
  gl.bindVertexArray(vao);

  const locs = {
    res: gl.getUniformLocation(program, 'u_res'),
    dpr: gl.getUniformLocation(program, 'u_dpr'),
    time: gl.getUniformLocation(program, 'u_time'),
    pointer: gl.getUniformLocation(program, 'u_pointer'),
    rimWidth: gl.getUniformLocation(program, 'u_rimWidth'),
    bend: gl.getUniformLocation(program, 'u_bend'),
    dispersion: gl.getUniformLocation(program, 'u_dispersion'),
    zoom: gl.getUniformLocation(program, 'u_zoom'),
    highlight: gl.getUniformLocation(program, 'u_highlight'),
    count: gl.getUniformLocation(program, 'u_count'),
    rects: gl.getUniformLocation(program, 'u_rects[0]'),
    radii: gl.getUniformLocation(program, 'u_radii[0]'),
    hasImage: gl.getUniformLocation(program, 'u_hasImage'),
    bgTex: gl.getUniformLocation(program, 'u_bgTex'),
    imgSize: gl.getUniformLocation(program, 'u_imgSize'),
    palette: gl.getUniformLocation(program, 'u_palette[0]'),
  };

  let bgTexture = null;
  let imageReady = false;
  let imgWidth = 1;
  let imgHeight = 1;
  let loadedImageSrc = null;

  function loadBgImage(src) {
    if (!src) {
      imageReady = false;
      loadedImageSrc = null;
      dirty = true;
      return;
    }
    if (src === loadedImageSrc) return;
    loadedImageSrc = src;
    imageReady = false;

    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      if (destroyed || loadedImageSrc !== src) return;
      if (!bgTexture) bgTexture = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, bgTexture);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, 1);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
      imgWidth = img.naturalWidth || 1;
      imgHeight = img.naturalHeight || 1;
      imageReady = true;
      dirty = true;
      scheduleLoop();
    };
    img.src = src;
  }

  if (options.backgroundImage) {
    loadBgImage(options.backgroundImage);
  }

  const rectArray = new Float32Array(MAX_SHAPES * 4);
  const radiiArray = new Float32Array(MAX_SHAPES);
  const flatPalette = new Float32Array(12);
  const trackedNodes = new Set();

  function syncPalette() {
    const pal = options.palette || DEFAULTS.palette;
    for (let i = 0; i < 4; i++) {
      const c = pal[i] || DEFAULTS.palette[i];
      flatPalette[i * 3] = c[0];
      flatPalette[i * 3 + 1] = c[1];
      flatPalette[i * 3 + 2] = c[2];
    }
  }
  syncPalette();

  function makeGlassTransparent(nodes) {
    nodes.forEach((el) => {
      if (!trackedNodes.has(el)) {
        el.dataset.glassPrevBg = el.style.backgroundColor || '';
        trackedNodes.add(el);
      }
      if (el.style.backgroundColor !== 'transparent') {
        el.style.backgroundColor = 'transparent';
      }
    });
  }

  let areaRect = areaElement.getBoundingClientRect();
  let pointerX = areaRect.width * 0.25;
  let pointerY = areaRect.height * 0.15;
  let inView = true;
  let tabVisible = document.visibilityState !== 'hidden';
  let reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let destroyed = false;
  let rafId = 0;
  let dirty = true;
  let geometryDirty = true;
  let lastGeometrySig = '';
  let cachedW = Math.max(areaRect.width, 1);
  let cachedH = Math.max(areaRect.height, 1);
  let cachedDpr = 1;
  let cachedTargetW = 1;
  let cachedTargetH = 1;
  let cachedCount = 0;
  const startTime = performance.now();

  const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  const onMotionChange = (e) => {
    reducedMotion = e.matches;
    dirty = true;
    scheduleLoop();
  };
  motionQuery.addEventListener('change', onMotionChange);

  const onPointerMove = (e) => {
    const nx = e.clientX - areaRect.left;
    const ny = e.clientY - areaRect.top;
    if (Math.abs(nx - pointerX) > 0.5 || Math.abs(ny - pointerY) > 0.5) {
      pointerX = nx;
      pointerY = ny;
      dirty = true;
      scheduleLoop();
    }
  };
  window.addEventListener('pointermove', onPointerMove, { passive: true });

  const onScrollOrResize = () => {
    geometryDirty = true;
    dirty = true;
    scheduleLoop();
  };
  window.addEventListener('scroll', onScrollOrResize, { passive: true });
  window.addEventListener('resize', onScrollOrResize, { passive: true });

  const onVisibility = () => {
    tabVisible = document.visibilityState !== 'hidden';
    if (tabVisible) {
      geometryDirty = true;
      dirty = true;
      scheduleLoop();
    } else if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = 0;
    }
  };
  document.addEventListener('visibilitychange', onVisibility);

  const io = new IntersectionObserver(
    (entries) => {
      inView = entries.some((entry) => entry.isIntersecting);
      if (inView) {
        geometryDirty = true;
        dirty = true;
        scheduleLoop();
      } else if (rafId) {
        cancelAnimationFrame(rafId);
        rafId = 0;
      }
    },
    { threshold: 0.01 }
  );
  io.observe(areaElement);

  const ro = new ResizeObserver(() => {
    geometryDirty = true;
    dirty = true;
    scheduleLoop();
  });
  ro.observe(areaElement);

  function readGeometry() {
    if (!geometryDirty) {
      return {
        w: cachedW,
        h: cachedH,
        dpr: cachedDpr,
        targetW: cachedTargetW,
        targetH: cachedTargetH,
        count: cachedCount,
      };
    }
    geometryDirty = false;

    areaRect = areaElement.getBoundingClientRect();
    const w = Math.max(areaRect.width, 1);
    const h = Math.max(areaRect.height, 1);
    const maxDpr = window.innerWidth <= 768 ? 1.25 : 1.5;
    const dpr = Math.min(window.devicePixelRatio || 1, maxDpr);

    const targetW = Math.round(w * dpr);
    const targetH = Math.round(h * dpr);
    if (canvas.width !== targetW || canvas.height !== targetH) {
      canvas.width = targetW;
      canvas.height = targetH;
      dirty = true;
    }

    const glassEls = Array.from(areaElement.querySelectorAll('[data-glass]')).slice(0, MAX_SHAPES);
    makeGlassTransparent(glassEls);

    let sig = `${targetW}x${targetH}:${glassEls.length}:`;
    let count = 0;
    for (let i = 0; i < glassEls.length; i++) {
      const el = glassEls[i];
      const r = el.getBoundingClientRect();
      if (r.width <= 0 || r.height <= 0) continue;

      const cx = r.left - areaRect.left + r.width * 0.5;
      const cy = r.top - areaRect.top + r.height * 0.5;
      const hw = r.width * 0.5;
      const hh = r.height * 0.5;
      const cs = window.getComputedStyle(el);
      const rad = resolveRadiusPx(cs.borderTopLeftRadius || cs.borderRadius, r.width, r.height);

      const base = count * 4;
      rectArray[base] = cx;
      rectArray[base + 1] = cy;
      rectArray[base + 2] = hw;
      rectArray[base + 3] = hh;
      radiiArray[count] = rad;
      count++;
      sig += `${Math.round(cx)},${Math.round(cy)},${Math.round(hw)},${Math.round(hh)},${Math.round(rad)}|`;
    }

    if (sig !== lastGeometrySig) {
      lastGeometrySig = sig;
      dirty = true;
    }

    cachedW = w;
    cachedH = h;
    cachedDpr = dpr;
    cachedTargetW = targetW;
    cachedTargetH = targetH;
    cachedCount = count;

    return { w, h, dpr, targetW, targetH, count };
  }

  function renderFrame(now) {
    rafId = 0;
    if (destroyed || !inView || !tabVisible) return;

    const { w, h, dpr, targetW, targetH, count } = readGeometry();
    const isStaticMode = (Boolean(options.backgroundImage) && imageReady) || reducedMotion;

    if (!isStaticMode || dirty) {
      dirty = false;
      gl.viewport(0, 0, targetW, targetH);
      gl.useProgram(program);
      gl.bindVertexArray(vao);

      gl.uniform2f(locs.res, w, h);
      gl.uniform1f(locs.dpr, dpr);
      gl.uniform1f(locs.time, reducedMotion ? 0 : (now - startTime) * 0.001);
      gl.uniform2f(locs.pointer, pointerX, pointerY);
      gl.uniform1f(locs.rimWidth, options.rimWidth);
      gl.uniform1f(locs.bend, options.bend);
      gl.uniform1f(locs.dispersion, options.dispersion);
      gl.uniform1f(locs.zoom, options.zoom);
      gl.uniform1f(locs.highlight, options.highlight);
      gl.uniform1i(locs.count, count);

      if (count > 0) {
        gl.uniform4fv(locs.rects, rectArray);
        gl.uniform1fv(locs.radii, radiiArray);
      }

      gl.uniform3fv(locs.palette, flatPalette);

      if (options.backgroundImage && imageReady && bgTexture) {
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, bgTexture);
        gl.uniform1i(locs.bgTex, 0);
        gl.uniform1i(locs.hasImage, 1);
        gl.uniform2f(locs.imgSize, imgWidth, imgHeight);
      } else {
        gl.uniform1i(locs.hasImage, 0);
      }

      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }

    if (!isStaticMode && inView && tabVisible && !destroyed) {
      rafId = requestAnimationFrame(renderFrame);
    }
  }

  function scheduleLoop() {
    if (destroyed || !inView || !tabVisible || rafId) return;
    rafId = requestAnimationFrame(renderFrame);
  }

  scheduleLoop();

  return {
    set(nextOptions = {}) {
      options = { ...options, ...nextOptions };
      if (Object.prototype.hasOwnProperty.call(nextOptions, 'backgroundImage')) {
        loadBgImage(nextOptions.backgroundImage);
      }
      if (Object.prototype.hasOwnProperty.call(nextOptions, 'palette')) {
        syncPalette();
      }
      dirty = true;
      scheduleLoop();
    },
    refresh() {
      geometryDirty = true;
      dirty = true;
      scheduleLoop();
    },
    destroy() {
      destroyed = true;
      if (rafId) cancelAnimationFrame(rafId);
      io.disconnect();
      ro.disconnect();
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('scroll', onScrollOrResize);
      window.removeEventListener('resize', onScrollOrResize);
      document.removeEventListener('visibilitychange', onVisibility);
      motionQuery.removeEventListener('change', onMotionChange);

      trackedNodes.forEach((el) => {
        el.style.backgroundColor = el.dataset.glassPrevBg || '';
        delete el.dataset.glassPrevBg;
      });
      trackedNodes.clear();

      if (bgTexture) gl.deleteTexture(bgTexture);
      gl.deleteVertexArray(vao);
      gl.deleteProgram(program);
      if (canvas.parentNode) canvas.parentNode.removeChild(canvas);

      areaElement.style.position = prevPosition;
      areaElement.style.isolation = prevIsolation;
    },
  };
}
