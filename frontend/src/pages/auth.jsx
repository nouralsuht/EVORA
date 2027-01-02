import { RequiredMark } from "../components/field-label";
import "./auth.css";
import { useEffect, useRef, useState } from "react";
import { Link, Redirect, useLocation } from "wouter";
import { MailOpen, ArrowLeft, Pencil, Timer, CircleCheck, Eye, EyeOff, ArrowUpRight } from "lucide-react";
import { useUser, authRequest } from "@/customer";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { useI18n } from "@/utils/i18n";
const basePath = import.meta.env.BASE_URL.replace(/\/$/, "");
export function AccountPage() {
  const [path] = useLocation();
  const register = path.startsWith("/sign-up");
  const reset = path === "/sign-in/forgot-password";
  const [email, setEmail] = useState("");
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
            key={reset ? "reset" : register ? "register" : "login"}
            className="account-fields"
            initial={{ opacity: 0, y: reduced ? 0 : 14 }}
            animate={{ opacity: 1, y: 0, transition: { duration: reduced ? 0 : 0.38, delay: reduced ? 0 : 0.12 } }}
            exit={{ opacity: 0, y: reduced ? 0 : -8, transition: { duration: reduced ? 0 : 0.18 } }}
          >
            <AccountForm register={register} reset={reset} email={email} setEmail={setEmail} />
          </motion.div>
        </AnimatePresence>
      </div>
    </div>
  );
}
function AccountForm({ register, reset, email, setEmail }) {
  const { tr } = useI18n();
  const { isSignedIn } = useUser();
  const signup = useRef(null);
  const [code, setCode] = useState("");
  const [verified, setVerified] = useState(false);
  const [success, setSuccess] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const [resent, setResent] = useState(false);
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
  useEffect(() => {
    if (!seconds) return;
    const timer = setTimeout(() => setSeconds(seconds - 1), 1000);
    return () => clearTimeout(timer);
  }, [seconds]);
  useEffect(() => {
    if (!success) return;
    const timer = setTimeout(() => window.location.replace(basePath + "/dashboard"), 1800);
    return () => clearTimeout(timer);
  }, [success]);
  if (success) return (
    <div role="status" className="text-center">
      <CircleCheck className="mx-auto mb-4 size-14 text-[var(--orchid)]" />
      <h1 className="font-display">{tr("Password updated", "تم تغيير كلمة المرور")}</h1>
      <p className="mt-3">{tr("Opening your dashboard…", "جارٍ فتح حسابك…")}</p>
    </div>
  );
  if (isSignedIn) return <Redirect to="/dashboard" />;
  const purpose = reset ? "reset" : register ? "register" : "login";
  const needsCode = register || reset;
  const enteringCode = reset && sent && !verified;
  const totalSteps = register ? 2 : 3;
  const step = verified ? 3 : sent ? 2 : 1;
  const title = verified ? tr("New password", "كلمة المرور الجديدة")
    : sent ? tr("Verify code", "التحقّق من الرمز") : tr("Forgot password?", "نسيتِ كلمة المرور؟");
  const subtitle = verified ? tr("Use 8–72 characters.", "استخدمي من ٨ إلى ٧٢ حرفًا.") : enteringCode
    ? tr("Enter the 6-digit code within 10 minutes.", "أدخلي الرمز المكوّن من ٦ أرقام خلال ١٠ دقائق.")
    : reset
      ? tr("Enter your account email", "أدخلي البريد الإلكتروني المرتبط بحسابك")
      : null;
  async function submit(event) {
    event.preventDefault();
    const { confirmPassword, ...data } = Object.fromEntries(new FormData(event.currentTarget));
    if (register && !sent) data.name = data.name.trim();
    if (((register && !sent) || verified) && confirmPassword !== data.password) {
      setError("");
      setMismatch(true);
      event.currentTarget.elements.confirmPassword.focus();
      return;
    }
    setResent(false);
    setBusy(true);
    setError("");
    try {
      if (needsCode && !sent) {
        await authRequest("code", { email: data.email, purpose });
        if (register) signup.current = { name: data.name, password: data.password };
        setSent(true);
        if (reset) setSeconds(60);
      } else if (reset && !verified) {
        await authRequest("reset-code", { email, code });
        setVerified(true);
        setCode("");
        setSeconds(0);
      } else if (reset) {
        await authRequest("verify", { email, purpose, password: data.password, password_confirmation: confirmPassword });
        setSuccess(true);
      } else {
        await authRequest(register ? "verify" : "login", { ...signup.current, ...data, purpose });
        window.location.replace(basePath + "/dashboard");
      }
    } catch (err) {
      const message = err.data?.message;
      if (sent && err.status === 422) {
        if (verified && err.data?.errors?.reset) {
          setSent(false);
          setVerified(false);
          setVisible(false);
          setConfirmVisible(false);
          setError(tr("Verification expired. Request a new code.", "انتهت صلاحية التحقّق. اطلبي رمزًا جديدًا."));
        } else {
          setError(verified ? tr("Check your new password.", "تحقّقي من كلمة المرور الجديدة.")
            : tr("Invalid or expired code. Try again or request a new code.", "الرمز غير صحيح أو انتهت صلاحيته. حاولي مجددًا أو اطلبي رمزًا جديدًا."));
        }
        return;
      }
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
    <div key={step}>
        {enteringCode && <div className="reset-mail" aria-hidden="true"><MailOpen size={24} strokeWidth={1.5} /></div>}
        {(reset || enteringCode) && (
          <div className="reset-progress">
            <p className="eyebrow">{tr("Step " + step + " of " + totalSteps, "الخطوة " + step.toLocaleString("ar-EG") + " من " + totalSteps.toLocaleString("ar-EG"))}</p>
            <span aria-hidden="true">{Array.from({length: totalSteps}, (_, i) => <i key={i} data-filled={i < step} />)}</span>
          </div>
        )}
        <h1 className="font-display">
          {enteringCode ? <>{tr("Check your ", "راجعي ")}<em>{tr("email", "بريدك الإلكتروني")}</em></> : reset ? title : register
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
          {register && !sent && (
            <label className="block">
              {tr("Name", "الاسم")}<RequiredMark />
              <input
                required
                className={field}
                name="name" defaultValue={signup.current?.name}
                pattern=".*\S.*"
                autoComplete="name"
                maxLength={100}
              />
            </label>
          )}
          <label className={sent ? "hidden" : "block"}>
            {tr("Email address", "البريد الإلكتروني")}<RequiredMark />
            <input
              className={field}
              required
              name="email"
              value={email}
              onChange={e => setEmail(e.target.value)}
              maxLength={254}
              type="email"
              dir="ltr"
              autoComplete="email"
              readOnly={sent || busy}
            />
          </label>
          {register && sent && <label>{tr("Verification code", "رمز التحقق")}<input className={field} required inputMode="numeric" autoComplete="one-time-code" name="code" pattern="[0-9]{6}" maxLength={6} /></label>}
          {enteringCode && (
            <div>
              <div className="reset-address">
                <bdi>{email}</bdi>
                <button type="button" disabled={busy} className={link} onClick={() => {
                  setSent(false);
                  setVisible(false);
                  setConfirmVisible(false);
                  setSeconds(0);
                  setCode("");
                  setError("");
                  setResent(false);
                }}>
                  <Pencil size={13} aria-hidden="true" />{tr("Change", "تغيير")}
                </button>
              </div>
              <span className="reset-code" dir="ltr">
                <input autoFocus name="code" autoComplete="one-time-code" inputMode="numeric"
                  aria-label={tr("Verification code", "رمز التحقق")}
                  pattern="[0-9]{6}" required value={code} readOnly={busy}
                  onChange={e => {
                    setError("");
                    setResent(false);
                    setCode(e.target.value.replace(/[٠-٩۰-۹]/g, n => String(n.charCodeAt(0) & 15)).replace(/\D/g, "").slice(0, 6));
                  }} />
                {Array.from({ length: 6 }, (_, i) => <span key={i} aria-hidden="true" data-active={i === code.length} data-filled={i < code.length}>{code[i]}</span>)}
              </span>
            </div>
          )}
          {(!enteringCode && (!reset || verified)) && (
            <label className="block">
              {reset
                ? tr("New password", "كلمة المرور الجديدة")
                : tr("Password", "كلمة المرور")}<RequiredMark />
              <div className="relative">
                <input
                  required
                  name="password" defaultValue={signup.current?.password}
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
          {((register && !sent) || verified) && (
            <div>
              <label htmlFor="confirm-password">{reset ? tr("Confirm new password", "تأكيد كلمة المرور الجديدة") : tr("Confirm password", "تأكيد كلمة المرور")}<RequiredMark /></label>
              <div className="relative">
                <input
                  id="confirm-password"
                  name="confirmPassword" defaultValue={signup.current?.password}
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
            <Link href="/sign-in/forgot-password" className={link + " justify-self-end"}>
              {tr("Forgot password?", "نسيتِ كلمة المرور؟")}
            </Link>
          )}
          {error && (
            <p role="alert" className="text-destructive">
              {error}
            </p>
          )}
          <button
            disabled={busy || (enteringCode && code.length !== 6)}
            className="auth-formButtonPrimary h-11 w-full rounded-[0.9rem] bg-[#242321] font-semibold text-[#fcfaf8] disabled:opacity-60 dark:bg-[#f1d59b] dark:text-[#201d17]"
          >
            {busy
              ? "…"
              : sent
                ? verified ? tr("Save new password", "حفظ كلمة المرور الجديدة") : tr("Verify code", "تحقّقي من الرمز")
                : needsCode ? tr("Send verification code", "إرسال رمز التحقق") : tr("Sign in", "تسجيل الدخول")}
            {!busy && <ArrowUpRight size={17} aria-hidden="true" className="rtl:-scale-x-100" />}
          </button>
        </form>
        {register && sent && <button className={link} onClick={() => setSent(false)}>{tr("Change email or resend code", "تغيير البريد أو إعادة إرسال الرمز")}</button>}
        {register && !sent && <p className="mt-3 text-xs leading-relaxed text-muted-foreground">{tr("Skin analysis photos are saved in your account. You can delete them from your history.", "تُحفظ صور تحليل البشرة في حسابك، ويمكنك حذفها من سجل التحليلات.")}</p>}
        {enteringCode && (
          <div className="reset-resend text-sm">
            <button type="button" disabled={busy || seconds > 0} className={link + " mt-2 disabled:cursor-default"} onClick={async () => {
              setBusy(true);
              setError("");
              setResent(false);
              try {
                await authRequest("code", { email, purpose });
                setCode("");
                setSeconds(60);
                setResent(true);
              } catch (err) {
                setError(err.status === 429 ? tr("Wait a minute before trying again.", "انتظري دقيقة قبل المحاولة مجددًا.") : tr("Could not resend the code.", "تعذّر إعادة إرسال الرمز."));
              } finally {
                setBusy(false);
              }
            }}><Timer size={16} aria-hidden="true" />{seconds ? tr("Resend in " + seconds + "s", "إعادة الإرسال بعد " + seconds + " ثانية") : tr("Resend code", "إعادة إرسال الرمز")}</button>
            {resent && <p role="status">{tr("Check your inbox for the latest code.", "راجعي بريدك واستخدمي أحدث رمز.")}</p>}
          </div>
        )}
        <p className="mt-4 text-center text-sm text-muted-foreground">
          {reset || enteringCode ? (
            <Link className="reset-back" href="/sign-in">
              <ArrowLeft size={16} className="rtl:rotate-180" aria-hidden="true" />{tr("Back to sign in", "العودة لتسجيل الدخول")}
            </Link>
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
    </div>
  );
}
