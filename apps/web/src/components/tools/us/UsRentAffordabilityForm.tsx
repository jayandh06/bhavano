"use client";

import { useState } from "react";
import { formatUsd } from "@/lib/formatUsd";
import { calculateMaxAffordableRent } from "@/lib/calculatorFormulas";
import { CalculatorCard } from "../CalculatorCard";
import { NumberField } from "../NumberField";

export function UsRentAffordabilityForm() {
  const [income, setIncome] = useState("6000");
  const [percent, setPercent] = useState("30");

  const monthlyIncome = Number(income) || 0;
  const rent = calculateMaxAffordableRent(monthlyIncome, Number(percent) || 0);

  return (
    <CalculatorCard
      resultLabel="Suggested maximum rent"
      resultValue={
        monthlyIncome > 0 && (
          <>
            {formatUsd(rent)} a month
            <span className="block text-[13px] font-normal text-text-soft mt-1">
              A landlord asking for income of three times the rent would accept up to {formatUsd(monthlyIncome / 3)}.
            </span>
          </>
        )
      }
    >
      <NumberField label="Income before tax" suffix="$ a month" value={income} onChange={setIncome} />
      <NumberField label="Share of income for rent" suffix="%" value={percent} onChange={setPercent} />
    </CalculatorCard>
  );
}
