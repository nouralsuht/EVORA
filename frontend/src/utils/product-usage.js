export function productUsage(product, tr) {
  const timing = product.timing?.trim();
  const directions = product.instructions?.trim();
  if (timing || directions) {
    return {
      title: timing || tr("Label directions", "تعليمات العبوة"),
      text: directions || tr("Check the label for application steps.", "راجعي العبوة لمعرفة طريقة الاستخدام."),
      general: false,
    };
  }
  const name = product.name || "";
  const category = product.category?.trim() || "";
  const basic = !/retin|acid|peel|exfolia|acne|medicated|peroxide|spf|حمض|ريتين|تقشير|حبوب|علاجي/i.test(name + " " + category);
  if (basic && /^(face |facial |hydrating |gentle )?(cleanser|face wash)$|^(غسول|منظف)( الوجه| للوجه)?$/i.test(category)) {
    return {
      title: tr("Morning or evening", "صباحًا أو مساءً"),
      text: tr("For a rinse-off cleanser, gently massage onto damp skin, then rinse before moisturizing.", "للغسول الذي يُشطف، دلّكيه بلطف على بشرة مبللة ثم اشطفيه قبل الترطيب."),
      general: true,
    };
  }
  if (basic && /^(face |facial )?moisturi[sz]er$|^مرطب( الوجه| للوجه)?$/i.test(category)) {
    return {
      title: /night|ليلي/i.test(name) ? tr("Evening", "مساءً") : /day|نهاري/i.test(name) ? tr("Morning", "صباحًا") : tr("Morning or evening", "صباحًا أو مساءً"),
      text: tr("Apply after cleansing. In the morning, use before sunscreen.", "ضعيه بعد التنظيف، وفي الصباح قبل واقي الشمس."),
      general: true,
    };
  }
  if (/^(sunscreen|sun protection|واقي شمس|واقي الشمس)$/i.test(category)) {
    return {
      title: tr("Daytime", "نهارًا"),
      text: tr("Use before sun exposure. Follow the label for reapplication.", "استخدميه قبل التعرض للشمس واتّبعي تعليمات العبوة لإعادة وضعه."),
      general: true,
    };
  }
  return {
    title: tr("Timing not shown", "وقت الاستخدام غير مذكور"),
    text: tr("Check the back label for timing and directions.", "راجعي الملصق الخلفي لمعرفة الوقت وطريقة الاستخدام."),
    general: false,
  };
}
