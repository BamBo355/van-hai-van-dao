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
import { PresenceSender } from "./presence";
import { RemotePlayers, type RemotePlayerSnapshot } from "./remotePlayers";
import { Beasts, type BeastSnapshot } from "./beasts";
import {
  HERB_PICK_RADIUS,
  HERB_SPOTS,
  MEDITATION_RADIUS,
  MEDITATION_SPOT,
  PLAYER_ATTACK_RANGE,
  PRESENCE_SEND_HZ,
  QUEST_HERB_COUNT,
  robeColorById,
  type CharacterProfile,
  type CombatEvent,
  type PresenceUpdate,
  type ProgressionUpdate,
  type QuestState,
} from "@van-hai/shared";

/** Ý định hành động nhiệm vụ/tọa thiền client gửi server quyết định (TASK-013). */
export type QuestAction =
  | { type: "quest_accept" }
  | { type: "quest_harvest"; herbId: string }
  | { type: "quest_turn_in" }
  | { type: "meditate_start" }
  | { type: "meditate_stop" };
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
  /** Đồng bộ yêu thú từ state server (TASK-016). */
  syncBeasts: (snapshots: BeastSnapshot[]) => void;
  /** Sự kiện combat: số sát thương nổi; chết/hồi sinh của chính mình. */
  onCombatEvent: (event: CombatEvent, ownSessionId: string | null) => void;
  /** Máu/chết của chính mình từ state server, để khóa điều khiển khi trọng thương. */
  setOwnCombat: (hp: number, maxHp: number, dead: boolean) => void;
  /** Đồng bộ nhân vật người chơi khác từ state server (TASK-010). */
  syncRemotePlayers: (snapshots: RemotePlayerSnapshot[]) => void;
  /** Nhận tiến trình nhiệm vụ/tu vi từ server: ẩn linh thảo, hiệu ứng đột phá. */
  setProgression: (update: ProgressionUpdate) => void;
}

export function createScene(
  canvas: HTMLCanvasElement,
  onHud: (snapshot: FlightHudSnapshot) => void,
  onLockChange: (locked: boolean) => void,
  /** Gửi presence vào room; trả false khi room chưa join để nhịp sau gửi lại (TASK-015). */
  onPresence?: (update: PresenceUpdate) => boolean,
  character?: CharacterProfile | null,
  onQuestAction?: (action: QuestAction) => void,
  onAttack?: (beastId: string) => void,
): SceneHandle {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.6));
  // TASK-018: màu phim + bóng đổ mềm.
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.12;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const scene = new THREE.Scene();
  const world = createWorld(scene);
  const robe = robeColorById(character?.robeColor ?? "thanh");
  const player = createPlayer(scene, { robe: robe.robe, scarf: robe.scarf });
  const remotePlayers = new RemotePlayers(scene);
  const beasts = new Beasts(scene);
  let ownDead = false;
  let swingT = 0;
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
  const presenceSender = new PresenceSender();
  let cameraKeyWasDown = false;
  let resetKeyWasDown = false;
  let mode: "flying" | "walking" | "landing" = character?.position.mode === "walking" ? "walking" : "flying";
  if (mode === "walking") player.setWalking(true);
  let landingT = 0;
  const landingFrom = new THREE.Vector3();
  let landPromptCooldown = 0;
  let landPromptArmed = true;
  let dialog = false;
  // Tiến trình nhiệm vụ/tu vi phía client chỉ để hiển thị/prompt; server quyết định.
  let questState: QuestState = character?.questState ?? "none";
  let questProgress = character?.questProgress ?? 0;
  let harvestedHerbs: string[] = character?.harvestedHerbs ?? [];
  let meditating = false;
  world.setHerbVisibility(harvestedHerbs, questState);
  // Vòng sáng đột phá quanh nhân vật, chạy một nhịp ngắn khi tầng tăng.
  const breakthroughRing = new THREE.Mesh(
    new THREE.TorusGeometry(1.4, 0.09, 10, 48),
    new THREE.MeshBasicMaterial({ color: 0xffd166, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }),
  );
  breakthroughRing.rotation.x = Math.PI / 2;
  breakthroughRing.visible = false;
  scene.add(breakthroughRing);
  let breakthroughT = 1;
  const keyEdge = new Map<string, boolean>();
  const pressed = (code: string): boolean => {
    const down = input.keys.has(code);
    const was = keyEdge.get(code) ?? false;
    keyEdge.set(code, down);
    return down && !was;
  };
  // Hỗ trợ QA headless: ?debug=landed|dialog, chỉ ở development (TASK-009).
  const debug = process.env.NODE_ENV === "development" ? new URLSearchParams(window.location.search).get("debug") : null;
  if (debug === "landed" || debug === "dialog" || debug === "herb" || debug === "meditate" || debug === "beast") {
    mode = "walking";
    position.set(ISLAND.padX, ISLAND.surfaceY, ISLAND.padZ + 2);
    theta = thetaTarget = 0;
    player.setWalking(true);
    if (debug === "dialog") {
      position.set(ISLAND.npcX, ISLAND.surfaceY, ISLAND.npcZ + 2.5);
      dialog = true;
    }
    if (debug === "herb") {
      const spot = HERB_SPOTS.find((herb) => !harvestedHerbs.includes(herb.id)) ?? HERB_SPOTS[0];
      position.set(spot.x, ISLAND.surfaceY, spot.z + 2.2);
    }
    if (debug === "meditate") {
      position.set(MEDITATION_SPOT.x, ISLAND.surfaceY, MEDITATION_SPOT.z);
    }
    if (debug === "beast") {
      // Đứng cạnh ổ Thanh Lang đầu tiên để QA combat (TASK-016).
      position.set(-9, ISLAND.surfaceY, -184);
      theta = thetaTarget = -Math.PI / 2;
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
    if (pressed("KeyF") && !ownDead) {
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
    if (pressed("KeyE") && mode === "walking" && !ownDead) {
      if (dialog) {
        dialog = false;
      } else if (
        distanceXZ(position.x, position.z, MEDITATION_SPOT.x, MEDITATION_SPOT.z) <= MEDITATION_RADIUS
      ) {
        // Trong vòng tọa thiền ưu tiên tọa thiền hơn NPC (TASK-014): rìa vòng
        // chồng bán kính nói chuyện, phím E không bị Trưởng thôn chiếm.
        if (meditating) onQuestAction?.({ type: "meditate_stop" });
        else onQuestAction?.({ type: "meditate_start" });
      } else if (nearNpc(position)) {
        // Gặp Trưởng thôn: nhận nhiệm vụ / trả nhiệm vụ luôn qua E, thoại hiện kết quả.
        if (questState === "none") onQuestAction?.({ type: "quest_accept" });
        else if (questState === "active" && questProgress >= QUEST_HERB_COUNT) {
          onQuestAction?.({ type: "quest_turn_in" });
        }
        dialog = true;
      } else {
        const herb = HERB_SPOTS.find(
          (spot) =>
            questState === "active" &&
            !harvestedHerbs.includes(spot.id) &&
            distanceXZ(position.x, position.z, spot.x, spot.z) <= HERB_PICK_RADIUS,
        );
        if (herb) onQuestAction?.({ type: "quest_harvest", herbId: herb.id });
      }
    }
    // Đang tọa thiền mà bấm phím di chuyển = đứng dậy (server cũng tự dừng khi vị trí đổi).
    if (
      meditating &&
      mode === "walking" &&
      (keys.has("KeyW") || keys.has("KeyA") || keys.has("KeyS") || keys.has("KeyD") || keys.has("KeyF"))
    ) {
      meditating = false;
      onQuestAction?.({ type: "meditate_stop" });
    }
    if (pressed("Enter") && dialog) dialog = false;
    // Đánh thường (TASK-016): chuột trái khi khóa chuột hoặc phím J, chỉ khi đi bộ.
    const attackPressed = input.attackClicked || pressed("KeyJ");
    input.attackClicked = false;
    if (attackPressed && mode === "walking" && !dialog && !ownDead) {
      if (meditating) {
        meditating = false;
        onQuestAction?.({ type: "meditate_stop" });
      }
      swingT = 1;
      const target = beasts.nearestAlive(position.x, position.z, PLAYER_ATTACK_RANGE + 0.6);
      if (target) onAttack?.(target.id);
    }
    swingT = Math.max(0, swingT - dt * 3.2);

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
      const still = dialog || meditating || ownDead;
      const forward = still ? 0 : (keys.has("KeyW") ? 1 : 0) + (keys.has("KeyS") ? -1 : 0);
      const strafe = still ? 0 : (keys.has("KeyD") ? 1 : 0) + (keys.has("KeyA") ? -1 : 0);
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
    if (swingT > 0 && mode === "walking") {
      player.group.rotation.x += Math.sin(swingT * Math.PI) * -0.55;
    }
    if (ownDead) player.group.rotation.z += Math.PI / 2.4;
    player.animate(elapsed, speed / flightConfig.boostSpeed, mode === "walking");

    const positions = player.trailPositions;
    positions.copyWithin(0, 3);
    tailWorld.set(0, 0, 1.6).applyEuler(player.group.rotation).add(position);
    positions[positions.length - 3] = tailWorld.x;
    positions[positions.length - 2] = tailWorld.y;
    positions[positions.length - 1] = tailWorld.z;
    player.trail.geometry.attributes.position!.needsUpdate = true;
    (player.trail.material as THREE.PointsMaterial).opacity = mode !== "walking" ? clamp(speed / flightConfig.boostSpeed, 0.15, 0.85) : 0;

    if (breakthroughT < 1) {
      breakthroughT = Math.min(1, breakthroughT + dt / 2.5);
      const ringScale = 1 + breakthroughT * 2.6;
      breakthroughRing.scale.set(ringScale, ringScale, 1);
      breakthroughRing.position.set(position.x, position.y + 0.4 + breakthroughT * 2.2, position.z);
      (breakthroughRing.material as THREE.MeshBasicMaterial).opacity = 0.95 * (1 - breakthroughT);
      breakthroughRing.visible = breakthroughT < 1;
    }
    world.update(position, velocity, dt);
    rig.update(position, theta, pitch, bank, speed / flightConfig.boostSpeed, dt);
    remotePlayers.update(Date.now());
    beasts.update(dt, elapsed);

    // Gửi vị trí của mình 12 Hz, chỉ khi thay đổi đáng kể (TASK-010).
    presenceTimer -= dt;
    if (onPresence && presenceTimer <= 0) {
      presenceTimer = 1 / PRESENCE_SEND_HZ;
      const update: PresenceUpdate = {
        x: position.x, y: position.y, z: position.z,
        yaw: theta, pitch, bank, mode, speed,
      };
      // Chỉ ghi đã gửi khi gói vào được room; ?debug= đặt vị trí trước
      // khi join nên nhịp đầu bị bỏ, nhịp sau phải tự gửi lại (TASK-015).
      presenceSender.offer(update, onPresence);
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
                : meditating
                  ? "Đang tọa thiền — WASD đứng dậy"
                  : distanceXZ(position.x, position.z, MEDITATION_SPOT.x, MEDITATION_SPOT.z) <=
                      MEDITATION_RADIUS
                    ? "E — Tọa thiền"
                    : nearNpc(position)
                    ? questState === "none"
                      ? `E — Nhận nhiệm vụ từ ${ISLAND.npcName}`
                      : questState === "active" && questProgress >= QUEST_HERB_COUNT
                        ? `E — Trả nhiệm vụ cho ${ISLAND.npcName}`
                        : `E — Nói chuyện với ${ISLAND.npcName}`
                    : (() => {
                        const herb = HERB_SPOTS.find(
                          (spot) =>
                            questState === "active" &&
                            !harvestedHerbs.includes(spot.id) &&
                            distanceXZ(position.x, position.z, spot.x, spot.z) <= HERB_PICK_RADIUS,
                        );
                        if (herb) return `E — Hái Thanh Linh Thảo (${questProgress}/${QUEST_HERB_COUNT})`;
                        const beast = beasts.nearestAlive(
                          position.x, position.z, PLAYER_ATTACK_RANGE + 0.6,
                        );
                        if (beast) return `Chuột trái / J — Đánh ${beast.name}`;
                        return nearPad(position) ? "F — Cất cánh" : null;
                      })(),
      });
    }
    renderer.render(scene, rig.camera);
  };
  animate();

  return {
    syncRemotePlayers: (snapshots) => remotePlayers.sync(snapshots),
    syncBeasts: (snapshots) => beasts.sync(snapshots),
    setOwnCombat: (_hp, _maxHp, dead) => {
      ownDead = dead;
      if (dead) dialog = false;
    },
    onCombatEvent: (event, ownSessionId) => {
      beasts.onCombatEvent(event, ownSessionId);
      if (event.sessionId === ownSessionId && event.kind === "player_respawn") {
        // Server đã dời state về bãi đáp; client dời nhân vật theo.
        position.set(event.x, event.y, event.z);
        mode = "walking";
        dialog = false;
        meditating = false;
        player.setWalking(true);
        ownDead = false;
      }
      if (event.sessionId === ownSessionId && event.kind === "player_died") {
        ownDead = true;
        dialog = false;
        meditating = false;
      }
    },
    setProgression: (update) => {
      questState = update.questState;
      questProgress = update.questProgress;
      harvestedHerbs = update.harvestedHerbs;
      meditating = update.meditating;
      world.setHerbVisibility(harvestedHerbs, questState);
      if (update.breakthrough) {
        breakthroughT = 0;
        // Tự đóng hộp thoại NPC để vòng sáng + chữ nổi không bị che (TASK-014).
        dialog = false;
      }
    },
    dispose: () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("resize", resize);
      window.removeEventListener("van-hai:close-dialog", onCloseDialog);
      input.dispose();
      player.dispose();
      breakthroughRing.geometry.dispose();
      (breakthroughRing.material as THREE.Material).dispose();
      remotePlayers.dispose();
      beasts.dispose();
      world.dispose();
      renderer.dispose();
    },
  };
}
