import * as THREE from "three";

/**
 * Nhân vật tu sĩ dựng bằng code (TASK-018): áo dài lathe nhiều lớp,
 * tay áo rộng, tóc búi + đuôi tóc bay, khăn choàng hai dải, kiếm phát
 * sáng có vệt năng lượng. Hướng mặt mặc định -Z.
 */
export interface PlayerRig {
  group: THREE.Group;
  scarf: THREE.Mesh;
  trail: THREE.Points;
  trailPositions: Float32Array;
  /** Đi bộ: kiếm thu nhỏ đeo sau lưng; bay: kiếm dưới chân. */
  setWalking: (walking: boolean) => void;
  /** Nhịp sống: khăn/tóc/áo bay theo gió, thở nhẹ khi đứng. */
  animate: (elapsed: number, speedRatio: number, walking: boolean) => void;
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
  const robeMat = track(new THREE.MeshStandardMaterial({ color: colors.robe, roughness: 0.72 }));
  const robeDark = track(new THREE.MeshStandardMaterial({
    color: new THREE.Color(colors.robe).multiplyScalar(0.62), roughness: 0.8,
  }));
  const trimMat = track(new THREE.MeshStandardMaterial({ color: 0xe8d9b0, roughness: 0.55 }));
  const skinMat = track(new THREE.MeshStandardMaterial({ color: 0xf2c9a4, roughness: 0.62 }));
  const hairMat = track(new THREE.MeshStandardMaterial({ color: 0x23202b, roughness: 0.85 }));
  const scarfMat = track(new THREE.MeshStandardMaterial({ color: colors.scarf, roughness: 0.7, side: THREE.DoubleSide }));

  // ---------- Kiếm ngự hành ----------
  const sword = new THREE.Group();
  group.add(sword);
  const bladeShape = new THREE.Shape();
  bladeShape.moveTo(-0.13, 0);
  bladeShape.lineTo(0.13, 0);
  bladeShape.lineTo(0.06, -3.3);
  bladeShape.lineTo(0, -3.85);
  bladeShape.lineTo(-0.06, -3.3);
  bladeShape.closePath();
  const blade = new THREE.Mesh(
    track(new THREE.ExtrudeGeometry(bladeShape, { depth: 0.035, bevelEnabled: true, bevelThickness: 0.012, bevelSize: 0.02, bevelSegments: 1 })),
    track(new THREE.MeshStandardMaterial({
      color: 0xdcecf5, emissive: 0x4d9ec4, emissiveIntensity: 1.0, roughness: 0.22, metalness: 0.55,
    })),
  );
  blade.rotation.x = Math.PI / 2;
  blade.position.set(0, 0.02, 0.9);
  sword.add(blade);
  const fuller = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.04, 0.014, 3.1)),
    track(new THREE.MeshStandardMaterial({ color: 0x9fd8ef, emissive: 0x38b6d9, emissiveIntensity: 1.5 })),
  );
  fuller.position.set(0, 0.055, -0.55);
  sword.add(fuller);
  const guard = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.62, 0.07, 0.16)),
    track(new THREE.MeshStandardMaterial({ color: 0xb08a3e, roughness: 0.35, metalness: 0.75 })),
  );
  guard.position.set(0, 0.03, 0.97);
  sword.add(guard);
  const grip = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.055, 0.055, 0.52, 10)),
    track(new THREE.MeshStandardMaterial({ color: 0x4a2f22, roughness: 0.8 })),
  );
  grip.rotation.x = Math.PI / 2;
  grip.position.set(0, 0.03, 1.24);
  sword.add(grip);
  const pommel = new THREE.Mesh(
    track(new THREE.SphereGeometry(0.1, 12, 10)),
    track(new THREE.MeshStandardMaterial({ color: 0x5eead4, emissive: 0x14b8a6, emissiveIntensity: 1.6, roughness: 0.3 })),
  );
  pommel.position.set(0, 0.03, 1.52);
  sword.add(pommel);
  const tassel = new THREE.Mesh(track(new THREE.ConeGeometry(0.09, 0.42, 8)), scarfMat);
  tassel.rotation.x = Math.PI;
  tassel.position.set(0, -0.16, 1.52);
  sword.add(tassel);

  // ---------- Thân áo dài ----------
  const body = new THREE.Group();
  body.position.z = 0.3;
  group.add(body);
  const robeProfile = [
    new THREE.Vector2(0.02, 0.06), new THREE.Vector2(0.5, 0.08), new THREE.Vector2(0.46, 0.34),
    new THREE.Vector2(0.34, 0.78), new THREE.Vector2(0.27, 1.12), new THREE.Vector2(0.31, 1.38),
    new THREE.Vector2(0.26, 1.58), new THREE.Vector2(0.12, 1.7), new THREE.Vector2(0.02, 1.72),
  ];
  const robe = new THREE.Mesh(track(new THREE.LatheGeometry(robeProfile, 24)), robeMat);
  robe.castShadow = true;
  body.add(robe);
  // Vạt áo ngoài lệch + viền cổ chéo.
  const outerSkirt = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.34, 0.56, 0.85, 20, 1, true, -0.6, 2.4)),
    track(new THREE.MeshStandardMaterial({
      color: new THREE.Color(colors.robe).lerp(new THREE.Color(0xffffff), 0.16),
      roughness: 0.75, side: THREE.DoubleSide,
    })),
  );
  outerSkirt.position.y = 0.52;
  body.add(outerSkirt);
  const collar = new THREE.Mesh(track(new THREE.TorusGeometry(0.17, 0.045, 8, 20)), trimMat);
  collar.rotation.x = Math.PI / 2.4;
  collar.position.set(0, 1.64, -0.03);
  body.add(collar);
  const sash = new THREE.Mesh(track(new THREE.TorusGeometry(0.285, 0.065, 8, 24)), robeDark);
  sash.rotation.x = Math.PI / 2;
  sash.position.y = 1.14;
  body.add(sash);
  const sashKnot = new THREE.Mesh(track(new THREE.SphereGeometry(0.09, 10, 8)), trimMat);
  sashKnot.position.set(0.16, 1.12, -0.24);
  body.add(sashKnot);
  // Tay áo rộng + bàn tay.
  const sleeves: THREE.Mesh[] = [];
  for (const side of [-1, 1]) {
    const sleeve = new THREE.Mesh(track(new THREE.ConeGeometry(0.21, 0.95, 14, 1, true)), robeMat);
    sleeve.material = robeMat;
    sleeve.position.set(side * 0.42, 1.22, 0.02);
    sleeve.rotation.z = side * 0.62;
    sleeve.castShadow = true;
    body.add(sleeve);
    sleeves.push(sleeve);
    const hand = new THREE.Mesh(track(new THREE.SphereGeometry(0.085, 10, 8)), skinMat);
    hand.position.set(side * 0.72, 0.8, 0.0);
    body.add(hand);
  }
  // Giày vải thò dưới vạt áo.
  for (const side of [-1, 1]) {
    const shoe = new THREE.Mesh(track(new THREE.BoxGeometry(0.15, 0.09, 0.34)),
      track(new THREE.MeshStandardMaterial({ color: 0x33302e, roughness: 0.85 })));
    shoe.position.set(side * 0.17, 0.06, -0.12);
    body.add(shoe);
  }

  // ---------- Đầu + tóc ----------
  const head = new THREE.Mesh(track(new THREE.SphereGeometry(0.255, 24, 18)), skinMat);
  head.scale.set(0.92, 1.05, 0.96);
  head.position.y = 1.94;
  head.castShadow = true;
  body.add(head);
  const hairCap = new THREE.Mesh(
    track(new THREE.SphereGeometry(0.27, 24, 16, 0, Math.PI * 2, 0, Math.PI * 0.58)), hairMat,
  );
  hairCap.scale.set(0.94, 1.06, 0.98);
  hairCap.position.set(0, 1.97, 0.03);
  hairCap.rotation.x = -0.35;
  body.add(hairCap);
  const bun = new THREE.Mesh(track(new THREE.SphereGeometry(0.125, 14, 12)), hairMat);
  bun.position.set(0, 2.24, 0.1);
  body.add(bun);
  const hairPin = new THREE.Mesh(track(new THREE.CylinderGeometry(0.018, 0.018, 0.44, 6)),
    track(new THREE.MeshStandardMaterial({ color: 0xd4af5e, roughness: 0.3, metalness: 0.8 })));
  hairPin.rotation.z = Math.PI / 2;
  hairPin.position.set(0, 2.24, 0.1);
  body.add(hairPin);
  const pinGem = new THREE.Mesh(track(new THREE.SphereGeometry(0.045, 10, 8)),
    track(new THREE.MeshStandardMaterial({ color: 0x5eead4, emissive: 0x14b8a6, emissiveIntensity: 1.4 })));
  pinGem.position.set(0.24, 2.24, 0.1);
  body.add(pinGem);
  // Đuôi tóc dài bay sau lưng.
  const ponytail = new THREE.Mesh(track(new THREE.ConeGeometry(0.13, 1.05, 10)), hairMat);
  ponytail.position.set(0, 1.78, 0.34);
  ponytail.rotation.x = 0.5;
  body.add(ponytail);

  // ---------- Khăn choàng hai dải ----------
  const scarfGroup = new THREE.Group();
  scarfGroup.position.set(0, 1.66, 0.42);
  body.add(scarfGroup);
  const scarfGeo = track(new THREE.PlaneGeometry(0.19, 1.35, 1, 8));
  {
    const pos = scarfGeo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i += 1) {
      const y = pos.getY(i);
      pos.setZ(i, Math.sin((y + 0.775) * 2.8) * 0.16);
    }
    scarfGeo.computeVertexNormals();
  }
  const scarf = new THREE.Mesh(scarfGeo, scarfMat);
  scarf.rotation.x = Math.PI / 2.25;
  scarf.position.set(-0.1, 0.08, 0.72);
  scarfGroup.add(scarf);
  const scarf2 = new THREE.Mesh(scarfGeo, scarfMat);
  scarf2.rotation.x = Math.PI / 2.05;
  scarf2.rotation.z = 0.22;
  scarf2.position.set(0.14, 0.02, 0.66);
  scarf2.scale.set(0.8, 0.85, 1);
  scarfGroup.add(scarf2);
  const neckWrap = new THREE.Mesh(track(new THREE.TorusGeometry(0.19, 0.07, 8, 18)), scarfMat);
  neckWrap.rotation.x = Math.PI / 2.3;
  neckWrap.position.set(0, 1.68, 0.02);
  body.add(neckWrap);

  scene.add(group);

  // Vệt năng lượng sau đuôi kiếm.
  const trailPositions = new Float32Array(TRAIL_POINTS * 3);
  const trailGeometry = track(new THREE.BufferGeometry());
  trailGeometry.setAttribute("position", new THREE.BufferAttribute(trailPositions, 3));
  const glowCanvas = document.createElement("canvas");
  glowCanvas.width = 64;
  glowCanvas.height = 64;
  const gtx = glowCanvas.getContext("2d")!;
  const grad = gtx.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0, "rgba(255,255,255,1)");
  grad.addColorStop(0.4, "rgba(160,225,250,0.6)");
  grad.addColorStop(1, "rgba(140,220,250,0)");
  gtx.fillStyle = grad;
  gtx.fillRect(0, 0, 64, 64);
  const trailTexture = track(new THREE.CanvasTexture(glowCanvas));
  const trailMaterial = track(new THREE.PointsMaterial({
    map: trailTexture, color: 0x8fdcf7, size: 0.85, transparent: true, opacity: 0.5,
    depthWrite: false, blending: THREE.AdditiveBlending, sizeAttenuation: true,
  }));
  const trail = new THREE.Points(trailGeometry, trailMaterial);
  trail.frustumCulled = false;
  scene.add(trail);

  const setWalking = (walking: boolean) => {
    if (walking) {
      sword.scale.setScalar(0.45);
      sword.position.set(0.28, 1.2, 0.62);
      sword.rotation.set(-1.15, 0, 0.35);
    } else {
      sword.scale.setScalar(1);
      sword.position.set(0, -0.16, 0);
      sword.rotation.set(0, 0, 0);
    }
  };

  const animate = (elapsed: number, speedRatio: number, walking: boolean) => {
    const wind = walking ? 0.25 : 0.35 + speedRatio * 1.1;
    scarfGroup.rotation.x = -wind * 0.55 + Math.sin(elapsed * (5 + speedRatio * 7)) * 0.13 * wind;
    scarfGroup.rotation.z = Math.sin(elapsed * 3.7) * 0.1 * wind;
    scarf.rotation.y = Math.sin(elapsed * 6.3) * 0.22 * wind;
    scarf2.rotation.y = Math.sin(elapsed * 5.4 + 1.2) * 0.28 * wind;
    ponytail.rotation.x = 0.42 + wind * 0.55 + Math.sin(elapsed * 4.6) * 0.1 * wind;
    body.position.y = walking ? Math.sin(elapsed * 2.1) * 0.015 : Math.sin(elapsed * 2.6) * 0.045;
    body.rotation.x = walking ? 0 : speedRatio * 0.14;
    sleeves[0]!.rotation.x = Math.sin(elapsed * 3.1) * 0.08 * wind;
    sleeves[1]!.rotation.x = Math.sin(elapsed * 3.1 + 0.7) * 0.08 * wind;
    tassel.rotation.x = Math.PI + Math.sin(elapsed * 5.2) * 0.3 * wind;
  };

  return {
    group,
    setWalking,
    animate,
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
