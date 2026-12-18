import Link from "next/link";
import { REALMS } from "@van-hai/game-data";

export default function HomePage() {
  return (
    <main className="mx-auto flex min-h-screen max-w-3xl flex-col items-center justify-center gap-6 px-6 text-center">
      <h1 className="text-5xl font-bold">Vân Hải Vấn Đạo</h1>
      <p className="text-lg text-slate-600">
        Ngự kiếm trên biển mây, qua thôn làng, tông môn và thiên kiếp để tìm đường trường sinh.
      </p>
      <Link href="/play" className="rounded-full bg-teal-600 px-8 py-3 font-semibold text-white">
        Vào game
      </Link>
      <p className="text-sm text-slate-500">
        Cảnh giới: {REALMS.map((realm) => realm.name).join(" → ")}
      </p>
    </main>
  );
}
