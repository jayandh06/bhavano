"use client";

import { useState } from "react";
import { formatUsd } from "@/lib/formatUsd";
import { calculateHomeEquity } from "@/lib/usCalculatorFormulas";
import { CalculatorCard } from "../CalculatorCard";
import { NumberField } from "../NumberField";
import { ResultNote } from "./ResultNote";

export function HomeEquityForm() {
  const [value, setValue] = useState("450000");
  const [balance, setBalance] = useState("250000");
  const [cltv, setCltv] = useState("85");
  const [rate, setRate] = useState("8.5");
  const [years, setYears] = useState("15");

  const homeValue = Number(value) || 0;
  const r =
    homeValue > 0
      ? calculateHomeEquity({
          homeValue,
          mortgageBalance: Number(balance) || 0,
          maxCombinedLtvPercent: Number(cltv) || 0,
          annualRatePercent: Number(rate) || 0,
          termYears: Number(years) || 0,
        })
      : null;

  return (
    <CalculatorCard
      resultLabel={r ? "You may be able to borrow up to" : undefined}
      resultValue={
        r && (
          <>
            {formatUsd(r.borrowable)}
            <ResultNote>
              Your equity: {formatUsd(r.equity)} ({r.equityPercent.toFixed(0)}% of the home&apos;s value).
            </ResultNote>
            {r.borrowable > 0 ? (
              <ResultNote>
                Borrowing all of it as a loan over {Number(years) || 0} years: about {formatUsd(r.monthlyPayment)} a month.
              </ResultNote>
            ) : (
              <ResultNote>Your mortgage is already at or above the lender&apos;s limit.</ResultNote>
            )}
          </>
        )
      }
    >
      <NumberField label="Home value" suffix="$" value={value} onChange={setValue} />
      <NumberField label="Mortgage balance left" suffix="$" value={balance} onChange={setBalance} />
      <NumberField label="Lender's combined loan-to-value limit" suffix="%" value={cltv} onChange={setCltv} />
      <NumberField label="Home equity loan rate" suffix="% a year" value={rate} onChange={setRate} />
      <NumberField label="Repayment term" suffix="years" value={years} onChange={setYears} min={1} />
    </CalculatorCard>
  );
}
