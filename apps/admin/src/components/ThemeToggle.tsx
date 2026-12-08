"use client";

import { useState } from "react";
import { THEME_COOKIE, nextTheme, themeAttribute, type AdminTheme } from "@/lib/theme";

const LABELS: Record<AdminTheme, { icon: string; text: string }> = {
  system: { icon: "◐", text: "System" },
  light: { icon: "☀", text: "Light" },
  dark: { icon: "☾", text: "Dark" },
};

/** Cycles System → Light → Dark. Writes the cookie the root layout reads (so the next page arrives already in the
 * right theme) and flips `<html data-theme>` straight away, without a reload. */
export function ThemeToggle({ initial }: { initial: AdminTheme }) {
  const [theme, setTheme] = useState<AdminTheme>(initial);
  const next = nextTheme(theme);

  function onClick() {
    setTheme(next);
    document.cookie = `${THEME_COOKIE}=${next}; path=/; max-age=31536000; samesite=lax`;
    const attr = themeAttribute(next);
    if (attr) document.documentElement.dataset.theme = attr;
    else delete document.documentElement.dataset.theme;
  }

  return (
    <button
      type="button"
      className="admin-nav-logout admin-nav-theme"
      onClick={onClick}
      title={`Theme: ${LABELS[theme].text}. Click for ${LABELS[next].text}.`}
      aria-label={`Colour theme: ${LABELS[theme].text}. Switch to ${LABELS[next].text}.`}
    >
      <span aria-hidden="true">{LABELS[theme].icon}</span>
      <span>{LABELS[theme].text}</span>
    </button>
  );
}
