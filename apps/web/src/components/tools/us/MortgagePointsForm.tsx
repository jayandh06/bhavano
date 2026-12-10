"use client";

import { useState } from "react";
import { formatUsd } from "@/lib/formatUsd";
import { calculateMortgagePoints } from "@/lib/usCalculatorFormulas";
import { CalculatorCard } from "../CalculatorCard";
import { NumberField } from "../NumberField";
import { ResultNote } from "./ResultNote";

export function MortgagePointsForm() {
  const [loan, setLoan] = useState("320000");
  const [years, setYears] = useState("30");
  const [baseRate, setBaseRate] = useState("6.75");
  const [points, setPoints] = useState("1");
  const [pointsRate, setPointsRate] = useState("6.5");
  const [kept, setKept] = useState("7");

  const loanAmount = Number(loan) || 0;
  const termYears = Number(years) || 0;
  const r =
    loanAmount > 0 && termYears > 0
      ? calculateMortgagePoints({
          loanAmount,
          termYears,
          baseRatePercent: Number(baseRate) || 0,
          pointsRatePercent: Number(pointsRate) || 0,
          points: Number(points) || 0,
          yearsKept: Number(kept) || 0,
        })
      : null;

  return (
    <CalculatorCard
      resultLabel={r ? "Break-even point" : undefined}
      resultValue={
        r && (
          <>
            {r.breakEvenMonths === null ? "Never" : `${r.breakEvenMonths} months`}
            <ResultNote>
              Points cost {formatUsd(r.cost)} up front. Payment {formatUsd(r.basePayment)} without, {formatUsd(r.pointsPayment)} with: {formatUsd(r.monthlySavings)} less a
              month.
            </ResultNote>
            <ResultNote>
              Keeping the loan {Number(kept) || 0} years, the points {r.netSavings >= 0 ? "save" : "cost"} you {formatUsd(Math.abs(r.netSavings))} overall.
            </ResultNote>
          </>
        )
      }
    >
      <NumberField label="Loan amount" suffix="$" value={loan} onChange={setLoan} />
      <NumberField label="Loan term" suffix="years" value={years} onChange={setYears} min={1} />
      <NumberField label="Rate with no points" suffix="% a year" value={baseRate} onChange={setBaseRate} />
      <NumberField label="Points bought" suffix="1 point = 1% of the loan" value={points} onChange={setPoints} />
      <NumberField label="Rate with those points" suffix="% a year" value={pointsRate} onChange={setPointsRate} />
      <NumberField label="Years you expect to keep the loan" suffix="years" value={kept} onChange={setKept} />
    </CalculatorCard>
  );
}
