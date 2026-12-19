import * as THREE from "three";
import { HERB_SPOTS, MEDITATION_SPOT, type QuestState } from "@van-hai/shared";
import { ISLAND, signOpacity } from "./islandMath";

/** Biển mây tái sử dụng quanh người chơi + đảo placeholder + hạt gió. */
export interface World {
  targetIsland: THREE.Vector3;
  targetName: string;
  update: (playerPos: THREE.Vector3, velocity: THREE.Vector3, dt: number) => void;
  /** Ẩn cây đã hái / đã xong nhiệm vụ với riêng người chơi này (TASK-013). */
  setHerbVisibility: (harvestedHerbs: string[], questState: QuestState) => void;
  dispose: () => void;
}

const CLOUD_COUNT = 220;
const CLOUD_TILE = 340;
const WIND_COUNT = 320;
const WIND_BOX = 90;

function wrap(value: number, size: number): number {
  return ((value % size) + size * 1.5) % size - size / 2;
}

export function createWorld(scene: THREE.Scene): World {
  const disposables: { dispose: () => void }[] = [];
  const track = <T extends { dispose: () => void }>(item: T): T => {
    disposables.push(item);
    return item;
  };

  scene.background = new THREE.Color(0xbfd9e8);
  scene.fog = new THREE.Fog(0xdfeef5, 50, 230);
  scene.add(new THREE.HemisphereLight(0xffffff, 0x8fb8c9, 1.1));
  const sun = new THREE.DirectionalLight(0xfff2d9, 1.6);
  sun.position.set(40, 60, 20);
  scene.add(sun);

  // Mây: vị trí gốc trong một ô, mỗi frame bọc quanh người chơi.
  const cloudBase = new Float32Array(CLOUD_COUNT * 3);
  const cloudScale = new Float32Array(CLOUD_COUNT);
  for (let i = 0; i < CLOUD_COUNT; i += 1) {
    cloudBase[i * 3] = (Math.random() - 0.5) * CLOUD_TILE;
    cloudBase[i * 3 + 1] = -6 + Math.random() * 10;
    cloudBase[i * 3 + 2] = (Math.random() - 0.5) * CLOUD_TILE;
    cloudScale[i] = 3 + Math.random() * 7;
  }
  const clouds = new THREE.InstancedMesh(
    track(new THREE.SphereGeometry(1, 12, 10)),
    track(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1 })),
    CLOUD_COUNT,
  );
  clouds.frustumCulled = false;
  scene.add(clouds);

  // Đảo lơ lửng placeholder: nón đá úp + mặt cỏ + cây nón.
  const rockMaterial = track(new THREE.MeshStandardMaterial({ color: 0x8a7f72, roughness: 0.95 }));
  const grassMaterial = track(new THREE.MeshStandardMaterial({ color: 0x7fae8e, roughness: 0.9 }));
  const treeMaterial = track(new THREE.MeshStandardMaterial({ color: 0x3f7a52, roughness: 0.9 }));
  const islandSpots: [number, number, number, number][] = [
    [-90, 26, -110, 9],
    [110, 34, -60, 11],
    [-130, 20, 60, 10],
    [90, 24, 130, 12],
    [0, 40, 190, 9],
    [-60, 44, -190, 8],
    [170, 30, -150, 10],
  ];
  for (const [x, y, z, r] of islandSpots) {
    const island = new THREE.Group();
    const rock = new THREE.Mesh(track(new THREE.ConeGeometry(r, r * 1.5, 7)), rockMaterial);
    rock.rotation.x = Math.PI;
    island.add(rock);
    const top = new THREE.Mesh(track(new THREE.CylinderGeometry(r * 0.92, r, 1.2, 7)), grassMaterial);
    top.position.y = r * 0.75;
    island.add(top);
    for (let i = 0; i < 5; i += 1) {
      const tree = new THREE.Mesh(track(new THREE.ConeGeometry(1.1, 3.4, 6)), treeMaterial);
      tree.position.set((Math.random() - 0.5) * r, r * 0.75 + 2, (Math.random() - 0.5) * r);
      island.add(tree);
    }
    island.position.set(x, y, z);
    scene.add(island);
  }


  // Đảo chính Thanh Khê: mặt phẳng đáp + bãi đáp phát sáng + cổng/cây/đá/biển tên/NPC (TASK-008).
  const island = new THREE.Group();
  const rockMain = new THREE.Mesh(track(new THREE.ConeGeometry(ISLAND.radius, 26, 9)), rockMaterial);
  rockMain.rotation.x = Math.PI;
  rockMain.position.set(ISLAND.centerX, ISLAND.surfaceY - 13, ISLAND.centerZ);
  island.add(rockMain);
  const surface = new THREE.Mesh(
    track(new THREE.CylinderGeometry(ISLAND.radius, ISLAND.radius * 0.94, 1.6, 24)),
    grassMaterial,
  );
  surface.position.set(ISLAND.centerX, ISLAND.surfaceY - 0.8, ISLAND.centerZ);
  island.add(surface);
  // Bãi đáp: đĩa đá + vòng phát sáng + cột sáng dẫn đường.
  const pad = new THREE.Mesh(
    track(new THREE.CylinderGeometry(4.2, 4.2, 0.25, 24)),
    track(new THREE.MeshStandardMaterial({ color: 0xcfd8dc, roughness: 0.6 })),
  );
  pad.position.set(ISLAND.padX, ISLAND.surfaceY + 0.12, ISLAND.padZ);
  island.add(pad);
  const padRing = new THREE.Mesh(
    track(new THREE.TorusGeometry(3.6, 0.12, 8, 40)),
    track(new THREE.MeshStandardMaterial({ color: 0x2dd4bf, emissive: 0x14b8a6, emissiveIntensity: 1.4 })),
  );
  padRing.rotation.x = Math.PI / 2;
  padRing.position.set(ISLAND.padX, ISLAND.surfaceY + 0.3, ISLAND.padZ);
  island.add(padRing);
  const beacon = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.5, 1.4, 26, 12, 1, true)),
    track(new THREE.MeshBasicMaterial({ color: 0x5eead4, transparent: true, opacity: 0.16, depthWrite: false, side: THREE.DoubleSide })),
  );
  beacon.position.set(ISLAND.padX, ISLAND.surfaceY + 13, ISLAND.padZ);
  island.add(beacon);
  // Cổng đá phía bắc đảo.
  const gateMaterial = track(new THREE.MeshStandardMaterial({ color: 0x9c4a3c, roughness: 0.8 }));
  for (const dx of [-3, 3]) {
    const pillar = new THREE.Mesh(track(new THREE.CylinderGeometry(0.45, 0.55, 6, 8)), gateMaterial);
    pillar.position.set(ISLAND.centerX + dx, ISLAND.surfaceY + 3, ISLAND.centerZ - 10);
    island.add(pillar);
  }
  const lintel = new THREE.Mesh(track(new THREE.BoxGeometry(8.4, 0.6, 0.8)), gateMaterial);
  lintel.position.set(ISLAND.centerX, ISLAND.surfaceY + 6.2, ISLAND.centerZ - 10);
  island.add(lintel);
  const lintel2 = new THREE.Mesh(track(new THREE.BoxGeometry(6.4, 0.45, 0.7)), gateMaterial);
  lintel2.position.set(ISLAND.centerX, ISLAND.surfaceY + 4.9, ISLAND.centerZ - 10);
  island.add(lintel2);
  // Cây + đá quanh đảo (tránh bãi đáp và NPC).
  const trunkMaterial = track(new THREE.MeshStandardMaterial({ color: 0x7a5a3a, roughness: 0.9 }));
  const treeSpots: [number, number][] = [[-12, -6], [-15, 4], [-8, 10], [11, 9], [14, -3], [8, -13], [-6, -14]];
  for (const [dx, dz] of treeSpots) {
    const trunk = new THREE.Mesh(track(new THREE.CylinderGeometry(0.22, 0.3, 1.6, 6)), trunkMaterial);
    trunk.position.set(ISLAND.centerX + dx, ISLAND.surfaceY + 0.8, ISLAND.centerZ + dz);
    island.add(trunk);
    const crown = new THREE.Mesh(track(new THREE.ConeGeometry(1.5, 4.2, 7)), treeMaterial);
    crown.position.set(ISLAND.centerX + dx, ISLAND.surfaceY + 3.6, ISLAND.centerZ + dz);
    island.add(crown);
  }
  for (const [dx, dz, r] of [[-10, 2, 1.1], [12, 4, 0.8], [-4, -12, 0.9]] as [number, number, number][]) {
    const stone = new THREE.Mesh(track(new THREE.DodecahedronGeometry(r)), rockMaterial);
    stone.position.set(ISLAND.centerX + dx, ISLAND.surfaceY + r * 0.6, ISLAND.centerZ + dz);
    island.add(stone);
  }
  // Biển tên + tên NPC bằng canvas texture (không asset ngoài).
  const makeLabel = (text: string, scale: number): THREE.Sprite => {
    const canvas = document.createElement("canvas");
    canvas.width = 512;
    canvas.height = 128;
    const ctx = canvas.getContext("2d")!;
    ctx.fillStyle = "rgba(255,255,255,0.88)";
    ctx.beginPath();
    ctx.roundRect(56, 24, 400, 80, 24);
    ctx.fill();
    ctx.fillStyle = "#134e4a";
    ctx.font = "bold 44px sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(text, 256, 66);
    const texture = track(new THREE.CanvasTexture(canvas));
    const sprite = new THREE.Sprite(track(new THREE.SpriteMaterial({ map: texture, transparent: true })));
    sprite.scale.set(scale, scale / 4, 1);
    return sprite;
  };
  const sign = makeLabel(ISLAND.name, 11);
  sign.position.set(ISLAND.centerX, ISLAND.surfaceY + 9, ISLAND.centerZ - 10);
  island.add(sign);
  // NPC placeholder: áo choàng nâu + đầu + búi tóc + gậy, tên trên đầu.
  const npc = new THREE.Group();
  const npcRobe = new THREE.Mesh(
    track(new THREE.ConeGeometry(0.55, 1.7, 10)),
    track(new THREE.MeshStandardMaterial({ color: 0x8a6d3b, roughness: 0.85 })),
  );
  npcRobe.position.y = 0.85;
  npc.add(npcRobe);
  const npcHead = new THREE.Mesh(
    track(new THREE.SphereGeometry(0.27, 14, 12)),
    track(new THREE.MeshStandardMaterial({ color: 0xf2c9a4, roughness: 0.7 })),
  );
  npcHead.position.y = 1.9;
  npc.add(npcHead);
  const npcBun = new THREE.Mesh(
    track(new THREE.SphereGeometry(0.13, 10, 8)),
    track(new THREE.MeshStandardMaterial({ color: 0xe5e7eb, roughness: 0.9 })),
  );
  npcBun.position.set(0, 2.16, 0.1);
  npc.add(npcBun);
  const staff = new THREE.Mesh(track(new THREE.CylinderGeometry(0.04, 0.04, 2.1, 6)), trunkMaterial);
  staff.position.set(0.55, 1.05, 0);
  npc.add(staff);
  const npcLabel = makeLabel(ISLAND.npcName, 5.5);
  npcLabel.position.y = 2.9;
  npc.add(npcLabel);
  npc.position.set(ISLAND.npcX, ISLAND.surfaceY, ISLAND.npcZ);
  npc.rotation.y = Math.PI * 0.85;
  island.add(npc);
  scene.add(island);

  // Thanh Linh Thảo phát sáng (TASK-013): thân + lá phát quang + vòng sáng chân cây.
  const herbGroups = new Map<string, THREE.Group>();
  const herbGlowMaterials: THREE.MeshStandardMaterial[] = [];
  for (const spot of HERB_SPOTS) {
    const herb = new THREE.Group();
    const stem = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.05, 0.08, 0.9, 6)),
      track(new THREE.MeshStandardMaterial({ color: 0x2e7d5b, roughness: 0.8 })),
    );
    stem.position.y = 0.45;
    herb.add(stem);
    const glowMaterial = track(
      new THREE.MeshStandardMaterial({
        color: 0x5eead4,
        emissive: 0x14b8a6,
        emissiveIntensity: 1.6,
        roughness: 0.4,
      }),
    );
    herbGlowMaterials.push(glowMaterial);
    for (let i = 0; i < 5; i += 1) {
      const leaf = new THREE.Mesh(track(new THREE.SphereGeometry(0.22, 10, 8)), glowMaterial);
      const angle = (i / 5) * Math.PI * 2;
      leaf.position.set(Math.cos(angle) * 0.28, 0.95 + (i % 2) * 0.18, Math.sin(angle) * 0.28);
      leaf.scale.set(1, 1.5, 1);
      herb.add(leaf);
    }
    const herbRing = new THREE.Mesh(
      track(new THREE.TorusGeometry(0.85, 0.05, 8, 32)),
      track(new THREE.MeshStandardMaterial({ color: 0x2dd4bf, emissive: 0x14b8a6, emissiveIntensity: 1.2 })),
    );
    herbRing.rotation.x = Math.PI / 2;
    herbRing.position.y = 0.08;
    herb.add(herbRing);
    const herbLabel = makeLabel("Thanh Linh Thảo", 3.4);
    herbLabel.position.y = 2.1;
    herb.add(herbLabel);
    herb.position.set(spot.x, ISLAND.surfaceY, spot.z);
    island.add(herb);
    herbGroups.set(spot.id, herb);
  }
  // Vòng tọa thiền cạnh Trưởng thôn: đĩa đá + vòng sáng + nhãn.
  const meditationDisc = new THREE.Mesh(
    track(new THREE.CylinderGeometry(1.7, 1.9, 0.18, 24)),
    track(new THREE.MeshStandardMaterial({ color: 0xd6e4ea, roughness: 0.6 })),
  );
  meditationDisc.position.set(MEDITATION_SPOT.x, ISLAND.surfaceY + 0.09, MEDITATION_SPOT.z);
  island.add(meditationDisc);
  const meditationRingMaterial = track(
    new THREE.MeshStandardMaterial({ color: 0xf2c14e, emissive: 0xd97706, emissiveIntensity: 1.1 }),
  );
  const meditationRing = new THREE.Mesh(track(new THREE.TorusGeometry(1.55, 0.07, 8, 40)), meditationRingMaterial);
  meditationRing.rotation.x = Math.PI / 2;
  meditationRing.position.set(MEDITATION_SPOT.x, ISLAND.surfaceY + 0.22, MEDITATION_SPOT.z);
  island.add(meditationRing);
  const meditationLabel = makeLabel("Tọa thiền", 3.2);
  meditationLabel.position.set(MEDITATION_SPOT.x, ISLAND.surfaceY + 2.4, MEDITATION_SPOT.z);
  island.add(meditationLabel);

  // Hạt gió/linh khí: trôi ngược hướng bay, bọc quanh người chơi.
  const windPositions = new Float32Array(WIND_COUNT * 3);
  for (let i = 0; i < WIND_COUNT * 3; i += 1) windPositions[i] = (Math.random() - 0.5) * WIND_BOX;
  const windGeometry = track(new THREE.BufferGeometry());
  windGeometry.setAttribute("position", new THREE.BufferAttribute(windPositions, 3));
  const wind = new THREE.Points(
    windGeometry,
    track(new THREE.PointsMaterial({ color: 0xffffff, size: 0.22, transparent: true, opacity: 0.65, depthWrite: false })),
  );
  wind.frustumCulled = false;
  scene.add(wind);

  const matrix = new THREE.Matrix4();
  const update = (playerPos: THREE.Vector3, velocity: THREE.Vector3, dt: number) => {
    for (let i = 0; i < CLOUD_COUNT; i += 1) {
      const x = playerPos.x + wrap(cloudBase[i * 3]! - playerPos.x, CLOUD_TILE);
      const z = playerPos.z + wrap(cloudBase[i * 3 + 2]! - playerPos.z, CLOUD_TILE);
      const s = cloudScale[i]!;
      matrix.makeScale(s, s * 0.32, s);
      matrix.setPosition(x, cloudBase[i * 3 + 1]!, z);
      clouds.setMatrixAt(i, matrix);
    }
    clouds.instanceMatrix.needsUpdate = true;

    for (let i = 0; i < WIND_COUNT; i += 1) {
      windPositions[i * 3] = wrap(windPositions[i * 3]! - velocity.x * dt, WIND_BOX);
      windPositions[i * 3 + 1] = wrap(windPositions[i * 3 + 1]! - velocity.y * dt, WIND_BOX);
      windPositions[i * 3 + 2] = wrap(windPositions[i * 3 + 2]! - velocity.z * dt, WIND_BOX);
    }
    wind.position.copy(playerPos);
    windGeometry.attributes.position!.needsUpdate = true;
    beacon.rotation.y += dt * 0.6;
    const signDist = playerPos.distanceTo(sign.position);
    const signMaterial = sign.material as THREE.SpriteMaterial;
    signMaterial.opacity = signOpacity(signDist);
    sign.visible = signMaterial.opacity > 0.02;
    npc.position.y = ISLAND.surfaceY + Math.sin(performance.now() / 600) * 0.05;
    const windMaterial = wind.material as THREE.PointsMaterial;
    windMaterial.opacity = Math.min(0.85, velocity.length() / 45);
    // Linh thảo + vòng tọa thiền nhịp sáng nhẹ để dễ nhận ra từ xa.
    const pulse = 1.35 + Math.sin(performance.now() / 420) * 0.45;
    for (const material of herbGlowMaterials) material.emissiveIntensity = pulse;
    meditationRingMaterial.emissiveIntensity = 0.9 + Math.sin(performance.now() / 600) * 0.35;
    meditationRing.rotation.z += dt * 0.4;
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
    dispose: () => disposables.forEach((item) => item.dispose()),
  };
}
