import { useI18n } from "@/utils/i18n";

export function RequiredMark() {
  const { tr } = useI18n();
  return <span className="field-required" title={tr("Required", "مطلوب")} aria-hidden="true">*</span>;
}

export function OptionalMark() {
  const { tr } = useI18n();
  return <span className="ms-1 text-xs font-normal text-muted-foreground">{tr("(optional)", "(اختياري)")}</span>;
}
