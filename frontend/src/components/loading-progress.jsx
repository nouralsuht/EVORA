import { Logo } from "@/components/brand";
import { useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useIsFetching, useIsMutating, useQueryClient } from "@tanstack/react-query";
import "./loading-progress.css";
export function LoadingProgress({
  pending,
  success,
  label,
  ar = false,
  photo,
  fullFrame = false,
  back,
  compact,
  delay = 0,
  pace = 16000,
}) {
  const [visible, show] = useState(false);
  const [percent, setPercent] = useState(0);
  const [reverse, flip] = useState(false);
  const dialog = useRef(null);
  const id = "lum" + useId().replace(/[^a-z0-9]/gi, "");
  useEffect(() => {
    if (!pending) {
      if (!visible || !success) {
        show(false);
        return;
      }
      setPercent(100);
      const close = setTimeout(() => show(false), compact ? 350 : 750);
      return () => clearTimeout(close);
    }
    if (!visible) {
      setPercent(0);
      flip(false);
      const open = setTimeout(() => show(true), delay);
      return () => clearTimeout(open);
    }
    // These requests have no byte-level progress. Only a successful response completes the meter.
    const start = performance.now();
    const timer = setInterval(() => {
      const elapsed = performance.now() - start;
      setPercent(Math.min(98, Math.floor(99 * (1 - Math.exp(-elapsed / pace)))));
      if (back) flip(Math.floor(elapsed / 3600) % 2 === 1);
    }, 100);
    return () => clearInterval(timer);
  }, [pending, success, visible, delay, pace, back]);
  useEffect(() => {
    const el = dialog.current;
    if (!el) return;
    el.showModal();
    return () => el.close();
  }, [visible, compact]);
  if (!visible || (!pending && !success)) return null;
  const done = !pending && success;
  const title = done ? (ar ? "اكتمل بنجاح" : "Complete") : label;
  const value = done ? 100 : percent;
  const content = (
    <>
      {!compact && (
        <div className="lp-brand" dir="ltr">
          <Logo className="mx-auto" />
        </div>
      )}
      <div
        className={photo ? (fullFrame ? "lp-scan lp-full-frame" : "lp-scan") : "lp-ring"}
        role="progressbar"
        aria-label={title}
        aria-valuenow={value}
        aria-valuemin={0}
        aria-valuemax={100}
      >
        {photo ? (
          <>
            <img src={reverse && back ? back : photo} alt="" />
            {!done && <div className="lp-beam" />}
          </>
        ) : (
          <svg viewBox="0 0 220 220" fill="none" aria-hidden="true">
            <defs>
              <linearGradient id={id} x1="0" x2="1" y1="0" y2="1">
                <stop stopColor="#f4d48e" />
                <stop offset="1" stopColor="#af7929" />
              </linearGradient>
            </defs>
            {!compact && (
              <circle cx="110" cy="110" r="104" stroke="currentColor" strokeDasharray="1 7" opacity=".5" />
            )}
            <circle
              cx="110"
              cy="110"
              r="92"
              stroke="currentColor"
              opacity=".12"
              strokeWidth={compact ? 14 : 8}
            />
            <circle
              cx="110"
              cy="110"
              r="92"
              pathLength="100"
              strokeDasharray="100"
              strokeDashoffset={100 - value}
              transform="rotate(-90 110 110)"
              stroke={`url(#${id})`}
              strokeLinecap="round"
              strokeWidth={compact ? 14 : 8}
            />
          </svg>
        )}
        <div className="lp-value" dir="ltr">
          {!compact && !photo && <span>{done ? "✓" : "✦"}</span>}
          {value}%
        </div>
      </div>
      <div className="lp-copy">
        <strong role="status">{title}</strong>
        {!done && <small>{ar ? "تقدّم تقديري" : "Estimated progress"}</small>}
      </div>
    </>
  );
  return createPortal(
    compact ? (
      <div className="lp-box lp-compact" dir={ar ? "rtl" : "ltr"}>
        {content}
      </div>
    ) : (
      <dialog
        ref={dialog}
        className="lp-box lp-modal"
        dir={ar ? "rtl" : "ltr"}
        aria-label={label}
        onCancel={(e) => e.preventDefault()}
      >
        {content}
      </dialog>
    ),
    document.body,
  );
}
const special = new Set(["analyzeSkin", "readProductLabel", "generateBeautyRoutine"]);
export function RequestProgress({ ar = false }) {
  const client = useQueryClient();
  const fetching = useIsFetching({ predicate: (q) => q.state.data === undefined });
  const saving = useIsMutating({ predicate: (m) => !special.has(String(m.options.mutationKey?.[0])) });
  const ai = useIsMutating({ predicate: (m) => special.has(String(m.options.mutationKey?.[0])) });
  const failed = useRef(false);
  const pending = !!(fetching || saving);
  useEffect(() => {
    if (!pending) return;
    failed.current = false;
    const a = client.getQueryCache().subscribe((e) => {
      if (e.type === "updated" && e.action.type === "error") failed.current = true;
    });
    const b = client.getMutationCache().subscribe((e) => {
      if (e.type === "updated" && e.action.type === "error") failed.current = true;
    });
    return () => {
      a();
      b();
    };
  }, [client, pending]);
  if (ai) return null;
  return (
    <LoadingProgress
      compact
      ar={ar}
      delay={250}
      pace={2400}
      pending={pending}
      success={!pending && !failed.current}
      label={ar ? "جارٍ تنفيذ الطلب…" : "Processing…"}
    />
  );
}
