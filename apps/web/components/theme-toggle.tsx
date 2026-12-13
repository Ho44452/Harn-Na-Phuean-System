"use client"

import { useTheme } from "next-themes"

export function ThemeToggle() {
  const { resolvedTheme, setTheme } = useTheme()
  const isDark = resolvedTheme === "dark"

  return (
    <button
      type="button"
      onClick={() => setTheme(isDark ? "light" : "dark")}
      aria-label="สลับโหมดสี"
      className="inline-flex h-9 items-center rounded-full border border-neutral-300 px-3 text-xs font-medium text-neutral-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-950 dark:border-white/20 dark:text-neutral-200 dark:focus-visible:outline-white"
    >
      {isDark ? "โหมดสว่าง" : "โหมดมืด"}
    </button>
  )
}
