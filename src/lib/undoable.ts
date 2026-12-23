import { toast, undoMs } from "@/components/ui/use-toast";

/**
 * A delete that can be taken back: the caller hides the item at once, and the request that really deletes it
 * is only sent when the undo time is over, or when the page is left. Send it with `keepalive`, so that it
 * survives leaving the page.
 */
export function undoable({ text, label, commit, undo }: { text: string; label: string; commit: () => void; undo: () => void }) {
  let settled = false;
  const settle = (then: () => void) => {
    if (settled) return;
    settled = true;
    clearTimeout(timer);
    window.removeEventListener("pagehide", send);
    then();
  };
  const send = () => settle(commit);
  const timer = setTimeout(send, undoMs);
  window.addEventListener("pagehide", send);
  toast(text, { label, run: () => settle(undo) });
}
