import { RequiredMark, OptionalMark } from "../components/field-label";
import { LoadingProgress } from "@/components/loading-progress";
import { ExperienceReview } from "@/components/experience-review";
import { useState } from "react";
import { useUser } from "@/customer";
import { useQueryClient } from "@tanstack/react-query";
import { Plus, Pencil, Trash2, ScanText, Package, ShieldCheck, Search } from "lucide-react";
import {
  useGetBeautySummary,
  useListBeautyProducts,
  getListBeautyProductsQueryKey,
  useAddBeautyProduct,
  useUpdateBeautyProduct,
  useDeleteBeautyProduct,
  useReadProductLabel,
} from "@workspace/api-client-react";
import { Container } from "@/components/shell";
import { PageHeader, SignInPrompt, Skel, UsageMeter, EmptyState, ErrorCard } from "@/components/brand";
import { PhotoInput } from "@/components/photo-input";
import { loadImage, sourceToJpeg } from "@/utils/image";
import { productUsage } from "@/utils/product-usage";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { useToast } from "@/hooks/use-toast";
import { useI18n } from "@/utils/i18n";
import { apiErrorMessage, invalidateBeauty } from "@/utils/api-helpers";
const BLANK = { name: "", brand: "", category: "", ingredients: "", instructions: "", confirmed: false };
function UsageGuide({ product, compact = false }) {
  const { tr } = useI18n();
  const guide = productUsage(product, tr);
  return (
    <div className="mt-3 min-w-0 rounded-2xl bg-secondary/60 px-4 py-3 text-sm leading-relaxed [overflow-wrap:anywhere]">
      {!compact && (<p className="text-xs font-medium text-[var(--rose)]">
        {guide.general ? tr("General guidance · Check the label", "إرشاد عام · راجعي العبوة") : tr("When and how to use", "متى وكيف يُستخدم")}
      </p>)}
      <p dir="auto" className="mt-1 font-semibold text-primary">{guide.title}</p>
      <p dir="auto" className="mt-1 max-h-32 overflow-auto">{guide.text}</p>
    </div>
  );
}
function ProductForm({ initial, note, onSubmit, pending, submitLabel }) {
  const { tr } = useI18n();
  const [f, setF] = useState(() => {
    const { name, brand, category, ingredients, instructions } = initial;
    return { name, brand, category, ingredients, instructions, timing: initial.timing || "", confirmed: false };
  });
  const [touched, setTouched] = useState(false);
  const set = (k, v) => setF((o) => ({ ...o, [k]: v }));
  const cats = [
    tr("Cleanser", "منظف"),
    tr("Toner", "تونر"),
    tr("Serum", "سيروم"),
    tr("Moisturizer", "مرطب"),
    tr("Sunscreen", "واقي شمس"),
    tr("Exfoliant", "مقشر"),
    tr("Mask", "قناع"),
    tr("Eye care", "العناية بمحيط العين"),
    tr("Makeup", "مكياج"),
    tr("Other", "أخرى"),
  ];
  const nameErr = touched && !f.name.trim();
  return (
    <form
      className="space-y-4"
      onInvalid={() => setTouched(true)}
      onSubmit={(e) => {
        e.preventDefault();
        setTouched(true);
        if (!f.name.trim() || !f.confirmed) return;
        onSubmit({ ...f, name: f.name.trim() });
      }}
    >
      {initial.thumbnail && (
        <div className="flex items-center gap-4">
          <ShelfPhoto product={initial} />
          <div className="min-w-0 flex-1"><UsageGuide product={f} /></div>
        </div>
      )}
      {note && (
        <p className="rounded-2xl bg-[#fbf5ec] p-3 text-xs leading-relaxed text-muted-foreground dark:bg-muted">
          {note}
        </p>
      )}
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="text-sm text-primary">
          {tr("Product name", "اسم المنتج")}<RequiredMark />
          <Input
            data-testid="input-product-name"
            required
            maxLength={200}
            value={f.name}
            onChange={(e) => set("name", e.target.value)}
            className="mt-1.5 rounded-xl"
            aria-invalid={nameErr}
          />
          {nameErr && (
            <span className="mt-1 block text-xs text-destructive">
              {tr(
                "Please add the name as written on the label.",
                "يرجى إضافة الاسم كما هو مكتوب على الملصق.",
              )}
            </span>
          )}
        </label>
        <label className="text-sm text-primary">
          {tr("Brand", "العلامة التجارية")}<OptionalMark />
          <Input
            data-testid="input-product-brand"
            maxLength={150}
            value={f.brand}
            onChange={(e) => set("brand", e.target.value)}
            className="mt-1.5 rounded-xl"
          />
        </label>
      </div>
      <div>
        <p className="text-sm text-primary">{tr("Category", "الفئة")}<OptionalMark /></p>
        <div className="mt-2 flex flex-wrap gap-1.5">
          {cats.map((c) => (
            <button
              type="button"
              key={c}
              onClick={() => set("category", c)}
              aria-pressed={f.category === c}
              className={`rounded-full border px-3 py-1.5 text-xs transition ${f.category === c ? "border-primary bg-primary text-primary-foreground" : "hover:border-[var(--orchid)]"}`}
            >
              {c}
            </button>
          ))}
        </div>
        <Input
          aria-label={tr("Category (optional)", "الفئة (اختياري)")}
          data-testid="input-product-category"
          maxLength={100}
          value={f.category}
          onChange={(e) => set("category", e.target.value)}
          className="mt-2 rounded-xl"
          placeholder={tr("Or type a category", "أو اكتبي فئة")}
        />
      </div>
      <label className="block text-sm text-primary">
        {tr("Ingredients", "المكونات")}<OptionalMark />
        <Textarea
          data-testid="input-product-ingredients"
          maxLength={5000}
          rows={4}
          value={f.ingredients}
          onChange={(e) => set("ingredients", e.target.value)}
          className="mt-1.5 rounded-xl"
          placeholder={tr("Copy from the label, exactly as written.", "انسخيها من الملصق كما هي.")}
        />
      </label>
      <label className="block text-sm text-primary">
        {tr("Directions", "طريقة الاستخدام")}<OptionalMark />
        <Textarea
          data-testid="input-product-instructions"
          maxLength={3000}
          rows={2}
          value={f.instructions}
          onChange={(e) => set("instructions", e.target.value)}
          className="mt-1.5 rounded-xl"
        />
      </label>
      <label className="block text-sm text-primary">
        {tr("When to use (from the label)", "وقت الاستخدام حسب العبوة")}<OptionalMark />
        <Input className="mt-2" maxLength={160} value={f.timing} onChange={(e) => set("timing", e.target.value)}
          placeholder={tr("Enter only if printed on the label", "أدخلي الوقت إذا كان مذكورًا على العبوة")} />
      </label>
      <label className="flex cursor-pointer items-start gap-3 rounded-2xl border border-[var(--orchid)]/40 bg-[#f7f2e8] p-4 text-sm dark:bg-muted">
        <input
          type="checkbox" required
          checked={f.confirmed}
          onChange={(e) => set("confirmed", e.target.checked)}
          data-testid="checkbox-product-confirmed"
          className="mt-1 h-4 w-4 accent-[#242321]"
        />
        <span>
          <RequiredMark /> {tr(
            "I checked these details against the actual label. EVORA does not verify products externally.",
            "راجعتُ هذه التفاصيل مع الملصق الفعلي. لا تتحقق EVORA من المنتجات خارجيًا.",
          )}
        </span>
      </label>
      {touched && !f.confirmed && (
        <p className="text-xs text-destructive">
          {tr("Please confirm the details before saving.", "يرجى تأكيد التفاصيل قبل الحفظ.")}
        </p>
      )}
      <Button
        type="submit"
        className="h-11 w-full rounded-full"
        disabled={pending}
        data-testid="button-submit-product"
      >
        {pending ? tr("Saving…", "جارٍ الحفظ…") : submitLabel}
      </Button>
    </form>
  );
}
function ShelfPhoto({ product }) {
  const [failed, setFailed] = useState(false);
  if ((product.thumbnail || product.imageUrl) && !failed) {
    return (
      <img
        src={product.thumbnail || product.imageUrl}
        alt={product.name}
        referrerPolicy="no-referrer"
        loading="lazy"
        className="h-24 w-20 shrink-0 rounded-lg bg-white object-contain"
        onError={() => setFailed(true)}
      />
    );
  }
  return (
    <div className="grid h-14 w-11 shrink-0 place-items-center rounded-t-full rounded-b-lg bg-gradient-to-b from-[#ebd6aa] to-[#a57935] font-display text-lg text-white">
      {product.name[0]?.toUpperCase()}
    </div>
  );
}
export default function Products() {
  const [reviewOpen, setReviewOpen] = useState(false);
  const { tr, lang } = useI18n();
  const { isSignedIn } = useUser();
  const qc = useQueryClient();
  const { toast } = useToast();
  const list = useListBeautyProducts({
    query: { enabled: !!isSignedIn, queryKey: getListBeautyProductsQueryKey() },
  });
  const add = useAddBeautyProduct();
  const update = useUpdateBeautyProduct();
  const remove = useDeleteBeautyProduct();
  const { data: summary } = useGetBeautySummary();
  const outOfActions = summary?.aiRemaining === 0;
  const read = useReadProductLabel();
  const [mode, setMode] = useState(null);
  const [front, setFront] = useState(null);
  const [back, setBack] = useState(null);
  const [consent, setConsent] = useState(false);
  const [reading, setReading] = useState(null);
  const [scanErr, setScanErr] = useState("");
  const [preparing, setPreparing] = useState(false);
  const [q, setQ] = useState("");
  const done = (msg) => {
    invalidateBeauty(qc, ["products", "summary", "routine"]);
    toast({ title: msg });
    setMode(null);
    setReading(null);
  };
  const onErr = (e) => toast({ title: apiErrorMessage(e, tr), variant: "destructive" });
  const startScan = () => {
    setFront(null);
    setBack(null);
    setConsent(false);
    setScanErr("");
    setMode("scan");
  };
  const doRead = async () => {
    if (!front || !consent || preparing || read.isPending) return;
    setPreparing(true);
    setScanErr("");
    let thumbnail;
    try {
      const img = await loadImage(front);
      thumbnail = sourceToJpeg(img, img.naturalWidth, img.naturalHeight, 320, 0.78);
      if (thumbnail.length > 100000) thumbnail = sourceToJpeg(img, img.naturalWidth, img.naturalHeight, 224, 0.7);
    } catch {
      setScanErr(tr("Please select a clear front photo again.", "اختاري صورة أمامية واضحة مجددًا."));
      return;
    } finally {
      setPreparing(false);
    }
    read.mutate(
      { data: { image: front, ...(back ? { backImage: back } : {}), consent: true, language: lang } },
      {
        onSuccess: (r) => {
          invalidateBeauty(qc, ["summary"]);
          if (!r.readable) {
            setScanErr(
              r.note ||
                tr(
                  "The label could not be read. Please retake it closer and in focus.",
                  "تعذّرت قراءة الملصق. أعيدي التصوير عن قرب وبوضوح.",
                ),
            );
            return;
          }
          setReading({
            p: {
              name: r.name,
              brand: r.brand,
              category: r.category,
              ingredients: r.ingredients,
              instructions: r.instructions,
              timing: r.timing,
              thumbnail,
              confirmed: false,
            },
            note: r.note,
          });
          setMode("confirm");
        },
        onError: (e) => {
          invalidateBeauty(qc, ["summary"]);
          setScanErr(apiErrorMessage(e, tr));
        },
      },
    );
  };
  const items = (list.data ?? []).filter(
    (p) => !q || `${p.name} ${p.brand} ${p.category}`.toLowerCase().includes(q.toLowerCase()),
  );
  const groups = items.reduce((acc, p) => {
    const k = p.category || tr("Uncategorized", "دون فئة");
    (acc[k] ||= []).push(p);
    return acc;
  }, {});
  return (
    <Container>
      <LoadingProgress
        pending={read.isPending}
        success={read.isSuccess && !!read.data?.readable}
        ar={lang === "ar"}
        label={tr("Reading the label…", "جارٍ قراءة الملصق…")}
        photo={read.variables?.data.image}
        back={read.variables?.data.backImage ?? undefined}
      />
      <PageHeader
        title={tr("Everything you", "مجموعة")}
        em={tr("already own.", "منتجاتك.")}
      >
        {isSignedIn && (
          <>
            <Button className="h-11 rounded-full px-5" disabled={outOfActions} onClick={startScan} data-testid="button-scan-label">
              <ScanText /> {tr("Read a label", "مسح ملصق المنتج")}
            </Button>
            <Button
              variant="outline"
              className="h-11 rounded-full px-5"
              onClick={() => setMode("manual")}
              data-testid="button-add-product"
            >
              <Plus /> {tr("Add manually", "إضافة يدوية")}
            </Button>
          </>
        )}
      </PageHeader>

      {!isSignedIn ? (
        <SignInPrompt
          body={tr(
            "Sign in to build your shelf. Your routine is created from the products you add here.",
            "سجّلي الدخول لحفظ منتجاتك واستخدامها في روتين العناية ببشرتك.",
          )}
        />
      ) : (
        <>
          <UsageMeter className="mb-6 max-w-md" />
          {list.isLoading && (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {[0, 1, 2].map((i) => (
                <Skel key={i} className="h-44" />
              ))}
            </div>
          )}
          {list.error && (
            <ErrorCard message={apiErrorMessage(list.error, tr)} onRetry={() => void list.refetch()} />
          )}
          {list.data && list.data.length === 0 && (
            <EmptyState
              icon={<Package className="h-5 w-5" />}
              title={tr("Your shelf is empty", "رفّك فارغ")}
              body={tr(
                "Scan a label or add a product manually.", "صوّري الملصق أو أضيفي منتجًا يدويًا.",
              )}
              action={
                <Button className="rounded-full" disabled={outOfActions} onClick={startScan}>
                  <ScanText /> {tr("Read my first label", "مسح أول ملصق")}
                </Button>
              }
            />
          )}
          {list.data && list.data.length > 0 && (
            <>
              <div className="relative mb-8 max-w-sm">
                <Search className="absolute start-4 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  value={q}
                  onChange={(e) => setQ(e.target.value)}
                  placeholder={tr("Search your shelf", "ابحثي في رفّك")}
                  className="h-11 rounded-full ps-11"
                  data-testid="input-search-products"
                />
              </div>
              {list.data.some(p => p.confirmed && productUsage(p, tr)?.general) && (
                <p className="mb-4 text-sm text-muted-foreground">
                  {tr("For general usage tips, check the product label first.", "لإرشادات الاستخدام، راجعي ملصق المنتج أولًا.")}
                </p>
              )}
              <div className="grid gap-x-4 gap-y-5 sm:grid-cols-2 lg:grid-cols-3">
                {Object.entries(groups).flatMap(([cat, ps]) =>
                  ps.map((p) => (
                    <article
                      key={p.id}
                      className="lift flex min-w-0 flex-col rounded-[1.4rem] border bg-card p-5 [overflow-wrap:anywhere]"
                      data-testid={`card-product-${p.id}`}
                    >
                      <div className="mb-4 flex items-center justify-between gap-3">
                        <h2 className="font-display text-xl leading-tight text-primary">{cat}</h2>
                        <span className="flex shrink-0 items-center gap-1 rounded-full bg-primary/10 px-2.5 py-1 text-xs font-medium text-primary">
                          {p.confirmed && <ShieldCheck className="size-3.5" />}
                          {p.confirmed ? tr("Confirmed", "مؤكد") : tr("Not confirmed", "غير مؤكد")}
                        </span>
                      </div>
                      <div className="flex items-center gap-4">
                        <ShelfPhoto key={p.imageUrl} product={p} />
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-xs uppercase tracking-[.15em] text-muted-foreground">
                            {p.brand || tr("No brand", "علامة تجارية غير محددة")}
                          </p>
                          <h3 dir="auto" className="mt-1 text-base font-medium leading-snug text-foreground">{p.name}</h3>
                          {p.priceJod != null && (
                            <a
                              href={p.sourceUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="mt-1 inline-block text-sm font-semibold text-primary underline-offset-4 hover:underline"
                            >
                              {p.priceJod.toFixed(3)} {tr("JOD", "د.أ")}
                            </a>
                          )}
                        </div>
                      </div>
                      {p.confirmed && <UsageGuide product={p} compact />}
                      {p.ingredients && (
                        <p className="mt-4 line-clamp-2 text-xs text-muted-foreground">{p.ingredients}</p>
                      )}
                      {!p.confirmed && (
                        <p className="mt-3 text-xs text-muted-foreground">
                          {tr(
                            "Confirm product details to use it in your routine.",
                            "أكّدي بيانات المنتج لإضافته إلى روتينك.",
                          )}
                        </p>
                      )}
                      <div className="mt-auto pt-4">
                        <div className="flex items-center justify-end gap-2 border-t pt-3">
                          <button
                            type="button"
                            className="inline-flex items-center gap-2 rounded-full bg-secondary px-3 py-2 text-xs font-medium text-primary hover:bg-primary/15"
                            onClick={() => setMode({ edit: p })}

                            data-testid={`button-edit-product-${p.id}`}
                          >
                            <Pencil className="h-4 w-4" />
                            {p.confirmed ? tr("Edit", "تعديل") : tr("Review details", "مراجعة البيانات")}
                          </button>
                          <AlertDialog>
                            <AlertDialogTrigger asChild>
                              <button
                                type="button"
                                className="rounded-full p-2 text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                                aria-label={tr("Delete", "حذف")}
                                data-testid={`button-delete-product-${p.id}`}
                              >
                                <Trash2 className="h-4 w-4" />
                              </button>
                            </AlertDialogTrigger>
                            <AlertDialogContent className="rounded-3xl">
                              <AlertDialogHeader>
                                <AlertDialogTitle className="font-display text-2xl">
                                  {tr("Remove from your shelf?", "إزالة من رفّك؟")}
                                </AlertDialogTitle>
                                <AlertDialogDescription>{p.name}</AlertDialogDescription>
                              </AlertDialogHeader>
                              <AlertDialogFooter>
                                <AlertDialogCancel className="rounded-full">
                                  {tr("Keep", "إبقاء")}
                                </AlertDialogCancel>
                                <AlertDialogAction
                                  className="rounded-full bg-destructive text-destructive-foreground hover:bg-destructive/90"
                                  data-testid={`button-confirm-delete-product-${p.id}`}
                                  onClick={() =>
                                    remove.mutate(
                                      { id: p.id },
                                      {
                                        onSuccess: () => done(tr("Removed from shelf", "أُزيل من الرف")),
                                        onError: onErr,
                                      },
                                    )
                                  }
                                >
                                  {tr("Remove", "إزالة")}
                                </AlertDialogAction>
                              </AlertDialogFooter>
                            </AlertDialogContent>
                          </AlertDialog>
                        </div>
                      </div>
                    </article>
               )),
                )}
              </div>
            </>
          )}
        </>
      )}

      <Dialog
        open={mode !== null}
        onOpenChange={(o) => {
          if (!o) {
            setMode(null);
            setReading(null);
          }
        }}
      >
        <DialogContent key={typeof mode === "string" ? mode : "edit"} className="max-h-[92dvh] overflow-y-auto rounded-3xl sm:max-w-xl">
          {mode === "scan" && (
            <>
              <DialogHeader>
                <DialogTitle className="font-display text-3xl text-primary">
                  {tr("Read a label", "مسح ملصق المنتج")}
                </DialogTitle>
                <DialogDescription>
                  {tr(
                    "Front is required, back is optional but helps with ingredients. You will review everything before saving.",
                    "أضيفي صورة للواجهة الأمامية للعبوة. يمكنكِ إضافة صورة للملصق الخلفي لتسهيل قراءة المكوّنات. راجعي البيانات قبل الحفظ.",
                  )}
                </DialogDescription>
              </DialogHeader>
              <div className="space-y-5">
                <PhotoInput
                  value={front}
                  onChange={setFront}
                  label={tr("Front of the product", "واجهة المنتج")}
                  required
                  testId="label-front"
                  facing="environment"
                />
                <PhotoInput
                  value={back}
                  onChange={setBack}
                  label={tr("Back label (optional)", "الملصق الخلفي (اختياري)")}
                  testId="label-back"
                  facing="environment"
                />
                <label className="flex cursor-pointer items-start gap-3 rounded-2xl border bg-[#f7f2e8]/70 p-4 text-sm dark:bg-muted">
                  <input
                    type="checkbox" required
                    checked={consent}
                    onChange={(e) => setConsent(e.target.checked)}
                    data-testid="checkbox-consent-label"
                    className="mt-1 h-4 w-4 accent-[#242321]"
                  />
                  <span className="text-muted-foreground">
                    <RequiredMark /> {tr(
                      "I agree to send the photos to the AI provider for one reading. Saving the product keeps a small front photo on my shelf. The back photo is not saved. This uses one AI action.",
                      "أوافق على إرسال الصور لمزوّد الذكاء الاصطناعي لقراءة واحدة. عند حفظ المنتج تُحفظ نسخة مصغّرة من صورته الأمامية على رفّي دون الخلفية. تُحتسب عملية واحدة.",
                    )}
                  </span>
                </label>
                {scanErr && <ErrorCard message={scanErr} />}
                <Button
                  className="h-11 w-full rounded-full"
                  disabled={outOfActions || !front || !consent || preparing || read.isPending}
                  onClick={doRead}
                  data-testid="button-read-label"
                >
                  <ScanText />{" "}
                  {read.isPending
                    ? tr("Reading the label…", "جارٍ قراءة الملصق…")
                    : tr("Read label", "قراءة الملصق")}
                </Button>
              </div>
            </>
          )}
          {mode === "confirm" && reading && (
            <>
              <DialogHeader>
                <DialogTitle className="font-display text-3xl text-primary">
                  {tr("Check every detail", "راجعي كل التفاصيل")}
                </DialogTitle>
                <DialogDescription>
                  {tr(
                    "This is a draft from your photo and may contain mistakes. Correct anything that doesn't match the label.",
                    "استخرجنا هذه البيانات من الصورة. قارنيها بالملصق وصحّحي أي خطأ قبل الحفظ.",
                  )}
                </DialogDescription>
              </DialogHeader>
              <ProductForm
                initial={reading.p}
                note={reading.note}
                pending={add.isPending}
                submitLabel={tr("Save to shelf", "حفظ في الرف")}
                onSubmit={(p) =>
                  add.mutate(
                    { data: { ...p, thumbnail: reading.p.thumbnail } },
                    {
                      onSuccess: () => {
                        setReviewOpen(true);
                        done(tr("Added to your shelf", "أُضيف إلى رفّك"));
                      },
                      onError: onErr,
                    },
                  )
                }
              />
            </>
          )}
          {mode === "manual" && (
            <>
              <DialogHeader>
                <DialogTitle className="font-display text-3xl text-primary">
                  {tr("Add a product", "أضيفي منتجًا")}
                </DialogTitle>
                <DialogDescription>
                  {tr("Type what is on the label.", "اكتبي ما على الملصق.")}
                </DialogDescription>
              </DialogHeader>
              <ProductForm
                initial={BLANK}
                pending={add.isPending}
                submitLabel={tr("Save to shelf", "حفظ في الرف")}
                onSubmit={(p) =>
                  add.mutate(
                    { data: p },
                    {
                      onSuccess: () => {
                        setReviewOpen(true);
                        done(tr("Added to your shelf", "أُضيف إلى رفّك"));
                      },
                      onError: onErr,
                    },
                  )
                }
              />
            </>
          )}
          {mode && typeof mode === "object" && (
            <>
              <DialogHeader>
                <DialogTitle className="font-display text-3xl text-primary">
                  {tr("Edit product", "تعديل المنتج")}
                </DialogTitle>
                <DialogDescription>{mode.edit.name}</DialogDescription>
              </DialogHeader>
              <ProductForm
                initial={mode.edit}
                pending={update.isPending}
                submitLabel={tr("Save changes", "حفظ التغييرات")}
                onSubmit={(p) =>
                  update.mutate(
                    { id: mode.edit.id, data: p },
                    { onSuccess: () => done(tr("Product updated", "تم تحديث المنتج")), onError: onErr },
                  )
                }
              />
            </>
          )}
        </DialogContent>
      </Dialog>
      <ExperienceReview open={reviewOpen} onClose={() => setReviewOpen(false)} experience="Saved Products" />
    </Container>
  );
}
