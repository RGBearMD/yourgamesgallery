import { useEffect, useMemo, useRef, useState } from "react";
import { Icon } from "./Icons";
import KofiButton from "./KofiButton";
import LangToggle from "./LangToggle";
import { useI18n } from "../i18n/context";
import { canSaveCovers, countSavedCovers, saveCovers } from "../services/offlineCovers";

export default function GameIndex({ games, isOpen, onClose, onPick, onDownload, onInstall, onHome, library = [] }) {
  const { t, locale } = useI18n();
  const [q, setQ] = useState("");
  const sorted = useMemo(() => {
    const collator = new Intl.Collator(locale, { sensitivity: "base", numeric: true });
    return [...games].sort((a, b) => collator.compare(a.title, b.title)); // ordine alfabetico
  }, [games, locale]);
  // Copertine offline: null = non ancora calcolato; { saved, total } oppure avanzamento durante il salvataggio
  const [covers, setCovers] = useState(null);
  const [busy, setBusy] = useState(false);
  const abort = useRef(null);
  useEffect(() => {
    if (!isOpen || busy || !canSaveCovers()) return;
    let off = false;
    countSavedCovers(library).then((c) => { if (!off) setCovers(c); }).catch(() => {});
    return () => { off = true; };
  }, [isOpen, library, busy]);
  useEffect(() => () => abort.current?.abort(), []);
  const saveAll = async () => {
    if (busy) { abort.current?.abort(); return; } // secondo tocco = annulla
    abort.current = new AbortController();
    setBusy(true);
    try { await saveCovers(library, (p) => setCovers({ saved: p.done, total: p.total, failed: p.failed }), abort.current.signal); }
    finally { setBusy(false); }
  };
  if (!isOpen) return null;
  const list = sorted.filter((g) => g.title.toLowerCase().includes(q.trim().toLowerCase()));

  return (
    <div className="fixed inset-0 z-50 flex animate-fade-in">
      <div className="absolute inset-0 bg-black/70" onClick={onClose} />
      <aside className="relative z-10 flex h-full w-80 max-w-[88vw] flex-col border-r border-line/70 bg-ink animate-slide-right">
        <div className="flex items-center justify-between p-4 pb-2">
          <h2 className="font-semibold">{t("index.title", { n: games.length })}</h2>
          <button onClick={onClose} aria-label={t("aria.closeMenu")} className="rounded-full p-1.5 text-muted hover:text-fog"><Icon name="close" /></button>
        </div>
        <div className="px-4 pb-2">
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={t("index.search")} className="w-full rounded-lg border border-line/60 bg-panel px-3 py-2 text-sm outline-none placeholder:text-muted focus:border-spark" />
        </div>
        <div className="custom-scrollbar flex-1 overflow-y-auto px-2 pb-2">
          {list.map((g) => (
            <button key={g.id} onClick={() => { onPick(g); onClose(); }} className="block w-full truncate rounded-md px-3 py-2 text-left text-sm text-fog/90 hover:bg-raised hover:text-spark">
              {g.title}
            </button>
          ))}
          {list.length === 0 && <p className="px-3 py-4 text-sm text-muted">{t("index.none")}</p>}
        </div>
        <div className="space-y-2 border-t border-line/60 p-3">
          {onInstall && <button onClick={onInstall} className="w-full rounded-lg bg-spark py-2.5 text-xs font-bold text-ink hover:brightness-110">{t("install")}</button>}
          <button onClick={onDownload} className="flex w-full items-center justify-center gap-2 rounded-lg bg-raised py-2.5 text-xs font-semibold hover:bg-line">
            <Icon name="download" className="size-4" /> {t("index.download")}
          </button>
          {canSaveCovers() && covers && covers.total > 0 && (
            <button onClick={saveAll} className="flex w-full items-center justify-center gap-2 rounded-lg bg-raised py-2.5 text-xs font-semibold hover:bg-line">
              <Icon name="image" className="size-4" />
              {busy ? t("index.coversBusy", { i: covers.saved, n: covers.total }) : covers.saved >= covers.total ? t("index.coversDone", { n: covers.total }) : t("index.covers")}
            </button>
          )}
          <KofiButton compact />
          <div className="flex items-center justify-between gap-2">
            <span className="flex items-center gap-3">
              <a href="#privacy" onClick={onClose} className="text-xs text-muted hover:text-fog">{t("privacyLink")}</a>
              <a href="#updates" onClick={onClose} className="text-xs text-muted hover:text-fog">{t("updates.link")}</a>
            </span>
            <LangToggle />
          </div>
          <button onClick={onHome} className="flex w-full items-center justify-center gap-2 rounded-lg border border-line py-2.5 text-xs font-semibold hover:bg-raised">
            <img src="/logo-sm.webp" alt="" width="30" height="26" className="h-5 w-auto" /> {t("index.home")}
          </button>
        </div>
      </aside>
    </div>
  );
}
