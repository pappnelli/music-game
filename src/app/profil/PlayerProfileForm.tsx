"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card } from "@/components/ui/card";
import { Download } from "lucide-react";
import Disc from "@/components/Disc";
import { Skeleton } from "@/components/ui/skeleton";
import { playerHome, playerApi, messageOf, fieldsOf } from "@/lib/playerClient";
import FieldError from "@/components/FieldError";
import { handleMax, handleProblem, normalizeHandle } from "@/lib/handle";
import { exportFileName, profileSchema, type PlayerHome, type PlayerProfile } from "@/lib/playerTypes";
import { refreshNotifications } from "@/lib/useNotifications";
import MailSettingsCard from "./MailSettingsCard";
import PlayerHistoryCard from "./PlayerHistoryCard";
import { useT } from "@/lib/i18n/client";
import PushSettingsCard from "./PushSettingsCard";
import { exitAccount, PlayerAccountSettings, PlayerSignIn } from "./PlayerAccountForm";

export default function PlayerProfileForm({ resetToken, invalidLink, googleFailed, google, mail }: { resetToken?: string; invalidLink?: boolean; googleFailed?: boolean; google?: boolean; mail?: boolean }) {
  const tx = useT();
  const [profile, setProfile] = useState<PlayerHome["profile"]>(null);
  const [ready, setReady] = useState(false);
  const [deletePassword, setDeletePassword] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [admin, setAdmin] = useState(false);
  const [serverErrors, setServerErrors] = useState<Record<string, string>>({});
  const [savedHandle, setSavedHandle] = useState("");
  const [availability, setAvailability] = useState<{ handle: string; problem: string | null }>();
  useEffect(() => {
    playerHome().then(home => { setProfile(home.profile); setAdmin(!!home.admin); setSavedHandle(home.profile?.handle ?? ""); })
      .catch(e => setNotice(messageOf(e))).finally(() => setReady(true));
  }, []);

  // The same rules the server uses, so a wrong value is explained while it is typed.
  const handle = normalizeHandle(profile?.handle ?? "");
  const checked = profile ? profileSchema.omit({ handle: true }).safeParse(profile) : undefined;
  const errors: Record<string, string> = { ...serverErrors };
  for (const issue of checked?.error?.issues ?? []) errors[String(issue.path[0])] = tx(issue.message);
  for (const [path, message] of Object.entries(serverErrors)) errors[path.split(".")[0]] ??= message;
  const handleWrong = profile ? handleProblem(handle) : null;
  if (handleWrong) errors.handle = tx(handleWrong);
  const answer = availability?.handle === handle ? availability : undefined;
  if (answer?.problem) errors.handle = answer.problem;

  useEffect(() => {
    if (!handle || handle === savedHandle || handleProblem(handle)) return;
    let active = true;
    const timer = setTimeout(() => {
      void playerApi<{ handle: string; problem: string | null }>("player/handle", undefined, new URLSearchParams({ value: handle }))
        .then(result => { if (active) setAvailability(result); }).catch(() => { /* Saving checks it again. */ });
    }, 400);
    return () => { active = false; clearTimeout(timer); };
  }, [handle, savedHandle]);

  function change(value: Partial<NonNullable<PlayerHome["profile"]>>) {
    if (!profile) return;
    setProfile({ ...profile, ...value });
    setServerErrors({});
    setNotice("");
  }
  async function submit(action: "profile" | "sign-out" | "revoke-sessions" | "delete-user") {
    setBusy(true);
    setNotice("");
    setServerErrors({});
    try {
      if (action === "profile") {
        await playerApi("player", { action, profile });
        setSavedHandle(handle);
        setProfile(current => current && { ...current, handle });
        setNotice(tx("A profilodat elmentettük."));
        void refreshNotifications();
      } else {
        await exitAccount(action, action === "delete-user" && deletePassword ? { password: deletePassword } : {});
      }
    } catch (e) { setNotice(messageOf(e)); setServerErrors(fieldsOf(e)); }
    finally { setBusy(false); }
  }
  async function download() {
    setBusy(true);
    setNotice("");
    try {
      const data = await playerApi("player/export", {});
      const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }));
      const link = document.createElement("a");
      link.href = url;
      link.download = exportFileName;
      link.click();
      // Some browsers start the download after click() returns.
      setTimeout(() => URL.revokeObjectURL(url), 30_000);
      setNotice(tx("Az adataid letöltése elindult ({0}).", { "0": exportFileName }));
    } catch (e) { setNotice(messageOf(e)); }
    finally { setBusy(false); }
  }
  const selectClass = "min-h-11 rounded-lg border-2 border-border bg-background px-3";
  return <>
    <Card className="gap-4 p-5">
      {!ready ? <div role="status" className="grid gap-3"><span className="sr-only">{tx("Profil betöltése…")}</span>
        <Skeleton className="h-12 w-1/2" /><Skeleton className="h-10" /><Skeleton className="h-10" /></div> : profile && !resetToken ? <>
        <div className="flex items-center gap-3"><Disc size={48} colorA={`var(--${profile.avatar})`} />
          <div><h2 className="text-xl font-black">{profile.name}</h2><p className="text-sm font-bold text-muted-foreground">@{savedHandle}</p></div></div>
        {admin && <Button asChild variant="secondary"><Link href="/backstage">{tx("Admin oldal")}</Link></Button>}
        <label className="grid gap-1">{tx("Játékosnév")}<Input value={profile.name} maxLength={32} aria-invalid={!!errors.name} aria-describedby="name-error"
          onChange={e => change({ name: e.target.value })} /><FieldError id="name-error" message={errors.name} /></label>
        <label className="grid gap-1">{tx("Nyilvános @azonosító")}<Input value={profile.handle} maxLength={handleMax + 1} autoCapitalize="none" autoCorrect="off" spellCheck={false}
          aria-invalid={!!errors.handle} aria-describedby="handle-error handle-help" onChange={e => change({ handle: e.target.value.toLowerCase() })} />
          <FieldError id="handle-error" message={errors.handle} />
          <span id="handle-help" className="text-sm text-muted-foreground">{!errors.handle && answer && handle !== savedHandle ? tx("Ez az azonosító szabad.")
            : tx("Ez alapján tudnak a barátaid bejelölni. Egyedi, a neved viszont lehet másé is.")}</span></label>
        <label className="grid gap-1">{tx("Lemezavatar")}<select className={selectClass} value={profile.avatar} onChange={e => change({ avatar: e.target.value as PlayerProfile["avatar"] })}>
          <option value="primary">{tx("Rózsaszín")}</option><option value="secondary">{tx("Lila")}</option><option value="accent">{tx("Cián")}</option>
        </select></label>
        {(["genres", "eras"] as const).map(key => <label key={key} className="grid gap-1">{tx("{0} (vesszővel elválasztva)", { "0": key === "genres" ? tx("Kedvenc műfajok") : tx("Kedvenc korszakok") })}<Input value={profile[key].join(",")} aria-invalid={!!errors[key]} onChange={e => change({ [key]: e.target.value ? e.target.value.split(",") : [] })} /><FieldError message={errors[key]} /></label>)}
        <Button disabled={busy || !checked?.success || !!errors.handle} onClick={() => submit("profile")}>{tx("Profil mentése")}</Button>
        <PlayerAccountSettings email={profile.email} hasPassword={profile.hasPassword} mail={mail} />
        <Button variant="outline" disabled={busy} onClick={() => submit("sign-out")}>{tx("Kijelentkezés")}</Button>
        <Button variant="outline" disabled={busy} onClick={() => submit("revoke-sessions")}>{tx("Kijelentkezés minden eszközön")}</Button>
        <Button variant="outline" disabled={busy} onClick={download}><Download aria-hidden />{tx("Adataim letöltése")}</Button>
        {deleting ? <div className="grid gap-2"><p>{tx("A profilod, listáid, meghívóid és játékelőzményeid végleg törlődnek.")}</p>
          {profile.hasPassword
            ? <label>{tx("Jelenlegi jelszó")}<Input type="password" autoComplete="current-password" value={deletePassword} onChange={event => setDeletePassword(event.target.value)} /></label>
            : <p className="text-sm text-muted-foreground">{tx("Ehhez a fiókhoz nem tartozik jelszó. Ha a törlés nem sikerül, jelentkezz ki, lépj be újra a Google-fiókoddal, és próbáld újra.")}</p>}
          <Button variant="destructive" disabled={busy || (profile.hasPassword && !deletePassword)} onClick={() => submit("delete-user")}>{tx("Végleg törlöm a fiókomat")}</Button>
          <Button variant="ghost" onClick={() => { setDeleting(false); setDeletePassword(""); }}>{tx("Mégse")}</Button></div>
          : <Button variant="ghost" onClick={() => setDeleting(true)}>{tx("Fiók törlése")}</Button>}
      </> : <>
        <PlayerSignIn resetToken={resetToken} invalidLink={invalidLink} googleFailed={googleFailed} google={google} mail={mail} />
        <p className="text-sm font-semibold text-muted-foreground"><Link className="text-primary underline underline-offset-4" href="/adatvedelem">{tx("Adatvédelmi tájékoztató")}</Link>{" · "}<Link className="text-primary underline underline-offset-4" href="/feltetelek">{tx("Felhasználási feltételek")}</Link></p>
      </>}
      <p role="status">{notice}</p>
    </Card>
    {ready && !resetToken && profile && <><PlayerHistoryCard /><MailSettingsCard /><PushSettingsCard /></>}
  </>;
}
