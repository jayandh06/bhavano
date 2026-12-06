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
