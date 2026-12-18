import * as THREE from "three";

/** Cảnh placeholder: bầu trời, sương và mây instanced. Gameplay thật ở task sau. */
export function createScene(canvas: HTMLCanvasElement): () => void {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0xbfd9e8);
  scene.fog = new THREE.Fog(0xdfeef5, 40, 160);

  const camera = new THREE.PerspectiveCamera(60, 1, 0.1, 400);
  camera.position.set(0, 6, 26);
  camera.lookAt(0, 2, 0);

  scene.add(new THREE.HemisphereLight(0xffffff, 0x8fb8c9, 1.1));
  const sun = new THREE.DirectionalLight(0xfff2d9, 1.6);
  sun.position.set(20, 30, 10);
  scene.add(sun);

  const cloudGeometry = new THREE.SphereGeometry(1, 12, 10);
  const cloudMaterial = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1 });
  const clouds = new THREE.InstancedMesh(cloudGeometry, cloudMaterial, 160);
  const matrix = new THREE.Matrix4();
  for (let i = 0; i < 160; i += 1) {
    const x = (Math.random() - 0.5) * 160;
    const y = -4 + Math.random() * 5;
    const z = -Math.random() * 140;
    const scale = 2.5 + Math.random() * 5;
    matrix.makeScale(scale, scale * 0.35, scale);
    matrix.setPosition(x, y, z);
    clouds.setMatrixAt(i, matrix);
  }
  scene.add(clouds);

  const island = new THREE.Mesh(
    new THREE.ConeGeometry(6, 9, 7),
    new THREE.MeshStandardMaterial({ color: 0x7fae8e, roughness: 0.9 }),
  );
  island.rotation.x = Math.PI;
  island.position.set(0, 3, -34);
  scene.add(island);

  const resize = () => {
    const { clientWidth, clientHeight } = canvas;
    renderer.setSize(clientWidth, clientHeight, false);
    camera.aspect = clientWidth / Math.max(clientHeight, 1);
    camera.updateProjectionMatrix();
  };
  resize();
  window.addEventListener("resize", resize);

  let frame = 0;
  const timer = new THREE.Timer();
  const animate = () => {
    frame = requestAnimationFrame(animate);
    timer.update();
    const t = timer.getElapsed();
    camera.position.x = Math.sin(t * 0.08) * 4;
    camera.lookAt(0, 2, -20);
    renderer.render(scene, camera);
  };
  animate();

  return () => {
    cancelAnimationFrame(frame);
    window.removeEventListener("resize", resize);
    cloudGeometry.dispose();
    cloudMaterial.dispose();
    island.geometry.dispose();
    (island.material as THREE.Material).dispose();
    renderer.dispose();
  };
}
