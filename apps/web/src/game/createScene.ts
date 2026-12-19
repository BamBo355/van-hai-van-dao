import * as THREE from "three";
import { CameraRig } from "./cameraRig";
import { flightConfig } from "./flightConfig";
import {
  bankFromTurnRate,
  clamp,
  clampAltitude,
  clampPitch,
  damp,
  headingDegrees,
  shortestAngleDelta,
  softBoundaryStrength,
  stepSpeed,
} from "./flightMath";
import { createInput } from "./input";
import { ISLAND, canLand, canTakeOff, clampToIsland, distanceXZ, landingPosition, nearIsland, nearNpc, nearPad, shouldShowLandPrompt } from "./islandMath";
import { createPlayer } from "./player";
import { RemotePlayers, type RemotePlayerSnapshot } from "./remotePlayers";
import { PRESENCE_SEND_HZ, robeColorById, type CharacterProfile, type PresenceUpdate } from "@van-hai/shared";
import { createWorld } from "./world";

export interface FlightHudSnapshot {
  speedKmh: number;
  altitude: number;
  heading: number;
  distanceKm: number;
  boost: number;
  boundary: boolean;
  targetName: string;
  targetDistance: number;
  mode: "flying" | "walking" | "landing";
  prompt: string | null;
  dialog: boolean;
  location: string;
}

const START = new THREE.Vector3(0, 20, 40);

/**
 * Prototype cảm giác bay TASK-006: ngự kiếm qua biển mây.
 * Mọi trạng thái bay nằm trong vòng lặp này, HUD nhận snapshot tiết lưu.
 */
export interface SceneHandle {
  dispose: () => void;
  /** Đồng bộ nhân vật người chơi khác từ state server (TASK-010). */
  syncRemotePlayers: (snapshots: RemotePlayerSnapshot[]) => void;
}

export function createScene(
  canvas: HTMLCanvasElement,
  onHud: (snapshot: FlightHudSnapshot) => void,
  onLockChange: (locked: boolean) => void,
  onPresence?: (update: PresenceUpdate) => void,
  character?: CharacterProfile | null,
): SceneHandle {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  const scene = new THREE.Scene();
  const world = createWorld(scene);
  const robe = robeColorById(character?.robeColor ?? "thanh");
  const player = createPlayer(scene, { robe: robe.robe, scarf: robe.scarf });
  const remotePlayers = new RemotePlayers(scene);
  const rig = new CameraRig();
  const input = createInput(canvas, onLockChange);

  const resize = () => {
    const { clientWidth, clientHeight } = canvas;
    renderer.setSize(clientWidth, clientHeight, false);
    rig.camera.aspect = clientWidth / Math.max(clientHeight, 1);
    rig.camera.updateProjectionMatrix();
  };
  resize();
  window.addEventListener("resize", resize);

  const position = character
    ? new THREE.Vector3(character.position.x, character.position.y, character.position.z)
    : START.clone();
  let theta = character?.position.yaw ?? 0;
  let thetaTarget = theta;
  let pitch = 0;
  let pitchTarget = 0;
  let bank = 0;
  let throttle = 0.45;
  let speed: number = flightConfig.minSpeed;
  let verticalVelocity = 0;
  let boostEnergy = 1;
  let dashTimer = 0;
  let dashCooldown = 0;
  let distanceKm = 0;
  let hudTimer = 0;
  let presenceTimer = 0;
  let lastSent: PresenceUpdate | null = null;
  let cameraKeyWasDown = false;
  let resetKeyWasDown = false;
  let mode: "flying" | "walking" | "landing" = character?.position.mode === "walking" ? "walking" : "flying";
  if (mode === "walking") player.setWalking(true);
  let landingT = 0;
  const landingFrom = new THREE.Vector3();
  let landPromptCooldown = 0;
  let landPromptArmed = true;
  let dialog = false;
  const keyEdge = new Map<string, boolean>();
  const pressed = (code: string): boolean => {
    const down = input.keys.has(code);
    const was = keyEdge.get(code) ?? false;
    keyEdge.set(code, down);
    return down && !was;
  };
  // Hỗ trợ QA headless: ?debug=landed|dialog, chỉ ở development (TASK-009).
  const debug = process.env.NODE_ENV === "development" ? new URLSearchParams(window.location.search).get("debug") : null;
  if (debug === "landed" || debug === "dialog") {
    mode = "walking";
    position.set(ISLAND.padX, ISLAND.surfaceY, ISLAND.padZ + 2);
    theta = thetaTarget = 0;
    player.setWalking(true);
    if (debug === "dialog") {
      position.set(ISLAND.npcX, ISLAND.surfaceY, ISLAND.npcZ + 2.5);
      dialog = true;
    }
  }
  const onCloseDialog = () => { dialog = false; };
  window.addEventListener("van-hai:close-dialog", onCloseDialog);
  const velocity = new THREE.Vector3();
  const tailWorld = new THREE.Vector3();

  let frame = 0;
  const timer = new THREE.Timer();
  timer.update();
  const animate = () => {
    frame = requestAnimationFrame(animate);
    timer.update();
    const dt = Math.min(timer.getDelta(), 0.05);
    const elapsed = timer.getElapsed();
    const keys = input.keys;
    landPromptCooldown = Math.max(0, landPromptCooldown - dt);
    if (distanceXZ(position.x, position.z, ISLAND.padX, ISLAND.padZ) > ISLAND.landPromptRearmDistance) landPromptArmed = true;

    // Tương tác đảo: F đáp/cất cánh, E nói chuyện/đóng thoại (TASK-008).
    if (pressed("KeyF")) {
      if (mode === "flying" && canLand(position, speed) && shouldShowLandPrompt({ canLandNow: true, cooldownRemaining: landPromptCooldown, armed: landPromptArmed })) {
        mode = "landing";
        landingT = 0;
        landingFrom.copy(position);
        dialog = false;
      } else if (canTakeOff(mode) && !dialog) {
        mode = "flying";
        landPromptCooldown = ISLAND.landPromptCooldown;
        landPromptArmed = false;
        position.y = ISLAND.surfaceY + 2.5;
        speed = flightConfig.minSpeed;
        throttle = 0.45;
        pitch = pitchTarget = 0.18;
        player.setWalking(false);
      }
    }
    if (pressed("KeyE") && mode === "walking") {
      if (dialog) dialog = false;
      else if (nearNpc(position)) dialog = true;
    }
    if (pressed("Enter") && dialog) dialog = false;

    if (mode !== "landing") {
      thetaTarget += input.mouseDX * flightConfig.mouseSensitivity;
      pitchTarget = clampPitch(pitchTarget - input.mouseDY * flightConfig.mouseSensitivity);
    }
    input.mouseDX = 0;
    input.mouseDY = 0;
    if (mode === "flying" && keys.has("KeyA")) thetaTarget -= flightConfig.keyTurnRate * dt;
    if (mode === "flying" && keys.has("KeyD")) thetaTarget += flightConfig.keyTurnRate * dt;

    const distCenter = Math.hypot(position.x, position.z);
    const boundaryStrength = mode === "flying" ? softBoundaryStrength(distCenter) : 0;
    if (boundaryStrength > 0) {
      const homeTheta = Math.atan2(-position.x, position.z);
      thetaTarget += shortestAngleDelta(thetaTarget, homeTheta) * boundaryStrength * dt * 1.6;
    }

    const prevTheta = theta;
    theta = damp(theta, theta + shortestAngleDelta(theta, thetaTarget), flightConfig.steerDamp, dt);
    pitch = damp(pitch, pitchTarget, flightConfig.steerDamp, dt);
    const turnRate = dt > 0 ? shortestAngleDelta(prevTheta, theta) / dt : 0;
    const bankInput = mode === "flying" ? (keys.has("KeyA") ? 0.45 : 0) + (keys.has("KeyD") ? -0.45 : 0) : 0;
    bank = damp(bank, clamp(bankFromTurnRate(turnRate) + bankInput, -flightConfig.maxBank, flightConfig.maxBank), flightConfig.bankDamp, dt);

    if (mode === "flying" && keys.has("KeyW")) throttle = clamp(throttle + flightConfig.throttleRate * dt, 0, 1);
    if (mode === "flying" && keys.has("KeyS")) throttle = clamp(throttle - flightConfig.throttleRate * dt, 0, 1);
    const boosting = mode === "flying" && keys.has("Space") && boostEnergy > 0.02;
    boostEnergy = clamp(boostEnergy + (boosting ? -flightConfig.boostDrain : flightConfig.boostRegen) * dt, 0, 1);
    dashCooldown = Math.max(0, dashCooldown - dt);
    if (mode === "flying" && (keys.has("ShiftLeft") || keys.has("ShiftRight")) && dashCooldown === 0) {
      dashTimer = 0.45;
      dashCooldown = flightConfig.dashCooldown;
    }
    dashTimer = Math.max(0, dashTimer - dt);
    const cruiseTarget = flightConfig.minSpeed + (flightConfig.cruiseSpeed - flightConfig.minSpeed) * throttle;
    const targetSpeed = (boosting ? flightConfig.boostSpeed : cruiseTarget) + (dashTimer > 0 ? flightConfig.dashImpulse : 0);
    speed = stepSpeed(speed, targetSpeed, dt);

    const verticalTarget = mode === "flying" ? (keys.has("KeyE") ? flightConfig.verticalSpeed : 0) + (keys.has("KeyQ") ? -flightConfig.verticalSpeed : 0) : 0;
    verticalVelocity = damp(verticalVelocity, verticalTarget, flightConfig.verticalDamp, dt);

    const cameraKey = keys.has("KeyC");
    if (cameraKey && !cameraKeyWasDown) rig.far = !rig.far;
    cameraKeyWasDown = cameraKey;
    const resetKey = keys.has("KeyR");
    if (resetKey && !resetKeyWasDown) {
      position.copy(START);
      mode = "flying";
      dialog = false;
      player.setWalking(false);
      theta = thetaTarget = 0;
      pitch = pitchTarget = 0;
      speed = flightConfig.minSpeed;
    }
    resetKeyWasDown = resetKey;

    if (mode === "landing") {
      landingT = Math.min(1, landingT + dt / ISLAND.landingDuration);
      const landed = landingPosition(landingFrom, landingT);
      position.set(landed.x, landed.y, landed.z);
      pitch = pitchTarget = damp(pitch, 0, 6, dt);
      bank = damp(bank, 0, 6, dt);
      speed = speed * (1 - landingT);
      velocity.set(0, 0, 0);
      if (landingT >= 1) {
        mode = "walking";
        speed = 0;
        player.setWalking(true);
      }
    } else if (mode === "flying") {
      velocity.set(Math.sin(theta) * Math.cos(pitch), Math.sin(pitch), -Math.cos(theta) * Math.cos(pitch)).multiplyScalar(speed);
      velocity.y += verticalVelocity;
      position.addScaledVector(velocity, dt);
      position.y = clampAltitude(position.y);
      distanceKm += (speed * dt) / 1000;
    } else {
      // Đi bộ trên đảo: WASD theo hướng nhìn, đóng thoại thì đứng yên.
      const forward = dialog ? 0 : (keys.has("KeyW") ? 1 : 0) + (keys.has("KeyS") ? -1 : 0);
      const strafe = dialog ? 0 : (keys.has("KeyD") ? 1 : 0) + (keys.has("KeyA") ? -1 : 0);
      const sin = Math.sin(theta);
      const cos = Math.cos(theta);
      velocity.set(sin * forward + cos * strafe, 0, -cos * forward + sin * strafe);
      if (velocity.lengthSq() > 0) velocity.normalize().multiplyScalar(ISLAND.walkSpeed);
      position.addScaledVector(velocity, dt);
      const clamped = clampToIsland(position.x, position.z);
      position.x = clamped.x;
      position.z = clamped.z;
      position.y = ISLAND.surfaceY;
      speed = 0;
      pitch = pitchTarget = clamp(pitchTarget, -0.35, 0.35);
    }

    player.group.position.copy(position);
    player.group.rotation.y = -theta;
    player.group.rotation.x = -pitch;
    player.group.rotation.z = bank;
    player.scarf.rotation.x = -0.25 - speed / 60 + Math.sin(elapsed * 9) * 0.12 * (speed / flightConfig.cruiseSpeed);

    const positions = player.trailPositions;
    positions.copyWithin(0, 3);
    tailWorld.set(0, 0, 1.6).applyEuler(player.group.rotation).add(position);
    positions[positions.length - 3] = tailWorld.x;
    positions[positions.length - 2] = tailWorld.y;
    positions[positions.length - 1] = tailWorld.z;
    player.trail.geometry.attributes.position!.needsUpdate = true;
    (player.trail.material as THREE.PointsMaterial).opacity = mode !== "walking" ? clamp(speed / flightConfig.boostSpeed, 0.15, 0.85) : 0;

    world.update(position, velocity, dt);
    rig.update(position, theta, pitch, bank, speed / flightConfig.boostSpeed, dt);
    remotePlayers.update(Date.now());

    // Gửi vị trí của mình 12 Hz, chỉ khi thay đổi đáng kể (TASK-010).
    presenceTimer -= dt;
    if (onPresence && presenceTimer <= 0) {
      presenceTimer = 1 / PRESENCE_SEND_HZ;
      const update: PresenceUpdate = {
        x: position.x, y: position.y, z: position.z,
        yaw: theta, pitch, bank, mode, speed,
      };
      const changed = !lastSent
        || Math.hypot(update.x - lastSent.x, update.y - lastSent.y, update.z - lastSent.z) > 0.05
        || Math.abs(update.yaw - lastSent.yaw) > 0.01
        || update.mode !== lastSent.mode;
      if (changed) {
        lastSent = update;
        onPresence(update);
      }
    }

    hudTimer -= dt;
    if (hudTimer <= 0) {
      hudTimer = flightConfig.hudInterval;
      onHud({
        speedKmh: Math.round(speed * 3.6),
        altitude: Math.round(position.y),
        heading: Math.round(headingDegrees(theta)),
        distanceKm: Math.round(distanceKm * 100) / 100,
        boost: Math.round(boostEnergy * 100) / 100,
        boundary: boundaryStrength > 0,
        targetName: world.targetName,
        targetDistance: Math.round(position.distanceTo(world.targetIsland)),
        mode,
        dialog,
        location: mode === "flying" ? "Biển Mây" : ISLAND.name,
        prompt:
          mode === "landing"
            ? "Đang đáp xuống Thanh Khê Đảo…"
            : mode === "flying"
              ? shouldShowLandPrompt({ canLandNow: canLand(position, speed), cooldownRemaining: landPromptCooldown, armed: landPromptArmed })
                ? "F — Đáp xuống Thanh Khê Đảo"
                : nearIsland(position) && landPromptArmed
                  ? "Giảm tốc (S) và hạ thấp (Q) để đáp xuống đảo"
                  : null
              : dialog
                ? null
                : nearNpc(position)
                  ? `E — Nói chuyện với ${ISLAND.npcName}`
                  : nearPad(position)
                    ? "F — Cất cánh"
                    : null,
      });
    }
    renderer.render(scene, rig.camera);
  };
  animate();

  return {
    syncRemotePlayers: (snapshots) => remotePlayers.sync(snapshots),
    dispose: () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("resize", resize);
      window.removeEventListener("van-hai:close-dialog", onCloseDialog);
      input.dispose();
      player.dispose();
      remotePlayers.dispose();
      world.dispose();
      renderer.dispose();
    },
  };
}
