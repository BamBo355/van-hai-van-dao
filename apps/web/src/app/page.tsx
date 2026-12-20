import Link from "next/link";
import { REALMS } from "@van-hai/game-data";

export default function HomePage() {
  return (
    <main className="relative flex min-h-screen flex-col items-center justify-center overflow-hidden px-6 text-center text-white">
      {/* Trời bình minh + biển mây vẽ bằng CSS gradient (TASK-018). */}
      <div className="absolute inset-0 bg-[linear-gradient(180deg,#1d4e79_0%,#5b93c4_34%,#a8c8e2_52%,#f2c99a_72%,#f9e3c2_100%)]" />
      <div className="absolute left-[16%] top-[16%] h-44 w-44 rounded-full bg-[radial-gradient(circle,rgba(255,236,200,0.95)_0%,rgba(255,205,140,0.45)_38%,transparent_70%)]" />
      <div className="absolute -left-24 bottom-[16%] h-36 w-[55%] rounded-[100%] bg-white/55 blur-2xl" />
      <div className="absolute -right-20 bottom-[8%] h-44 w-[60%] rounded-[100%] bg-white/65 blur-2xl" />
      <div className="absolute left-[8%] bottom-[2%] h-32 w-[70%] rounded-[100%] bg-[#fdf3e3]/80 blur-xl" />
      <div className="absolute right-[18%] top-[30%] h-20 w-[34%] rounded-[100%] bg-white/35 blur-2xl" />
      {/* Đảo lơ lửng cách điệu */}
      <div className="absolute left-[10%] top-[38%] hidden md:block">
        <div className="h-3 w-36 rounded-[100%] bg-[#5d8a5e]" />
        <div className="mx-auto h-0 w-0 border-x-[58px] border-t-[74px] border-x-transparent border-t-[#7a6a58]" />
      </div>
      <div className="absolute right-[9%] top-[30%] hidden scale-75 md:block">
        <div className="h-3 w-36 rounded-[100%] bg-[#6b9a68]" />
        <div className="mx-auto h-0 w-0 border-x-[58px] border-t-[74px] border-x-transparent border-t-[#8a7a68]" />
      </div>

      <div className="relative flex max-w-3xl flex-col items-center gap-6 rounded-[2rem] border border-white/25 bg-slate-950/30 px-10 py-12 shadow-2xl backdrop-blur-md">
        <p className="text-xs font-medium uppercase tracking-[0.45em] text-amber-200/90">
          Sea of Clouds · Path to Immortality
        </p>
        <h1 className="text-6xl font-light tracking-wide drop-shadow-[0_2px_18px_rgba(0,0,0,0.35)]">
          Vân Hải Vấn Đạo
        </h1>
        <p className="max-w-xl text-lg font-light leading-relaxed text-white/85">
          Ngự kiếm trên biển mây, qua thôn làng, tông môn và thiên kiếp để tìm đường trường sinh.
        </p>
        <Link
          href="/play"
          className="rounded-full bg-gradient-to-r from-teal-600 to-teal-400 px-10 py-3.5 font-medium tracking-wide text-white shadow-[0_0_36px_rgba(20,184,166,0.45)] transition hover:brightness-110"
        >
          Vào game
        </Link>
        <div className="flex flex-wrap items-center justify-center gap-2 text-xs text-white/75">
          {REALMS.map((realm, i) => (
            <span key={realm.id} className="flex items-center gap-2">
              <span className="rounded-full border border-white/25 bg-white/10 px-3 py-1">{realm.name}</span>
              {i < REALMS.length - 1 && <span className="text-amber-200/70">→</span>}
            </span>
          ))}
        </div>
      </div>
    </main>
  );
}
