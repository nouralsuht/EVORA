import { createContext, useContext, useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { customFetch } from "@workspace/api-client-react";
import { clearLookPreviews } from "@/utils/look-settings";
import { clearSkinDraft } from "@/utils/skin-draft";

const Customer = createContext(null);

export function authRequest(path, data) {
  return customFetch("/api/auth/" + path, {
    method: path === "session" ? "GET" : path === "account" ? "DELETE" : "POST",
    headers: { Accept: "application/json" },
    ...(data && { body: JSON.stringify(data) }),
  });
}

export function CustomerProvider({ children }) {
  const [user, setUser] = useState(undefined);
  const cache = useQueryClient();
  useEffect(() => {
    let active = true;
    async function refresh() {
      try {
        const result = await authRequest("session");
        if (!active) return;
        if (user !== undefined && user?.id !== result.user?.id) {
          window.location.reload();
          return;
        }
        const person = result.user;
        if (person) {
          const parts = (person.name ?? "").trim().split(/\s+/);
          person.firstName = parts[0];
          person.lastName = parts.slice(1).join(" ");
        }
        setUser(person);
      } catch {
        if (active && user === undefined) setUser(null);
      }
    }
    if (user === undefined) refresh();
    window.addEventListener("focus", refresh);
    return () => {
      active = false;
      window.removeEventListener("focus", refresh);
    };
  }, [user]);

  async function leave(path) {
    await authRequest(path);
    clearSkinDraft();
    if (path === "account" && user) clearLookPreviews(user.id);
    cache.clear();
    window.location.replace(import.meta.env.BASE_URL);
  }
  if (user === undefined) return null;
  return (
    <Customer.Provider
      value={{
        user,
        isLoaded: true,
        isSignedIn: Boolean(user),
        signOut: () => leave("logout"),
        deleteAccount: () => leave("account"),
      }}
    >
      {children}
    </Customer.Provider>
  );
}

export function useUser() {
  return useContext(Customer);
}
