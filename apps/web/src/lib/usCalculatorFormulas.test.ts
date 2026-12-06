import { describe, expect, it } from "vitest";
import { formatUsd } from "./formatUsd";
import {
  calculateMortgagePayment,
  calculateRefinance,
  calculateSaleProceeds,
  calculateUsRentVsBuy,
  maxHomePrice,
  maxHousingPayment,
  type HousingCosts,
} from "./usCalculatorFormulas";

const COSTS: HousingCosts = { annualRatePercent: 6, termYears: 30, propertyTaxPercent: 1.2, annualInsurance: 1200, monthlyHoa: 50, pmiPercent: 0.5 };

describe("mortgage payment", () => {
  it("adds tax, insurance and HOA to principal and interest, with no PMI at 20% down", () => {
    const p = calculateMortgagePayment(400_000, 80_000, COSTS);
    expect(p.loanAmount).toBe(320_000);
    expect(p.principalAndInterest).toBeCloseTo(1918.56, 1);
    expect([p.propertyTax, p.insurance, p.hoa, p.pmi]).toEqual([400, 100, 50, 0]);
    expect(p.total).toBeCloseTo(2468.56, 1);
  });

  it("charges PMI below 20% down", () => {
    expect(calculateMortgagePayment(400_000, 40_000, COSTS).pmi).toBeCloseTo(150, 5);
  });

  it("has no loan payment when the down payment covers the price", () => {
    expect(calculateMortgagePayment(100_000, 100_000, COSTS).principalAndInterest).toBe(0);
  });
});

describe("affordability", () => {
  it("takes the tighter of the two debt-to-income limits", () => {
    expect(maxHousingPayment(120_000, 0, 28, 36)).toBeCloseTo(2800, 5);
    expect(maxHousingPayment(120_000, 1500, 28, 36)).toBeCloseTo(2100, 5);
    expect(maxHousingPayment(120_000, 5000, 28, 36)).toBe(0);
  });

  it("finds a price whose payment is the budget", () => {
    const price = maxHomePrice(2800, 60_000, COSTS);
    expect(calculateMortgagePayment(price, 60_000, COSTS).total).toBeLessThanOrEqual(2800);
    expect(calculateMortgagePayment(price + 1000, 60_000, COSTS).total).toBeGreaterThan(2800);
  });

  it("is 0 when the fixed costs alone exceed the budget", () => {
    expect(maxHomePrice(100, 60_000, COSTS)).toBe(0);
  });
});

describe("refinance", () => {
  const base = { balance: 300_000, currentRatePercent: 7, yearsRemaining: 25, closingCosts: 6000 };

  it("reports the break-even month when the payment drops", () => {
    const r = calculateRefinance({ ...base, newRatePercent: 5.5, newTermYears: 25 });
    expect(r.monthlySavings).toBeGreaterThan(0);
    expect(r.breakEvenMonths).toBe(Math.ceil(6000 / r.monthlySavings));
    expect(r.lifetimeSavings).toBeGreaterThan(0);
  });

  it("can lower the payment and still cost more over a longer term", () => {
    const r = calculateRefinance({ ...base, newRatePercent: 6.75, newTermYears: 30 });
    expect(r.monthlySavings).toBeGreaterThan(0);
    expect(r.lifetimeSavings).toBeLessThan(0);
  });

  it("has no break-even when the payment rises", () => {
    expect(calculateRefinance({ ...base, newRatePercent: 8, newTermYears: 25 }).breakEvenMonths).toBeNull();
  });
});

it("works out what a seller keeps", () => {
  expect(calculateSaleProceeds({ salePrice: 500_000, mortgagePayoff: 300_000, commissionPercent: 5, closingCostPercent: 2, otherCosts: 5000 })).toEqual({
    commission: 25_000,
    closingCosts: 10_000,
    netProceeds: 160_000,
  });
});

it("counts selling costs against buying", () => {
  const inputs = {
    propertyPrice: 400_000,
    downPaymentPercent: 20,
    annualRatePercent: 6,
    loanTenureYears: 30,
    currentMonthlyRent: 2200,
    annualRentEscalationPercent: 3,
    annualPropertyAppreciationPercent: 3,
    annualOwnershipCostPercent: 2.5,
    oneTimeBuyingCostPercent: 3,
    comparisonHorizonYears: 7,
  };
  const without = calculateUsRentVsBuy({ ...inputs, sellingCostPercent: 0 });
  const withCosts = calculateUsRentVsBuy({ ...inputs, sellingCostPercent: 7 });
  expect(withCosts.netCostOfBuying - without.netCostOfBuying).toBeCloseTo(withCosts.sellingCosts, 5);
  expect(without.difference - withCosts.difference).toBeCloseTo(withCosts.sellingCosts, 5);
});

it("formats dollars", () => {
  expect([formatUsd(1234567.4), formatUsd(-2500.6), formatUsd(-0.2), formatUsd(Infinity)]).toEqual(["$1,234,567", "-$2,501", "$0", "$0"]);
});
