// Match RoutineSelection::parseBudget, including locally formatted JOD amounts.
export function validBudget(value) {
  const amount = value.trim().replace(/[٠-٩]/g, digit => String(digit.charCodeAt(0) - 1632)).replace(/[٫,]/g, ".");
  return amount === "" || /^(?:JOD|JD|د\.?\s*أ\.?|دينار(?: أردني)?)?\s*\d{1,6}(?:\.\d{1,3})?\s*(?:JOD|JD|د\.?\s*أ\.?|دينار(?: أردني)?)?$/iu.test(amount);
}

export function validWaterInterval(value) {
  return Number.isInteger(value) && value >= 30 && value <= 480;
}
