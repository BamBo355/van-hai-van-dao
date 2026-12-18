import * as THREE from "three";

/**
 * Nhân vật placeholder đứng trên kiếm, dựng bằng primitive — không asset ngoài.
 * Hướng mặt mặc định -Z; vòng lặp xoay group theo góc lái.
 */
export interface PlayerRig {
  group: THREE.Group;
  scarf: THREE.Mesh;
  trail: THREE.Points;
  trailPositions: Float32Array;
  /** Đi bộ: kiếm thu nhỏ đeo sau lưng; bay: kiếm dưới chân. */
  setWalking: (walking: boolean) => void;
  dispose: () => void;
}

const TRAIL_POINTS = 90;

export interface PlayerColors {
  robe: number;
  scarf: number;
}

export function createPlayer(scene: THREE.Scene, colors: PlayerColors = { robe: 0x3e6b8f, scarf: 0xc94f4f }): PlayerRig {
  const group = new THREE.Group();
  group.rotation.order = "YXZ";
  const disposables: { dispose: () => void }[] = [];
  const track = <T extends { dispose: () => void }>(item: T): T => {
    disposables.push(item);
    return item;
  };

  // Kiếm: lưỡi dài phát sáng nhẹ + chuôi, nhân vật đứng trên lưỡi.
  const sword = new THREE.Group();
  group.add(sword);
  const blade = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.16, 0.05, 3.4)),
    track(new THREE.MeshStandardMaterial({ color: 0xd7e6ee, emissive: 0x3d7ea6, emissiveIntensity: 0.55, roughness: 0.35 })),
  );
  blade.position.set(0, 0, -0.4);
  sword.add(blade);
  const guard = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.5, 0.09, 0.12)),
    track(new THREE.MeshStandardMaterial({ color: 0xb08a3e, roughness: 0.5 })),
  );
  guard.position.set(0, 0.02, 1.25);
  sword.add(guard);

  // Thân áo choàng dạng nón + đầu + búi tóc.
  const robe = new THREE.Mesh(
    track(new THREE.ConeGeometry(0.55, 1.7, 10)),
    track(new THREE.MeshStandardMaterial({ color: colors.robe, roughness: 0.85 })),
  );
  robe.position.set(0, 0.9, 0.35);
  group.add(robe);
  const head = new THREE.Mesh(
    track(new THREE.SphereGeometry(0.27, 14, 12)),
    track(new THREE.MeshStandardMaterial({ color: 0xf2c9a4, roughness: 0.7 })),
  );
  head.position.set(0, 1.95, 0.35);
  group.add(head);
  const bun = new THREE.Mesh(
    track(new THREE.SphereGeometry(0.13, 10, 8)),
    track(new THREE.MeshStandardMaterial({ color: 0x2b2b33, roughness: 0.9 })),
  );
  bun.position.set(0, 2.22, 0.45);
  group.add(bun);

  // Dải khăn sau lưng, vòng lặp vẫy theo tốc độ.
  const scarf = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.34, 0.06, 1.5)),
    track(new THREE.MeshStandardMaterial({ color: colors.scarf, roughness: 0.8 })),
  );
  scarf.position.set(0, 1.7, 1.1);
  group.add(scarf);
  scene.add(group);

  // Vệt năng lượng: điểm lịch sử vị trí đuôi kiếm, mờ theo tốc độ ở vòng lặp.
  const trailPositions = new Float32Array(TRAIL_POINTS * 3);
  const trailGeometry = track(new THREE.BufferGeometry());
  trailGeometry.setAttribute("position", new THREE.BufferAttribute(trailPositions, 3));
  const trailMaterial = track(
    new THREE.PointsMaterial({ color: 0x7fd4f2, size: 0.55, transparent: true, opacity: 0.5, depthWrite: false }),
  );
  const trail = new THREE.Points(trailGeometry, trailMaterial);
  trail.frustumCulled = false;
  scene.add(trail);

  const setWalking = (walking: boolean) => {
    if (walking) {
      sword.scale.setScalar(0.45);
      sword.position.set(0.25, 1.15, 0.55);
      sword.rotation.set(-1.15, 0, 0.35);
    } else {
      sword.scale.setScalar(1);
      sword.position.set(0, 0, 0);
      sword.rotation.set(0, 0, 0);
    }
  };

  return {
    group,
    setWalking,
    scarf,
    trail,
    trailPositions,
    dispose: () => {
      scene.remove(group);
      scene.remove(trail);
      disposables.forEach((item) => item.dispose());
    },
  };
}
