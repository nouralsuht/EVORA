import { createContext, useContext } from "react";
import { useLocation } from "wouter";
import { useI18n } from "@/utils/i18n";
import { Button } from "./ui/button";
import { makeupShades, products, recommendedLook } from "@/utils/color-makeup";

export const StudioTransfer = createContext(null);
const names = { lip: ["Lipstick", "أحمر الشفاه"], blush: ["Blush", "أحمر الخدود"], eye: ["Eyeshadow", "ظلال العيون"] };
export function MakeupMatch({ reading, image }) {
  const { tr } = useI18n();
  const [, navigate] = useLocation();
  const transfer = useContext(StudioTransfer);
  const shades = makeupShades(reading);
  function tryLook() {
    transfer.current = { image, shades };
    navigate("/studio");
  }
  return (
    <section className="my-5 rounded-2xl border border-primary/30 bg-card p-4">
      <h3 className="font-display text-2xl">{tr("Makeup for your colors", "درجات مكياج تناسبك")}</h3>
      <div className="grid grid-cols-3 gap-2 my-3">
        {products.map((key) => {
          const shade = shades[key][0];
          return (
            <div key={key} className="text-sm">
              <span className="block rounded-xl h-9 mb-2" style={{ backgroundColor: shade.hex }} />
              <strong>{tr(...names[key])}</strong>
              <div>{tr(shade.en, shade.ar)}</div>
            </div>
          );
        })}
      </div>
      {image && (
        <Button className="w-full" onClick={tryLook} data-testid="try-color-makeup">
          {tr("Try on my photo", "تجربة المكياج على صورتي")} ↗
        </Button>
      )}
    </section>
  );
}
export function StudioShades({ shades, look, patch }) {
  const { tr } = useI18n();
  return (
    <section className="rounded-2xl border border-primary/30 bg-card p-4" data-testid="studio-matches">
      <h2 className="font-display text-2xl">{tr("From your color analysis", "درجات مقترحة بناءً على تحليل ألوانك")}</h2>
      {products.map((key) => (
        <div key={key} className="mt-3">
          <p className="text-sm font-medium">{tr(...names[key])}</p>
          <div className="grid grid-cols-3 gap-2 mt-1">
            {shades[key].map((shade) => {
              const active = look[key + "Enabled"] && look[key + "Color"] === shade.hex;
              return (
                <button
                  type="button"
                  key={shade.hex}
                  className="text-xs rounded-lg p-1 aria-pressed:ring-2 ring-primary"
                  aria-pressed={active}
                  onClick={() => patch({ [key + "Enabled"]: true, [key + "Color"]: shade.hex })}
                >
                  <span className="block rounded-md h-8 mb-1" style={{ backgroundColor: shade.hex }} />
                  {tr(shade.en, shade.ar)}
                </button>
              );
            })}
          </div>
        </div>
      ))}
      <Button variant="outline" className="mt-4" onClick={() => patch(recommendedLook(shades))}>
        {tr("Restore suggested shades", "استعادة الدرجات المقترحة")}
      </Button>
    </section>
  );
}
