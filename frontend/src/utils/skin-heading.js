export function skinHeading(value) {
  if (typeof value !== "string" || !value.trim()) return { title: "", reason: "" };
  const parts = value.trim().match(/^([^()]+?)\s*\((.+)\)\.?$/s);
  const label = (parts?.[1] ?? value).trim();
  const type = label.match(/^(oily|dry|combination|normal|sensitive|balanced)(?: skin)?$/i)?.[1];
  const title = type
    ? type[0].toUpperCase() + type.slice(1).toLowerCase() + " Skin"
    : /^(دهنية|جافة|مختلطة|عادية|حساسة|متوازنة)$/.test(label)
      ? "بشرة " + label
      : label;
  let reason = parts?.[2].trim() ?? "";
  if (
    /^based on your self-reported feel of being shiny all over, supported by visible surface shine\.?$/i.test(
      reason,
    )
  ) {
    reason = "Based on your questionnaire and visible facial shine.";
  }
  return { title, reason: reason.charAt(0).toUpperCase() + reason.slice(1) };
}
