"use client";

import RecordHero from "@/components/RecordHero";
import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Field } from "@/components/ui/field";
import { Select } from "@/components/ui/select";
import { useT } from "@/lib/i18n/client";
import { msg } from "@/lib/i18n/core";
import { leaveProfile, messageOf, playerApi } from "@/lib/playerClient";
import { dropBrowserSubscription } from "@/lib/pushClient";

export async function accountRequest(path: string, body: object) {
  const response = await fetch("/api/jatekos-auth/" + path, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
    cache: "no-store",
  });
  if (response.ok) return;
  const { code } = await response.json().catch(() => ({}));
  if (code === "EMAIL_NOT_VERIFIED") throw new Error(msg("A belépéshez erősítsd meg az e-mail-címedet."));
  if (code === "INVALID_EMAIL_OR_PASSWORD" || code === "INVALID_PASSWORD")
    throw new Error(msg("Hibás e-mail-cím vagy jelszó."));
  if (code === "HEAD_ADMIN") throw new Error(msg("A főadmin profilját nem lehet törölni."));
  if (code === "INVALID_TOKEN") throw new Error(msg("A hivatkozás lejárt vagy már felhasználtad."));
  if (code === "INVALID_PLAYER_NAME") throw new Error(msg("Használj 2–32 betűt, számot, emojit, szóközt, kötőjelet vagy aláhúzást."));
  if (response.status === 429) throw new Error(msg("Túl sok próbálkozás. Próbáld újra később."));
  // 503 also covers outages; only the route's own code means "not configured".
  if (code === "AUTH_UNAVAILABLE") throw new Error(msg("A játékprofil még nincs beállítva."));
  if (response.status >= 500) throw new Error(msg("A szolgáltatás most nem érhető el. Próbáld újra."));
  throw new Error(msg("Ellenőrizd a megadott adatokat, vagy próbáld újra később."));
}

export async function exitAccount(path: "sign-out" | "revoke-sessions" | "delete-user", body = {}) {
  await accountRequest(path, body);
  if (path === "revoke-sessions") await accountRequest("sign-out", {}).catch(() => {});
  await playerApi("player", { action: "clear-device" }).catch(() => {});
  await dropBrowserSubscription().catch(() => {});
  leaveProfile();
}

const passwordLimits = { required: true, minLength: 12, maxLength: 128 };
type Mode = "login" | "register" | "recover";

export function PlayerSignIn({ resetToken, invalidLink, googleFailed, google, mail }: { resetToken?: string; invalidLink?: boolean; googleFailed?: boolean; google?: boolean; mail?: boolean }) {
  const tx = useT();
  const [mode, setMode] = useState<Mode>("login");
  const [reset, setReset] = useState(resetToken);
  const [notice, setNotice] = useState(invalidLink ? "A hivatkozás lejárt vagy már felhasználtad." : "");
  const [error, setError] = useState(googleFailed ? msg("A Google-belépés nem sikerült. Próbáld újra, vagy használd az e-mail-címedet.") : "");
  const [busy, setBusy] = useState(false);

  async function withGoogle() {
    setBusy(true);
    setNotice("");
    setError("");
    try {
      const response = await fetch("/api/jatekos-auth/sign-in/social", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ provider: "google", callbackURL: "/profil", errorCallbackURL: "/profil" }),
        cache: "no-store",
      });
      const { url } = await response.json().catch(() => ({}));
      if (response.status >= 500) throw new Error(msg("A szolgáltatás most nem érhető el. Próbáld újra."));
      if (!response.ok || typeof url !== "string") throw new Error(msg("A Google-belépés nem sikerült. Próbáld újra, vagy használd az e-mail-címedet."));
      window.location.assign(url);
    } catch (e) {
      setError(messageOf(e));
      setBusy(false);
    }
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    const email = String(fields.get("email") ?? "").trim().toLowerCase();
    const password = String(fields.get("password") ?? "");
    setBusy(true);
    setNotice("");
    setError("");
    try {
      if (reset) {
        await accountRequest("reset-password", { token: reset, newPassword: password });
        setReset(undefined);
        history.replaceState(history.state, "", "/profil");
        setNotice(msg("Az új jelszó elkészült. Most már bejelentkezhetsz."));
      } else if (mode === "recover") {
        await accountRequest("request-password-reset", { email, redirectTo: "/profil" });
        setNotice(msg("Ha ehhez a címhez tartozik fiók, küldünk egy linket az új jelszó beállításához."));
      } else if (mode === "register") {
        await accountRequest("sign-up/email", { email, password, name: fields.get("name"), callbackURL: "/profil" });
        setNotice(msg("Az e-mail-címed megerősítéséhez nézd meg a postafiókodat."));
      } else {
        await accountRequest("sign-in/email", { email, password });
        leaveProfile();
      }
    } catch (e) { setError(messageOf(e)); }
    finally { setBusy(false); }
  }

  // Without a mail sender nobody can confirm an address or reset a password, so only Google is offered.
  if (google && !mail && !reset) return <div className="grid gap-4">
    <div className="flex justify-center"><RecordHero size={112} /></div>
    <Button type="button" disabled={busy} onClick={withGoogle}>{tx("Belépés Google-fiókkal")}</Button>
    {notice && <p role="status">{tx(notice)}</p>}
    {error && <p role="alert">{tx(error)}</p>}
  </div>;

  return <form className="grid gap-4" onSubmit={submit}>
    {google && !reset && <>
      <Button type="button" variant="outline" disabled={busy} onClick={withGoogle}>{tx("Belépés Google-fiókkal")}</Button>
      <p className="text-center text-sm text-muted-foreground">{tx("vagy e-mail-címmel és jelszóval")}</p>
    </>}
    {reset ? <h2 className="text-xl font-black">{tx("Új jelszó beállítása")}</h2> :
      <Field label={tx("Fiókművelet")}>
        <Select value={mode} disabled={busy} onValueChange={next => { setMode(next as Mode); setNotice(""); setError(""); }}
          options={[
            { value: "login", label: tx("Bejelentkezés") },
            { value: "register", label: tx("Regisztráció") },
            { value: "recover", label: tx("Fiók helyreállítása") },
          ]} />
      </Field>}
    {!reset && <label>{tx("Privát e-mail-cím")}<Input name="email" type="email" required maxLength={254} autoComplete="email" /></label>}
    {!reset && mode === "register" && <label>{tx("Játékosnév")}<Input name="name" required minLength={2} maxLength={32} autoComplete="nickname" /></label>}
    {(reset || mode !== "recover") && <label>{reset ? tx("Új jelszó") : tx("Jelszó")}
      <Input key={reset ? "reset" : mode} type="password" name="password" {...passwordLimits}
        autoComplete={reset || mode === "register" ? "new-password" : "current-password"} />
    </label>}
    {(reset || mode === "register") && <p className="text-sm text-muted-foreground">{tx("A jelszó legalább 12 karakterből álljon.")}</p>}
    <Button disabled={busy}>{reset ? tx("Új jelszó mentése") : mode === "recover" ? tx("Visszaállító link kérése") : mode === "register" ? tx("Regisztráció") : tx("Bejelentkezés")}</Button>
    {notice && <p role="status">{tx(notice)}</p>}
    {error && <p role="alert">{error}</p>}
  </form>;
}

export function PlayerAccountSettings({ email, hasPassword, mail }: { email: string; hasPassword: boolean; mail?: boolean }) {
  const tx = useT();
  const [action, setAction] = useState<"change-email" | "change-password" | null>(null);
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!action) return;
    const form = event.currentTarget;
    const fields = new FormData(form);
    setBusy(true);
    setNotice("");
    try {
      if (action === "change-email") {
        await accountRequest(action, { newEmail: String(fields.get("email")).trim().toLowerCase(), callbackURL: "/profil" });
        setNotice(tx("A cím a megerősítő link megnyitása után változik meg. Nézd meg az új postafiókot."));
      } else {
        await accountRequest(action, { currentPassword: fields.get("currentPassword"), newPassword: fields.get("newPassword"), revokeOtherSessions: true });
        setNotice(tx("Jelszó elmentve. A többi eszközön újra be kell jelentkezned."));
      }
      form.reset();
      setAction(null);
    } catch (e) { setNotice(messageOf(e)); }
    finally { setBusy(false); }
  }
  return <div className="grid gap-3">
    <p className="break-all text-sm font-bold">{tx("Privát e-mail-cím")} · {email}</p>
    <div className="flex flex-wrap gap-2">
      {hasPassword && mail && <Button variant="outline" disabled={busy} onClick={() => setAction("change-email")}>{tx("E-mail-cím módosítása")}</Button>}
      {hasPassword && <Button variant="outline" disabled={busy} onClick={() => setAction("change-password")}>{tx("Jelszó módosítása")}</Button>}
    </div>
    {action && <form className="grid gap-3" onSubmit={submit}>
      {action === "change-email" ? <label>{tx("Új e-mail-cím")}<Input name="email" type="email" required maxLength={254} /></label> :
        <>
          <label>{tx("Jelenlegi jelszó")}<Input name="currentPassword" type="password" required autoComplete="current-password" /></label>
          <label>{tx("Új jelszó")}<Input name="newPassword" type="password" {...passwordLimits} autoComplete="new-password" /></label>
        </>}
      <div className="flex flex-wrap gap-2">
        <Button disabled={busy}>{action === "change-email" ? tx("Megerősítő link kérése") : tx("Új jelszó mentése")}</Button>
        <Button type="button" variant="ghost" disabled={busy} onClick={() => setAction(null)}>{tx("Mégse")}</Button>
      </div>
    </form>}
    {!hasPassword && <p className="text-sm text-muted-foreground">{tx("Ezt a fiókot a Google-belépés védi: az e-mail-cím és a jelszó a Google-fiókodnál módosítható.")}</p>}
    {notice && <p role="status">{notice}</p>}
  </div>;
}
