"use client";

import { PHOTO_ACCEPT_FILES } from "@/lib/uploadLimits";

/** Offered once a photo could not be opened on Android: a second picker that goes through the Files app instead of Android's own photo
 * picker, which can hand Chrome a file it cannot read. See docs/plans/photo-format-support.md. */
export function PhotoFilesFallback({ onOpen, onFiles }: { onOpen?: () => void; onFiles: (files: FileList | null) => void }) {
  return (
    <div className="mt-2">
      <label
        data-photo-files-fallback
        className="relative inline-flex items-center justify-center min-h-[44px] px-4 rounded-lg border border-green text-green text-sm font-bold cursor-pointer focus-within:ring-2 focus-within:ring-green"
      >
        <input
          type="file"
          accept={PHOTO_ACCEPT_FILES}
          multiple
          className="sr-only"
          onClick={onOpen}
          onChange={(e) => {
            onFiles(e.target.files);
            e.target.value = "";
          }}
        />
        Choose from Files instead
      </label>
      <p className="text-xs text-muted mt-1 mb-0">Opens your phone&apos;s Files app, which can often open photos the gallery can&apos;t.</p>
    </div>
  );
}
