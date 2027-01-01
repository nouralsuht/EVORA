// Styling suggestions in lipstick, blush, eyeshadow order. These are virtual
// shades, not exact product matches. Each column goes from soft to dramatic.
const palettes = {
  spring: [
    ["Coral", "مرجاني", "e36851"],
    ["Papaya", "بابايا", "eb8962"],
    ["Copper", "نحاسي", "bc7849"],
    ["Peach rose", "وردي خوخي", "ce7467"],
    ["Apricot", "مشمشي", "e89970"],
    ["Champagne", "شمبانيا", "d7aa73"],
    ["Poppy", "خشخاش", "ca4038"],
    ["Tangerine", "يوسفي", "e26b48"],
    ["Caramel", "كراميل", "99603e"],
  ],
  summer: [
    ["Dusty rose", "وردي هادئ", "bd7084"],
    ["Rose", "جوري", "d8899c"],
    ["Taupe", "بني رمادي", "997f89"],
    ["Pink nude", "وردي طبيعي", "ca8892"],
    ["Petal", "زهري فاتح", "e09ba9"],
    ["Lilac", "ليلكي", "ac95b3"],
    ["Mulberry", "توتي", "974962"],
    ["Mauve", "موف", "bb7188"],
    ["Plum", "برقوقي", "78546e"],
  ],
  autumn: [
    ["Terracotta", "طوبي", "ae5039"],
    ["Cinnamon", "قرفة", "c57151"],
    ["Bronze", "برونزي", "95603b"],
    ["Spiced nude", "بني دافئ", "b86d53"],
    ["Peach", "خوخي", "d7865f"],
    ["Olive", "زيتوني", "84723f"],
    ["Brick", "أحمر آجري", "923626"],
    ["Rust", "نحاسي محمر", "b85c40"],
    ["Espresso", "إسبريسو", "694332"],
  ],
  winter: [
    ["Cherry", "كرزي", "b31f47"],
    ["Berry", "توتي", "c85176"],
    ["Aubergine", "باذنجاني", "653d61"],
    ["Raspberry", "توت أحمر", "c53e6c"],
    ["Orchid", "أوركيد", "d5689b"],
    ["Slate", "رمادي مزرق", "68647e"],
    ["Wine", "عنابي", "861939"],
    ["Cranberry", "توت بري", "b23258"],
    ["Graphite", "غرافيت", "484653"],
  ],
};
export const products = ["lip", "blush", "eye"];
export function makeupShades({ style, light }) {
  const rows = palettes[style.season];
  return Object.fromEntries(
    products.map((product, i) => [
      product,
      [0, 3, 6].map((offset) => {
        const [en, ar, hex] = rows[i + offset];
        // Keep pigment visible on deeper skin and soften the default on lighter skin.
        const shift = Math.max(-0.23, Math.min(0.09, (light - 60) / 110));
        const rgb = hex.match(/../g).map((pair) => parseInt(pair, 16));
        const mean = rgb.reduce((a, b) => a + b, 0) / 3;
        const adjusted = rgb
          .map((v) => {
            const value = style.tone === 2 ? v * 0.86 + mean * 0.14 : v;
            const channel = shift < 0 ? value * (1 + shift) : value + (255 - value) * shift;
            return Math.round(channel).toString(16).padStart(2, "0");
          })
          .join("");
        return { en, ar, hex: "#" + adjusted };
      }),
    ]),
  );
}
export function recommendedLook(shades) {
  return {
    lipEnabled: true,
    blushEnabled: true,
    eyeEnabled: true,
    lipColor: shades.lip[0].hex,
    blushColor: shades.blush[0].hex,
    eyeColor: shades.eye[0].hex,
    intensity: 0.65,
    lipIntensity: 0.72,
    blushIntensity: 0.48,
    eyeIntensity: 0.56,
  };
}
