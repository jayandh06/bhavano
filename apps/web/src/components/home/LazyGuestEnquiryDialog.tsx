"use client";

import dynamic from "next/dynamic";
import { buildMarket } from "@/lib/marketRobots";

/** Whether Message works without an account here (US only). */
export const GUEST_ENQUIRIES = buildMarket().guestEnquiries;

/** Loaded when opened: every listing card can open it and almost none do. */
export const GuestEnquiryDialog = dynamic(() => import("./GuestEnquiryDialog").then((m) => m.GuestEnquiryDialog), { ssr: false });
