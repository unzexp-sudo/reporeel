"use client";

import { useState } from "react";
import { TopNav } from "@/components/layout/top-nav";
import { BottomTabs } from "@/components/layout/bottom-tabs";
import { CommandPalette } from "@/components/search/command-palette";
import { Footer } from "@/components/layout/footer";

export function AppShell({ children }: { children: React.ReactNode }) {
  const [paletteOpen, setPaletteOpen] = useState(false);

  return (
    <div className="flex min-h-dvh flex-col">
      <TopNav onOpenSearch={() => setPaletteOpen(true)} />
      <main id="main" className="flex-1 pb-16 sm:pb-0">
        {children}
      </main>
      <Footer />
      <BottomTabs />
      <CommandPalette open={paletteOpen} onOpenChange={setPaletteOpen} />
    </div>
  );
}
