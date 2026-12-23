"use client";

import dynamic from "next/dynamic";

/** Loaded when opened: every ad page can open it and most visits do not. */
export const CallbackRequestDialog = dynamic(() => import("./CallbackRequestDialog").then((m) => m.CallbackRequestDialog), { ssr: false });
