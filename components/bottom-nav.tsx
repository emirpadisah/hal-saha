"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  CalendarDays,
  CircleDollarSign,
  FileBarChart2,
  SlidersHorizontal,
  UsersRound,
} from "lucide-react";

import { cn } from "@/lib/utils";

const navItems = [
  { href: "/dashboard", label: "Takvim", icon: CalendarDays },
  { href: "/customers", label: "Müşteri", icon: UsersRound },
  { href: "/cash", label: "Kasa", icon: CircleDollarSign },
  { href: "/reports", label: "Rapor", icon: FileBarChart2 },
  { href: "/settings", label: "Ayarlar", icon: SlidersHorizontal },
];

interface BottomNavProps {
  mode?: "mobile" | "desktop";
}

export function BottomNav({ mode = "mobile" }: BottomNavProps) {
  const pathname = usePathname();

  if (mode === "desktop") {
    return (
      <nav className="hidden rounded-2xl border border-[#DDE7DC] bg-white/90 p-2 shadow-sm md:block">
        <ul className="grid grid-cols-5 gap-2">
          {navItems.map((item) => {
            const active = pathname === item.href;
            const Icon = item.icon;

            return (
              <li key={item.href}>
                <Link
                  href={item.href}
                  className={cn(
                    "flex min-h-11 items-center justify-center gap-2 rounded-xl px-3 text-sm font-semibold transition",
                    active
                      ? "bg-[#E8F1EA] text-[#184E3B]"
                      : "text-[#5F7A6D] hover:bg-[#F2F6F2]",
                  )}
                >
                  <Icon className="h-4 w-4" />
                  {item.label}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
    );
  }

  return (
    <nav className="fixed right-0 bottom-0 left-0 z-30 border-t border-[#DDE7DC] bg-white/95 backdrop-blur md:hidden">
      <ul className="mx-auto grid max-w-[520px] grid-cols-5 px-2 py-2">
        {navItems.map((item) => {
          const active = pathname === item.href;
          const Icon = item.icon;

          return (
            <li key={item.href}>
              <Link
                href={item.href}
                className={cn(
                  "flex min-h-12 flex-col items-center justify-center rounded-xl text-xs font-medium transition",
                  active
                    ? "bg-[#E8F1EA] text-[#184E3B]"
                    : "text-[#5F7A6D] hover:bg-[#F2F6F2]",
                )}
              >
                <Icon className="mb-1 h-4 w-4" />
                {item.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
