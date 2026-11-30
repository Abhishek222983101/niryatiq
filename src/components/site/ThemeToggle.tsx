"use client";

import { useTheme } from "next-themes";
import { useEffect, useState } from "react";
import { Moon, Sun } from "lucide-react";
import { cn } from "@/lib/utils";

export function ThemeToggle({ className }: { className?: string }) {
  const { resolvedTheme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);
  // eslint-disable-next-line react-hooks/set-state-in-effect -- avoid a hydration mismatch on the icon
  useEffect(() => setMounted(true), []);
  const dark = mounted && resolvedTheme === "dark";
  return (
    <button
      type="button"
      onClick={() => setTheme(dark ? "light" : "dark")}
      aria-label={dark ? "Switch to light mode" : "Switch to dark mode"}
      className={cn(
        "relative inline-flex size-9 items-center justify-center overflow-hidden rounded-md border border-hairline text-muted-foreground transition-colors hover:bg-muted hover:text-foreground",
        className,
      )}
    >
      <Sun className={cn("absolute size-4 transition-all duration-300", dark ? "translate-y-0 opacity-100" : "-translate-y-6 opacity-0")} strokeWidth={1.75} />
      <Moon className={cn("absolute size-4 transition-all duration-300", dark ? "translate-y-6 opacity-0" : "translate-y-0 opacity-100")} strokeWidth={1.75} />
    </button>
  );
}
