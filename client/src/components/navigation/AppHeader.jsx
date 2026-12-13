import React from "react";
import { AudioLines } from "lucide-react";
import { Link, NavLink } from "react-router-dom";

const PAGES = [
  ["/", "Chord finder"],
  ["/gesture", "Gesture synth"],
  ["/practice", "Practice"],
  ["/learn", "Learn"],
];

export default function AppHeader() {
  return (
    <header className="flex h-[70px] items-center gap-[62px] border-b border-[#eeeae4] bg-white px-[max(calc((100vw-1160px)/2),32px)] max-[800px]:gap-6 max-[800px]:px-5 max-[560px]:h-[60px]">
      <Link
        className="flex items-center gap-[9px] font-display text-[14px] font-extrabold tracking-[1.2px] text-[#3a2b21] no-underline"
        to="/"
      >
        <span className="grid h-8 w-8 place-items-center rounded-[10px] bg-[#6c4936] text-white">
          <AudioLines size={20} />
        </span>
        <span>
          TONEWOOD<span className="text-[#b77c55]">.</span>
        </span>
      </Link>
      <nav
        aria-label="Primary navigation"
        className="flex h-full flex-1 items-center gap-[35px] max-[800px]:gap-4 max-[560px]:hidden"
      >
        {PAGES.map(([path, label]) => (
          <NavLink
            key={path}
            to={path}
            end={path === "/"}
            className={({ isActive }) =>
              `relative flex h-full items-center text-[13px] font-medium text-[#887f76] no-underline after:absolute after:bottom-0 after:left-0 after:right-0 after:h-0.5 after:bg-[#805b42] after:content-[''] ${
                isActive
                  ? "font-bold text-[#533b2b] after:block"
                  : "after:hidden"
              }`
            }
          >
            {label}
            {path === "/gesture" && (
              <span className="rounded-[5px] bg-[#f2ebe3] px-[5px] py-[3px] text-[8px] font-extrabold tracking-[0.5px] text-[#8b6547]">
                NEW
              </span>
            )}
          </NavLink>
        ))}
      </nav>
      <span
        role="img"
        aria-label="User profile: JD"
        className="ml-auto grid h-[34px] w-[34px] place-items-center rounded-full bg-[#eee5dc] text-[11px] font-bold text-[#62452f]"
      >
        JD
      </span>
    </header>
  );
}
