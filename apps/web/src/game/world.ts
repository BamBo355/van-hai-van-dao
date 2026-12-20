import * as THREE from "three";
import { HERB_SPOTS, MEDITATION_SPOT, type QuestState } from "@van-hai/shared";
import { ISLAND, signOpacity } from "./islandMath";

/**
 * Thế giới Vân Hải (TASK-018 đại tu hình ảnh): trời shader bình minh,
 * biển mây sprite mềm, đảo đá displaced + tùng cong/đèn lồng/thác nhỏ,
 * núi xa trong sương, hạt linh khí. Toàn bộ dựng bằng code + canvas
 * texture, không asset ngoài, không sao chép trang tham khảo.
 */
export interface World {
  targetIsland: THREE.Vector3;
  targetName: string;
  update: (playerPos: THREE.Vector3, velocity: THREE.Vector3, dt: number) => void;
  /** Ẩn cây đã hái / đã xong nhiệm vụ với riêng người chơi này (TASK-013). */
  setHerbVisibility: (harvestedHerbs: string[], questState: QuestState) => void;
  dispose: () => void;
}

const CLOUD_TILE = 420;
const SEA_CLOUDS = 115;
const WISP_CLOUDS = 50;
const DUST_COUNT = 420;
const DUST_BOX = 110;

/** RNG có hạt giống để cảnh ổn định giữa các lần tải. */
function mulberry(seed: number): () => number {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rand = mulberry(20261220);

function wrap(value: number, size: number): number {
  return ((value % size) + size * 1.5) % size - size / 2;
}

/** Texture mây mềm: nhiều vệt radial chồng nhau, mép tan dần. */
function makeCloudTexture(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext("2d")!;
  const blobs: [number, number, number][] = [
    [128, 150, 78], [82, 162, 52], [176, 160, 56], [108, 128, 58],
    [152, 122, 50], [64, 178, 38], [196, 180, 40], [128, 176, 62],
  ];
  for (const [x, y, r] of blobs) {
    const grad = ctx.createRadialGradient(x, y - r * 0.25, 0, x, y, r);
    grad.addColorStop(0, "rgba(255,255,255,0.85)");
    grad.addColorStop(0.55, "rgba(255,250,244,0.42)");
    grad.addColorStop(1, "rgba(255,248,240,0)");
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

/** Texture đốm sáng tròn cho hạt linh khí / hào quang. */
function makeGlowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext("2d")!;
  const grad = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  grad.addColorStop(0, "rgba(255,255,255,1)");
  grad.addColorStop(0.35, "rgba(255,244,214,0.55)");
  grad.addColorStop(1, "rgba(255,240,200,0)");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

/** Nhãn chữ kính mờ tối, chữ trắng mảnh (thay hộp trắng thô). */
function makeLabel(text: string, scale: number, accent = "#7dd3c8"): THREE.Sprite & { disposeLabel: () => void } {
  const canvas = document.createElement("canvas");
  canvas.width = 640;
  canvas.height = 144;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "rgba(10,24,32,0.55)";
  ctx.beginPath();
  ctx.roundRect(70, 30, 500, 84, 42);
  ctx.fill();
  ctx.strokeStyle = "rgba(255,255,255,0.28)";
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = accent;
  ctx.beginPath();
  ctx.arc(150, 72, 7, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "rgba(255,255,255,0.96)";
  ctx.font = "500 46px 'Segoe UI', system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(text, 348, 74);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  const material = new THREE.SpriteMaterial({ map: texture, transparent: true, depthWrite: false });
  const sprite = new THREE.Sprite(material) as THREE.Sprite & { disposeLabel: () => void };
  sprite.scale.set(scale, scale * 0.225, 1);
  sprite.disposeLabel = () => { texture.dispose(); material.dispose(); };
  return sprite;
}

/**
 * Thân đảo đá: nón cụt displaced theo góc/độ cao, màu theo tầng đá
 * (nâu ấm → xám → xanh rêu gần mặt), flatShading cho mặt đá rõ nét.
 */
function makeIslandRock(radius: number, height: number, seed: number, peak = false): THREE.BufferGeometry {
  const radial = 56;
  const rings = 14;
  const geo = new THREE.CylinderGeometry(peak ? radius * 0.05 : radius, peak ? radius : radius * 0.04, height, radial, rings, true);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const colors = new Float32Array(pos.count * 3);
  const cLow = new THREE.Color(0x77675a);
  const cMid = new THREE.Color(0x9c8a76);
  const cHigh = new THREE.Color(0x9a8f7a);
  const cMoss = new THREE.Color(0x6d8a64);
  const tmp = new THREE.Color();
  const rng = mulberry(seed);
  const phase = Array.from({ length: 6 }, () => rng() * Math.PI * 2);
  for (let i = 0; i < pos.count; i += 1) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const t = (y + height / 2) / height; // 0 đáy → 1 mặt
    const angle = Math.atan2(z, x);
    const ridge =
      Math.sin(angle * 5 + phase[0]!) * 0.10 +
      Math.sin(angle * 9 + phase[1]! + t * 4) * 0.07 +
      Math.sin(angle * 17 + phase[2]! - t * 7) * 0.045 +
      Math.sin(t * 22 + phase[3]!) * 0.03;
    const bulge = 1 + ridge * (1 - t * 0.55) + Math.sin(t * Math.PI) * 0.10;
    pos.setX(i, x * bulge);
    pos.setZ(i, z * bulge);
    if (t < 0.45) tmp.lerpColors(cLow, cMid, t / 0.45);
    else if (t < 0.92) tmp.lerpColors(cMid, cHigh, (t - 0.45) / 0.47);
    else tmp.lerpColors(cHigh, cMoss, (t - 0.92) / 0.08);
    const shade = 0.92 + Math.sin(angle * 13 + t * 30) * 0.08;
    colors[i * 3] = tmp.r * shade;
    colors[i * 3 + 1] = tmp.g * shade;
    colors[i * 3 + 2] = tmp.b * shade;
  }
  geo.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  return geo;
}

/** Mặt cỏ đảo chính: lưới cực, gợn nhẹ, đường đá từ bãi đáp tới cổng. */
function makeIslandTop(radius: number): THREE.BufferGeometry {
  const seg = 72;
  const rings = 16;
  const positions: number[] = [];
  const colors: number[] = [];
  const indices: number[] = [];
  const grassA = new THREE.Color(0x6fae6d);
  const grassB = new THREE.Color(0x4e8a5c);
  const grassC = new THREE.Color(0x93c47d);
  const pathColor = new THREE.Color(0xc9b48f);
  const tmp = new THREE.Color();
  const padLocal = { x: ISLAND.padX - ISLAND.centerX, z: ISLAND.padZ - ISLAND.centerZ };
  const gateLocal = { x: 0, z: -10 };
  const distToPath = (x: number, z: number): number => {
    const vx = gateLocal.x - padLocal.x;
    const vz = gateLocal.z - padLocal.z;
    const wx = x - padLocal.x;
    const wz = z - padLocal.z;
    const t = Math.max(0, Math.min(1, (wx * vx + wz * vz) / (vx * vx + vz * vz)));
    return Math.hypot(wx - vx * t, wz - vz * t);
  };
  for (let ring = 0; ring <= rings; ring += 1) {
    const r = (ring / rings) * radius;
    for (let s = 0; s <= seg; s += 1) {
      const angle = (s / seg) * Math.PI * 2;
      const x = Math.cos(angle) * r;
      const z = Math.sin(angle) * r;
      const edge = Math.max(0, (r / radius - 0.82) / 0.18);
      const bump = (Math.sin(x * 0.55) * Math.cos(z * 0.5) * 0.16 + Math.sin(x * 1.7 + z) * 0.05) * (1 - edge);
      const flatNearPad = Math.hypot(x - padLocal.x, z - padLocal.z) < 6 ? 0.15 : 1;
      positions.push(x, bump * flatNearPad - edge * edge * 1.5, z);
      const mix = 0.5 + Math.sin(x * 0.8 + z * 0.6) * 0.28 + Math.sin(x * 2.3 - z * 1.9) * 0.22;
      tmp.lerpColors(grassB, grassA, Math.max(0, Math.min(1, mix)));
      if (mix > 0.78) tmp.lerp(grassC, (mix - 0.78) * 2.2);
      const pd = distToPath(x, z);
      if (pd < 1.9) tmp.lerp(pathColor, Math.max(0, 1 - pd / 1.9) * 0.9);
      colors.push(tmp.r, tmp.g, tmp.b);
    }
  }
  for (let ring = 0; ring < rings; ring += 1) {
    for (let s = 0; s < seg; s += 1) {
      const a = ring * (seg + 1) + s;
      const b = a + seg + 1;
      indices.push(a, a + 1, b, b, a + 1, b + 1);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

export function createWorld(scene: THREE.Scene): World {
  const disposables: { dispose: () => void }[] = [];
  const track = <T extends { dispose: () => void }>(item: T): T => {
    disposables.push(item);
    return item;
  };

  // ---------- Trời bình minh + sương + nắng ----------
  const sunDir = new THREE.Vector3(-0.45, 0.34, -0.82).normalize();
  scene.fog = new THREE.Fog(0xe2dccf, 90, 460);
  const sky = new THREE.Mesh(
    track(new THREE.SphereGeometry(540, 32, 20)),
    track(new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      uniforms: { sunDir: { value: sunDir } },
      vertexShader: `
        varying vec3 vDir;
        void main() {
          vDir = normalize(position);
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: `
        varying vec3 vDir;
        uniform vec3 sunDir;
        void main() {
          float h = clamp(vDir.y, -1.0, 1.0);
          vec3 zenith = vec3(0.16, 0.36, 0.58);
          vec3 mid = vec3(0.45, 0.66, 0.84);
          vec3 horizon = vec3(0.95, 0.79, 0.64);
          vec3 below = vec3(0.91, 0.83, 0.72);
          vec3 col = h > 0.22
            ? mix(mid, zenith, smoothstep(0.22, 0.85, h))
            : mix(horizon, mid, smoothstep(-0.02, 0.22, h));
          if (h < -0.02) col = mix(horizon, below, smoothstep(-0.02, -0.5, h));
          float sunAmt = max(dot(normalize(vDir), sunDir), 0.0);
          col += vec3(1.0, 0.72, 0.42) * pow(sunAmt, 18.0) * 0.38;
          col += vec3(1.0, 0.82, 0.55) * pow(sunAmt, 220.0) * 1.6;
          col += vec3(1.0, 0.92, 0.78) * smoothstep(0.9993, 0.9997, sunAmt) * 1.4;
          gl_FragColor = vec4(col, 1.0);
        }`,
    })),
  );
  sky.frustumCulled = false;
  scene.add(sky);

  scene.add(new THREE.HemisphereLight(0xcfe4f7, 0x9a8465, 0.92));
  const sun = new THREE.DirectionalLight(0xffd9a8, 2.7);
  sun.position.copy(sunDir).multiplyScalar(160).add(new THREE.Vector3(0, 30, -180));
  sun.target.position.set(0, 30, -180);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1536, 1536);
  sun.shadow.camera.left = -55;
  sun.shadow.camera.right = 55;
  sun.shadow.camera.top = 55;
  sun.shadow.camera.bottom = -55;
  sun.shadow.camera.near = 40;
  sun.shadow.camera.far = 340;
  sun.shadow.bias = -0.0006;
  sun.shadow.normalBias = 0.02;
  scene.add(sun, sun.target);
  const fill = new THREE.DirectionalLight(0xbcd4ea, 0.65);
  fill.position.set(70, 40, 90);
  scene.add(fill);

  const glowTexture = track(makeGlowTexture());
  // Hào quang mặt trời (sprite luôn quay mặt camera).
  const sunGlow = new THREE.Sprite(track(new THREE.SpriteMaterial({
    map: glowTexture, color: 0xffd9a0, transparent: true, opacity: 0.42,
    depthWrite: false, fog: false, blending: THREE.AdditiveBlending,
  })));
  sunGlow.scale.set(72, 72, 1);
  sunGlow.position.copy(sunDir).multiplyScalar(500);
  scene.add(sunGlow);

  // ---------- Núi xa trong sương ----------
  const mountainMaterial = track(new THREE.MeshStandardMaterial({ vertexColors: true, color: 0x8fa8bf, flatShading: true, roughness: 1 }));
  for (let i = 0; i < 14; i += 1) {
    const angle = (i / 14) * Math.PI * 2 + rand() * 0.3;
    const dist = 420 + rand() * 90;
    const h = 75 + rand() * 85;
    const r = 55 + rand() * 60;
    const geo = track(makeIslandRock(r, h, 1000 + i * 37, true));
    // Đỉnh tuyết: nhuộm trắng phần trên cùng.
    const pos = geo.attributes.position as THREE.BufferAttribute;
    const col = geo.attributes.color as THREE.BufferAttribute;
    for (let v = 0; v < pos.count; v += 1) {
      const t = (pos.getY(v) + h / 2) / h;
      if (t > 0.88) {
        const k = (t - 0.88) / 0.12;
        col.setXYZ(v, col.getX(v) + (0.96 - col.getX(v)) * k, col.getY(v) + (0.97 - col.getY(v)) * k, col.getZ(v) + (1 - col.getZ(v)) * k);
      }
    }
    const mountain = new THREE.Mesh(geo, mountainMaterial);
    mountain.position.set(Math.cos(angle) * dist, h / 2 - 52, Math.sin(angle) * dist - 60);
    scene.add(mountain);
  }

  // ---------- Biển mây sprite mềm (instanced billboard shader) ----------
  const cloudTexture = track(makeCloudTexture());
  const cloudCount = SEA_CLOUDS + WISP_CLOUDS;
  const cloudGeo = track(new THREE.InstancedBufferGeometry());
  const plane = new THREE.PlaneGeometry(1, 0.62);
  cloudGeo.index = plane.index;
  cloudGeo.setAttribute("position", plane.attributes.position!);
  cloudGeo.setAttribute("uv", plane.attributes.uv!);
  const cloudOffsets = new Float32Array(cloudCount * 3);
  const cloudBase = new Float32Array(cloudCount * 3);
  const cloudScale = new Float32Array(cloudCount);
  const cloudAlpha = new Float32Array(cloudCount);
  const cloudTint = new Float32Array(cloudCount);
  for (let i = 0; i < cloudCount; i += 1) {
    const sea = i < SEA_CLOUDS;
    cloudBase[i * 3] = (rand() - 0.5) * CLOUD_TILE;
    cloudBase[i * 3 + 1] = sea ? -9 + rand() * 11 : 15 + rand() * 32;
    cloudBase[i * 3 + 2] = (rand() - 0.5) * CLOUD_TILE;
    cloudScale[i] = sea ? 26 + rand() * 36 : 11 + rand() * 17;
    cloudAlpha[i] = sea ? 0.34 + rand() * 0.3 : 0.16 + rand() * 0.2;
    cloudTint[i] = rand();
  }
  const offsetAttr = new THREE.InstancedBufferAttribute(cloudOffsets, 3);
  offsetAttr.setUsage(THREE.DynamicDrawUsage);
  cloudGeo.setAttribute("aOffset", offsetAttr);
  cloudGeo.setAttribute("aScale", new THREE.InstancedBufferAttribute(cloudScale, 1));
  cloudGeo.setAttribute("aAlpha", new THREE.InstancedBufferAttribute(cloudAlpha, 1));
  cloudGeo.setAttribute("aTint", new THREE.InstancedBufferAttribute(cloudTint, 1));
  cloudGeo.instanceCount = cloudCount;
  const cloudMaterial = track(new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: {
      map: { value: cloudTexture },
      uTime: { value: 0 },
      uFogColor: { value: new THREE.Color(0xe2dccf) },
    },
    vertexShader: `
      attribute vec3 aOffset;
      attribute float aScale;
      attribute float aAlpha;
      attribute float aTint;
      uniform float uTime;
      varying vec2 vUv;
      varying float vAlpha;
      varying float vTint;
      varying float vDist;
      void main() {
        vUv = uv;
        vTint = aTint;
        vec3 center = aOffset;
        center.x += sin(uTime * 0.03 + aTint * 40.0) * 3.0;
        vec4 mv = viewMatrix * vec4(center, 1.0);
        mv.xy += position.xy * aScale;
        vDist = -mv.z;
        vAlpha = aAlpha * smoothstep(6.0, 42.0, vDist);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `
      uniform sampler2D map;
      uniform vec3 uFogColor;
      varying vec2 vUv;
      varying float vAlpha;
      varying float vTint;
      varying float vDist;
      void main() {
        vec4 tex = texture2D(map, vUv);
        vec3 warm = vec3(1.0, 0.95, 0.9);
        vec3 cool = vec3(0.88, 0.92, 0.99);
        vec3 col = mix(cool, warm, vTint);
        float fogK = smoothstep(120.0, 430.0, vDist);
        col = mix(col, uFogColor, fogK * 0.75);
        gl_FragColor = vec4(col, tex.a * vAlpha * (1.0 - fogK * 0.35));
        if (gl_FragColor.a < 0.004) discard;
      }`,
  }));
  const clouds = new THREE.Mesh(cloudGeo, cloudMaterial);
  clouds.frustumCulled = false;
  clouds.renderOrder = 2;
  scene.add(clouds);

  // ---------- Vật liệu dùng chung ----------
  const rockMaterial = track(new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.96 }));
  const grassMaterial = track(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92 }));
  const trunkMaterial = track(new THREE.MeshStandardMaterial({ color: 0x6b4a30, roughness: 0.95, flatShading: true }));
  const canopyMaterial = track(new THREE.MeshStandardMaterial({ roughness: 0.9, flatShading: true }));
  const stoneMaterial = track(new THREE.MeshStandardMaterial({ color: 0x9b958c, roughness: 0.85, flatShading: true }));
  const darkStoneMaterial = track(new THREE.MeshStandardMaterial({ color: 0x6e6a63, roughness: 0.9, flatShading: true }));
  const redWoodMaterial = track(new THREE.MeshStandardMaterial({ color: 0x8e3b2f, roughness: 0.75 }));
  const roofMaterial = track(new THREE.MeshStandardMaterial({ color: 0x3d4a55, roughness: 0.8, flatShading: true }));
  const lanternMaterial = track(new THREE.MeshStandardMaterial({
    color: 0xffc978, emissive: 0xff9a3c, emissiveIntensity: 2.2, roughness: 0.4,
  }));

  // Gom transform cây/đá/cỏ để instancing một lần.
  const trunkXforms: { pos: THREE.Vector3; tilt: number; dir: number; scale: number }[] = [];
  const canopyXforms: { pos: THREE.Vector3; scale: THREE.Vector3; color: THREE.Color }[] = [];
  const rockXforms: { pos: THREE.Vector3; scale: number; rot: number }[] = [];
  const grassXforms: { pos: THREE.Vector3; scale: number; color: THREE.Color }[] = [];
  const flowerXforms: { pos: THREE.Vector3; color: THREE.Color }[] = [];
  const canopyGreens = [0x2f6b45, 0x3a7d4e, 0x2a5d3e, 0x478a54, 0x35704a].map((c) => new THREE.Color(c));

  const addPine = (x: number, y: number, z: number, scale: number) => {
    const dir = rand() * Math.PI * 2;
    const tilt = 0.10 + rand() * 0.20;
    trunkXforms.push({ pos: new THREE.Vector3(x, y, z), tilt, dir, scale });
    const topX = x + Math.sin(dir) * tilt * 2.6 * scale;
    const topZ = z + Math.cos(dir) * tilt * 2.6 * scale;
    const layers = 3 + Math.floor(rand() * 2);
    for (let i = 0; i < layers; i += 1) {
      const t = i / layers;
      const spread = (1.35 - t * 0.72) * scale;
      canopyXforms.push({
        pos: new THREE.Vector3(
          topX + (rand() - 0.5) * 0.7 * scale,
          y + (2.1 + i * 0.85) * scale,
          topZ + (rand() - 0.5) * 0.7 * scale,
        ),
        scale: new THREE.Vector3(spread, spread * 0.58, spread * (0.82 + rand() * 0.35)),
        color: canopyGreens[Math.floor(rand() * canopyGreens.length)]!,
      });
    }
  };

  // ---------- Đảo phụ ----------
  const islandSpots: [number, number, number, number][] = [
    [-90, 26, -110, 9], [110, 34, -60, 11], [-130, 20, 60, 10],
    [90, 24, 130, 12], [0, 40, 190, 9], [-60, 44, -190, 8], [170, 30, -150, 10],
    [-180, 36, -40, 13], [150, 22, 60, 9], [-40, 30, 260, 11],
  ];
  islandSpots.forEach(([x, y, z, r], idx) => {
    const rock = new THREE.Mesh(track(makeIslandRock(r, r * 1.9, 500 + idx * 91)), rockMaterial);
    rock.position.set(x, y + r * 0.55 - r * 0.95, z);
    scene.add(rock);
    const top = new THREE.Mesh(
      track(new THREE.CylinderGeometry(r * 0.98, r * 0.9, 1.1, 40)),
      track(new THREE.MeshStandardMaterial({ color: 0x63955f, roughness: 0.92, flatShading: true })),
    );
    top.position.set(x, y + r * 0.55, z);
    scene.add(top);
    const trees = 4 + Math.floor(rand() * 4);
    for (let i = 0; i < trees; i += 1) {
      const a = rand() * Math.PI * 2;
      const d = rand() * r * 0.62;
      addPine(x + Math.cos(a) * d, y + r * 0.55 + 0.5, z + Math.sin(a) * d, 0.8 + rand() * 0.7);
    }
    if (idx % 3 === 0) {
      // Chòi nhỏ mái cong trên vài đảo phụ.
      const hut = new THREE.Group();
      const walls = new THREE.Mesh(track(new THREE.BoxGeometry(2.4, 1.7, 2.2)),
        track(new THREE.MeshStandardMaterial({ color: 0xe8dcc4, roughness: 0.9 })));
      walls.position.y = 0.85;
      hut.add(walls);
      const roof = new THREE.Mesh(track(new THREE.ConeGeometry(2.3, 1.1, 4)), roofMaterial);
      roof.rotation.y = Math.PI / 4;
      roof.scale.set(1, 1, 0.9);
      roof.position.y = 2.25;
      hut.add(roof);
      hut.position.set(x + r * 0.25, y + r * 0.55 + 0.55, z - r * 0.2);
      hut.rotation.y = rand() * Math.PI;
      scene.add(hut);
    }
  });

  // ---------- Đảo chính Thanh Khê ----------
  const island = new THREE.Group();
  const rockMain = new THREE.Mesh(track(makeIslandRock(ISLAND.radius * 1.02, 30, 777)), rockMaterial);
  rockMain.position.set(ISLAND.centerX, ISLAND.surfaceY - 15.2, ISLAND.centerZ);
  island.add(rockMain);
  const surface = new THREE.Mesh(track(makeIslandTop(ISLAND.radius)), grassMaterial);
  surface.position.set(ISLAND.centerX, ISLAND.surfaceY, ISLAND.centerZ);
  surface.receiveShadow = true;
  island.add(surface);
  // Vành đá mép đảo.
  const rim = new THREE.Mesh(track(new THREE.TorusGeometry(ISLAND.radius - 0.3, 0.34, 7, 64)), stoneMaterial);
  rim.rotation.x = Math.PI / 2;
  rim.position.set(ISLAND.centerX, ISLAND.surfaceY - 0.55, ISLAND.centerZ);
  island.add(rim);

  // Bãi đáp: đĩa đá khắc vòng + vòng sáng xoay chậm + cột sáng mờ.
  const padCanvas = document.createElement("canvas");
  padCanvas.width = 512;
  padCanvas.height = 512;
  {
    const ctx = padCanvas.getContext("2d")!;
    ctx.fillStyle = "#8f8a80";
    ctx.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 900; i += 1) {
      ctx.fillStyle = `rgba(${90 + rand() * 60},${85 + rand() * 55},${75 + rand() * 45},0.35)`;
      ctx.beginPath();
      ctx.arc(rand() * 512, rand() * 512, 2 + rand() * 7, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.strokeStyle = "rgba(45,212,191,0.85)";
    ctx.lineWidth = 5;
    for (const r of [228, 196, 120]) {
      ctx.beginPath();
      ctx.arc(256, 256, r, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.strokeStyle = "rgba(45,212,191,0.55)";
    ctx.lineWidth = 4;
    for (let i = 0; i < 24; i += 1) {
      const a = (i / 24) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(256 + Math.cos(a) * 196, 256 + Math.sin(a) * 196);
      ctx.lineTo(256 + Math.cos(a) * 228, 256 + Math.sin(a) * 228);
      ctx.stroke();
    }
    ctx.fillStyle = "rgba(45,212,191,0.9)";
    ctx.beginPath();
    ctx.arc(256, 256, 26, 0, Math.PI * 2);
    ctx.fill();
  }
  const padTexture = track(new THREE.CanvasTexture(padCanvas));
  padTexture.colorSpace = THREE.SRGBColorSpace;
  padTexture.anisotropy = 8;
  const pad = new THREE.Mesh(
    track(new THREE.CylinderGeometry(4.4, 4.7, 0.32, 48)),
    track(new THREE.MeshStandardMaterial({ map: padTexture, roughness: 0.65 })),
  );
  pad.position.set(ISLAND.padX, ISLAND.surfaceY + 0.14, ISLAND.padZ);
  pad.receiveShadow = true;
  island.add(pad);
  const padRing = new THREE.Mesh(
    track(new THREE.TorusGeometry(3.7, 0.07, 8, 64)),
    track(new THREE.MeshStandardMaterial({ color: 0x5eead4, emissive: 0x14b8a6, emissiveIntensity: 2.0 })),
  );
  padRing.rotation.x = Math.PI / 2;
  padRing.position.set(ISLAND.padX, ISLAND.surfaceY + 0.36, ISLAND.padZ);
  island.add(padRing);
  const beacon = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.7, 2.0, 30, 20, 1, true)),
    track(new THREE.MeshBasicMaterial({
      color: 0x7ff0dd, transparent: true, opacity: 0.035, depthWrite: false,
      side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    })),
  );
  beacon.position.set(ISLAND.padX, ISLAND.surfaceY + 15, ISLAND.padZ);
  island.add(beacon);

  // Cổng sơn môn đá + mái ngói + đèn lồng treo.
  const gate = new THREE.Group();
  for (const dx of [-3.2, 3.2]) {
    const pillar = new THREE.Mesh(track(new THREE.CylinderGeometry(0.42, 0.58, 6.4, 10)), stoneMaterial);
    pillar.position.set(dx, 3.2, 0);
    pillar.castShadow = true;
    gate.add(pillar);
    const base = new THREE.Mesh(track(new THREE.BoxGeometry(1.5, 0.7, 1.5)), darkStoneMaterial);
    base.position.set(dx, 0.35, 0);
    gate.add(base);
    const capital = new THREE.Mesh(track(new THREE.BoxGeometry(1.3, 0.4, 1.3)), darkStoneMaterial);
    capital.position.set(dx, 6.55, 0);
    gate.add(capital);
  }
  const lintel = new THREE.Mesh(track(new THREE.BoxGeometry(9.2, 0.55, 0.9)), redWoodMaterial);
  lintel.position.y = 6.1;
  lintel.castShadow = true;
  gate.add(lintel);
  const lintel2 = new THREE.Mesh(track(new THREE.BoxGeometry(7.2, 0.42, 0.75)), redWoodMaterial);
  lintel2.position.y = 4.85;
  gate.add(lintel2);
  const gateRoof = new THREE.Mesh(track(new THREE.ConeGeometry(5.6, 1.5, 4)), roofMaterial);
  gateRoof.rotation.y = Math.PI / 4;
  gateRoof.scale.set(1.25, 1, 0.32);
  gateRoof.position.y = 7.55;
  gateRoof.castShadow = true;
  gate.add(gateRoof);
  const plaque = makeLabel(ISLAND.name, 7.5, "#fbbf24");
  plaque.position.y = 5.5;
  gate.add(plaque);
  disposables.push(plaque.disposeLabel ? { dispose: plaque.disposeLabel } : plaque);
  for (const dx of [-3.2, 3.2]) {
    const lantern = new THREE.Mesh(track(new THREE.SphereGeometry(0.34, 14, 12)), lanternMaterial);
    lantern.scale.y = 1.2;
    lantern.position.set(dx, 4.15, 0.55);
    gate.add(lantern);
    const cap = new THREE.Mesh(track(new THREE.CylinderGeometry(0.2, 0.2, 0.12, 8)), roofMaterial);
    cap.position.set(dx, 4.6, 0.55);
    gate.add(cap);
  }
  const gateLight = new THREE.PointLight(0xffb066, 18, 16, 1.8);
  gateLight.position.set(0, 4.2, 1.2);
  gate.add(gateLight);
  gate.position.set(ISLAND.centerX, ISLAND.surfaceY, ISLAND.centerZ - 10);
  island.add(gate);

  // Đèn lồng dọc đường đá bãi đáp → cổng.
  for (let i = 0; i < 4; i += 1) {
    const t = 0.18 + i * 0.22;
    const x = ISLAND.padX + (ISLAND.centerX - ISLAND.padX) * t + (i % 2 === 0 ? -2.3 : 2.3);
    const z = ISLAND.padZ + (ISLAND.centerZ - 10 - ISLAND.padZ) * t;
    const post = new THREE.Mesh(track(new THREE.CylinderGeometry(0.07, 0.1, 1.9, 7)), trunkMaterial);
    post.position.set(x, ISLAND.surfaceY + 0.95, z);
    post.castShadow = true;
    island.add(post);
    const lamp = new THREE.Mesh(track(new THREE.BoxGeometry(0.42, 0.52, 0.42)), lanternMaterial);
    lamp.position.set(x, ISLAND.surfaceY + 2.05, z);
    island.add(lamp);
    const lampRoof = new THREE.Mesh(track(new THREE.ConeGeometry(0.45, 0.3, 4)), roofMaterial);
    lampRoof.rotation.y = Math.PI / 4;
    lampRoof.position.set(x, ISLAND.surfaceY + 2.45, z);
    island.add(lampRoof);
  }

  // Thác nước nhỏ đổ khỏi mép đảo phía đông + sương chân thác.
  const fallCanvas = document.createElement("canvas");
  fallCanvas.width = 128;
  fallCanvas.height = 256;
  {
    const ctx = fallCanvas.getContext("2d")!;
    ctx.clearRect(0, 0, 128, 256);
    for (let i = 0; i < 46; i += 1) {
      const x = 8 + rand() * 112;
      const grad = ctx.createLinearGradient(x, 0, x, 256);
      grad.addColorStop(0, "rgba(220,245,255,0.0)");
      grad.addColorStop(0.25, `rgba(210,240,255,${0.35 + rand() * 0.4})`);
      grad.addColorStop(1, "rgba(230,250,255,0.05)");
      ctx.strokeStyle = grad;
      ctx.lineWidth = 1.5 + rand() * 3;
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x + (rand() - 0.5) * 8, 256);
      ctx.stroke();
    }
  }
  const fallTexture = track(new THREE.CanvasTexture(fallCanvas));
  fallTexture.wrapS = fallTexture.wrapT = THREE.RepeatWrapping;
  const waterfall = new THREE.Mesh(
    track(new THREE.PlaneGeometry(3.4, 24, 1, 12)),
    track(new THREE.MeshBasicMaterial({
      map: fallTexture, transparent: true, opacity: 0.55, depthWrite: false, side: THREE.DoubleSide,
    })),
  );
  waterfall.position.set(ISLAND.centerX + ISLAND.radius - 1.2, ISLAND.surfaceY - 11.5, ISLAND.centerZ + 5);
  waterfall.rotation.y = Math.PI / 2.4;
  island.add(waterfall);
  const fallMist = new THREE.Sprite(track(new THREE.SpriteMaterial({
    map: glowTexture, color: 0xeaf7ff, transparent: true, opacity: 0.5, depthWrite: false,
  })));
  fallMist.scale.set(9, 5, 1);
  fallMist.position.set(ISLAND.centerX + ISLAND.radius + 0.5, ISLAND.surfaceY - 22, ISLAND.centerZ + 5);
  island.add(fallMist);
  const stream = new THREE.Mesh(
    track(new THREE.CircleGeometry(2.6, 28)),
    track(new THREE.MeshStandardMaterial({ color: 0x5fb6c9, roughness: 0.15, metalness: 0.1, transparent: true, opacity: 0.9 })),
  );
  stream.rotation.x = -Math.PI / 2;
  stream.scale.set(1.5, 0.8, 1);
  stream.position.set(ISLAND.centerX + 13.5, ISLAND.surfaceY + 0.06, ISLAND.centerZ + 5);
  island.add(stream);

  // Cây tùng + đá + cỏ + hoa trên đảo chính (tránh bãi đáp/đường/NPC).
  const treeSpots: [number, number, number][] = [
    [-12, -6, 1.25], [-15, 4, 1.05], [-8, 10, 0.95], [11, 9, 1.15], [14, -3, 1.0],
    [8, -13, 0.9], [-6, -14, 1.1], [-16, -9, 0.85], [16, 6, 0.9], [-3, 14, 1.0],
    [13, -11, 0.8], [-13, 11, 0.8],
  ];
  for (const [dx, dz, s] of treeSpots) addPine(ISLAND.centerX + dx, ISLAND.surfaceY, ISLAND.centerZ + dz, s);
  for (const [dx, dz, r] of [[-10, 2, 1.2], [12, 4, 0.9], [-4, -12, 1.0], [9, 13, 0.7], [-15, -2, 0.8]] as [number, number, number][]) {
    rockXforms.push({ pos: new THREE.Vector3(ISLAND.centerX + dx, ISLAND.surfaceY + r * 0.35, ISLAND.centerZ + dz), scale: r, rot: rand() * Math.PI });
  }
  for (let i = 0; i < 280; i += 1) {
    const a = rand() * Math.PI * 2;
    const d = Math.sqrt(rand()) * (ISLAND.radius - 2.2);
    const x = ISLAND.centerX + Math.cos(a) * d;
    const z = ISLAND.centerZ + Math.sin(a) * d;
    if (Math.hypot(x - ISLAND.padX, z - ISLAND.padZ) < 5) continue;
    grassXforms.push({
      pos: new THREE.Vector3(x, ISLAND.surfaceY + 0.16, z),
      scale: 0.45 + rand() * 0.55,
      color: new THREE.Color().setHSL(0.32 + rand() * 0.06, 0.5, 0.3 + rand() * 0.18),
    });
    if (i % 6 === 0) {
      flowerXforms.push({
        pos: new THREE.Vector3(x, ISLAND.surfaceY + 0.34, z),
        color: new THREE.Color([0xf9a8d4, 0xfde68a, 0xffffff, 0xc4b5fd][Math.floor(rand() * 4)]!),
      });
    }
  }

  // Dựng instanced: thân tùng cong (nghiêng), tán, đá, cỏ, hoa.
  const dummy = new THREE.Object3D();
  const trunks = new THREE.InstancedMesh(
    track(new THREE.CylinderGeometry(0.13, 0.3, 2.9, 7)), trunkMaterial, trunkXforms.length,
  );
  trunkXforms.forEach((t, i) => {
    dummy.position.copy(t.pos).y += 1.45 * t.scale;
    dummy.rotation.set(Math.cos(t.dir) * t.tilt, 0, Math.sin(t.dir) * t.tilt);
    dummy.scale.setScalar(t.scale);
    dummy.updateMatrix();
    trunks.setMatrixAt(i, dummy.matrix);
  });
  trunks.castShadow = true;
  scene.add(trunks);
  const canopies = new THREE.InstancedMesh(
    track(new THREE.IcosahedronGeometry(1, 1)), canopyMaterial, canopyXforms.length,
  );
  canopyXforms.forEach((c, i) => {
    dummy.position.copy(c.pos);
    dummy.rotation.set(0, rand() * Math.PI, 0);
    dummy.scale.copy(c.scale);
    dummy.updateMatrix();
    canopies.setMatrixAt(i, dummy.matrix);
    canopies.setColorAt(i, c.color);
  });
  canopies.castShadow = true;
  scene.add(canopies);
  const rocks = new THREE.InstancedMesh(
    track(new THREE.DodecahedronGeometry(1, 0)),
    track(new THREE.MeshStandardMaterial({ color: 0x8d8578, roughness: 0.95, flatShading: true })),
    rockXforms.length,
  );
  rockXforms.forEach((r, i) => {
    dummy.position.copy(r.pos);
    dummy.rotation.set(r.rot, r.rot * 2, 0);
    dummy.scale.set(r.scale, r.scale * 0.75, r.scale);
    dummy.updateMatrix();
    rocks.setMatrixAt(i, dummy.matrix);
  });
  rocks.castShadow = true;
  rocks.receiveShadow = true;
  scene.add(rocks);
  const grass = new THREE.InstancedMesh(
    track(new THREE.ConeGeometry(0.16, 0.42, 5)),
    track(new THREE.MeshStandardMaterial({ roughness: 0.9, flatShading: true })),
    grassXforms.length,
  );
  grassXforms.forEach((g, i) => {
    dummy.position.copy(g.pos);
    dummy.rotation.set((rand() - 0.5) * 0.4, rand() * Math.PI, (rand() - 0.5) * 0.4);
    dummy.scale.setScalar(g.scale);
    dummy.updateMatrix();
    grass.setMatrixAt(i, dummy.matrix);
    grass.setColorAt(i, g.color);
  });
  scene.add(grass);
  const flowers = new THREE.InstancedMesh(
    track(new THREE.SphereGeometry(0.09, 8, 6)),
    track(new THREE.MeshStandardMaterial({ roughness: 0.6, emissiveIntensity: 0.25 })),
    flowerXforms.length,
  );
  flowerXforms.forEach((f, i) => {
    dummy.position.copy(f.pos);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.setScalar(1);
    dummy.updateMatrix();
    flowers.setMatrixAt(i, dummy.matrix);
    flowers.setColorAt(i, f.color);
  });
  scene.add(flowers);

  // Biển tên đảo (mờ khi camera gần, TASK-009).
  const sign = makeLabel(ISLAND.name, 12, "#fbbf24");
  sign.position.set(ISLAND.centerX, ISLAND.surfaceY + 11.5, ISLAND.centerZ - 10);
  island.add(sign);
  disposables.push({ dispose: sign.disposeLabel });

  // NPC Trưởng thôn: áo dài lathe + đai + râu trắng + gậy hồ lô.
  const npc = new THREE.Group();
  const npcProfile = [
    new THREE.Vector2(0.02, 0), new THREE.Vector2(0.52, 0.02), new THREE.Vector2(0.44, 0.5),
    new THREE.Vector2(0.30, 1.05), new THREE.Vector2(0.34, 1.35), new THREE.Vector2(0.20, 1.62),
    new THREE.Vector2(0.02, 1.7),
  ];
  const npcRobe = new THREE.Mesh(
    track(new THREE.LatheGeometry(npcProfile, 18)),
    track(new THREE.MeshStandardMaterial({ color: 0x7d5f36, roughness: 0.85 })),
  );
  npcRobe.castShadow = true;
  npc.add(npcRobe);
  const npcSash = new THREE.Mesh(
    track(new THREE.TorusGeometry(0.31, 0.07, 8, 20)),
    track(new THREE.MeshStandardMaterial({ color: 0x4a3520, roughness: 0.8 })),
  );
  npcSash.rotation.x = Math.PI / 2;
  npcSash.position.y = 1.08;
  npc.add(npcSash);
  const skinMaterial = track(new THREE.MeshStandardMaterial({ color: 0xf0c39c, roughness: 0.65 }));
  const npcHead = new THREE.Mesh(track(new THREE.SphereGeometry(0.26, 20, 16)), skinMaterial);
  npcHead.position.y = 1.92;
  npcHead.castShadow = true;
  npc.add(npcHead);
  const whiteHair = track(new THREE.MeshStandardMaterial({ color: 0xe8e6df, roughness: 0.95 }));
  const npcBeard = new THREE.Mesh(track(new THREE.ConeGeometry(0.17, 0.62, 10)), whiteHair);
  npcBeard.rotation.x = Math.PI;
  npcBeard.position.set(0, 1.55, -0.14);
  npc.add(npcBeard);
  const npcBun = new THREE.Mesh(track(new THREE.SphereGeometry(0.13, 12, 10)), whiteHair);
  npcBun.position.set(0, 2.18, 0.06);
  npc.add(npcBun);
  const npcPin = new THREE.Mesh(track(new THREE.CylinderGeometry(0.02, 0.02, 0.42, 6)),
    track(new THREE.MeshStandardMaterial({ color: 0xb08a3e, roughness: 0.4, metalness: 0.6 })));
  npcPin.rotation.z = Math.PI / 2;
  npcPin.position.set(0, 2.18, 0.06);
  npc.add(npcPin);
  for (const dx of [-0.36, 0.36]) {
    const sleeve = new THREE.Mesh(track(new THREE.ConeGeometry(0.17, 0.78, 10)),
      track(new THREE.MeshStandardMaterial({ color: 0x8a6a3e, roughness: 0.85 })));
    sleeve.position.set(dx, 1.18, -0.05);
    sleeve.rotation.z = dx < 0 ? 0.5 : -0.5;
    npc.add(sleeve);
  }
  const staff = new THREE.Mesh(track(new THREE.CylinderGeometry(0.035, 0.045, 2.2, 7)), trunkMaterial);
  staff.position.set(0.58, 1.1, -0.1);
  staff.rotation.z = 0.08;
  npc.add(staff);
  const gourd = new THREE.Mesh(track(new THREE.SphereGeometry(0.16, 12, 10)),
    track(new THREE.MeshStandardMaterial({ color: 0xc98f3d, roughness: 0.6 })));
  gourd.scale.y = 1.25;
  gourd.position.set(0.66, 1.95, -0.1);
  npc.add(gourd);
  const npcLabel = makeLabel(ISLAND.npcName, 5.2, "#fbbf24");
  npcLabel.position.y = 2.85;
  npc.add(npcLabel);
  disposables.push({ dispose: npcLabel.disposeLabel });
  npc.position.set(ISLAND.npcX, ISLAND.surfaceY, ISLAND.npcZ);
  npc.rotation.y = Math.PI * 0.85;
  island.add(npc);
  scene.add(island);

  // Thanh Linh Thảo phát sáng + hào quang (TASK-013).
  const herbGroups = new Map<string, THREE.Group>();
  const herbGlowMaterials: THREE.MeshStandardMaterial[] = [];
  for (const spot of HERB_SPOTS) {
    const herb = new THREE.Group();
    const stem = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.04, 0.07, 0.95, 6)),
      track(new THREE.MeshStandardMaterial({ color: 0x2e7d5b, roughness: 0.8 })),
    );
    stem.position.y = 0.47;
    herb.add(stem);
    const glowMaterial = track(new THREE.MeshStandardMaterial({
      color: 0x6ff2dc, emissive: 0x14b8a6, emissiveIntensity: 1.8, roughness: 0.35,
    }));
    herbGlowMaterials.push(glowMaterial);
    for (let i = 0; i < 6; i += 1) {
      const leaf = new THREE.Mesh(track(new THREE.SphereGeometry(0.2, 10, 8)), glowMaterial);
      const angle = (i / 6) * Math.PI * 2;
      leaf.position.set(Math.cos(angle) * 0.3, 1.0 + (i % 2) * 0.2, Math.sin(angle) * 0.3);
      leaf.scale.set(0.8, 1.7, 0.8);
      leaf.rotation.z = Math.cos(angle) * 0.5;
      leaf.rotation.x = -Math.sin(angle) * 0.5;
      herb.add(leaf);
    }
    const halo = new THREE.Sprite(track(new THREE.SpriteMaterial({
      map: glowTexture, color: 0x5eead4, transparent: true, opacity: 0.55,
      depthWrite: false, blending: THREE.AdditiveBlending,
    })));
    halo.scale.set(2.6, 2.6, 1);
    halo.position.y = 1.1;
    herb.add(halo);
    const herbRing = new THREE.Mesh(
      track(new THREE.TorusGeometry(0.85, 0.045, 8, 40)),
      track(new THREE.MeshStandardMaterial({ color: 0x2dd4bf, emissive: 0x14b8a6, emissiveIntensity: 1.6 })),
    );
    herbRing.rotation.x = Math.PI / 2;
    herbRing.position.y = 0.08;
    herb.add(herbRing);
    const herbLabel = makeLabel("Thanh Linh Thảo", 3.6);
    herbLabel.position.y = 2.2;
    herb.add(herbLabel);
    disposables.push({ dispose: herbLabel.disposeLabel });
    herb.position.set(spot.x, ISLAND.surfaceY, spot.z);
    island.add(herb);
    herbGroups.set(spot.id, herb);
  }

  // Vòng tọa thiền: đĩa đá + vòng vàng + hạt sáng bay quanh.
  const meditationDisc = new THREE.Mesh(
    track(new THREE.CylinderGeometry(1.75, 1.95, 0.2, 36)),
    track(new THREE.MeshStandardMaterial({ color: 0xb9b2a4, roughness: 0.7, flatShading: true })),
  );
  meditationDisc.position.set(MEDITATION_SPOT.x, ISLAND.surfaceY + 0.1, MEDITATION_SPOT.z);
  meditationDisc.receiveShadow = true;
  island.add(meditationDisc);
  const meditationRingMaterial = track(new THREE.MeshStandardMaterial({
    color: 0xf2c14e, emissive: 0xd97706, emissiveIntensity: 1.4,
  }));
  const meditationRing = new THREE.Mesh(track(new THREE.TorusGeometry(1.55, 0.06, 8, 56)), meditationRingMaterial);
  meditationRing.rotation.x = Math.PI / 2;
  meditationRing.position.set(MEDITATION_SPOT.x, ISLAND.surfaceY + 0.24, MEDITATION_SPOT.z);
  island.add(meditationRing);
  const meditationRunes = new THREE.Group();
  for (let i = 0; i < 8; i += 1) {
    const rune = new THREE.Mesh(track(new THREE.OctahedronGeometry(0.09)), meditationRingMaterial);
    const a = (i / 8) * Math.PI * 2;
    rune.position.set(Math.cos(a) * 1.55, 0, Math.sin(a) * 1.55);
    meditationRunes.add(rune);
  }
  meditationRunes.position.set(MEDITATION_SPOT.x, ISLAND.surfaceY + 0.55, MEDITATION_SPOT.z);
  island.add(meditationRunes);
  const meditationLabel = makeLabel("Tọa thiền", 3.4, "#fbbf24");
  meditationLabel.position.set(MEDITATION_SPOT.x, ISLAND.surfaceY + 2.5, MEDITATION_SPOT.z);
  island.add(meditationLabel);
  disposables.push({ dispose: meditationLabel.disposeLabel });

  // Hạt linh khí vàng bay quanh người chơi.
  const dustPositions = new Float32Array(DUST_COUNT * 3);
  for (let i = 0; i < DUST_COUNT * 3; i += 1) dustPositions[i] = (rand() - 0.5) * DUST_BOX;
  const dustGeometry = track(new THREE.BufferGeometry());
  dustGeometry.setAttribute("position", new THREE.BufferAttribute(dustPositions, 3));
  const dustMaterial = track(new THREE.PointsMaterial({
    map: glowTexture, color: 0xffe2a8, size: 0.5, transparent: true, opacity: 0.55,
    depthWrite: false, blending: THREE.AdditiveBlending, sizeAttenuation: true,
  }));
  const dust = new THREE.Points(dustGeometry, dustMaterial);
  dust.frustumCulled = false;
  scene.add(dust);

  let elapsed = 0;
  const update = (playerPos: THREE.Vector3, velocity: THREE.Vector3, dt: number) => {
    elapsed += dt;
    cloudMaterial.uniforms.uTime!.value = elapsed;
    for (let i = 0; i < cloudCount; i += 1) {
      cloudOffsets[i * 3] = playerPos.x + wrap(cloudBase[i * 3]! - playerPos.x, CLOUD_TILE);
      cloudOffsets[i * 3 + 1] = cloudBase[i * 3 + 1]!;
      cloudOffsets[i * 3 + 2] = playerPos.z + wrap(cloudBase[i * 3 + 2]! - playerPos.z, CLOUD_TILE);
    }
    offsetAttr.needsUpdate = true;

    for (let i = 0; i < DUST_COUNT; i += 1) {
      dustPositions[i * 3] = wrap(dustPositions[i * 3]! - velocity.x * dt + Math.sin(elapsed * 0.7 + i) * dt * 0.6, DUST_BOX);
      dustPositions[i * 3 + 1] = wrap(dustPositions[i * 3 + 1]! - velocity.y * dt + dt * 0.55, DUST_BOX);
      dustPositions[i * 3 + 2] = wrap(dustPositions[i * 3 + 2]! - velocity.z * dt, DUST_BOX);
    }
    dust.position.copy(playerPos);
    dustGeometry.attributes.position!.needsUpdate = true;
    dustMaterial.opacity = 0.35 + Math.min(0.45, velocity.length() / 70);

    beacon.rotation.y += dt * 0.5;
    padRing.rotation.z += dt * 0.25;
    fallTexture.offset.y -= dt * 0.55;
    fallMist.material.opacity = 0.42 + Math.sin(elapsed * 1.6) * 0.1;
    const signDist = playerPos.distanceTo(sign.position);
    const signMaterial = sign.material as THREE.SpriteMaterial;
    signMaterial.opacity = signOpacity(signDist);
    sign.visible = signMaterial.opacity > 0.02;
    npc.position.y = ISLAND.surfaceY + Math.sin(elapsed * 1.7) * 0.035;
    npc.rotation.y = Math.PI * 0.85 + Math.sin(elapsed * 0.4) * 0.08;
    const pulse = 1.6 + Math.sin(elapsed * 2.6) * 0.5;
    for (const material of herbGlowMaterials) material.emissiveIntensity = pulse;
    meditationRingMaterial.emissiveIntensity = 1.25 + Math.sin(elapsed * 1.9) * 0.4;
    meditationRing.rotation.z += dt * 0.35;
    meditationRunes.rotation.y += dt * 0.7;
    meditationRunes.position.y = ISLAND.surfaceY + 0.55 + Math.sin(elapsed * 1.4) * 0.14;
    lanternMaterial.emissiveIntensity = 2.1 + Math.sin(elapsed * 7.3) * 0.25;
  };

  const setHerbVisibility = (harvestedHerbs: string[], questState: QuestState) => {
    for (const [id, group] of herbGroups) {
      group.visible = questState !== "done" && !harvestedHerbs.includes(id);
    }
  };

  return {
    targetIsland: new THREE.Vector3(ISLAND.padX, ISLAND.surfaceY, ISLAND.padZ),
    targetName: ISLAND.name,
    update,
    setHerbVisibility,
    dispose: () => {
      scene.remove(sky, clouds, dust, sunGlow, trunks, canopies, rocks, grass, flowers, island);
      disposables.forEach((item) => item.dispose());
    },
  };
}
