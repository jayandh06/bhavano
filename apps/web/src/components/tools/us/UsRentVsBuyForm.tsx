"use client";

import { useState } from "react";
import { formatUsd } from "@/lib/formatUsd";
import { calculateUsRentVsBuy } from "@/lib/usCalculatorFormulas";
import { CalculatorCard } from "../CalculatorCard";
import { NumberField } from "../NumberField";

export function UsRentVsBuyForm() {
  const [price, setPrice] = useState("400000");
  const [downPercent, setDownPercent] = useState("20");
  const [rate, setRate] = useState("6.5");
  const [term, setTerm] = useState("30");
  const [rent, setRent] = useState("2200");
  const [rentIncrease, setRentIncrease] = useState("3");
  const [appreciation, setAppreciation] = useState("3");
  const [ownershipPercent, setOwnershipPercent] = useState("2.5");
  const [buyingPercent, setBuyingPercent] = useState("3");
  const [sellingPercent, setSellingPercent] = useState("7");
  const [horizon, setHorizon] = useState("7");

  const years = Number(horizon) || 0;
  const result =
    Number(price) > 0 && Number(term) > 0 && years > 0 && Number(rent) > 0
      ? calculateUsRentVsBuy({
          propertyPrice: Number(price),
          downPaymentPercent: Number(downPercent) || 0,
          annualRatePercent: Number(rate) || 0,
          loanTenureYears: Number(term),
          currentMonthlyRent: Number(rent),
          annualRentEscalationPercent: Number(rentIncrease) || 0,
          annualPropertyAppreciationPercent: Number(appreciation) || 0,
          annualOwnershipCostPercent: Number(ownershipPercent) || 0,
          oneTimeBuyingCostPercent: Number(buyingPercent) || 0,
          sellingCostPercent: Number(sellingPercent) || 0,
          comparisonHorizonYears: years,
        })
      : null;

  return (
    <CalculatorCard
      resultLabel={result ? (result.difference >= 0 ? "Buying is cheaper by" : "Renting is cheaper by") : undefined}
      resultValue={
        result && (
          <>
            {formatUsd(Math.abs(result.difference))}
            <span className="block text-[13px] font-normal text-text-soft mt-1">
              Rent paid over {years} years: {formatUsd(result.totalRentCost)} · Net cost of buying: {formatUsd(result.netCostOfBuying)}, including{" "}
              {formatUsd(result.sellingCosts)} to sell
            </span>
          </>
        )
      }
    >
      <NumberField label="Home price" suffix="$" value={price} onChange={setPrice} />
      <NumberField label="Down payment" suffix="%" value={downPercent} onChange={setDownPercent} />
      <NumberField label="Interest rate" suffix="% a year" value={rate} onChange={setRate} />
      <NumberField label="Loan term" suffix="years" value={term} onChange={setTerm} min={1} />
      <NumberField label="Current rent" suffix="$ a month" value={rent} onChange={setRent} />
      <NumberField label="Rent increase" suffix="% a year" value={rentIncrease} onChange={setRentIncrease} />
      <NumberField label="Home value growth" suffix="% a year" value={appreciation} onChange={setAppreciation} />
      <NumberField label="Property tax, insurance and upkeep" suffix="% of value a year" value={ownershipPercent} onChange={setOwnershipPercent} />
      <NumberField label="Closing costs when buying" suffix="% of price" value={buyingPercent} onChange={setBuyingPercent} />
      <NumberField label="Costs when selling" suffix="% of value" value={sellingPercent} onChange={setSellingPercent} />
      <NumberField label="Compare over" suffix="years" value={horizon} onChange={setHorizon} min={1} />
    </CalculatorCard>
  );
}
