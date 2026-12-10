import { describe, expect, it } from "vitest";
import { formatUsd } from "./formatUsd";
import {
  amortize,
  calculateCashToClose,
  calculateDebtToIncome,
  calculateExtraPayment,
  calculateHomeEquity,
  calculateMortgagePayment,
  calculateMortgagePoints,
  calculateRentalProperty,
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

describe("amortization and extra payments", () => {
  it("pays a 0% loan off evenly, and sooner with extra", () => {
    const a = amortize(12_000, 0, 1);
    expect([a.payment, a.months, a.totalInterest]).toEqual([1000, 12, 0]);
    expect(amortize(12_000, 0, 1, 1000).months).toBe(6);
  });

  it("builds a yearly schedule that ends at zero and repays the loan", () => {
    const a = amortize(200_000, 6, 30);
    expect(a.months).toBe(360);
    expect(a.schedule).toHaveLength(30);
    expect(a.schedule[29].balance).toBeCloseTo(0, 2);
    expect(a.schedule.reduce((s, y) => s + y.principal, 0)).toBeCloseTo(200_000, 2);
    expect(a.totalInterest).toBeCloseTo(a.payment * 360 - 200_000, 1);
  });

  it("saves time and interest with an extra monthly payment", () => {
    const e = calculateExtraPayment(200_000, 6, 30, 200);
    expect(e.baseMonths).toBe(360);
    expect(e.monthsSaved).toBeGreaterThan(80);
    expect(e.interestSaved).toBeGreaterThan(60_000);
    expect(e.schedule).toHaveLength(Math.ceil(e.months / 12));
  });
});

describe("debt-to-income", () => {
  it("gives the housing-only and all-debts ratios", () => {
    expect(calculateDebtToIncome(10_000, 2000, 1000)).toEqual({ frontEndPercent: 20, backEndPercent: 30 });
    expect(calculateDebtToIncome(0, 2000, 1000)).toBeNull();
  });
});

describe("cash to close", () => {
  it("adds down payment, closing costs and prepaids, less credits and earnest money", () => {
    const c = calculateCashToClose({ price: 400_000, downPaymentPercent: 20, closingCostPercent: 3, prepaids: 4000, sellerCredits: 2000, earnestMoney: 5000 });
    expect([c.downPayment, c.loanAmount, c.closingCosts, c.beforeCredits, c.cashToClose]).toEqual([80_000, 320_000, 12_000, 96_000, 89_000]);
  });
});

describe("mortgage points", () => {
  it("costs 1% of the loan per point and breaks even on the payment saving", () => {
    const p = calculateMortgagePoints({ loanAmount: 300_000, termYears: 30, baseRatePercent: 7, pointsRatePercent: 6.75, points: 1, yearsKept: 10 });
    expect(p.cost).toBe(3000);
    expect(p.monthlySavings).toBeGreaterThan(0);
    expect(p.breakEvenMonths).toBe(Math.ceil(3000 / p.monthlySavings));
    expect(p.netSavings).toBeCloseTo(p.monthlySavings * 120 - 3000, 5);
  });

  it("never breaks even when the rate does not drop", () => {
    expect(calculateMortgagePoints({ loanAmount: 300_000, termYears: 30, baseRatePercent: 7, pointsRatePercent: 7, points: 1, yearsKept: 10 }).breakEvenMonths).toBeNull();
  });
});

describe("rental property", () => {
  it("works out operating income, cap rate, cash flow and cash-on-cash return", () => {
    const r = calculateRentalProperty({
      price: 300_000,
      downPaymentPercent: 25,
      closingCosts: 9000,
      annualRatePercent: 0,
      termYears: 30,
      monthlyRent: 2500,
      vacancyPercent: 5,
      annualPropertyTax: 3600,
      annualInsurance: 1500,
      monthlyHoa: 0,
      maintenancePercent: 5,
      managementPercent: 8,
    });
    expect(r.monthlyMortgage).toBeCloseTo(625, 5);
    expect(r.operatingExpenses).toBeCloseTo(8880, 5);
    expect(r.netOperatingIncome).toBeCloseTo(19_620, 5);
    expect(r.capRatePercent).toBeCloseTo(6.54, 5);
    expect(r.monthlyCashFlow).toBeCloseTo(1010, 5);
    expect(r.cashOnCashPercent).toBeCloseTo((12_120 / 84_000) * 100, 5);
  });
});

describe("home equity", () => {
  it("limits borrowing to the combined loan-to-value", () => {
    const h = calculateHomeEquity({ homeValue: 500_000, mortgageBalance: 300_000, maxCombinedLtvPercent: 85, annualRatePercent: 0, termYears: 10 });
    expect([h.equity, h.equityPercent, h.borrowable, h.monthlyPayment]).toEqual([200_000, 40, 125_000, 125_000 / 120]);
    expect(calculateHomeEquity({ homeValue: 500_000, mortgageBalance: 450_000, maxCombinedLtvPercent: 85, annualRatePercent: 8, termYears: 10 }).borrowable).toBe(0);
  });
});
