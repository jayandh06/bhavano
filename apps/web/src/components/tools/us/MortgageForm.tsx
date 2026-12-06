"use client";

import { useState } from "react";
import { formatUsd } from "@/lib/formatUsd";
import { calculateMortgagePayment } from "@/lib/usCalculatorFormulas";
import { CalculatorCard } from "../CalculatorCard";
import { NumberField } from "../NumberField";

export function MortgageForm() {
  const [price, setPrice] = useState("400000");
  const [downPayment, setDownPayment] = useState("80000");
  const [rate, setRate] = useState("6.5");
  const [years, setYears] = useState("30");
  const [taxPercent, setTaxPercent] = useState("1.1");
  const [insurance, setInsurance] = useState("1800");
  const [hoa, setHoa] = useState("0");
  const [pmiPercent, setPmiPercent] = useState("0.5");

  const homePrice = Number(price) || 0;
  const termYears = Number(years) || 0;
  const p = calculateMortgagePayment(homePrice, Number(downPayment) || 0, {
    annualRatePercent: Number(rate) || 0,
    termYears,
    propertyTaxPercent: Number(taxPercent) || 0,
    annualInsurance: Number(insurance) || 0,
    monthlyHoa: Number(hoa) || 0,
    pmiPercent: Number(pmiPercent) || 0,
  });

  return (
    <CalculatorCard
      resultLabel="Estimated monthly payment"
      resultValue={
        homePrice > 0 &&
        termYears > 0 && (
          <>
            {formatUsd(p.total)}
            <span className="block text-[13px] font-normal text-text-soft mt-1">
              Principal and interest {formatUsd(p.principalAndInterest)} · Property tax {formatUsd(p.propertyTax)} · Insurance{" "}
              {formatUsd(p.insurance)} · HOA {formatUsd(p.hoa)} · PMI {formatUsd(p.pmi)}
            </span>
            <span className="block text-[13px] font-normal text-text-soft mt-1">
              Loan amount {formatUsd(p.loanAmount)} · Total interest over {termYears} years{" "}
              {formatUsd(p.principalAndInterest * termYears * 12 - p.loanAmount)}
            </span>
          </>
        )
      }
    >
      <NumberField label="Home price" suffix="$" value={price} onChange={setPrice} />
      <NumberField label="Down payment" suffix="$" value={downPayment} onChange={setDownPayment} />
      <NumberField label="Interest rate" suffix="% a year" value={rate} onChange={setRate} />
      <NumberField label="Loan term" suffix="years" value={years} onChange={setYears} min={1} />
      <NumberField label="Property tax" suffix="% of price a year" value={taxPercent} onChange={setTaxPercent} />
      <NumberField label="Homeowners insurance" suffix="$ a year" value={insurance} onChange={setInsurance} />
      <NumberField label="HOA dues" suffix="$ a month" value={hoa} onChange={setHoa} />
      <NumberField label="PMI, if under 20% down" suffix="% of loan a year" value={pmiPercent} onChange={setPmiPercent} />
    </CalculatorCard>
  );
}
