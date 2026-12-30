import {
  getGetBeautySummaryQueryKey,
  getListSkinAnalysesQueryKey,
  getListBeautyProductsQueryKey,
  getGetBeautyRoutineQueryKey,
  getGetBeautyRemindersQueryKey,
  getListMakeupLooksQueryKey,
  getGetBeautyRecommendationsQueryKey,
} from "@workspace/api-client-react";
export function apiErrorMessage(e, tr) {
  const err = e ?? {};
  const data = err.data;
  let server = "";
  if (data && typeof data === "object") {
    if (typeof data.error === "string") server = data.error;
    else if (typeof data.message === "string") server = data.message;
  }
  const code = data && typeof data === "object" ? data.code : undefined;
  if (code === "RETAKE_PHOTO" || code === "RETAKE_LABEL")
    return (
      server ||
      (code === "RETAKE_PHOTO"
        ? tr(
            "This photo could not be used. Please retake it in soft daylight, facing the camera, without filters.",
            "تعذّر استخدام هذه الصورة. يرجى إعادة التقاطها في ضوء نهاري هادئ ومواجهة الكاميرا ودون فلاتر.",
          )
        : tr(
            "The label could not be read. Please retake it closer, flat and in focus.",
            "تعذّرت قراءة الملصق. يرجى إعادة التصوير عن قرب وبوضوح.",
          ))
    );
  if (code === "PROFILE_REQUIRED")
    return tr("Please complete your skin profile first.", "يرجى إكمال ملف بشرتك أولًا.");
  if (code === "CONSENT_REQUIRED")
    return tr("Please confirm consent before continuing.", "يرجى تأكيد الموافقة قبل المتابعة.");
  if (code === "AI_BUSY")
    return tr(
      "The AI is busy right now. Nothing was counted, please try again shortly.",
      "الذكاء الاصطناعي مشغول الآن. لم يُحتسب شيء، حاولي بعد قليل.",
    );
  if (code === "AI_LIMIT_REACHED" || err.status === 429)
    return tr(
      "You have reached your monthly AI limit. They reset at the start of your next cycle.",
      "لقد استخدمتِ إجراءات الذكاء الاصطناعي لهذا الشهر. تتجدد مع بداية الدورة التالية.",
    );
  if (err.status === 401) return tr("Please sign in to continue.", "يرجى تسجيل الدخول للمتابعة.");
  if (err.status === 429)
    return tr(
      "You have used this month's AI actions. They reset at the start of your next cycle.",
      "لقد استخدمتِ إجراءات الذكاء الاصطناعي لهذا الشهر. تتجدد مع بداية الدورة التالية.",
    );
  if (err.status === 413)
    return tr("That image is too large. Try a smaller photo.", "الصورة كبيرة جدًا. جرّبي صورة أصغر.");
  if (code === "AI_TIMEOUT")
    return tr(
      "The AI took too long to respond. Your action was not counted. Please try again shortly.",
      "انتهت مهلة انتظار رد الذكاء الاصطناعي. لم تُحتسب المحاولة. حاولي مجددًا بعد قليل.",
    );
  if (code === "AI_INVALID_RESPONSE")
    return tr(
      "We couldn’t read the AI response. Your action wasn’t counted. Please try again.",
      "تعذّرت قراءة نتيجة الذكاء الاصطناعي. لم تُحتسب المحاولة. جرّبي مرة ثانية.",
    );
  if (err.status === 503 || err.status === 502)
    return tr(
      "The AI service is unavailable right now. Your action was not counted.",
      "خدمة الذكاء الاصطناعي غير متاحة الآن، ولم يُحتسب هذا الإجراء.",
    );
  if (server) return server;
  return tr("Something went wrong. Please try again.", "حدث خطأ ما. يرجى المحاولة مرة أخرى.");
}
export function isRetake(e) {
  const d = e?.data;
  return !!d && typeof d === "object" && (d.code === "RETAKE_PHOTO" || d.code === "RETAKE_LABEL");
}
export function invalidateBeauty(qc, which) {
  const map = {
    summary: getGetBeautySummaryQueryKey(),
    analyses: getListSkinAnalysesQueryKey(),
    products: getListBeautyProductsQueryKey(),
    routine: getGetBeautyRoutineQueryKey(),
    reminders: getGetBeautyRemindersQueryKey(),
    looks: getListMakeupLooksQueryKey(),
    recommendations: getGetBeautyRecommendationsQueryKey(),
  };
  // Catalog options are derived from profile + routine; any routine/summary change must drop them.
  const all = new Set(which);
  if (all.has("routine") || all.has("summary")) all.add("recommendations");
  for (const w of all) void qc.invalidateQueries({ queryKey: map[w] });
}
