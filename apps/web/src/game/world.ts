import * as THREE from "three";

/** Biển mây tái sử dụng quanh người chơi + đảo placeholder + hạt gió. */
export interface World {
  targetIsland: THREE.Vector3;
  targetName: string;
  update: (playerPos: THREE.Vector3, velocity: THREE.Vector3, dt: number) => void;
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
    [0, 16, -180, 13], // đảo đích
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
    const windMaterial = wind.material as THREE.PointsMaterial;
    windMaterial.opacity = Math.min(0.85, velocity.length() / 45);
  };

  return {
    targetIsland: new THREE.Vector3(0, 26, -180),
    targetName: "Thanh Khê Đảo",
    update,
    dispose: () => disposables.forEach((item) => item.dispose()),
  };
}
