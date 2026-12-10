"use client";

import { useState } from "react";
import { calculateDebtToIncome } from "@/lib/usCalculatorFormulas";
import { CalculatorCard } from "../CalculatorCard";
import { NumberField } from "../NumberField";
import { ResultNote } from "./ResultNote";

const pct = (v: number) => `${v.toFixed(1)}%`;

/** General reference points, not any one lender's rules. */
function band(backEnd: number): string {
  if (backEnd <= 36) return "At or under 36%, the level many lenders prefer.";
  if (backEnd <= 43) return "Between 36% and 43%. Many loans are still possible, often with closer review.";
  if (backEnd <= 50) return "Between 43% and 50%. Only some loan programs allow this, usually with strong credit or savings.";
  return "Above 50%. Most mortgage programs will not approve this.";
}

export function DebtToIncomeForm() {
  const [income, setIncome] = useState("8000");
  const [housing, setHousing] = useState("2200");
  const [car, setCar] = useState("450");
  const [student, setStudent] = useState("300");
  const [cards, setCards] = useState("100");
  const [other, setOther] = useState("0");

  const otherDebts = [car, student, cards, other].reduce((s, v) => s + (Number(v) || 0), 0);
  const r = calculateDebtToIncome(Number(income) || 0, Number(housing) || 0, otherDebts);

  return (
    <CalculatorCard
      resultLabel={r ? "Debt-to-income ratio (all debts)" : undefined}
      resultValue={
        r && (
          <>
            {pct(r.backEndPercent)}
            <ResultNote>Housing alone: {pct(r.frontEndPercent)} (28% is a common guideline).</ResultNote>
            <ResultNote>{band(r.backEndPercent)}</ResultNote>
          </>
        )
      }
    >
      <NumberField label="Gross monthly income, before tax" suffix="$" value={income} onChange={setIncome} />
      <NumberField label="Housing payment: mortgage or rent, tax, insurance, HOA" suffix="$ a month" value={housing} onChange={setHousing} />
      <NumberField label="Car loans" suffix="$ a month" value={car} onChange={setCar} />
      <NumberField label="Student loans" suffix="$ a month" value={student} onChange={setStudent} />
      <NumberField label="Credit card minimum payments" suffix="$ a month" value={cards} onChange={setCards} />
      <NumberField label="Other debts: personal loans, child support" suffix="$ a month" value={other} onChange={setOther} />
    </CalculatorCard>
  );
}
