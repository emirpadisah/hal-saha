"use client";

import { useRouter } from "next/navigation";
import { LogOut } from "lucide-react";

import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { cn } from "@/lib/utils";

import { BottomNav } from "@/components/bottom-nav";

interface PageShellProps {
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  hideNav?: boolean;
}

export function PageShell({ title, subtitle, children, hideNav = false }: PageShellProps) {
  const router = useRouter();

  async function handleLogout() {
    const supabase = createSupabaseBrowserClient();
    await supabase.auth.signOut();
    router.replace("/login");
    router.refresh();
  }

  return (
    <div className="min-h-screen bg-[radial-gradient(circle_at_top,#F7FBF5,#EEF4EE_52%,#E8F0E8)] pb-24 md:pb-8">
      <div className="mx-auto w-full max-w-[1080px] px-3 pt-3 pb-6 sm:px-4 lg:px-6">
        <header className="mb-3 rounded-2xl bg-white/90 px-4 py-3 shadow-sm ring-1 ring-[#DDE7DC]">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h1 className="text-xl font-bold text-[#16392C]">{title}</h1>
              {subtitle ? <p className="text-sm text-[#5A7568]">{subtitle}</p> : null}
            </div>
            <button
              onClick={handleLogout}
              className={cn(
                "inline-flex min-h-11 min-w-11 items-center justify-center rounded-xl bg-[#F2F6F2] text-[#184E3B] transition hover:bg-[#E7EFE7]",
              )}
              aria-label="Çıkış yap"
              type="button"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </header>

        {!hideNav ? (
          <div className="mb-3 hidden md:block">
            <BottomNav mode="desktop" />
          </div>
        ) : null}

        <main className="mx-auto w-full max-w-[820px]">{children}</main>
      </div>
      {!hideNav ? <BottomNav mode="mobile" /> : null}
    </div>
  );
}
