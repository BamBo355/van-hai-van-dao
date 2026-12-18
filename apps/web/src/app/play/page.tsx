"use client";

import { useEffect, useRef } from "react";
import { Client } from "@colyseus/sdk";
import { createScene } from "@/game/createScene";
import { useHudStore } from "@/hud/store";

export default function PlayPage() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const connection = useHudStore((state) => state.connection);
  const location = useHudStore((state) => state.location);
  const setConnection = useHudStore((state) => state.setConnection);

  useEffect(() => {
    if (!canvasRef.current) return;
    return createScene(canvasRef.current);
  }, []);

  useEffect(() => {
    let cancelled = false;
    setConnection("connecting");
    const endpoint = process.env.NEXT_PUBLIC_GAME_SERVER_URL ?? "ws://localhost:2567";
    new Client(endpoint)
      .joinOrCreate("lobby")
      .then((room) => {
        // Đăng ký handler welcome trước nhánh cancelled: StrictMode mount hai
        // lần, room đầu bị hủy vẫn nhận welcome và SDK sẽ cảnh báo
        // onMessage chưa đăng ký nếu không có handler.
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
  }, [setConnection]);

  return (
    <main className="relative h-screen w-screen overflow-hidden">
      <canvas ref={canvasRef} className="block h-full w-full" />
      <div className="absolute left-4 top-4 rounded-xl bg-white/80 px-4 py-3 text-sm shadow">
        <p className="font-semibold">{location}</p>
        <p>
          Máy chủ:{" "}
          {connection === "online" ? "đã kết nối" : connection === "connecting" ? "đang kết nối…" : "chưa kết nối"}
        </p>
      </div>
    </main>
  );
}
