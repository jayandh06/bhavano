"use client";

import { useState } from "react";
import { formatUsd } from "@/lib/formatUsd";
import { calculateRentalProperty } from "@/lib/usCalculatorFormulas";
import { CalculatorCard } from "../CalculatorCard";
import { NumberField } from "../NumberField";
import { ResultNote } from "./ResultNote";

const pct = (v: number) => `${v.toFixed(1)}%`;

export function RentalPropertyForm() {
  const [price, setPrice] = useState("300000");
  const [downPercent, setDownPercent] = useState("25");
  const [closing, setClosing] = useState("9000");
  const [rate, setRate] = useState("7");
  const [years, setYears] = useState("30");
  const [rent, setRent] = useState("2400");
  const [vacancy, setVacancy] = useState("5");
  const [tax, setTax] = useState("3600");
  const [insurance, setInsurance] = useState("1500");
  const [hoa, setHoa] = useState("0");
  const [maintenance, setMaintenance] = useState("8");
  const [management, setManagement] = useState("8");

  const homePrice = Number(price) || 0;
  const r =
    homePrice > 0
      ? calculateRentalProperty({
          price: homePrice,
          downPaymentPercent: Number(downPercent) || 0,
          closingCosts: Number(closing) || 0,
          annualRatePercent: Number(rate) || 0,
          termYears: Number(years) || 0,
          monthlyRent: Number(rent) || 0,
          vacancyPercent: Number(vacancy) || 0,
          annualPropertyTax: Number(tax) || 0,
          annualInsurance: Number(insurance) || 0,
          monthlyHoa: Number(hoa) || 0,
          maintenancePercent: Number(maintenance) || 0,
          managementPercent: Number(management) || 0,
        })
      : null;

  return (
    <CalculatorCard
      resultLabel={r ? (r.monthlyCashFlow >= 0 ? "Monthly cash flow" : "Monthly shortfall") : undefined}
      resultValue={
        r && (
          <>
            {formatUsd(Math.abs(r.monthlyCashFlow))}
            <ResultNote>
              Cap rate {pct(r.capRatePercent)} · Cash-on-cash return {r.cashOnCashPercent === null ? "n/a" : pct(r.cashOnCashPercent)}
            </ResultNote>
            <ResultNote>
              Net operating income {formatUsd(r.netOperatingIncome)} a year, after {formatUsd(r.operatingExpenses)} of expenses. Mortgage{" "}
              {formatUsd(r.monthlyMortgage)} a month. Cash invested {formatUsd(r.cashInvested)}.
            </ResultNote>
          </>
        )
      }
    >
      <NumberField label="Purchase price" suffix="$" value={price} onChange={setPrice} />
      <NumberField label="Down payment" suffix="% of price" value={downPercent} onChange={setDownPercent} />
      <NumberField label="Closing and repair costs at purchase" suffix="$" value={closing} onChange={setClosing} />
      <NumberField label="Interest rate" suffix="% a year" value={rate} onChange={setRate} />
      <NumberField label="Loan term" suffix="years" value={years} onChange={setYears} min={1} />
      <NumberField label="Monthly rent" suffix="$" value={rent} onChange={setRent} />
      <NumberField label="Vacancy" suffix="% of rent" value={vacancy} onChange={setVacancy} />
      <NumberField label="Property tax" suffix="$ a year" value={tax} onChange={setTax} />
      <NumberField label="Insurance" suffix="$ a year" value={insurance} onChange={setInsurance} />
      <NumberField label="HOA dues" suffix="$ a month" value={hoa} onChange={setHoa} />
      <NumberField label="Maintenance and repairs" suffix="% of rent" value={maintenance} onChange={setMaintenance} />
      <NumberField label="Property management" suffix="% of collected rent" value={management} onChange={setManagement} />
    </CalculatorCard>
  );
}
