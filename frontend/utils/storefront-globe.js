import { LinearFilter, Mesh, NearestFilter, OrthographicCamera, PlaneGeometry, Scene, ShaderMaterial, Texture, WebGLRenderer } from 'three';

// Rasterized from Natural Earth v5.1.2 at 1:50m (land, lakes and administrative map units).
const atlasPath = '/storefront/desktop/world-coastlines.png?v=natural-earth-5.1.2';
const maskPath = '/storefront/desktop/world-territories.png?v=natural-earth-5.1.2';
const glowPath = '/storefront/desktop/world-territory-glow.png?v=natural-earth-5.1.2-rgb';
const radians = Math.PI / 180;
const brandOrange = [255, 145, 44];
const regionBrightness = .82;
const pointBrightness = .38;
const nearGlowStrength = .47;
const wideGlowStrength = .28;
const edgeBrightness = .51;

const vertexShader = `
  varying vec2 coordinates;
  void main() {
    coordinates = uv;
    gl_Position = vec4(position.xy, 0., 1.);
  }
`;

const fragmentShader = `
  varying vec2 coordinates;
  uniform sampler2D atlas;
  uniform sampler2D territoryMap;
  uniform vec2 cameraAngles;
  uniform vec3 spotlight;
  uniform float strength[5];
  const float pi = 3.14159265;

  #ifdef REGION_GLOW
  uniform sampler2D territoryGlow;

  vec3 regionHalo(vec2 uv) {
    // Each strip stores the near halo, wide halo and antialiased fill in RGB.
    float latitude = clamp(uv.y, .5 / 360., 1. - .5 / 360.);
    vec3 glow = vec3(0.);
    for (int i = 0; i < 5; i++) {
      float weight = strength[i];
      if (weight > .001) {
        vec2 sampleUv = vec2(uv.x, (4. - float(i) + latitude) / 5.);
        glow += texture2D(territoryGlow, sampleUv).rgb * weight;
      }
    }
    return glow;
  }
  #else
  float territory(vec2 uv) {
    float id = texture2D(territoryMap, vec2(fract(uv.x), uv.y)).r * 255.;
    vec4 first = 1. - step(vec4(12.), abs(id - vec4(46., 92., 138., 184.)));
    return dot(first, vec4(strength[0], strength[1], strength[2], strength[3]))
      + (1. - step(12., abs(id - 230.))) * strength[4];
  }
  #endif

  float hash(vec2 p) {
    vec3 q = fract(vec3(p.xyx) * .1031);
    q += dot(q, q.yzx + 33.33);
    return fract((q.x + q.y) * q.z);
  }

  float noise(vec2 p) {
    vec2 cell = floor(p);
    vec2 amount = fract(p);
    vec2 blend = amount * amount * (3. - 2. * amount);
    return mix(mix(hash(cell), hash(cell + vec2(1., 0.)), blend.x),
      mix(hash(cell + vec2(0., 1.)), hash(cell + vec2(1., 1.)), blend.x), blend.y);
  }

  void main() {
    vec2 point = coordinates * 2. - 1.;
    float distanceFromCenter = dot(point, point);
    if (distanceFromCenter >= 1.) discard;

    float z = sqrt(1. - distanceFromCenter);
    vec3 normal = vec3(point, z);
    float latitude = cameraAngles.y;
    float lon = atan(normal.x, z * cos(latitude) - normal.y * sin(latitude)) + cameraAngles.x;
    float lat = asin(clamp(normal.y * cos(latitude) + z * sin(latitude), -1., 1.));
    vec2 uv = vec2(fract(.5 + lon / (2. * pi)), .5 + lat / pi);
    float land = texture2D(atlas, uv).r;
    vec2 texel = vec2(1. / 1440., 1. / 720.);
    float coast = max(
      abs(land - texture2D(atlas, vec2(fract(uv.x + texel.x), uv.y)).r),
      abs(land - texture2D(atlas, uv + vec2(0., texel.y)).r)
    );

    float daylight = smoothstep(-.45, .9, dot(normal, vec3(-.53, .56, .63)));
    vec2 geographic = vec2(lon * 5., lat * 8.);
    float polarFade = 1. - smoothstep(1.04, 1.43, abs(lat));
    float terrain = (noise(geographic * 3.1 + vec2(9.2, 2.3)) - .5) * polarFade;
    float cloud = smoothstep(.57, .91, .7 * noise(geographic) + .3 * noise(geographic * 2.1 + 6.)) * polarFade;
    vec3 ocean = mix(vec3(.032, .052, .09), vec3(.117, .211, .312), daylight);
    vec3 ground = mix(vec3(.105, .128, .166), vec3(.34, .40, .45), daylight);
    vec3 color = mix(ocean, ground + terrain * .024, land);
    color += vec3(.055, .072, .082) * coast * daylight;
    color += vec3(.067, .078, .090) * cloud * (.22 + .78 * daylight);

    #ifdef REGION_GLOW
      vec3 halo = regionHalo(uv);
      float selection = halo.b;
    #else
      float selection = territory(uv) * .28;
      vec2 blurStep = vec2(.0028, .0042);
      selection += .12 * (territory(uv + vec2(blurStep.x, 0.)) + territory(uv - vec2(blurStep.x, 0.))
        + territory(uv + vec2(0., blurStep.y)) + territory(uv - vec2(0., blurStep.y)));
      selection += .06 * (territory(uv + blurStep) + territory(uv - blurStep)
        + territory(uv + vec2(blurStep.x, -blurStep.y)) + territory(uv + vec2(-blurStep.x, blurStep.y)));
    #endif
    float separation = sin(lat) * sin(spotlight.y) + cos(lat) * cos(spotlight.y) * cos(lon - spotlight.x);
    float city = exp2((min(separation, 1.) - 1.) * 184.) * spotlight.z;
    vec3 accent = vec3(${brandOrange.map(channel => (channel / 255).toFixed(6)).join(', ')});
    vec3 orange = accent * mix(.8, 1., daylight);
    float surfaceLight = smoothstep(.12, .82, land) * smoothstep(0., .46, z);
    float regionLight = ${regionBrightness} * selection * surfaceLight;
    float cityLight = ${pointBrightness} * city * surfaceLight;
    color = mix(color, orange, regionLight + cityLight * (1. - regionLight));

    float rim = pow(1. - z, 3.2);
    vec3 atmosphere = mix(vec3(.16, .25, .37), vec3(.55, .60, .65), daylight);
    color = mix(color, atmosphere, rim * (.32 + .40 * daylight));
    color += vec3(.10, .066, .032) * pow(max(0., dot(normal, vec3(.79, -.31, .53))), 13.);

    #ifdef REGION_GLOW
    vec2 spill = max(vec2(0.), halo.rg - selection);
    float bloom = dot(spill, vec2(${nearGlowStrength}, ${wideGlowStrength})) * smoothstep(.04, .4, z);
    float border = max(0., selection - halo.r) * ${edgeBrightness} * surfaceLight;
    color = mix(color, vec3(1., .76, .40), border);
    color += accent * bloom;
    #endif

    float edge = 1. - smoothstep(.992, 1., distanceFromCenter);
    gl_FragColor = vec4(color, edge);
  }
`;

function loadImage(path) {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = reject;
    image.src = path;
  });
}

function pixelsFor(image) {
  const source = document.createElement('canvas');
  source.width = image.width;
  source.height = image.height;
  const context = source.getContext('2d', { willReadFrequently: true });
  context.drawImage(image, 0, 0);
  return context.getImageData(0, 0, source.width, source.height).data;
}

function flatRenderer(canvas, atlas, mask, glowAtlas) {
  const size = 224;
  canvas.width = canvas.height = size;
  const context = canvas.getContext('2d');
  const pixels = pixelsFor(atlas);
  const regions = mask ? pixelsFor(mask) : undefined;
  const haloPixels = glowAtlas ? pixelsFor(glowAtlas) : undefined;
  const haloWidth = glowAtlas?.width ?? 0;
  const haloHeight = glowAtlas ? glowAtlas.height / 5 : 0;
  const bitmap = context.createImageData(size, size);
  const { width, height } = atlas;
  const output = bitmap.data;
  const surface = [];
  for (let row = 0; row < size; row++) {
    const y = 1 - (row + .5) / size * 2;
    for (let col = 0; col < size; col++) {
      const x = (col + .5) / size * 2 - 1;
      const depth = 1 - x * x - y * y;
      if (depth <= 0) continue;
      const z = Math.sqrt(depth);
      const index = (row * size + col) * 4;
      const sun = Math.min(1, Math.max(0, -.46 * x + .49 * y + .55 * z + .19));
      surface.push({ x, y, z, index, sun, rim: (1 - z) ** 3 });
      output[index + 3] = Math.min(255, depth * size * 96);
    }
  }
  return {
    paint(view, strength, focus, opacity) {
      const lon = view.lon * radians;
      const lat = view.lat * radians;
      const sin = Math.sin(lat);
      const cos = Math.cos(lat);
      const focusX = focus ? (.5 + focus[0] / 360) * width : 0;
      const focusY = focus ? (.5 - focus[1] / 180) * height : 0;
      const activeRegions = strength.map((weight, index) => ({ weight, index })).filter(({ weight }) => weight > .001);
      for (const { x, y, z, index, sun, rim } of surface) {
        const u = Math.floor((.5 + (Math.atan2(x, z * cos - y * sin) + lon) / (2 * Math.PI)) * width);
        const v = Math.min(height - 1, Math.max(0, Math.floor((.5 - Math.asin(y * cos + z * sin) / Math.PI) * height)));
        const column = (u + width * 2) % width;
        const texel = (v * width + column) * 4;
        const land = pixels[texel] / 255;
        const region = regions ? Math.round(regions[texel] / 46) - 1 : -1;
        const distance = (column - focusX) ** 2 + (v - focusY) ** 2;
        const localLight = focus ? Math.max(0, 1 - distance / 2950) ** 2 * opacity : 0;
        const surfaceLight = land * Math.min(1, z * 3);
        let selection = strength[region] || 0;
        let border = 0;
        let bloom = 0;
        if (haloPixels && activeRegions.length) {
          const columnInHalo = Math.floor(column * haloWidth / width);
          const rowInHalo = Math.floor(v * haloHeight / height);
          let near = 0;
          let wide = 0;
          selection = 0;
          for (const { index: zone, weight } of activeRegions) {
            const sample = ((rowInHalo + zone * haloHeight) * haloWidth + columnInHalo) * 4;
            near += haloPixels[sample] * weight / 255;
            wide += haloPixels[sample + 1] * weight / 255;
            selection += haloPixels[sample + 2] * weight / 255;
          }
          const spill = Math.max(0, near - selection) * nearGlowStrength + Math.max(0, wide - selection) * wideGlowStrength;
          bloom = spill * Math.min(1, z * 2.5);
          border = Math.max(0, selection - near) * edgeBrightness * surfaceLight;
        }
        const regionLight = regionBrightness * selection * surfaceLight;
        const cityLight = pointBrightness * localLight * surfaceLight;
        const glow = regionLight + cityLight * (1 - regionLight);
        const orange = (.8 + .2 * sun) * glow;
        const red = (8 + 20 * sun + land * (19 + 38 * sun) + 48 * rim) * (1 - glow) + brandOrange[0] * orange;
        const green = (14 + 35 * sun + land * (18 + 35 * sun) + 54 * rim) * (1 - glow) + brandOrange[1] * orange;
        const blue = (24 + 53 * sun + land * (18 + 21 * sun) + 65 * rim) * (1 - glow) + brandOrange[2] * orange;
        output[index] = red * (1 - border) + 255 * border + brandOrange[0] * bloom;
        output[index + 1] = green * (1 - border) + 194 * border + brandOrange[1] * bloom;
        output[index + 2] = blue * (1 - border) + 102 * border + brandOrange[2] * bloom;
      }
      context.putImageData(bitmap, 0, 0);
    },
  };
}

export async function createStorefrontGlobe(canvas, fallbackCanvas, updateMode) {
  const [atlas, mask, glowAtlas] = await Promise.all([
    loadImage(atlasPath),
    loadImage(maskPath).catch(() => undefined),
    loadImage(glowPath).catch(() => undefined),
  ]);
  const fallback = () => {
    updateMode('canvas');
    return flatRenderer(fallbackCanvas, atlas, mask, glowAtlas);
  };
  const options = { alpha: true, antialias: false, premultipliedAlpha: false, powerPreference: 'low-power' };
  const gl = mask && (canvas.getContext('webgl2', options) || canvas.getContext('webgl', options));
  if (!gl) {
    const flat = fallback();
    return { ...flat, resize() {}, dispose() {} };
  }

  let renderer;
  try {
    renderer = new WebGLRenderer({ canvas, context: gl, ...options });
  } catch {
    const flat = fallback();
    return { ...flat, resize() {}, dispose() {} };
  }
  const atlasTexture = new Texture(atlas);
  const maskTexture = new Texture(mask);
  const glowTexture = glowAtlas ? new Texture(glowAtlas) : undefined;
  atlasTexture.generateMipmaps = maskTexture.generateMipmaps = false;
  atlasTexture.minFilter = atlasTexture.magFilter = LinearFilter;
  maskTexture.minFilter = maskTexture.magFilter = NearestFilter;
  atlasTexture.needsUpdate = maskTexture.needsUpdate = true;
  if (glowTexture) {
    glowTexture.generateMipmaps = false;
    glowTexture.minFilter = glowTexture.magFilter = LinearFilter;
    glowTexture.needsUpdate = true;
  }
  const uniforms = {
    atlas: { value: atlasTexture },
    territoryMap: { value: maskTexture },
    territoryGlow: { value: glowTexture },
    cameraAngles: { value: [0, 0] },
    spotlight: { value: [0, 0, 0] },
    strength: { value: [0, 0, 0, 0, 0] },
  };
  const material = new ShaderMaterial({
    uniforms, vertexShader, fragmentShader,
    defines: glowTexture ? { REGION_GLOW: 1 } : {},
  });
  const plane = new PlaneGeometry(2, 2);
  const scene = new Scene();
  scene.add(new Mesh(plane, material));
  const camera = new OrthographicCamera(-1, 1, 1, -1, 0, 1);
  camera.position.z = .5;
  let flat;
  let resolution = 0;
  const useFallback = event => {
    event.preventDefault();
    flat ??= fallback();
  };
  canvas.addEventListener('webglcontextlost', useFallback);
  updateMode('webgl');
  return {
    resize(width) {
      const next = Math.round(Math.max(256, Math.min(736, width * Math.min(devicePixelRatio, 1.4))));
      if (next === resolution) return;
      resolution = next;
      renderer.setSize(next, next, false);
    },
    paint(view, strength, focus, opacity) {
      if (flat) {
        flat.paint(view, strength, focus, opacity);
        return;
      }
      uniforms.cameraAngles.value[0] = view.lon * radians;
      uniforms.cameraAngles.value[1] = view.lat * radians;
      uniforms.spotlight.value[0] = (focus?.[0] ?? 0) * radians;
      uniforms.spotlight.value[1] = (focus?.[1] ?? 0) * radians;
      uniforms.spotlight.value[2] = focus ? opacity : 0;
      uniforms.strength.value = strength;
      renderer.render(scene, camera);
    },
    dispose() {
      canvas.removeEventListener('webglcontextlost', useFallback);
      plane.dispose();
      material.dispose();
      atlasTexture.dispose();
      maskTexture.dispose();
      glowTexture?.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
    },
  };
}
