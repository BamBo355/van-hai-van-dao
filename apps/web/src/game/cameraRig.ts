import * as THREE from "three";
import { flightConfig } from "./flightConfig";
import { damp } from "./flightMath";

/** Camera sau lưng giảm chấn + FOV mở theo tốc độ, nghiêng nhẹ hơn thân. */
export class CameraRig {
  readonly camera: THREE.PerspectiveCamera;
  far = false;
  private readonly desired = new THREE.Vector3();
  private readonly lookTarget = new THREE.Vector3();

  constructor() {
    this.camera = new THREE.PerspectiveCamera(flightConfig.fovBase, 1, 0.1, 600);
    this.camera.position.set(0, 24, 14);
  }

  update(playerPos: THREE.Vector3, theta: number, pitch: number, bank: number, speedRatio: number, dt: number): void {
    const distance = this.far ? flightConfig.cameraFar : flightConfig.cameraNear;
    const back = new THREE.Vector3(-Math.sin(theta), 0, Math.cos(theta));
    this.desired
      .copy(playerPos)
      .addScaledVector(back, distance * Math.cos(pitch * 0.6))
      .add(new THREE.Vector3(0, flightConfig.cameraHeight - Math.sin(pitch) * distance * 0.45, 0));
    const lambda = flightConfig.cameraDamp;
    this.camera.position.set(
      damp(this.camera.position.x, this.desired.x, lambda, dt),
      damp(this.camera.position.y, this.desired.y, lambda, dt),
      damp(this.camera.position.z, this.desired.z, lambda, dt),
    );
    this.lookTarget.copy(playerPos).add(new THREE.Vector3(Math.sin(theta) * 12, 1.6 + Math.sin(pitch) * 8, -Math.cos(theta) * 12));
    this.camera.lookAt(this.lookTarget);
    this.camera.rotateZ(bank * 0.35);
    const targetFov = flightConfig.fovBase + (flightConfig.fovBoost - flightConfig.fovBase) * Math.min(1, speedRatio);
    const fov = damp(this.camera.fov, targetFov, flightConfig.fovDamp, dt);
    if (Math.abs(fov - this.camera.fov) > 0.01) {
      this.camera.fov = fov;
      this.camera.updateProjectionMatrix();
    }
  }
}
