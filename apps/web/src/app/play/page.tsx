"use client";

import { useEffect, useRef } from "react";
import { Client } from "@colyseus/sdk";
import { createScene } from "@/game/createScene";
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
    <div className="pointer-events-none absolute left-1/2 top-4 -translate-x-1/2 rounded-xl bg-white/75 px-3 py-2 text-center text-sm shadow">
      <div className="whitespace-nowrap font-medium">{ticks}</div>
      <div className="text-xs text-slate-600">{heading}°</div>
    </div>
  );
}

export default function PlayPage() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const hud = useHudStore();

  useEffect(() => {
    if (!canvasRef.current) return;
    const { setFlight, setLocked } = useHudStore.getState();
    return createScene(canvasRef.current, setFlight, setLocked);
  }, []);

  useEffect(() => {
    let cancelled = false;
    const { setConnection } = useHudStore.getState();
    setConnection("connecting");
    const endpoint = process.env.NEXT_PUBLIC_GAME_SERVER_URL ?? "ws://localhost:2567";
    new Client(endpoint)
      .joinOrCreate("lobby")
      .then((room) => {
        room.onMessage("welcome", () => {
          if (!cancelled) setConnection("online");
        });
        if (cancelled) {
          void room.leave();
          return;
        }
        setConnection("online");
      })
      .catch(() => {
        if (!cancelled) setConnection("offline");
      });
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <main className="relative h-screen w-screen overflow-hidden">
      <canvas ref={canvasRef} className="block h-full w-full" />
      <div className="pointer-events-none absolute left-4 top-4 max-w-[38vw] rounded-xl bg-white/80 px-4 py-3 text-sm shadow">
        <p className="font-semibold">{hud.location}</p>
        <p>
          Máy chủ:{" "}
          {hud.connection === "online" ? "đã kết nối" : hud.connection === "connecting" ? "đang kết nối…" : "chưa kết nối"}
        </p>
        <p className="mt-1 whitespace-nowrap text-teal-800">
          ◆ {hud.targetName} · {hud.targetDistance} m
        </p>
        {hud.boundary && <p className="mt-1 font-medium text-amber-700">Sắp tới biên Biển Mây, kiếm tự lái về trung tâm</p>}
      </div>
      <Compass heading={hud.heading} />
      <div className="pointer-events-none absolute bottom-4 left-1/2 flex -translate-x-1/2 items-end gap-4 whitespace-nowrap rounded-xl bg-white/80 px-4 py-3 text-center shadow">
        <div>
          <p className="text-2xl font-bold">{hud.speedKmh}</p>
          <p className="text-xs text-slate-600">km/h</p>
        </div>
        <div>
          <p className="text-2xl font-bold">{hud.altitude}</p>
          <p className="text-xs text-slate-600">m độ cao</p>
        </div>
        <div>
          <p className="text-2xl font-bold">{hud.distanceKm.toFixed(2)}</p>
          <p className="text-xs text-slate-600">km đã bay</p>
        </div>
        <div className="w-28">
          <div className="h-2.5 overflow-hidden rounded bg-slate-300">
            <div className="h-full bg-teal-500 transition-[width] duration-100" style={{ width: `${hud.boost * 100}%` }} />
          </div>
          <p className="mt-1 text-xs text-slate-600">Tăng tốc (Space)</p>
        </div>
      </div>
      {hud.prompt && hud.locked && (
        <div className="pointer-events-none absolute bottom-28 left-1/2 -translate-x-1/2 rounded-full bg-teal-700/90 px-5 py-2 text-sm font-semibold text-white shadow">
          {hud.prompt}
        </div>
      )}
      {hud.dialog && (
        <div className="absolute bottom-24 left-1/2 w-[min(520px,92vw)] -translate-x-1/2 rounded-2xl border border-teal-900/10 bg-white px-6 py-4 shadow-xl">
          <div className="flex items-start justify-between gap-4">
            <p className="font-bold text-teal-900">Trưởng thôn Thanh Khê</p>
            <button
              type="button"
              aria-label="Đóng thoại"
              onClick={() => window.dispatchEvent(new Event("van-hai:close-dialog"))}
              className="pointer-events-auto -mr-2 -mt-1 rounded-full bg-slate-100 px-2.5 py-0.5 text-sm font-semibold text-slate-600 hover:bg-slate-200"
            >
              ✕
            </button>
          </div>
          <p className="mt-2 text-sm leading-6">
            Đạo hữu ngự kiếm tới được Thanh Khê Thôn, quả là có duyên. Thôn ta nằm giữa Biển Mây, dân làng sống
            nhờ linh khí quanh đảo, dạo này yêu thú quanh vùng bỗng nhiều hơn trước.
          </p>
          <p className="mt-2 text-sm leading-6">
            <span className="font-semibold">Nhiệm vụ đầu tiên:</span> bay một vòng quanh đảo, ghi nhớ vị trí bãi
            đáp và cổng đá, rồi quay lại gặp ta. Tu hành bắt đầu từ việc hiểu rõ nơi mình đứng.
          </p>
          <p className="mt-3 text-xs text-slate-500">E, Enter hoặc nút ✕ — đóng thoại</p>
        </div>
      )}
      {!hud.locked && (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
          <div className="rounded-2xl bg-white/85 px-8 py-6 text-center shadow-lg">
            <p className="text-xl font-bold">Ngự kiếm qua Biển Mây</p>
            <p className="mt-2 text-sm">{hud.mode !== "flying" ? "Nhấn vào màn hình để khóa chuột và đi bộ trên đảo" : "Nhấn vào màn hình để khóa chuột và bắt đầu bay"}</p>
            <p className="mt-3 text-xs leading-5 text-slate-600">
              Chuột lái · W/S ga · A/D nghiêng · Space tăng tốc · Shift lướt nhanh
              <br />
              E/Q nâng hạ · F đáp/cất cánh · C camera gần/xa · R về điểm xuất phát · Esc thoát khóa chuột
            </p>
          </div>
        </div>
      )}
    </main>
  );
}
