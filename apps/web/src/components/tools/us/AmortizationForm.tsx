"use client";

import { useState } from "react";
import { formatUsd } from "@/lib/formatUsd";
import { calculateExtraPayment } from "@/lib/usCalculatorFormulas";
import { CalculatorCard } from "../CalculatorCard";
import { NumberField } from "../NumberField";
import { ResultNote } from "./ResultNote";

function yearsAndMonths(months: number): string {
  const y = Math.floor(months / 12);
  const m = months % 12;
  const parts = [y ? `${y} year${y === 1 ? "" : "s"}` : "", m ? `${m} month${m === 1 ? "" : "s"}` : ""].filter(Boolean);
  return parts.join(" ") || "0 months";
}

export function AmortizationForm() {
  const [loan, setLoan] = useState("320000");
  const [rate, setRate] = useState("6.5");
  const [years, setYears] = useState("30");
  const [extra, setExtra] = useState("200");

  const loanAmount = Number(loan) || 0;
  const termYears = Number(years) || 0;
  const r = loanAmount > 0 && termYears > 0 ? calculateExtraPayment(loanAmount, Number(rate) || 0, termYears, Number(extra) || 0) : null;

  return (
    <div className="flex flex-col gap-5">
      <CalculatorCard
        resultLabel={r ? "Monthly principal and interest" : undefined}
        resultValue={
          r && (
            <>
              {formatUsd(r.payment)}
              {r.monthsSaved > 0 ? (
                <ResultNote>
                  Paying {formatUsd(Number(extra) || 0)} more a month clears the loan in {yearsAndMonths(r.months)}, {yearsAndMonths(r.monthsSaved)} sooner,
                  and saves {formatUsd(r.interestSaved)} in interest.
                </ResultNote>
              ) : (
                <ResultNote>Paid off in {yearsAndMonths(r.months)}.</ResultNote>
              )}
              <ResultNote>Total interest: {formatUsd(r.totalInterest)}</ResultNote>
            </>
          )
        }
      >
        <NumberField label="Loan amount" suffix="$" value={loan} onChange={setLoan} />
        <NumberField label="Interest rate" suffix="% a year" value={rate} onChange={setRate} />
        <NumberField label="Loan term" suffix="years" value={years} onChange={setYears} min={1} />
        <NumberField label="Extra toward principal" suffix="$ a month" value={extra} onChange={setExtra} />
      </CalculatorCard>
      {r && r.schedule.length > 0 && (
        <div className="overflow-x-auto max-w-[560px]">
          <table className="w-full text-[13px] border-collapse">
            <caption className="text-left font-bold mb-2">Year-by-year schedule</caption>
            <thead>
              <tr className="text-text-soft text-right">
                <th className="text-left font-semibold py-1.5 pr-2">Year</th>
                <th className="font-semibold py-1.5 px-2">Principal</th>
                <th className="font-semibold py-1.5 px-2">Interest</th>
                <th className="font-semibold py-1.5 pl-2">Balance</th>
              </tr>
            </thead>
            <tbody>
              {r.schedule.map((y) => (
                <tr key={y.year} className="border-t border-border text-right tabular-nums">
                  <td className="text-left py-1.5 pr-2">{y.year}</td>
                  <td className="py-1.5 px-2">{formatUsd(y.principal)}</td>
                  <td className="py-1.5 px-2">{formatUsd(y.interest)}</td>
                  <td className="py-1.5 pl-2">{formatUsd(y.balance)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
