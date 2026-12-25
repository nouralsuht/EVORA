import { useState } from "react";
import { Link, Redirect } from "wouter";
import { Eye, EyeOff } from "lucide-react";
import { useUser, authRequest } from "@/customer";
import { Sparkle } from "lucide-react";
import { useI18n } from "@/utils/i18n";
const basePath = import.meta.env.BASE_URL.replace(/\/$/, "");
function AuthFrame({ children }) {
  const { tr } = useI18n();
  return (
    <div className="grid min-h-[calc(100dvh-4rem)] grid-cols-1 lg:grid-cols-2">
      <div className="relative hidden overflow-hidden lg:block">
        <img
          src={`${import.meta.env.BASE_URL}images/hero-lavender.webp`}
          alt=""
          className="absolute inset-0 h-full w-full object-cover"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#2a1d2c]/85 via-[#2a1d2c]/20 to-transparent" />
        <div className="absolute bottom-12 start-12 max-w-md text-[#fcfaf8]">
          <Sparkle className="twinkle h-6 w-6 text-[var(--champagne)]" />
          <p className="font-display mt-4 text-5xl leading-[1.05]">
            {tr("Your beauty.", "جمالك.")}{" "}
            <em className="italic text-[#eacdd5]">
              {tr("Your rules.", "قواعدك.")}
            </em>
          </p>
          <p className="mt-4 text-sm text-[#eacdd5]">
            {tr(
              "Skin analysis photos are saved in your account. You can delete them from your history.",
              "تُحفظ صور تحليل البشرة في حسابك، ويمكنك حذفها من سجل التحليلات.",
            )}
          </p>
        </div>
      </div>
      <div className="lumera-auth aura flex min-w-0 items-center justify-center px-4 py-12">
        {children}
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
  const title = reset
    ? tr("Reset password", "إعادة تعيين كلمة المرور")
    : register
      ? tr("Create your space", "أنشئي مساحتك")
      : tr("Welcome back", "مرحبًا بعودتك");
  const subtitle = sent
    ? tr(
        "Enter the six-digit code we sent to your email.",
        "أدخلي الرمز المكوّن من ٦ أرقام المرسل لبريدك.",
      )
    : reset
      ? tr("Enter your account email", "أدخلي بريد حسابك")
      : register
        ? tr(
            "Your profile, shelf and looks in one place",
            "ملفك ورفّك وإطلالاتك في مكان واحد",
          )
        : tr(
            "Sign in to your LUMÉRA space",
            "سجّلي الدخول إلى مساحتك في LUMÉRA",
          );
  async function submit(event) {
    event.preventDefault();
    const data = Object.fromEntries(new FormData(event.currentTarget));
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
                    ? "تأكدي من البريد، قد يكون مسجّلًا بالفعل."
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
    "auth-formFieldInput mt-1.5 h-11 w-full rounded-[0.9rem] border border-[#eadde5] bg-[#fcfaf8] px-3 text-sm outline-none focus:ring-2 focus:ring-primary/40 dark:border-[#45354d] dark:bg-[#2c2033]";
  const link =
    "font-semibold text-[#a3527a] hover:underline dark:text-[#e3a3c3]";
  return (
    <AuthFrame>
      <div className="w-[440px] max-w-full rounded-[1.8rem] border border-[#eadde5] bg-[#fffafc] px-6 py-8 text-[#31263a] shadow-[0_30px_80px_-30px_rgba(75,52,75,.35)] sm:px-10 dark:border-[#45354d] dark:bg-[#221829] dark:text-[#f6eef8]">
        <Link href="/">
          <img
            className="mx-auto mb-4 h-12 max-w-[150px]"
            src={basePath + "/logo.svg"}
            alt="LUMÉRA"
          />
        </Link>
        <h1 className="font-display text-center text-[1.9rem] font-medium text-[#4b344b] dark:text-[#e3c2d6]">
          {title}
        </h1>
        <p className="mt-1 mb-6 text-center text-sm text-muted-foreground">
          {subtitle}
        </p>
        {!reset && !sent && (
          <>
            <a
              className="auth-socialButtonsBlockButton flex h-11 items-center justify-center gap-3 rounded-[0.9rem] border text-sm font-medium"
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
            <div className="my-5 flex items-center gap-3 text-xs text-muted-foreground">
              <hr className="flex-1" />
              {tr("or", "أو")}
              <hr className="flex-1" />
            </div>
          </>
        )}
        <form onSubmit={submit} className="space-y-4 text-sm font-medium">
          {register && (
            <label className="block">
              {tr("Name", "الاسم")}
              <input
                required
                className={field}
                name="name"
                autoComplete="name"
                maxLength={100}
              />
            </label>
          )}
          <label className="block">
            {tr("Email address", "البريد الإلكتروني")}
            <input
              className={field}
              required
              name="email"
              type="email"
              dir="ltr"
              autoComplete="email"
              readOnly={sent}
            />
          </label>
          {sent && (
            <label className="block">
              {tr("Verification code", "رمز التحقق")}
              <input
                className={field}
                name="code"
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
                : tr("Password", "كلمة المرور")}
              <div className="relative">
                <input
                  required
                  name="password"
                  type={visible ? "text" : "password"}
                  className={field + " pe-12"}
                  autoComplete={needsCode ? "new-password" : "current-password"}
                  minLength={needsCode ? 8 : 1}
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
            className="auth-formButtonPrimary h-11 w-full rounded-[0.9rem] bg-[#4b344b] font-semibold text-[#fcfaf8] disabled:opacity-60 dark:bg-[#e3c2d6] dark:text-[#24182a]"
          >
            {busy
              ? "…"
              : sent
                ? tr("Verify", "تأكيد")
                : tr("Continue", "متابعة")}
          </button>
        </form>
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
        <p className="mt-6 text-center text-sm text-muted-foreground">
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
      </div>
    </AuthFrame>
  );
}
export function SignInPage() {
  return <AccountForm />;
}
export function SignUpPage() {
  return <AccountForm register />;
}
