"use client";

import { useState } from "react";
import { formatUsd } from "@/lib/formatUsd";
import { calculateMortgagePayment, maxHomePrice, maxHousingPayment, type HousingCosts } from "@/lib/usCalculatorFormulas";
import { CalculatorCard } from "../CalculatorCard";
import { NumberField } from "../NumberField";

export function HomeAffordabilityForm() {
  const [income, setIncome] = useState("100000");
  const [debts, setDebts] = useState("500");
  const [downPayment, setDownPayment] = useState("60000");
  const [rate, setRate] = useState("6.5");
  const [years, setYears] = useState("30");
  const [taxPercent, setTaxPercent] = useState("1.1");
  const [insurance, setInsurance] = useState("1800");
  const [hoa, setHoa] = useState("0");
  const [pmiPercent, setPmiPercent] = useState("0.5");
  const [frontEnd, setFrontEnd] = useState("28");
  const [backEnd, setBackEnd] = useState("36");

  const annualIncome = Number(income) || 0;
  const down = Number(downPayment) || 0;
  const costs: HousingCosts = {
    annualRatePercent: Number(rate) || 0,
    termYears: Number(years) || 0,
    propertyTaxPercent: Number(taxPercent) || 0,
    annualInsurance: Number(insurance) || 0,
    monthlyHoa: Number(hoa) || 0,
    pmiPercent: Number(pmiPercent) || 0,
  };
  const budget = maxHousingPayment(annualIncome, Number(debts) || 0, Number(frontEnd) || 0, Number(backEnd) || 0);
  const price = maxHomePrice(budget, down, costs);
  const payment = price > 0 ? calculateMortgagePayment(price, down, costs) : null;

  return (
    <CalculatorCard
      resultLabel="Home price you could afford"
      resultValue={
        annualIncome > 0 &&
        costs.termYears > 0 && (
          <>
            {formatUsd(price)}
            <span className="block text-[13px] font-normal text-text-soft mt-1">
              {payment
                ? `Monthly payment ${formatUsd(payment.total)} on a loan of ${formatUsd(payment.loanAmount)}`
                : "These debts and costs leave no room for a housing payment."}
            </span>
          </>
        )
      }
    >
      <NumberField label="Household income before tax" suffix="$ a year" value={income} onChange={setIncome} />
      <NumberField label="Other debt payments" suffix="$ a month" value={debts} onChange={setDebts} />
      <NumberField label="Down payment" suffix="$" value={downPayment} onChange={setDownPayment} />
      <NumberField label="Interest rate" suffix="% a year" value={rate} onChange={setRate} />
      <NumberField label="Loan term" suffix="years" value={years} onChange={setYears} min={1} />
      <NumberField label="Property tax" suffix="% of price a year" value={taxPercent} onChange={setTaxPercent} />
      <NumberField label="Homeowners insurance" suffix="$ a year" value={insurance} onChange={setInsurance} />
      <NumberField label="HOA dues" suffix="$ a month" value={hoa} onChange={setHoa} />
      <NumberField label="PMI, if under 20% down" suffix="% of loan a year" value={pmiPercent} onChange={setPmiPercent} />
      <NumberField label="Limit on housing costs" suffix="% of income" value={frontEnd} onChange={setFrontEnd} />
      <NumberField label="Limit on all debts" suffix="% of income" value={backEnd} onChange={setBackEnd} />
    </CalculatorCard>
  );
}
