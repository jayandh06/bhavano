/** Pure math for the US calculators: no React, no rounding. All money is US dollars; rates are percentages. */
import { calculateEmi, calculateRentVsBuy, type RentVsBuyInputs } from "./calculatorFormulas";

/** Private mortgage insurance is usually charged while the loan is more than this share of the price. */
export const PMI_LOAN_TO_VALUE_PERCENT = 80;

export interface HousingCosts {
  annualRatePercent: number;
  termYears: number;
  /** Property tax a year, as a % of the price. */
  propertyTaxPercent: number;
  /** Homeowners insurance a year, in dollars. */
  annualInsurance: number;
  monthlyHoa: number;
  /** PMI a year, as a % of the loan. Charged only above 80% loan-to-value. */
  pmiPercent: number;
}

export function calculateMortgagePayment(price: number, downPayment: number, costs: HousingCosts) {
  const loanAmount = Math.max(0, price - downPayment);
  const principalAndInterest = loanAmount > 0 && costs.termYears > 0 ? calculateEmi(loanAmount, costs.annualRatePercent, costs.termYears * 12) : 0;
  const propertyTax = (price * (costs.propertyTaxPercent / 100)) / 12;
  const insurance = costs.annualInsurance / 12;
  const hoa = costs.monthlyHoa;
  // A hair of tolerance so that exactly 20% down never counts as above 80%.
  const pmi = loanAmount > price * (PMI_LOAN_TO_VALUE_PERCENT / 100) + 0.005 ? (loanAmount * (costs.pmiPercent / 100)) / 12 : 0;
  return { loanAmount, principalAndInterest, propertyTax, insurance, hoa, pmi, total: principalAndInterest + propertyTax + insurance + hoa + pmi };
}

/** The monthly housing payment two debt-to-income limits allow: housing alone, and housing plus other debts. */
export function maxHousingPayment(annualIncome: number, monthlyDebts: number, frontEndPercent: number, backEndPercent: number): number {
  const monthly = annualIncome / 12;
  return Math.max(0, Math.min(monthly * (frontEndPercent / 100), monthly * (backEndPercent / 100) - monthlyDebts));
}

/** The highest price whose full monthly payment fits `budget`. 0 when even a home bought with the down payment alone would not fit. */
export function maxHomePrice(budget: number, downPayment: number, costs: HousingCosts): number {
  const fits = (price: number) => calculateMortgagePayment(price, downPayment, costs).total <= budget;
  if (budget <= 0 || costs.termYears <= 0 || !fits(downPayment)) return 0;
  // The payment only rises with the price, so halving the range finds the limit.
  let low = downPayment;
  let high = downPayment + budget * costs.termYears * 12;
  for (let i = 0; i < 60; i++) {
    const mid = (low + high) / 2;
    if (fits(mid)) low = mid;
    else high = mid;
  }
  return low;
}

export function calculateRefinance(i: {
  balance: number;
  currentRatePercent: number;
  yearsRemaining: number;
  newRatePercent: number;
  newTermYears: number;
  closingCosts: number;
}) {
  const currentPayment = calculateEmi(i.balance, i.currentRatePercent, i.yearsRemaining * 12);
  const newPayment = calculateEmi(i.balance, i.newRatePercent, i.newTermYears * 12);
  const monthlySavings = currentPayment - newPayment;
  return {
    currentPayment,
    newPayment,
    monthlySavings,
    /** Months of savings that repay the closing costs; null when the payment does not go down. */
    breakEvenMonths: monthlySavings > 0 ? Math.ceil(i.closingCosts / monthlySavings) : null,
    /** Everything left to pay on the old loan minus everything paid on the new one, costs included. Negative: refinancing costs more in the end. */
    lifetimeSavings: currentPayment * i.yearsRemaining * 12 - (newPayment * i.newTermYears * 12 + i.closingCosts),
  };
}

export function calculateSaleProceeds(i: {
  salePrice: number;
  mortgagePayoff: number;
  commissionPercent: number;
  closingCostPercent: number;
  otherCosts: number;
}) {
  const commission = i.salePrice * (i.commissionPercent / 100);
  const closingCosts = i.salePrice * (i.closingCostPercent / 100);
  return { commission, closingCosts, netProceeds: i.salePrice - i.mortgagePayoff - commission - closingCosts - i.otherCosts };
}

/** The shared rent-or-buy comparison, plus what selling the home at the end of the period would cost. */
export function calculateUsRentVsBuy(inputs: RentVsBuyInputs & { sellingCostPercent: number }) {
  const result = calculateRentVsBuy(inputs);
  const sellingCosts = result.propertyValueAtHorizon * (inputs.sellingCostPercent / 100);
  const netCostOfBuying = result.netCostOfBuying + sellingCosts;
  return { ...result, sellingCosts, netCostOfBuying, difference: result.totalRentCost - netCostOfBuying };
}

export interface AmortizationYear {
  year: number;
  principal: number;
  interest: number;
  /** Balance left at the end of the year. */
  balance: number;
}

/** Month-by-month payoff of a fixed-rate loan, with an optional extra amount toward principal each month. */
export function amortize(loanAmount: number, annualRatePercent: number, termYears: number, extraMonthly = 0) {
  const n = Math.round(termYears * 12);
  if (loanAmount <= 0 || n <= 0) return { payment: 0, months: 0, totalInterest: 0, schedule: [] as AmortizationYear[] };
  const payment = calculateEmi(loanAmount, annualRatePercent, n);
  const r = annualRatePercent / 12 / 100;
  const extra = Math.max(0, extraMonthly);
  const schedule: AmortizationYear[] = [];
  let balance = loanAmount;
  let months = 0;
  let totalInterest = 0;
  let year: AmortizationYear = { year: 1, principal: 0, interest: 0, balance };
  // Cents of rounding left at the end are treated as paid off.
  while (balance > 0.005 && months < n) {
    const interest = balance * r;
    const principal = Math.min(balance, payment - interest + extra);
    balance -= principal;
    months++;
    totalInterest += interest;
    year.principal += principal;
    year.interest += interest;
    year.balance = Math.max(0, balance);
    if (months % 12 === 0 || balance <= 0.005) {
      schedule.push(year);
      year = { year: year.year + 1, principal: 0, interest: 0, balance };
    }
  }
  return { payment, months, totalInterest, schedule };
}

/** What a steady extra monthly payment saves against the scheduled payoff. */
export function calculateExtraPayment(loanAmount: number, annualRatePercent: number, termYears: number, extraMonthly: number) {
  const base = amortize(loanAmount, annualRatePercent, termYears);
  const withExtra = amortize(loanAmount, annualRatePercent, termYears, extraMonthly);
  return {
    payment: base.payment,
    baseMonths: base.months,
    months: withExtra.months,
    monthsSaved: base.months - withExtra.months,
    baseInterest: base.totalInterest,
    totalInterest: withExtra.totalInterest,
    interestSaved: base.totalInterest - withExtra.totalInterest,
    schedule: withExtra.schedule,
  };
}

/** Front-end (housing only) and back-end (housing plus other debts) debt-to-income ratios, as percentages. */
export function calculateDebtToIncome(grossMonthlyIncome: number, monthlyHousing: number, otherMonthlyDebts: number) {
  if (grossMonthlyIncome <= 0) return null;
  return {
    frontEndPercent: (monthlyHousing / grossMonthlyIncome) * 100,
    backEndPercent: ((monthlyHousing + otherMonthlyDebts) / grossMonthlyIncome) * 100,
  };
}

/** The cash a buyer brings to closing. Credits and earnest money already paid come off; the result never goes below zero. */
export function calculateCashToClose(i: {
  price: number;
  downPaymentPercent: number;
  closingCostPercent: number;
  prepaids: number;
  sellerCredits: number;
  earnestMoney: number;
}) {
  const downPayment = i.price * (i.downPaymentPercent / 100);
  const loanAmount = Math.max(0, i.price - downPayment);
  // As a share of the price, so a cash purchase still shows title and recording costs.
  const closingCosts = i.price * (i.closingCostPercent / 100);
  const beforeCredits = downPayment + closingCosts + i.prepaids;
  return { downPayment, loanAmount, closingCosts, beforeCredits, cashToClose: Math.max(0, beforeCredits - i.sellerCredits - i.earnestMoney) };
}

/** Buying discount points: each point costs 1% of the loan and lowers the rate. */
export function calculateMortgagePoints(i: {
  loanAmount: number;
  termYears: number;
  baseRatePercent: number;
  pointsRatePercent: number;
  points: number;
  yearsKept: number;
}) {
  const n = i.termYears * 12;
  const cost = i.loanAmount * (i.points / 100);
  const basePayment = calculateEmi(i.loanAmount, i.baseRatePercent, n);
  const pointsPayment = calculateEmi(i.loanAmount, i.pointsRatePercent, n);
  const monthlySavings = basePayment - pointsPayment;
  const monthsKept = Math.min(n, Math.round(i.yearsKept * 12));
  return {
    cost,
    basePayment,
    pointsPayment,
    monthlySavings,
    /** Months of lower payments that repay the points; null when the payment does not go down. */
    breakEvenMonths: monthlySavings > 0 ? Math.ceil(cost / monthlySavings) : null,
    /** Payment savings over the years kept, less the cost of the points. Negative: the points cost more than they save. */
    netSavings: monthlySavings * monthsKept - cost,
  };
}

/** A rental bought with a mortgage: operating income, cap rate, cash flow and cash-on-cash return. All costs are yearly unless named monthly. */
export function calculateRentalProperty(i: {
  price: number;
  downPaymentPercent: number;
  closingCosts: number;
  annualRatePercent: number;
  termYears: number;
  monthlyRent: number;
  vacancyPercent: number;
  annualPropertyTax: number;
  annualInsurance: number;
  monthlyHoa: number;
  maintenancePercent: number;
  managementPercent: number;
}) {
  const downPayment = i.price * (i.downPaymentPercent / 100);
  const loanAmount = Math.max(0, i.price - downPayment);
  const monthlyMortgage = loanAmount > 0 && i.termYears > 0 ? calculateEmi(loanAmount, i.annualRatePercent, i.termYears * 12) : 0;
  const grossRent = i.monthlyRent * 12;
  const effectiveRent = grossRent * (1 - i.vacancyPercent / 100);
  const operatingExpenses =
    i.annualPropertyTax + i.annualInsurance + i.monthlyHoa * 12 + grossRent * (i.maintenancePercent / 100) + effectiveRent * (i.managementPercent / 100);
  const netOperatingIncome = effectiveRent - operatingExpenses;
  const annualCashFlow = netOperatingIncome - monthlyMortgage * 12;
  const cashInvested = downPayment + i.closingCosts;
  return {
    downPayment,
    loanAmount,
    monthlyMortgage,
    effectiveRent,
    operatingExpenses,
    netOperatingIncome,
    capRatePercent: i.price > 0 ? (netOperatingIncome / i.price) * 100 : 0,
    monthlyCashFlow: annualCashFlow / 12,
    cashOnCashPercent: cashInvested > 0 ? (annualCashFlow / cashInvested) * 100 : null,
    cashInvested,
  };
}

/** How much a home equity loan or line of credit could reach, under a lender's combined loan-to-value limit. */
export function calculateHomeEquity(i: {
  homeValue: number;
  mortgageBalance: number;
  maxCombinedLtvPercent: number;
  annualRatePercent: number;
  termYears: number;
}) {
  const equity = Math.max(0, i.homeValue - i.mortgageBalance);
  const borrowable = Math.max(0, i.homeValue * (i.maxCombinedLtvPercent / 100) - i.mortgageBalance);
  return {
    equity,
    equityPercent: i.homeValue > 0 ? (equity / i.homeValue) * 100 : 0,
    borrowable,
    monthlyPayment: borrowable > 0 && i.termYears > 0 ? calculateEmi(borrowable, i.annualRatePercent, i.termYears * 12) : 0,
  };
}
