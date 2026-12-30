const features = [
  [/lip.*(flak|dry)|شفاه|شفايف/, "lips", "Flaking on the lips", "تقشّر الشفاه"],
  [/under eye|dark circles|هالات|تحت العين/, "eyes", "Under eye circle", "هالات تحت العين"],
  [/flat mark|dark spot|pigment|بقع مسطحة|تصبغ|علامات مسطحة/, "marks", "Flat dark spots", "بقع داكنة مسطّحة"],
  [/raised spot|raised blemish|حبوب بارزة|بقع مرتفعة|بثور/, "spots", "Raised bumps", "حبوب بارزة"],
  [/pore|مسام/, "pores", "Visible pores", "المسام الظاهرة"],
  [/texture|small bumps|ملمس|نتوءات صغيرة/, "texture", "Uneven skin texture", "تفاوت ملمس البشرة"],
  [/flak|dry patch|تقشر|قشور|جفاف الوجه/, "flakes", "Flaky skin", "تقشّر البشرة"],
  [/shine|لمعان/, "shine", "Skin shine", "لمعان البشرة"],
];

export function skinObservation(name, tr) {
  const clean = String(name ?? "").replace(/[_-]+/g, " ").trim();
  const key = clean.toLowerCase().normalize("NFC").replace(/[\u064B-\u065F]/g, "");
  const feature = features.find(([pattern]) => pattern.test(key));
  return feature
    ? { icon: feature[1], label: tr(feature[2], feature[3]) }
    : { icon: "other", label: clean || tr("Skin detail", "ملاحظة على البشرة") };
}
