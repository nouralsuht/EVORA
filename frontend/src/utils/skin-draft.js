const key = "lumera:guest-skin-v1";

export function clearSkinDraft() {
  try { sessionStorage.removeItem(key); } catch { /* Storage may be disabled. */ }
}

export function storeSkinDraft(profile, owner = null) {
  try {
    sessionStorage.setItem(key, JSON.stringify({ profile, owner, expires: Date.now() + 3600000 }));
    return true;
  } catch {
    return false;
  }
}

export function readSkinDraft(userId) {
  try {
    const draft = JSON.parse(sessionStorage.getItem(key));
    if (!draft) return null;
    const p = draft.profile;
    if (!(draft.expires > Date.now()) || (draft.owner != null && draft.owner !== userId) ||
        !Array.isArray(p?.concerns) || !p.concerns.length ||
        ![p.skinFeel, p.sensitivity, p.currentCare, p.lifestyle].every(v => typeof v === "string" && v.trim())) {
      clearSkinDraft();
      return null;
    }
    return draft;
  } catch {
    clearSkinDraft();
    return null;
  }
}
