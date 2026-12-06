"use client";

import { useState } from "react";
import { formatUsd } from "@/lib/formatUsd";
import { calculateSaleProceeds } from "@/lib/usCalculatorFormulas";
import { CalculatorCard } from "../CalculatorCard";
import { NumberField } from "../NumberField";

export function SaleProceedsForm() {
  const [salePrice, setSalePrice] = useState("450000");
  const [payoff, setPayoff] = useState("280000");
  const [commission, setCommission] = useState("5");
  const [closing, setClosing] = useState("2");
  const [other, setOther] = useState("5000");

  const price = Number(salePrice) || 0;
  const r = calculateSaleProceeds({
    salePrice: price,
    mortgagePayoff: Number(payoff) || 0,
    commissionPercent: Number(commission) || 0,
    closingCostPercent: Number(closing) || 0,
    otherCosts: Number(other) || 0,
  });

  return (
    <CalculatorCard
      resultLabel={r.netProceeds >= 0 ? "Estimated money to you" : "Estimated shortfall at closing"}
      resultValue={
        price > 0 && (
          <>
            {formatUsd(Math.abs(r.netProceeds))}
            <span className="block text-[13px] font-normal text-text-soft mt-1">
              Agent commission {formatUsd(r.commission)} · Other closing costs {formatUsd(r.closingCosts)}
            </span>
          </>
        )
      }
    >
      <NumberField label="Sale price" suffix="$" value={salePrice} onChange={setSalePrice} />
      <NumberField label="Mortgage payoff" suffix="$" value={payoff} onChange={setPayoff} />
      <NumberField label="Agent commission, if any" suffix="% of price" value={commission} onChange={setCommission} />
      <NumberField label="Seller closing costs" suffix="% of price" value={closing} onChange={setClosing} />
      <NumberField label="Repairs and credits to the buyer" suffix="$" value={other} onChange={setOther} />
    </CalculatorCard>
  );
}
