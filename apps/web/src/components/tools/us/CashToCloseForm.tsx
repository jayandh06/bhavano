"use client";

import { useState } from "react";
import { formatUsd } from "@/lib/formatUsd";
import { calculateCashToClose } from "@/lib/usCalculatorFormulas";
import { CalculatorCard } from "../CalculatorCard";
import { NumberField } from "../NumberField";
import { ResultNote } from "./ResultNote";

export function CashToCloseForm() {
  const [price, setPrice] = useState("400000");
  const [downPercent, setDownPercent] = useState("10");
  const [closingPercent, setClosingPercent] = useState("3");
  const [prepaids, setPrepaids] = useState("3500");
  const [credits, setCredits] = useState("0");
  const [earnest, setEarnest] = useState("4000");

  const homePrice = Number(price) || 0;
  const r =
    homePrice > 0
      ? calculateCashToClose({
          price: homePrice,
          downPaymentPercent: Number(downPercent) || 0,
          closingCostPercent: Number(closingPercent) || 0,
          prepaids: Number(prepaids) || 0,
          sellerCredits: Number(credits) || 0,
          earnestMoney: Number(earnest) || 0,
        })
      : null;

  return (
    <CalculatorCard
      resultLabel={r ? "Estimated cash to close" : undefined}
      resultValue={
        r && (
          <>
            {formatUsd(r.cashToClose)}
            <ResultNote>
              Down payment {formatUsd(r.downPayment)} · Closing costs {formatUsd(r.closingCosts)} · Prepaids {formatUsd(Number(prepaids) || 0)}
            </ResultNote>
            <ResultNote>
              Less seller credits and the earnest money you already paid. Loan amount: {formatUsd(r.loanAmount)}.
            </ResultNote>
          </>
        )
      }
    >
      <NumberField label="Home price" suffix="$" value={price} onChange={setPrice} />
      <NumberField label="Down payment" suffix="% of price" value={downPercent} onChange={setDownPercent} />
      <NumberField label="Closing costs" suffix="% of price" value={closingPercent} onChange={setClosingPercent} />
      <NumberField label="Prepaids and escrow deposit" suffix="$" value={prepaids} onChange={setPrepaids} />
      <NumberField label="Seller or lender credits" suffix="$" value={credits} onChange={setCredits} />
      <NumberField label="Earnest money already paid" suffix="$" value={earnest} onChange={setEarnest} />
    </CalculatorCard>
  );
}
