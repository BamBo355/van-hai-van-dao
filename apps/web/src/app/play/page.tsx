"use client";

import { useEffect, useRef, useState } from "react";
import { Client, type Room } from "@colyseus/sdk";
import {
  QUEST_HERB_COUNT,
  QUEST_NAME,
  ROBE_COLORS,
  ZONE_ROOM,
  ZoneState,
  nextStageThreshold,
  realmLabelForExp,
  stageProgress,
  type CharacterProfile,
  type CombatEvent,
  type PresenceUpdate,
  type ProgressionUpdate,
  type RobeColorId,
} from "@van-hai/shared";
import { createScene, type QuestAction } from "@/game/createScene";
import type { RemotePlayerSnapshot } from "@/game/remotePlayers";
import type { BeastSnapshot } from "@/game/beasts";
import { useHudStore } from "@/hud/store";

const COMPASS_POINTS: Record<number, string> = { 0: "B", 45: "ĐB", 90: "Đ", 135: "ĐN", 180: "N", 225: "TN", 270: "T", 315: "TB" };

function Compass({ heading }: { heading: number }) {
  const ticks = [];
  for (let deg = -60; deg <= 60; deg += 15) {
    const value = ((heading + deg) % 360 + 360) % 360;
    const snapped = Math.round(value / 15) * 15 % 360;
    ticks.push(
      <span key={deg} className="inline-block w-7 text-center">
        {COMPASS_POINTS[snapped] ?? "·"}
      </span>,
    );
  }
  return (
    <div className="pointer-events-none absolute left-1/2 top-4 -translate-x-1/2 rounded-full border border-white/15 bg-slate-950/55 text-white shadow-2xl backdrop-blur-md px-5 py-1.5 text-center text-sm">
      <div className="whitespace-nowrap font-medium">{ticks}</div>
      <div className="text-[11px] tracking-widest text-teal-200/80">{heading}°</div>
    </div>
  );
}

const CHARACTER_ID_KEY = "van-hai:characterId";

function apiBase(): string {
  const ws = process.env.NEXT_PUBLIC_GAME_SERVER_URL ?? "ws://localhost:2567";
  return ws.replace(/^ws/, "http");
}

export default function PlayPage() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const hud = useHudStore();
  // null = đang kiểm tra nhân vật đã lưu; "create" = chưa có, hiện màn tạo.
  const [character, setCharacter] = useState<CharacterProfile | null | "create">(null);
  const [nameInput, setNameInput] = useState("");
  const [robeInput, setRobeInput] = useState<RobeColorId>("thanh");
  const [createError, setCreateError] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);

  useEffect(() => {
    const savedId = window.localStorage.getItem(CHARACTER_ID_KEY);
    const load = savedId
      ? fetch(`${apiBase()}/characters/${savedId}`)
      : Promise.reject(new Error("chưa có nhân vật"));
    load
      .then(async (res) => {
        if (!res.ok) throw new Error("not found");
        const data = (await res.json()) as { character: CharacterProfile };
        setCharacter(data.character);
      })
      .catch(() => {
        window.localStorage.removeItem(CHARACTER_ID_KEY);
        setCharacter("create");
      });
  }, []);

  const submitCreate = async () => {
    setCreating(true);
    setCreateError(null);
    try {
      const res = await fetch(`${apiBase()}/characters`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: nameInput, robeColor: robeInput }),
      });
      const data = (await res.json()) as { character?: CharacterProfile; error?: string };
      if (!res.ok || !data.character) {
        setCreateError(data.error ?? "Không tạo được nhân vật, thử lại sau.");
        return;
      }
      window.localStorage.setItem(CHARACTER_ID_KEY, data.character.id);
      setCharacter(data.character);
    } catch {
      setCreateError("Không nối được máy chủ game. Kiểm tra game-server đang chạy rồi thử lại.");
    } finally {
      setCreating(false);
    }
  };

  useEffect(() => {
    if (!canvasRef.current || !character || character === "create") return;
    let cancelled = false;
    let room: Room<unknown, ZoneState> | null = null;
    const { setFlight, setLocked, setConnection, setZone, setProgression, setCombat } = useHudStore.getState();
    useHudStore.getState().setCharacter(character.name, realmLabelForExp(character.cultivationExp));
    setProgression({
      cultivationExp: character.cultivationExp,
      realmLabel: realmLabelForExp(character.cultivationExp),
      questState: character.questState,
      questProgress: character.questProgress,
      meditating: false,
      meditationSlowed: false,
      progressionNotice: null,
      breakthroughLabel: null,
    });
    let progressionNoticeTimer: ReturnType<typeof setTimeout> | null = null;
    let breakthroughTimer: ReturnType<typeof setTimeout> | null = null;
    const scene = createScene(
      canvasRef.current,
      setFlight,
      setLocked,
      (update: PresenceUpdate) => {
        if (!room) return false;
        room.send("presence", update);
        return true;
      },
      character,
      (action: QuestAction) => {
        room?.send(action.type, action.type === "quest_harvest" ? { herbId: action.herbId } : {});
      },
      (beastId: string) => {
        room?.send("attack", { beastId });
      },
    );
    setConnection("connecting");
    const endpoint = process.env.NEXT_PUBLIC_GAME_SERVER_URL ?? "ws://localhost:2567";
    new Client(endpoint)
      .joinOrCreate(ZONE_ROOM, { characterId: character.id }, ZoneState)
      .then((joined) => {
        room = joined as Room<unknown, ZoneState>;
        // Đăng ký handler ngay, kể cả khi effect đã cleanup (StrictMode):
        // welcome tới mà chưa có handler sẽ bị SDK cảnh báo.
        room.onMessage("welcome", () => {
          if (!cancelled) setConnection("online");
        });
        room.onMessage("progression", (update: ProgressionUpdate) => {
          if (cancelled) return;
          scene.setProgression(update);
          setProgression({
            cultivationExp: update.cultivationExp,
            realmLabel: realmLabelForExp(update.cultivationExp),
            questState: update.questState,
            questProgress: update.questProgress,
            meditating: update.meditating,
            meditationSlowed: update.meditationSlowed ?? false,
            progressionNotice: update.notice ?? useHudStore.getState().progressionNotice,
            breakthroughLabel: update.breakthrough
              ? `Đột phá ${realmLabelForExp(update.cultivationExp)}!`
              : useHudStore.getState().breakthroughLabel,
          });
          if (update.breakthrough) {
            if (breakthroughTimer) clearTimeout(breakthroughTimer);
            breakthroughTimer = setTimeout(() => {
              const state = useHudStore.getState();
              setProgression({
                cultivationExp: state.cultivationExp,
                realmLabel: state.realmLabel ?? realmLabelForExp(update.cultivationExp),
                questState: state.questState,
                questProgress: state.questProgress,
                meditating: state.meditating,
                meditationSlowed: state.meditationSlowed,
                progressionNotice: state.progressionNotice,
                breakthroughLabel: null,
              });
            }, 2500);
          }
          if (update.notice) {
            if (progressionNoticeTimer) clearTimeout(progressionNoticeTimer);
            progressionNoticeTimer = setTimeout(
              () =>
                setProgression({
                  cultivationExp: useHudStore.getState().cultivationExp,
                  realmLabel: useHudStore.getState().realmLabel ?? realmLabelForExp(update.cultivationExp),
                  questState: useHudStore.getState().questState,
                  questProgress: useHudStore.getState().questProgress,
                  meditating: useHudStore.getState().meditating,
                  meditationSlowed: useHudStore.getState().meditationSlowed,
                  progressionNotice: null,
                  breakthroughLabel: useHudStore.getState().breakthroughLabel,
                }),
              5000,
            );
          }
        });
        let combatNoticeTimer: ReturnType<typeof setTimeout> | null = null;
        room.onMessage("combat", (event: CombatEvent) => {
          if (cancelled) return;
          scene.onCombatEvent(event, room!.sessionId);
          const mine = event.sessionId === room!.sessionId;
          if (event.notice && (mine || event.kind === "beast_killed")) {
            const state = useHudStore.getState();
            setCombat({
              hp: state.hp, maxHp: state.maxHp, dead: state.dead,
              combatNotice: event.notice,
            });
            if (combatNoticeTimer) clearTimeout(combatNoticeTimer);
            combatNoticeTimer = setTimeout(() => {
              const current = useHudStore.getState();
              setCombat({ hp: current.hp, maxHp: current.maxHp, dead: current.dead, combatNotice: null });
            }, 5000);
          }
        });
        if (cancelled) {
          void room.leave();
          return;
        }
        setConnection("online");
        let known = new Map<string, string>();
        const seenAt = new Map<string, number>();
        let noticeTimer: ReturnType<typeof setTimeout> | null = null;
        const showNotice = (text: string) => {
          setZone(known.size, text);
          if (noticeTimer) clearTimeout(noticeTimer);
          noticeTimer = setTimeout(() => setZone(known.size, null), 4000);
        };
        room.onStateChange((state) => {
          if (cancelled) return;
          const now = Date.now();
          const snapshots: RemotePlayerSnapshot[] = [];
          const current = new Map<string, string>();
          state.players.forEach((player, sessionId) => {
            current.set(sessionId, player.name);
            if (sessionId === room!.sessionId) return;
            snapshots.push({
              sessionId,
              name: player.name,
              robeColor: player.robeColor,
              x: player.x, y: player.y, z: player.z,
              yaw: player.yaw, pitch: player.pitch, bank: player.bank,
              mode: player.mode === "walking" || player.mode === "landing" ? player.mode : "flying",
              speed: player.speed,
              realmStage: player.realmStage,
              meditating: player.meditating,
              at: now,
            });
          });
          scene.syncRemotePlayers(snapshots);
          const beastSnapshots: BeastSnapshot[] = [];
          state.beasts.forEach((beast, id) => {
            beastSnapshots.push({
              id, name: beast.name, x: beast.x, y: beast.y, z: beast.z, yaw: beast.yaw,
              hp: beast.hp, maxHp: beast.maxHp, alive: beast.alive, aggro: beast.aggro,
            });
          });
          scene.syncBeasts(beastSnapshots);
          const own = state.players.get(room!.sessionId);
          if (own) {
            scene.setOwnCombat(own.hp, own.maxHp, own.dead);
            const current = useHudStore.getState();
            if (current.hp !== own.hp || current.maxHp !== own.maxHp || current.dead !== own.dead) {
              setCombat({
                hp: own.hp, maxHp: own.maxHp, dead: own.dead,
                combatNotice: current.combatNotice,
              });
            }
          }
          for (const id of current.keys()) if (!seenAt.has(id)) seenAt.set(id, now);
          const joinedNames = [...current].filter(([id]) => id !== room!.sessionId && !known.has(id)).map(([, name]) => name);
          // Bỏ qua phiên ma StrictMode mount hai lần: vào rồi rời trong <2s.
          const leftNames = [...known]
            .filter(([id]) => id !== room!.sessionId && !current.has(id) && now - (seenAt.get(id) ?? now) > 2000)
            .map(([, name]) => name);
          const firstSync = known.size === 0;
          known = current;
          if (!firstSync && joinedNames.length > 0) showNotice(`${joinedNames.join(", ")} đã vào zone`);
          else if (!firstSync && leftNames.length > 0) showNotice(`${leftNames.join(", ")} đã rời zone`);
          else setZone(known.size, useHudStore.getState().zoneNotice);
        });
      })
      .catch(() => {
        if (!cancelled) setConnection("offline");
      });
    return () => {
      cancelled = true;
      void room?.leave();
      scene.dispose();
    };
    // character đổi một lần khi tạo/khôi phục xong; scene dựng lại theo nhân vật.
  }, [character]);

  return (
    <main className="relative h-screen w-screen overflow-hidden bg-[#0b1c2c]">
      <canvas ref={canvasRef} className="block h-full w-full" />
      <div className="pointer-events-none absolute left-4 top-4 max-w-[38vw] rounded-2xl border border-white/15 bg-slate-950/55 text-white shadow-2xl backdrop-blur-md px-4 py-3 text-sm">
        <p className="text-base font-light tracking-wide">{hud.location}</p>
        {hud.characterName && (
          <p className="whitespace-nowrap font-medium text-teal-200">
            {hud.characterName} · {hud.realmLabel}
          </p>
        )}
        <p>
          Máy chủ:{" "}
          {hud.connection === "online" ? "đã kết nối" : hud.connection === "connecting" ? "đang kết nối…" : "chưa kết nối"}
        </p>
        {hud.connection === "online" && <p className="whitespace-nowrap">Đạo hữu trong zone: {hud.zoneCount}</p>}
        {hud.zoneNotice && <p className="whitespace-nowrap text-teal-300">{hud.zoneNotice}</p>}
        <p className="mt-1 whitespace-nowrap text-amber-200">
          ◆ {hud.targetName} · {hud.targetDistance} m
        </p>
        {hud.characterName && (
          <>
            <div className="mt-2">
              <div className="h-1.5 overflow-hidden rounded-full bg-white/15">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-amber-500 to-amber-300 transition-[width] duration-300"
                  style={{ width: `${stageProgress(hud.cultivationExp) * 100}%` }}
                />
              </div>
              <p className="mt-1 whitespace-nowrap text-xs text-white/70">
                Tu vi {hud.cultivationExp}
                {nextStageThreshold(hud.cultivationExp) !== null
                  ? ` / ${nextStageThreshold(hud.cultivationExp)}`
                  : " (đỉnh Luyện Khí)"}
                {hud.meditating
                  ? hud.meditationSlowed
                    ? " · tọa thiền chậm dần (+1/5s)"
                    : " · đang tọa thiền"
                  : ""}
              </p>
            </div>
            <div className="mt-2">
              <div className="h-1.5 overflow-hidden rounded-full bg-white/15">
                <div
                  className={`h-full transition-[width] duration-200 ${hud.hp / Math.max(hud.maxHp, 1) > 0.35 ? "bg-red-500" : "bg-red-800"}`}
                  style={{ width: `${Math.max(0, Math.min(100, (hud.hp / Math.max(hud.maxHp, 1)) * 100))}%` }}
                />
              </div>
              <p className="mt-1 whitespace-nowrap text-xs font-medium text-red-200">
                Máu {Math.ceil(hud.hp)} / {hud.maxHp}
                {hud.dead ? " · trọng thương" : ""}
              </p>
            </div>
            <p className="mt-1.5 font-light text-white/90">
              {hud.questState === "none" && `Nhiệm vụ: gặp Trưởng thôn nhận "${QUEST_NAME}"`}
              {hud.questState === "active" &&
                (hud.questProgress >= QUEST_HERB_COUNT
                  ? `Nhiệm vụ "${QUEST_NAME}": quay lại trả Trưởng thôn`
                  : `Nhiệm vụ "${QUEST_NAME}": hái Thanh Linh Thảo ${hud.questProgress}/${QUEST_HERB_COUNT}`)}
              {hud.questState === "done" && "Đánh yêu thú quanh đảo nhận tu vi, hoặc tọa thiền cạnh Trưởng thôn"}
            </p>
          </>
        )}
        {hud.boundary && <p className="mt-1 font-medium text-amber-300">Sắp tới biên Biển Mây, kiếm tự lái về trung tâm</p>}
      </div>
      <Compass heading={hud.heading} />
      <div className="pointer-events-none absolute bottom-4 left-1/2 flex -translate-x-1/2 items-end gap-5 whitespace-nowrap rounded-2xl border border-white/15 bg-slate-950/55 text-white shadow-2xl backdrop-blur-md px-6 py-3 text-center">
        <div>
          <p className="text-2xl font-light tabular-nums">{hud.speedKmh}</p>
          <p className="text-[11px] tracking-wider text-white/55">km/h</p>
        </div>
        <div>
          <p className="text-2xl font-light tabular-nums">{hud.altitude}</p>
          <p className="text-[11px] tracking-wider text-white/55">m độ cao</p>
        </div>
        <div>
          <p className="text-2xl font-light tabular-nums">{hud.distanceKm.toFixed(2)}</p>
          <p className="text-[11px] tracking-wider text-white/55">km đã bay</p>
        </div>
        <div className="w-28">
          <div className="h-1.5 overflow-hidden rounded-full bg-white/15">
            <div className="h-full rounded-full bg-gradient-to-r from-teal-500 to-cyan-300 transition-[width] duration-100" style={{ width: `${hud.boost * 100}%` }} />
          </div>
          <p className="mt-1 text-xs text-slate-600">Tăng tốc (Space)</p>
        </div>
      </div>
      {hud.breakthroughLabel && (
        <div className="pointer-events-none absolute left-1/2 top-[30%] -translate-x-1/2 whitespace-nowrap rounded-full border border-amber-200/50 bg-amber-500/25 px-10 py-3 text-2xl font-light tracking-wide text-amber-100 shadow-[0_0_50px_rgba(245,158,11,0.45)] backdrop-blur-md">
          {hud.breakthroughLabel}
        </div>
      )}
      {hud.progressionNotice && (
        <div className="pointer-events-none absolute bottom-40 left-1/2 w-[min(560px,92vw)] -translate-x-1/2 rounded-2xl border border-white/15 bg-slate-950/55 text-white shadow-2xl backdrop-blur-md px-5 py-3 text-center text-sm font-medium text-amber-100">
          {hud.progressionNotice}
        </div>
      )}
      {hud.combatNotice && (
        <div className="pointer-events-none absolute bottom-52 left-1/2 w-[min(560px,92vw)] -translate-x-1/2 rounded-2xl border border-white/15 bg-slate-950/55 text-white shadow-2xl backdrop-blur-md px-5 py-3 text-center text-sm font-medium text-red-100">
          {hud.combatNotice}
        </div>
      )}
      {hud.dead && (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center bg-red-950/55">
          <div className="rounded-3xl border border-white/15 bg-slate-950/55 text-white shadow-2xl backdrop-blur-md px-10 py-7 text-center">
            <p className="text-3xl font-light tracking-wide text-red-200">Trọng thương</p>
            <p className="mt-2 text-sm text-white/80">
              Đạo hữu ngã xuống trước yêu thú. Vài giây nữa sẽ tỉnh lại tại bãi đáp
              Thanh Khê Đảo, đầy máu, không mất tu vi.
            </p>
          </div>
        </div>
      )}
      {hud.prompt && hud.locked && !hud.dead && (
        <div className="pointer-events-none absolute bottom-28 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full border border-teal-200/40 bg-teal-600/35 px-6 py-2 text-sm font-medium text-teal-50 shadow-[0_0_30px_rgba(20,184,166,0.35)] backdrop-blur-md">
          {hud.prompt}
        </div>
      )}
      {hud.dialog && (
        <div className="absolute bottom-24 left-1/2 w-[min(520px,92vw)] -translate-x-1/2 rounded-3xl border border-white/15 bg-slate-950/55 text-white shadow-2xl backdrop-blur-md px-6 py-4">
          <div className="flex items-start justify-between gap-4">
            <p className="font-medium tracking-wide text-amber-200">Trưởng thôn Thanh Khê</p>
            <button
              type="button"
              aria-label="Đóng thoại"
              onClick={() => window.dispatchEvent(new Event("van-hai:close-dialog"))}
              className="pointer-events-auto -mr-2 -mt-1 rounded-full bg-white/10 px-2.5 py-0.5 text-sm font-medium text-white/80 hover:bg-white/20"
            >
              ✕
            </button>
          </div>
          {hud.questState === "none" && (
            <>
              <p className="mt-2 text-sm leading-6">
                Đạo hữu ngự kiếm tới được Thanh Khê Thôn, quả là có duyên. Thôn ta nằm giữa Biển Mây, dân làng
                sống nhờ linh khí quanh đảo.
              </p>
              <p className="mt-2 text-sm leading-6">
                <span className="font-semibold">Nhiệm vụ &ldquo;{QUEST_NAME}&rdquo;:</span> quanh đảo có {QUEST_HERB_COUNT} cây
                Thanh Linh Thảo phát sáng. Hái đủ rồi quay lại gặp ta, ta truyền tu vi giúp đạo hữu đột phá Luyện
                Khí tầng 2.
              </p>
            </>
          )}
          {hud.questState === "active" && hud.questProgress < QUEST_HERB_COUNT && (
            <p className="mt-2 text-sm leading-6">
              Thanh Linh Thảo mọc quanh đảo, lá phát sáng xanh ngọc. Đạo hữu đã hái {hud.questProgress}/
              {QUEST_HERB_COUNT} cây — tới gần cây rồi nhấn E để hái, đủ {QUEST_HERB_COUNT} cây thì quay lại gặp ta.
            </p>
          )}
          {hud.questState === "active" && hud.questProgress >= QUEST_HERB_COUNT && (
            <p className="mt-2 text-sm leading-6">
              Đủ {QUEST_HERB_COUNT} cây Thanh Linh Thảo rồi. Linh khí trong thảo dược sẽ giúp đạo hữu phá vỡ bình
              cảnh — nhận lấy tu vi này, Luyện Khí tầng 2 đang chờ.
            </p>
          )}
          {hud.questState === "done" && (
            <p className="mt-2 text-sm leading-6">
              Đạo hữu đã bước vào {hud.realmLabel}. Muốn tu vi tăng thêm, hãy ngồi vào vòng tọa thiền ngay cạnh
              ta — linh khí quanh đảo sẽ chậm rãi vào đan điền, đứng dậy bằng phím di chuyển.
            </p>
          )}
          <p className="mt-3 text-xs text-white/50">E, Enter hoặc nút ✕ — đóng thoại</p>
        </div>
      )}
      {character === null && (
        <div className="absolute inset-0 flex items-center justify-center bg-[linear-gradient(180deg,rgba(29,78,121,0.55)_0%,rgba(91,147,196,0.45)_45%,rgba(242,201,154,0.55)_100%)] backdrop-blur-[2px]">
          <p className="rounded-3xl border border-white/15 bg-slate-950/55 text-white shadow-2xl backdrop-blur-md px-8 py-6 font-light">Đang tìm nhân vật của đạo hữu…</p>
        </div>
      )}
      {character === "create" && (
        <div className="absolute inset-0 flex items-center justify-center bg-[linear-gradient(180deg,rgba(29,78,121,0.55)_0%,rgba(91,147,196,0.45)_45%,rgba(242,201,154,0.55)_100%)] backdrop-blur-[2px]">
          <div className="w-[min(420px,92vw)] rounded-3xl border border-white/15 bg-slate-950/55 text-white shadow-2xl backdrop-blur-md px-8 py-7">
            <p className="text-center text-2xl font-light tracking-wide">Tạo nhân vật</p>
            <p className="mt-1 text-center text-sm text-white/65">
              Đặt đạo hiệu, chọn màu áo — cảnh giới khởi đầu Luyện Khí tầng 1.
            </p>
            <label className="mt-5 block text-sm font-medium" htmlFor="dao-hieu">Đạo hiệu</label>
            <input
              id="dao-hieu"
              value={nameInput}
              onChange={(e) => setNameInput(e.target.value)}
              onKeyDown={(e) => { if (e.key === "Enter") void submitCreate(); }}
              placeholder="Ví dụ: Thanh Phong"
              maxLength={16}
              className="mt-1 w-full rounded-xl border border-white/20 bg-white/10 px-4 py-2.5 text-white placeholder-white/40 outline-none focus:border-teal-300"
            />
            <p className="mt-4 text-sm font-medium">Màu áo</p>
            <div className="mt-2 flex gap-2">
              {ROBE_COLORS.map((color) => (
                <button
                  key={color.id}
                  type="button"
                  title={color.name}
                  aria-label={color.name}
                  onClick={() => setRobeInput(color.id)}
                  className={`h-10 w-10 rounded-full border-2 transition ${robeInput === color.id ? "scale-110 border-amber-300 shadow-[0_0_18px_rgba(251,191,36,0.6)]" : "border-white/30"}`}
                  style={{ backgroundColor: `#${color.robe.toString(16).padStart(6, "0")}` }}
                />
              ))}
            </div>
            {createError && <p className="mt-3 text-sm font-medium text-red-300">{createError}</p>}
            <button
              type="button"
              disabled={creating || nameInput.trim().length < 2}
              onClick={() => void submitCreate()}
              className="mt-6 w-full rounded-full bg-gradient-to-r from-teal-600 to-teal-400 py-3 font-medium tracking-wide text-white shadow-[0_0_30px_rgba(20,184,166,0.4)] transition hover:brightness-110 disabled:opacity-50"
            >
              {creating ? "Đang tạo…" : "Bước vào Biển Mây"}
            </button>
          </div>
        </div>
      )}
      {character && character !== "create" && !hud.locked && (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
          <div className="rounded-3xl border border-white/15 bg-slate-950/55 text-white shadow-2xl backdrop-blur-md px-10 py-7 text-center">
            <p className="text-2xl font-light tracking-wide">Ngự kiếm qua Biển Mây</p>
            <p className="mt-2 text-sm">{hud.mode !== "flying" ? "Nhấn vào màn hình để khóa chuột và đi bộ trên đảo" : "Nhấn vào màn hình để khóa chuột và bắt đầu bay"}</p>
            <p className="mt-3 text-xs leading-5 text-white/60">
              Chuột lái · W/S ga · A/D nghiêng · Space tăng tốc · Shift lướt nhanh
              <br />
              E/Q nâng hạ · F đáp/cất cánh · C camera gần/xa · R về điểm xuất phát · Esc thoát khóa chuột
              <br />
              Đi bộ trên đảo: chuột trái / J đánh yêu thú · E tương tác
            </p>
          </div>
        </div>
      )}
    </main>
  );
}
