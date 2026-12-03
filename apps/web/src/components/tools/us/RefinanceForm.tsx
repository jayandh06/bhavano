"use client";

import { useState } from "react";
import { formatUsd } from "@/lib/formatUsd";
import { calculateRefinance } from "@/lib/usCalculatorFormulas";
import { CalculatorCard } from "../CalculatorCard";
import { NumberField } from "../NumberField";

export function RefinanceForm() {
  const [balance, setBalance] = useState("300000");
  const [currentRate, setCurrentRate] = useState("7.25");
  const [yearsLeft, setYearsLeft] = useState("27");
  const [newRate, setNewRate] = useState("6.25");
  const [newTerm, setNewTerm] = useState("30");
  const [closingCosts, setClosingCosts] = useState("6000");

  const r =
    Number(balance) > 0 && Number(yearsLeft) > 0 && Number(newTerm) > 0
      ? calculateRefinance({
          balance: Number(balance),
          currentRatePercent: Number(currentRate) || 0,
          yearsRemaining: Number(yearsLeft),
          newRatePercent: Number(newRate) || 0,
          newTermYears: Number(newTerm),
          closingCosts: Number(closingCosts) || 0,
        })
      : null;

  return (
    <CalculatorCard
      resultLabel={r ? (r.monthlySavings >= 0 ? "Monthly payment goes down by" : "Monthly payment goes up by") : undefined}
      resultValue={
        r && (
          <>
            {formatUsd(Math.abs(r.monthlySavings))}
            <span className="block text-[13px] font-normal text-text-soft mt-1">
              Now {formatUsd(r.currentPayment)} · New {formatUsd(r.newPayment)} (principal and interest)
            </span>
            <span className="block text-[13px] font-normal text-text-soft mt-1">
              {r.breakEvenMonths === null ? "The closing costs are not recovered." : `Closing costs recovered in ${r.breakEvenMonths} months.`}{" "}
              Over the life of the loans you {r.lifetimeSavings >= 0 ? "save" : "pay an extra"} {formatUsd(Math.abs(r.lifetimeSavings))}.
            </span>
          </>
        )
      }
    >
      <NumberField label="Loan balance left" suffix="$" value={balance} onChange={setBalance} />
      <NumberField label="Current interest rate" suffix="% a year" value={currentRate} onChange={setCurrentRate} />
      <NumberField label="Years left" suffix="years" value={yearsLeft} onChange={setYearsLeft} min={1} />
      <NumberField label="New interest rate" suffix="% a year" value={newRate} onChange={setNewRate} />
      <NumberField label="New loan term" suffix="years" value={newTerm} onChange={setNewTerm} min={1} />
      <NumberField label="Refinance closing costs" suffix="$" value={closingCosts} onChange={setClosingCosts} />
    </CalculatorCard>
  );
}
