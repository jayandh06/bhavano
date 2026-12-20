import Image from "next/image";
import type { SponsoredProject } from "@bhavano/types/sponsored";

/** RERA's registration number, website and QR code, which every advertisement of a registered project has to carry. */
export function ReraDetails({ rera }: { rera: SponsoredProject["rera"] }) {
  return (
    <div className="flex items-center gap-2 rounded-lg border border-border bg-surface px-2.5 py-2 text-[11.5px] leading-[1.4] text-text">
      {rera.qrImage && <Image src={rera.qrImage} alt={`${rera.authority} QR code for this project`} width={64} height={64} unoptimized />}
      <div className="min-w-0">
        <div className="font-bold">RERA: {rera.number}</div>
        <div className="text-text-soft break-all">{rera.website.replace(/^https?:\/\//, "")}</div>
      </div>
    </div>
  );
}
