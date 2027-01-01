import { RequiredMark } from "../components/field-label";
import "./auth.css";
import { useState } from "react";
import { Link, Redirect, useLocation } from "wouter";
import { Eye, EyeOff, ArrowUpRight } from "lucide-react";
import { useUser, authRequest } from "@/customer";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { useI18n } from "@/utils/i18n";
const basePath = import.meta.env.BASE_URL.replace(/\/$/, "");
export function AccountPage() {
  const [path] = useLocation();
  const register = path.startsWith("/sign-up");
  const reduced = useReducedMotion();
  const { tr } = useI18n();
  return (
    <div className="account-layout" data-mode={register ? "register" : "login"}>

      <figure className="account-portrait">
        <img src={import.meta.env.BASE_URL + "images/editorial/rose.jpg"} alt="" />
        <figcaption>
          {tr("Your beauty.", "جمالك.")} <em>{tr("Your rules.", "بطريقتك.")}</em>
        </figcaption>
      </figure>
      <div className="lumera-auth">
        <AnimatePresence initial={false} mode="wait">
          <motion.div
            key={register ? "register" : "login"}
            className="account-fields"
            initial={{ opacity: 0, y: reduced ? 0 : 14 }}
            animate={{ opacity: 1, y: 0, transition: { duration: reduced ? 0 : 0.38, delay: reduced ? 0 : 0.12 } }}
            exit={{ opacity: 0, y: reduced ? 0 : -8, transition: { duration: reduced ? 0 : 0.18 } }}
          >
            <AccountForm register={register} />
          </motion.div>
        </AnimatePresence>
      </div>
    </div>
  );
}
function AccountForm({ register = false }) {
  const { tr } = useI18n();
  const { isSignedIn } = useUser();
  const [reset, setReset] = useState(false);
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [visible, setVisible] = useState(false);
  const [confirmVisible, setConfirmVisible] = useState(false);
  const [mismatch, setMismatch] = useState(false);
  const [error, setError] = useState(() => {
    const reason = new URLSearchParams(location.search).get("error");
    if (reason === "existing")
      return tr(
        "Use the original sign-in method for this email.",
        "استخدمي طريقة الدخول الأصلية لهذا البريد.",
      );
    return reason
      ? tr(
          "Google sign-in was not completed. Please try again.",
          "لم يكتمل تسجيل الدخول بجوجل. حاولي مرة أخرى.",
        )
      : "";
  });
  if (isSignedIn) return <Redirect to="/dashboard" />;
  const purpose = reset ? "reset" : register ? "register" : "login";
  const needsCode = register || reset;
  const title = tr("Reset password", "إعادة تعيين كلمة المرور");
  const subtitle = sent
    ? tr(
        "Enter the six-digit code we sent to your email.",
        "أدخلي رمز التحقّق المكوّن من ٦ أرقام الذي أرسلناه إلى بريدك الإلكتروني.",
      )
    : reset
      ? tr("Enter your account email", "أدخلي البريد الإلكتروني المرتبط بحسابك")
      : null;
  async function submit(event) {
    event.preventDefault();
    const { confirmPassword, ...data } = Object.fromEntries(new FormData(event.currentTarget));
    if (register) data.name = data.name.trim();
    if (register && confirmPassword !== data.password) {
      setError("");
      setMismatch(true);
      event.currentTarget.elements.confirmPassword.focus();
      return;
    }
    setBusy(true);
    setError("");
    try {
      if (needsCode && !sent) {
        await authRequest("code", { email: data.email, purpose });
        setSent(true);
      } else {
        await authRequest(needsCode ? "verify" : "login", { ...data, purpose });
        window.location.replace(basePath + "/dashboard");
      }
    } catch (err) {
      const message = err.data?.message;
      setError(
        err.status === 429
          ? tr(
              "Please wait a minute before trying again.",
              "انتظري دقيقة قبل المحاولة مجددًا.",
            )
          : err.status === 422
            ? tr(
                message || "Check your details.",
                sent
                  ? "تأكدي من الرمز وكلمة المرور."
                  : register
                    ? "تحقّقي من بريدك الإلكتروني. قد يكون مرتبطًا بحساب آخر."
                    : "تأكدي من البريد الإلكتروني وكلمة المرور.",
              )
            : tr(
                "Could not complete your request. Please try again.",
                "تعذّر إتمام الطلب. حاولي مرة أخرى.",
              ),
      );
    } finally {
      setBusy(false);
    }
  }
  const field =
    "auth-formFieldInput mt-1.5 h-11 w-full rounded-[0.9rem] border border-[#e1d8c8] bg-[#fcfaf8] px-3 text-sm outline-none focus:ring-2 focus:ring-primary/40 dark:border-[#49463f] dark:bg-[#191918]";
  const link =
    "font-semibold text-[#825b1f] hover:underline dark:text-[#ebc67e]";
  return (
    <>
        <h1 className="font-display">
          {reset ? title : register
            ? <>{tr("Create ", "أنشئي ")}<em>{tr("account", "حسابك")}</em></>
            : <>{tr("Welcome ", "مرحبًا ")}<em>{tr("back", "بعودتك")}</em></>}
        </h1>
        {subtitle && <p className="mt-2 mb-4 text-sm text-muted-foreground">{subtitle}</p>}
        {!reset && !sent && (
          <>
            <a
              className="auth-socialButtonsBlockButton mt-5 flex h-11 items-center justify-center gap-3 rounded-full border border-input text-sm font-medium"
              href={
                (import.meta.env.VITE_API_ORIGIN || "http://127.0.0.1:8027") +
                "/auth/google"
              }
            >
              <svg
                width="18"
                height="18"
                viewBox="0 0 24 24"
                aria-hidden="true"
              >
                <path
                  fill="#4285F4"
                  d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.76h3.57c2.09-1.92 3.27-4.75 3.27-8.09Z"
                />
                <path
                  fill="#34A853"
                  d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.56-2.76c-.99.66-2.25 1.06-3.72 1.06-2.86 0-5.29-1.93-6.16-4.53H2.17v2.84A11 11 0 0 0 12 23Z"
                />
                <path
                  fill="#FBBC05"
                  d="M5.84 14.11a6.6 6.6 0 0 1 0-4.22V7.05H2.17a11 11 0 0 0 0 9.9Z"
                />
                <path
                  fill="#EA4335"
                  d="M12 5.36c1.62 0 3.06.56 4.2 1.64l3.15-3.15A10.54 10.54 0 0 0 12 1a11 11 0 0 0-9.83 6.05l3.67 2.84A6.5 6.5 0 0 1 12 5.36Z"
                />
              </svg>
              {tr("Continue with Google", "المتابعة باستخدام Google")}
            </a>
            <div className="my-3 flex items-center gap-3 text-xs text-muted-foreground">
              <hr className="flex-1" />
              {tr("or", "أو")}
              <hr className="flex-1" />
            </div>
          </>
        )}
        <form onSubmit={submit} className="account-form text-sm font-medium">
          {register && (
            <label className="block">
              {tr("Name", "الاسم")}<RequiredMark />
              <input
                required
                className={field}
                name="name"
                pattern=".*\S.*"
                autoComplete="name"
                maxLength={100}
              />
            </label>
          )}
          <label className="block">
            {tr("Email address", "البريد الإلكتروني")}<RequiredMark />
            <input
              className={field}
              required
              name="email"
              maxLength={254}
              type="email"
              dir="ltr"
              autoComplete="email"
              readOnly={sent}
            />
          </label>
          {sent && (
            <label className="block">
              {tr("Verification code", "رمز التحقق")}<RequiredMark />
              <input
                className={field}
                name="code"
                maxLength={6}
                autoComplete="one-time-code"
                inputMode="numeric"
                pattern="[0-9]{6}"
                required
              />
            </label>
          )}
          {(!reset || sent) && (
            <label className="block">
              {reset
                ? tr("New password", "كلمة المرور الجديدة")
                : tr("Password", "كلمة المرور")}<RequiredMark />
              <div className="relative">
                <input
                  required
                  name="password"
                  onChange={() => setMismatch(false)}
                  type={visible ? "text" : "password"}
                  className={field + " pe-12"}
                  autoComplete={needsCode ? "new-password" : "current-password"}
                  minLength={needsCode ? 8 : 1}
                  pattern=".*\S.*"
                  maxLength={72}
                />
                <button
                  type="button"
                  className="auth-formFieldInputShowPasswordButton absolute end-3 top-[19px]"
                  onClick={() => setVisible(!visible)}
                  aria-label={tr(
                    "Toggle password visibility",
                    "إظهار أو إخفاء كلمة المرور",
                  )}
                >
                  {visible ? <EyeOff size={17} /> : <Eye size={17} />}
                </button>
              </div>
            </label>
          )}
          {register && (
            <div>
              <label htmlFor="confirm-password">{tr("Confirm password", "تأكيد كلمة المرور")}<RequiredMark /></label>
              <div className="relative">
                <input
                  id="confirm-password"
                  name="confirmPassword"
                  type={confirmVisible ? "text" : "password"}
                  className={field + " pe-12"}
                  autoComplete="new-password"
                  minLength={8}
                  required
                  maxLength={72}
                  aria-invalid={mismatch}
                  aria-describedby={mismatch ? "password-mismatch" : undefined}
                  onChange={() => setMismatch(false)}
                />
                <button
                  type="button"
                  className="auth-formFieldInputShowPasswordButton absolute end-3 top-[19px]"
                  onClick={() => setConfirmVisible(!confirmVisible)}
                  aria-label={tr("Toggle password confirmation visibility", "إظهار أو إخفاء تأكيد كلمة المرور")}
                  aria-pressed={confirmVisible}
                >
                  {confirmVisible ? <EyeOff size={17} /> : <Eye size={17} />}
                </button>
              </div>
              {mismatch && (
                <p id="password-mismatch" role="alert" className="mt-2 text-destructive">
                  {tr("Passwords do not match.", "كلمتا المرور غير متطابقتان.")}
                </p>
              )}
            </div>
          )}
          {!needsCode && (
            <button
              type="button"
              className={link}
              onClick={() => {
                setReset(true);
                setError("");
              }}
            >
              {tr("Forgot password?", "نسيتِ كلمة المرور؟")}
            </button>
          )}
          {error && (
            <p role="alert" className="text-destructive">
              {error}
            </p>
          )}
          <button
            disabled={busy}
            className="auth-formButtonPrimary h-11 w-full rounded-[0.9rem] bg-[#242321] font-semibold text-[#fcfaf8] disabled:opacity-60 dark:bg-[#f1d59b] dark:text-[#201d17]"
          >
            {busy
              ? "…"
              : sent
                ? tr("Verify", "تأكيد")
                : needsCode ? tr("Send verification code", "إرسال رمز التحقق") : tr("Sign in", "تسجيل الدخول")}
            {!busy && <ArrowUpRight size={17} aria-hidden="true" className="rtl:-scale-x-100" />}
          </button>
        </form>
        {register && !sent && <p className="mt-3 text-xs leading-relaxed text-muted-foreground">{tr("Skin analysis photos are saved in your account. You can delete them from your history.", "تُحفظ صور تحليل البشرة في حسابك، ويمكنك حذفها من سجل التحليلات.")}</p>}
        {sent && (
          <button
            className={link + " mt-3 text-sm"}
            onClick={() => {
              setSent(false);
              setError("");
            }}
          >
            {tr(
              "Change email or resend code",
              "تغيير البريد أو إعادة إرسال الرمز",
            )}
          </button>
        )}
        <p className="mt-4 text-center text-sm text-muted-foreground">
          {reset ? (
            <button
              className={link}
              onClick={() => {
                setReset(false);
                setSent(false);
                setError("");
              }}
            >
              {tr("Back to sign in", "العودة لتسجيل الدخول")}
            </button>
          ) : register ? (
            <>
              {tr("Already have an account?", "لديكِ حساب؟")}{" "}
              <Link href="/sign-in" className={link}>
                {tr("Sign in", "تسجيل الدخول")}
              </Link>
            </>
          ) : (
            <>
              {tr("Don't have an account?", "ليس لديكِ حساب؟")}{" "}
              <Link href="/sign-up" className={link}>
                {tr("Sign up", "إنشاء حساب")}
              </Link>
            </>
          )}
        </p>
    </>
  );
}
