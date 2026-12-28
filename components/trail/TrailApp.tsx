"use client";

// The main Shore Critter Trail app (prototype), rebuilt from the original one-page app in React.
// Same look and the same five tabs (Explore, Local, Passport, Critters, Impact), but:
//  - the Explore map is the new 3D storybook map of the North Shore
//  - collecting a critter plays its pop-out dance show before the "You found…" card
//  - it uses the 5 new critters (Panty Master, Mr Log, Mrs Brewer, Joetato, Pip)
// DEMO ONLY: progress is saved in this browser; scanning/tapping is simulated where the phone can't do it.

import "./trail.css";
import { useMemo, useState, type FormEvent, type ReactNode } from "react";
import dynamic from "next/dynamic";
import { BASE_CRITTERS, BIZ_NOTE, BUSINESSES, EXTRA_SPOTS, type Business, type Critter } from "@/lib/trail-app-data";
import { freshSeed, loadPassport, savePassport, today, type Passport } from "@/lib/passport";
import type { MuralSpot, Shop } from "@/lib/trail-data";
import { letterArt, STICKER_ART } from "./stickerArt";

const StorybookMap3D = dynamic(() => import("../map3d/StorybookMap3D"), {
  ssr: false,
  loading: () => <p style={{ padding: 32, textAlign: "center", fontStyle: "italic", color: "#6B5137" }}>Opening the map…</p>,
});
const PopOutReveal = dynamic(() => import("../three/collect/PopOutReveal"), { ssr: false });

type Tab = "map" | "local" | "passport" | "critters" | "admin";
type Modal =
  | { type: "biz"; id: string }
  | { type: "profile"; id: string }
  | { type: "redeem"; id: string }
  | { type: "signup" }
  | { type: "celebrate"; id: string; via: string; newBadges: string[]; addEntries: number };

const fmt = (d: string) => new Date(d + "T12:00:00").toLocaleDateString("en-CA", { month: "short", day: "numeric", year: "numeric" });
function evDate(d: string) {
  const x = new Date(d + "T12:00:00");
  return { day: x.getDate(), mon: x.toLocaleDateString("en-CA", { month: "short" }), wd: x.toLocaleDateString("en-CA", { weekday: "short" }) };
}
function fmtTime(t: string) {
  const [h, m] = t.split(":").map(Number);
  return (h % 12 || 12) + (m ? ":" + String(m).padStart(2, "0") : "") + (h < 12 ? "am" : "pm");
}
const mapsLink = (b: Business) => "https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent(`${b.name} ${b.addr} Kamloops BC`);
const biz = (id?: string | null) => BUSINESSES.find((b) => b.id === id);

// opening the app with a critter link (#s3) starts collecting it, like tapping its chip
function critterFromHash(all: Critter[]) {
  if (typeof window === "undefined") return null;
  const h = window.location.hash.slice(1).toLowerCase();
  return all.some((c) => c.id === h) ? h : null;
}

export function Sticker({ c, locked, className = "" }: { c: Critter; locked: boolean; className?: string }) {
  const art = STICKER_ART[c.art] ?? letterArt(c.name[0]);
  return (
    <svg className={`sticker ${locked ? "locked" : ""} ${className}`} viewBox="-60 -60 120 120" aria-hidden="true">
      <circle r="57" fill={locked ? "var(--line)" : "#FFFFFF"} />
      <circle r="50" fill={locked ? "var(--locked)" : c.bg} />
      <g className="art" transform="scale(.86)" style={locked ? { opacity: 0 } : undefined} dangerouslySetInnerHTML={{ __html: art }} />
      {locked && (
        <text x="0" y="18" textAnchor="middle" fontFamily="Fraunces, Georgia, serif" fontWeight="700" fontSize="44" fill="var(--muted)">
          ?
        </text>
      )}
    </svg>
  );
}

const ICONS: Record<Tab, ReactNode> = {
  map: <path d="M9 4 3 6v14l6-2 6 2 6-2V4l-6 2-6-2zM9 4v14M15 6v14" />,
  local: <path d="M3 9l1.5-5h15L21 9M3 9h18M3 9a3 3 0 0 0 6 0 3 3 0 0 0 6 0 3 3 0 0 0 6 0M5 12v8h14v-8M10 20v-5h4v5" />,
  passport: (
    <>
      <rect x="5" y="3" width="14" height="18" rx="2" />
      <circle cx="12" cy="10" r="3" />
      <path d="M9 16h6" />
    </>
  ),
  critters: (
    <>
      <circle cx="12" cy="13" r="7" />
      <circle cx="9.5" cy="12" r="1" fill="currentColor" />
      <circle cx="14.5" cy="12" r="1" fill="currentColor" />
      <path d="M7 7 5 3M17 7l2-4" />
    </>
  ),
  admin: <path d="M4 20V10M10 20V4M16 20v-7M22 20H2" />,
};
const TAB_LABELS: Record<Tab, string> = { map: "Explore", local: "Local", passport: "Passport", critters: "Critters", admin: "Impact" };

const HAS_NFC = typeof window !== "undefined" && "NDEFReader" in window;

export default function TrailApp() {
  const [S, setS] = useState<Passport>(loadPassport);
  const [tab, setTab] = useState<Tab>("map");
  const [selected, setSelected] = useState<string | null>(null);
  const [panelMode, setPanelMode] = useState<"info" | "scanning" | "tapping">("info");
  const [manualErr, setManualErr] = useState("");
  const [manualCode, setManualCode] = useState("");
  const [bizFilter, setBizFilter] = useState("all");
  const [modal, setModal] = useState<Modal | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [addMsg, setAddMsg] = useState("");
  const [reported, setReported] = useState(false);
  const [stampCode, setStampCode] = useState("");
  const [stampErr, setStampErr] = useState("");
  // the pop-out dance show that plays when a critter is collected
  const [showing, setShowing] = useState<{ id: string; via: string } | null>(() => {
    const p = loadPassport();
    const id = critterFromHash(BASE_CRITTERS.concat(p.extra));
    return id && !p.collected[id] ? { id, via: "chip" } : null;
  });

  // ---- helpers (same rules as the original app) ----
  const critters = BASE_CRITTERS.concat(S.extra);
  const byId = (id?: string | null) => critters.find((c) => c.id === id);
  const got = (id: string) => !!S.collected[id];
  const count = critters.filter((c) => got(c.id)).length;
  const total = critters.length;
  const perkUnlocked = (b: Business) => (b.critter ? got(b.critter) : count >= (b.need || 2));
  const unlockHow = (b: Business) => {
    const c = byId(b.critter);
    return c ? `Find ${c.name} to unlock` : `Find any ${b.need || 2} critters to unlock`;
  };
  const badgesFor = (p: Passport) => {
    const n = BASE_CRITTERS.concat(p.extra).filter((c) => p.collected[c.id]).length;
    const t = BASE_CRITTERS.length + p.extra.length;
    return [
      { id: "first", name: "First Critter Found", desc: "Collect your first sticker.", on: n >= 1, m: "1" },
      { id: "three", name: "Three Critters Collected", desc: "Unlocks the milestone prize draw.", on: n >= 3, m: "3" },
      { id: "all", name: "Trail Completed", desc: `Collect all ${t} critters.`, on: n >= t, m: "★" },
      { id: "local", name: "Shop Local Supporter", desc: "Collect 3 bonus stamps in local spots.", on: Object.keys(p.stamps).length >= 3, m: "$" },
    ];
  };
  const entriesFor = (p: Passport) => {
    const n = BASE_CRITTERS.concat(p.extra).filter((c) => p.collected[c.id]).length;
    const t = BASE_CRITTERS.length + p.extra.length;
    return (n >= 3 ? 1 : 0) + (n >= t ? 3 : 0) + Object.keys(p.stamps).length;
  };
  const badges = badgesFor(S);
  const entries = entriesFor(S);

  function update(next: Passport) {
    setS(next);
    savePassport(next);
  }
  function toast(t: string) {
    setToastMsg(t);
    setTimeout(() => setToastMsg((cur) => (cur === t ? null : cur)), 2600);
  }
  function show(t: Tab) {
    setTab(t);
    window.scrollTo({ top: 0 });
  }
  function closeModal() {
    setModal(null);
    setReported(false);
    setStampCode("");
    setStampErr("");
  }

  // ---- the 3D map: critters become map stops, businesses with a map spot become signs ----
  const spots = useMemo<MuralSpot[]>(
    () =>
      BASE_CRITTERS.concat(S.extra).map((c) => ({
        id: c.id,
        critterName: c.name,
        character: c.character,
        business: c.host,
        hint: c.clue,
        color: c.color,
        bellyColor: c.bellyColor,
        position: c.position,
        collected: !!S.collected[c.id],
      })),
    [S.collected, S.extra],
  );
  const shops = useMemo<Shop[]>(
    () => BUSINESSES.filter((b) => b.map).map((b) => ({ id: b.id, type: b.name, icon: b.icon ?? "🏪", perk: b.perk, awning: b.color, position: b.map! })),
    [],
  );
  function onMapSelect(id: string | null) {
    if (id && biz(id)) return setModal({ type: "biz", id });
    setSelected(id);
    setPanelMode("info");
    setManualErr("");
  }

  // ---- collecting ----
  function startCollect(id: string, via: string) {
    setManualErr("");
    setShowing({ id, via });
  }
  function simulate(id: string, mode: "scanning" | "tapping") {
    setPanelMode(mode);
    setTimeout(() => {
      setPanelMode("info");
      startCollect(id, mode === "tapping" ? "chip" : "qr");
    }, 1500);
  }
  async function readChip(id: string) {
    if (!HAS_NFC) return simulate(id, "tapping");
    setPanelMode("tapping");
    setManualErr("");
    try {
      // Web NFC (Chrome on Android): reads the trail link stored on the plaque's chip
      const Reader = (window as unknown as { NDEFReader: new () => { scan: (o: { signal: AbortSignal }) => Promise<void>; onreading: (e: { message: { records: { recordType: string; data: BufferSource }[] } }) => void; onreadingerror: () => void } }).NDEFReader;
      const reader = new Reader();
      const abort = new AbortController();
      await reader.scan({ signal: abort.signal });
      reader.onreading = (e) => {
        let found: string | null = null;
        for (const rec of e.message.records) {
          if (rec.recordType === "url" || rec.recordType === "absolute-url") {
            const tag = (new TextDecoder().decode(rec.data).split("#")[1] || "").toLowerCase();
            if (byId(tag)) found = tag;
          }
        }
        abort.abort();
        setPanelMode("info");
        if (found) {
          setSelected(found);
          startCollect(found, "chip");
        } else setManualErr("That chip isn't part of the Critter Trail.");
      };
      reader.onreadingerror = () => {
        abort.abort();
        setPanelMode("info");
        setManualErr("Couldn't read that chip. Hold still and try again.");
      };
    } catch {
      setPanelMode("info");
      setManualErr("Couldn't start the chip reader. Turn on NFC in your phone settings and try again.");
    }
  }
  // after the dance show: add the sticker, then celebrate
  function finishCollect() {
    if (!showing) return;
    const { id, via } = showing;
    setShowing(null);
    if (window.location.hash) history.replaceState(null, "", window.location.pathname + window.location.search);
    if (S.collected[id]) return;
    const before = badgesFor(S).filter((b) => b.on).map((b) => b.id);
    const beforeEntries = entriesFor(S);
    const next = { ...S, collected: { ...S.collected, [id]: today() } };
    update(next);
    setSelected(id);
    setModal({
      type: "celebrate",
      id,
      via,
      newBadges: badgesFor(next).filter((b) => b.on && !before.includes(b.id)).map((b) => b.name),
      addEntries: entriesFor(next) - beforeEntries,
    });
  }

  // ---- Explore: side panel ----
  function renderPanel() {
    if (!selected) {
      const next = critters.find((c) => !got(c.id));
      return (
        <>
          <div className="eyebrow">Your trail</div>
          <h2>
            {count} of {total} critters found
          </h2>
          <div className="progress" aria-hidden="true">
            <i style={{ width: `${(count / total) * 100}%` }} />
          </div>
          <p className="sub">
            Tap a <b>?</b> on the map to read its clue. When you find the mural, scan its QR code or tap the chip to watch the critter pop out, collect the sticker and unlock the host&apos;s perk.
          </p>
          {next ? (
            <>
              <div className="clue">
                <div className="eyebrow" style={{ marginBottom: 4 }}>
                  Next clue
                </div>
                {next.clue}
              </div>
              <button className="btn" type="button" onClick={() => setSelected(next.id)}>
                Show this spot
              </button>
            </>
          ) : (
            <div className="clue">You found every critter. Your giveaway entries are in.</div>
          )}
          <p className="hint">Demo tip: the Impact tab lists plaque codes and lets you reset progress.</p>
        </>
      );
    }
    const c = byId(selected);
    if (!c) return null;
    const b = biz(c.biz);
    if (got(c.id)) {
      return (
        <>
          <div style={{ width: 130, margin: "0 auto" }}>
            <Sticker c={c} locked={false} />
          </div>
          <div>
            <div className="eyebrow">Collected {fmt(S.collected[c.id])}</div>
            <h2>{c.name}</h2>
            <p className="sub">{c.species}</p>
          </div>
          {b && (
            <button type="button" className="perkc" onClick={() => setModal({ type: "biz", id: b.id })}>
              <span className="logo" style={{ color: b.color }}>
                {b.name[0]}
              </span>
              <span>
                <b>{b.name}</b>
                <small>{b.perk} · tap to view</small>
              </span>
            </button>
          )}
          <dl className="facts">
            <div>
              <dt>Access</dt>
              <dd>{c.access}</dd>
            </div>
          </dl>
          <button className="btn warm" type="button" onClick={() => setShowing({ id: c.id, via: "replay" })}>
            Watch {c.name} dance again
          </button>
          <div className="btns">
            <button className="btn" type="button" onClick={() => setModal({ type: "profile", id: c.id })}>
              View critter
            </button>
            <button className="btn alt" type="button" onClick={() => setSelected(null)}>
              Back
            </button>
          </div>
        </>
      );
    }
    if (panelMode !== "info") {
      const scanning = panelMode === "scanning";
      return (
        <>
          <div className="eyebrow">{scanning ? "Scanning" : "Tap to collect"}</div>
          <h2>{scanning ? "Point at the QR code" : "Hold your phone near the chip"}</h2>
          <div className="scanbox">
            <span>{scanning ? "Checking location…" : "Reading chip…"}</span>
          </div>
          <p className="hint">
            {scanning
              ? "In the real app this opens the camera. Here it simulates a successful scan."
              : HAS_NFC
                ? "Hold the back of your phone flat against the plaque."
                : "This phone can't read chips in the browser, so the tap is simulated."}
          </p>
        </>
      );
    }
    const used = !!S.hintsUsed[c.id];
    return (
      <>
        <div className="eyebrow">Hidden critter</div>
        <h2>Somewhere near here…</h2>
        <div className="clue">{c.clue}</div>
        {used ? (
          <div className="clue extra">
            <div className="eyebrow" style={{ marginBottom: 4 }}>
              Extra hint
            </div>
            {c.hint2 || "No extra hint for this critter yet."}
          </div>
        ) : (
          <button className="btn alt sm" type="button" onClick={() => update({ ...S, hintsUsed: { ...S.hintsUsed, [c.id]: true } })}>
            Need another hint?
          </button>
        )}
        {b && (
          <p className="hint">
            Find this critter to unlock: <b style={{ color: "var(--brand)" }}>{b.perk}</b> at {b.name}.
          </p>
        )}
        <dl className="facts">
          <div>
            <dt>Access</dt>
            <dd>{c.access}</dd>
          </div>
        </dl>
        <div className="btns">
          <button className="btn" type="button" onClick={() => simulate(c.id, "scanning")}>
            Scan QR code
          </button>
          <button className="btn alt" type="button" onClick={() => readChip(c.id)}>
            Tap NFC chip
          </button>
        </div>
        <div>
          <label htmlFor="manualCode" className="eyebrow" style={{ display: "block", marginBottom: 6 }}>
            Can&apos;t scan? Enter the plaque code
          </label>
          <form
            className="manual"
            onSubmit={(e) => {
              e.preventDefault();
              const v = manualCode.trim().toUpperCase();
              if (v === c.code) {
                setManualCode("");
                startCollect(c.id, "code");
              } else setManualErr("That code doesn't match this plaque. Check the 4 characters printed under the QR code.");
            }}
          >
            <input id="manualCode" maxLength={4} autoComplete="off" placeholder="ABCD" value={manualCode} onChange={(e) => setManualCode(e.target.value)} aria-describedby="manualHint" />
            <button className="btn sm" type="submit">
              Unlock
            </button>
          </form>
          {manualErr && (
            <p className="err" role="alert">
              {manualErr}
            </p>
          )}
          <p className="hint" id="manualHint">
            Demo code for this critter: <span className="mono">{c.code}</span>
          </p>
        </div>
        <button className="btn alt sm" type="button" onClick={() => { setSelected(null); setManualErr(""); }}>
          Back to trail
        </button>
      </>
    );
  }

  // ---- Local ----
  function bizCover(b: Business) {
    const initials = b.name.split(" ").filter((w) => /^[A-Z0-9]/.test(w)).slice(0, 2).map((w) => w[0]).join("");
    return (
      <div className="cover" style={{ background: b.color }}>
        <svg viewBox="0 0 400 150" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
          <path d="M0 110 C80 80 160 95 240 78 C310 64 360 80 400 70 L400 150 L0 150Z" fill="#fff" opacity=".12" />
          <path d="M0 128 C100 108 200 122 300 104 C350 96 380 100 400 96 L400 150 L0 150Z" fill="#fff" opacity=".1" />
        </svg>
        <span className="logo" style={{ color: b.color }}>
          {initials}
        </span>
      </div>
    );
  }
  function bizCard(b: Business) {
    const unlocked = perkUnlocked(b);
    return (
      <button key={b.id} type="button" className="bcard card" onClick={() => setModal({ type: "biz", id: b.id })}>
        {bizCover(b)}
        <div className="bb">
          <div className="row" style={{ justifyContent: "space-between" }}>
            <span className="eyebrow">{b.cat}</span>
            {b.critter && <span className="sample">Critter host</span>}
          </div>
          <h4>{b.name}</h4>
          <div className="meta">
            <span>{b.addr}</span>
          </div>
          <div className="tagrow">
            <span className="tag perk">{unlocked ? "Perk unlocked" : "Perk to unlock"}</span>
            {b.events.length > 0 && (
              <span className="tag evt">
                {b.events.length} event{b.events.length > 1 ? "s" : ""}
              </span>
            )}
            {S.stamps[b.id] ? <span className="tag bonus">Stamp ✓</span> : <span className="tag bonus">Bonus clue</span>}
          </div>
        </div>
      </button>
    );
  }
  const allEvents = BUSINESSES.flatMap((b) => b.events.map((e) => ({ ...e, b }))).sort((a, b) => a.d.localeCompare(b.d));
  function evCard(e: (typeof allEvents)[number]) {
    const d = evDate(e.d);
    return (
      <button key={e.b.id + e.title} type="button" className="ev card" onClick={() => setModal({ type: "biz", id: e.b.id })}>
        <div className="date">
          <div>
            <b>{d.day}</b>
            <span>{d.mon}</span>
          </div>
        </div>
        <div>
          <h4>{e.title}</h4>
          <p>
            {e.b.name} · {d.wd} {fmtTime(e.t)}
          </p>
          <p>
            {e.note} · <i>example</i>
          </p>
        </div>
      </button>
    );
  }

  // ---- modals ----
  function modalBody(): ReactNode {
    if (!modal) return null;
    const X = (
      <button className="x" type="button" aria-label="Close" onClick={closeModal}>
        ×
      </button>
    );
    if (modal.type === "biz") {
      const b = biz(modal.id)!;
      const c = byId(b.critter);
      const unlocked = perkUnlocked(b);
      const used = S.used[b.id];
      const stamped = S.stamps[b.id];
      return (
        <>
          {X}
          {bizCover(b)}
          <div className="mb">
            <div>
              <span className="eyebrow">{b.cat}</span>
              <h2 style={{ marginTop: 4 }}>{b.name}</h2>
              <div className="meta" style={{ marginTop: 6 }}>
                <span>{b.addr}</span>
                {b.phone && <span>· {b.phone}</span>}
              </div>
            </div>
            <p>{b.about}</p>
            <div className="boxw perk">
              <span className="eyebrow">Trail perk · example</span>
              <b>{b.perk}</b>
              {unlocked ? (
                used ? (
                  <small className="hint">Used {fmt(used)}. Thanks for shopping local!</small>
                ) : (
                  <button className="btn sm" type="button" onClick={() => setModal({ type: "redeem", id: b.id })}>
                    Show at counter
                  </button>
                )
              ) : (
                <>
                  <small className="hint">{unlockHow(b)}.</small>
                  {c && (
                    <button className="btn alt sm" type="button" onClick={() => { closeModal(); setSelected(c.id); setPanelMode("info"); show("map"); }}>
                      Show the clue
                    </button>
                  )}
                </>
              )}
            </div>
            {stampBox(b, stamped)}
            {b.events.length > 0 && (
              <div className="boxw">
                <span className="eyebrow">Events · examples</span>
                {b.events.map((e) => {
                  const d = evDate(e.d);
                  return (
                    <div className="evrow" key={e.title}>
                      <span className="d">
                        {d.wd} {d.mon} {d.day}
                      </span>
                      <span>
                        <b>{e.title}</b> · {fmtTime(e.t)}
                        <br />
                        <small className="hint">{e.note}</small>
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
            <div className="btns">
              <button className="btn alt" type="button" onClick={() => { closeModal(); show("map"); }}>
                Show on map
              </button>
              <a className="btn alt" href={mapsLink(b)} target="_blank" rel="noopener noreferrer" style={{ textDecoration: "none" }}>
                Directions
              </a>
            </div>
            <p className="hint">{BIZ_NOTE}</p>
          </div>
        </>
      );
    }
    if (modal.type === "redeem") {
      const b = biz(modal.id)!;
      const code = (b.id.slice(0, 3) + "-" + String(318 + S.name.length * 7)).toUpperCase();
      return (
        <>
          {X}
          <div className="redeem">
            <div className="eyebrow">Show this to staff</div>
            <h2>{b.perk}</h2>
            <p className="hint">
              {b.name} · {S.name}
            </p>
            <div className="code">{code}</div>
            <p className="hint">Staff tap &quot;Mark as used&quot; once the perk is applied. One use per passport.</p>
            <button className="btn" type="button" onClick={() => { update({ ...S, used: { ...S.used, [b.id]: today() } }); closeModal(); toast("Perk used. Thanks for shopping local!"); }}>
              Mark as used
            </button>
            <button className="btn alt" type="button" onClick={closeModal}>
              Not yet
            </button>
          </div>
        </>
      );
    }
    if (modal.type === "profile") {
      const c = byId(modal.id)!;
      const b = biz(c.biz);
      if (!got(c.id)) {
        return (
          <>
            {X}
            <div style={{ width: 150, margin: "0 auto" }}>
              <Sticker c={c} locked />
            </div>
            <div>
              <div className="eyebrow">Mystery critter</div>
              <h2>Still hiding</h2>
            </div>
            <div className="clue">{c.clue}</div>
            <p className="hint">Hosted at {c.host}. Find the mural to unlock its story, its dance and fun facts.</p>
            <button className="btn" type="button" onClick={() => { closeModal(); setSelected(c.id); setPanelMode("info"); show("map"); }}>
              Show on map
            </button>
          </>
        );
      }
      return (
        <>
          {X}
          <Sticker c={c} locked={false} />
          <div>
            <div className="eyebrow">{c.species}</div>
            <h2>{c.name}</h2>
          </div>
          <p>{c.story || "Story coming soon."}</p>
          <dl className="facts">
            <div>
              <dt>Artist</dt>
              <dd>{c.artist}</dd>
            </div>
            <div>
              <dt>Hosted by</dt>
              <dd>{c.host}</dd>
            </div>
            <div>
              <dt>Found</dt>
              <dd>{fmt(S.collected[c.id])}</dd>
            </div>
            <div>
              <dt>Access</dt>
              <dd>{c.access || "Details coming soon"}</dd>
            </div>
          </dl>
          {c.fact && (
            <div className="clue">
              <div className="eyebrow" style={{ marginBottom: 4 }}>
                Fun fact
              </div>
              {c.fact}
            </div>
          )}
          <button className="btn warm" type="button" onClick={() => { closeModal(); setShowing({ id: c.id, via: "replay" }); }}>
            Watch {c.name} dance
          </button>
          {b && (
            <button type="button" className="perkc" onClick={() => setModal({ type: "biz", id: b.id })}>
              <span className="logo" style={{ color: b.color }}>
                {b.name[0]}
              </span>
              <span>
                <b>Visit {b.name}</b>
                <small>{b.perk}</small>
              </span>
            </button>
          )}
          {c.nearby && (
            <p>
              <b>Explore nearby:</b> {c.nearby}
            </p>
          )}
          <div>
            {reported ? (
              <p className="ok" role="status">
                Thanks. Your report and the mural&apos;s location went to the clean team. (Demo: nothing was sent.)
              </p>
            ) : (
              <button className="btn alt sm" type="button" onClick={() => setReported(true)}>
                Report graffiti or damage
              </button>
            )}
          </div>
        </>
      );
    }
    if (modal.type === "celebrate") {
      const c = byId(modal.id)!;
      const b = biz(c.biz);
      return (
        <>
          {X}
          <div className="celebrate" style={{ display: "grid", gap: 12 }}>
            <div className="eyebrow">{modal.via === "chip" ? "Chip tapped ✓" : modal.via === "code" ? "Plaque code accepted ✓" : "Location verified ✓"}</div>
            <div className="pop" style={{ width: 170, margin: "0 auto" }}>
              <Sticker c={c} locked={false} />
            </div>
            <h2>You found {c.name}!</h2>
            <p className="sub" style={{ color: "var(--muted)" }}>
              {c.species} · added to your passport on {fmt(S.collected[c.id] ?? today())}
            </p>
            {modal.newBadges.map((n) => (
              <div className="newbadge" key={n}>
                New badge: {n}
              </div>
            ))}
            {modal.addEntries > 0 && (
              <div className="newbadge">
                +{modal.addEntries} giveaway {modal.addEntries > 1 ? "entries" : "entry"}
              </div>
            )}
            {b && (
              <div className="boxw perk" style={{ textAlign: "left" }}>
                <span className="eyebrow">Perk unlocked at {b.name}</span>
                <b>{b.perk}</b>
                <small className="hint">Saved to your passport. Show it at the counter.</small>
              </div>
            )}
            <p>
              {count} of {total} found.
            </p>
            <div className="btns">
              <button className="btn" type="button" onClick={() => setModal({ type: "profile", id: c.id })}>
                Meet {c.name}
              </button>
              {b ? (
                <button className="btn alt" type="button" onClick={() => setModal({ type: "biz", id: b.id })}>
                  Visit {b.name.split(" ")[0]}…
                </button>
              ) : (
                <button className="btn alt" type="button" onClick={() => { closeModal(); show("passport"); }}>
                  Open passport
                </button>
              )}
            </div>
          </div>
        </>
      );
    }
    // sign up
    return (
      <>
        {X}
        <div>
          <div className="eyebrow">Free account</div>
          <h2>Get your passport</h2>
        </div>
        <p className="hint">Create a profile to save your stickers and perks, earn badges and enter the launch giveaway.</p>
        <form
          className="signup"
          onSubmit={(e) => {
            e.preventDefault();
            const f = new FormData(e.currentTarget);
            const fresh = f.get("fresh") === "on";
            const next: Passport = { ...S, name: String(f.get("name") || "").trim() || "Explorer", issued: today() };
            if (fresh) Object.assign(next, { collected: {}, hintsUsed: {}, used: {}, stamps: {} });
            update(next);
            closeModal();
            setSelected(null);
            show("passport");
            toast("Passport created. Welcome, " + next.name + "!");
          }}
        >
          <label htmlFor="suName">
            Explorer name
            <input id="suName" name="name" required maxLength={28} placeholder="e.g. The Patel Family" />
          </label>
          <label htmlFor="suEmail">
            Email
            <input id="suEmail" name="email" type="email" required placeholder="you@example.com" />
          </label>
          <label className="check" htmlFor="suFresh">
            <input id="suFresh" name="fresh" type="checkbox" defaultChecked /> Start with an empty passport
          </label>
          <button className="btn" type="submit">
            Create profile
          </button>
          <p className="hint">Demo only. Nothing is sent anywhere.</p>
        </form>
      </>
    );
  }
  function stampBox(b: Business, stamped?: string) {
    const code = stampCode;
    const setCode = setStampCode;
    const err = stampErr;
    const setErr = setStampErr;
    return (
      <div className="boxw bonus">
        <span className="eyebrow">In-store bonus · example</span>
        <div>{b.bonus.clue}</div>
        <small className="hint">Reward: {b.bonus.reward} · each bonus stamp is +1 giveaway entry</small>
        {stamped ? (
          <p className="ok">Bonus stamp collected {fmt(stamped)} ✓</p>
        ) : (
          <>
            <form
              className="manual"
              onSubmit={(e) => {
                e.preventDefault();
                if (code.trim().toUpperCase() === b.bonus.code) {
                  const before = badges.filter((x) => x.on).map((x) => x.id);
                  const next = { ...S, stamps: { ...S.stamps, [b.id]: today() } };
                  update(next);
                  toast("Bonus stamp collected! +1 giveaway entry");
                  const nb = badgesFor(next).find((x) => x.on && !before.includes(x.id));
                  if (nb) setTimeout(() => toast("Badge earned: " + nb.name), 2700);
                } else setErr("That code didn't work. Ask a staff member for the trail code.");
              }}
            >
              <input className="codein" maxLength={10} autoComplete="off" placeholder="Code from staff" value={code} onChange={(e) => setCode(e.target.value)} />
              <button className="btn sm" type="submit">
                Collect
              </button>
            </form>
            {err && (
              <p className="err" role="alert">
                {err}
              </p>
            )}
            <p className="hint">
              Demo code: <span className="mono">{b.bonus.code}</span>
            </p>
          </>
        )}
      </div>
    );
  }

  // ---- Impact: add a critter ----
  function addCritter(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const name = String(f.get("name") || "").trim();
    const species = String(f.get("species") || "").trim();
    const host = String(f.get("host") || "").trim();
    if (!name || !species || !host) return;
    let id = name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "critter";
    while (byId(id)) id += "-2";
    const bg = String(f.get("color"));
    const code = (name.replace(/[^A-Za-z]/g, "").toUpperCase() + "XXX").slice(0, 3) + ((S.extra.length + 1) % 10);
    const c: Critter = {
      id, name, species, character: "classic", color: bg, bellyColor: "#F4EBDD", bg, art: "",
      position: EXTRA_SPOTS[S.extra.length % EXTRA_SPOTS.length], code,
      clue: `${name} just moved in. Look near ${host}.`, hint2: `Ask the staff at ${host}.`, story: "", fact: "", nearby: "",
      access: "Access details to be added", scans: 0, host, biz: null, artist: "Local artist (to be selected)", redeemed: 0,
    };
    update({ ...S, extra: [...S.extra, c] });
    e.currentTarget.reset();
    setAddMsg(`${name} added. Plaque code: ${code}`);
  }

  const showingCritter = showing ? byId(showing.id) : null;
  const showingSpot = showing ? spots.find((s) => s.id === showing.id) : null;
  const maxScans = Math.max(...critters.map((c) => c.scans || 0), 1);
  const totalScans = critters.reduce((a, c) => a + (c.scans || 0), 0);
  const C = 2 * Math.PI * 42;

  return (
    <div className="trail">
      <div className="wrap">
        <header className="top">
          <div className="brand">
            <svg width="46" height="46" viewBox="-60 -60 120 120" aria-hidden="true">
              <circle r="58" fill="#1F5F4A" />
              <circle r="50" fill="#F2B33D" />
              <g transform="scale(.85)" dangerouslySetInnerHTML={{ __html: STICKER_ART.pip }} />
            </svg>
            <div>
              <h1>Shore Critter Trail</h1>
              <small>Kamloops North Shore</small>
            </div>
          </div>
          <div className="userchip">
            <b>{S.name}</b>
            <button type="button" onClick={() => setModal({ type: "signup" })}>
              Create profile
            </button>
          </div>
        </header>

        <nav className="tabs" role="tablist" aria-label="Sections">
          {(Object.keys(TAB_LABELS) as Tab[]).map((t) => (
            <button key={t} role="tab" aria-selected={tab === t} onClick={() => show(t)}>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                {ICONS[t]}
              </svg>
              {TAB_LABELS[t]}
            </button>
          ))}
        </nav>

        {tab === "map" && (
          <section>
            <div className="hero">
              <svg className="scene" viewBox="0 0 1200 360" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
                <rect width="1200" height="360" fill="#FBE5C8" />
                <circle cx="930" cy="120" r="70" fill="#F6C35C" />
                <path d="M0 210 C150 150 300 170 430 140 C560 110 680 160 820 130 C960 100 1080 140 1200 120 L1200 360 L0 360Z" fill="#E3B98A" />
                <path d="M0 250 C180 200 340 230 500 205 C660 180 820 230 980 200 C1080 182 1150 196 1200 190 L1200 360 L0 360Z" fill="#C8956A" />
                <path d="M0 290 C200 260 420 285 640 265 C860 245 1040 280 1200 262 L1200 360 L0 360Z" fill="#7E9A6A" />
                <path d="M0 318 C220 300 460 330 700 312 C900 298 1060 318 1200 306 L1200 360 L0 360Z" fill="#3E86A8" />
                <g fill="#2F5A45">
                  <path d="M720 270 l12 -34 l12 34z" />
                  <path d="M745 272 l9 -26 l9 26z" />
                  <path d="M1040 262 l12 -36 l12 36z" />
                  <path d="M1066 266 l9 -26 l9 26z" />
                  <path d="M160 278 l11 -30 l11 30z" />
                </g>
                <defs>
                  <linearGradient id="heroFade" x1="0" x2="1">
                    <stop offset="0" stopColor="#FBE5C8" stopOpacity=".9" />
                    <stop offset=".55" stopColor="#FBE5C8" stopOpacity="0" />
                  </linearGradient>
                </defs>
                <rect width="1200" height="360" fill="url(#heroFade)" />
              </svg>
              <div className="in">
                <div className="eyebrow" style={{ color: "#7A5236" }}>
                  Welcome back, {S.name}
                </div>
                <h2>Find the critters hiding on the North Shore</h2>
                <p>Follow the clues, watch each critter pop out and dance, discover local shops and cafés, and unlock perks along the way.</p>
                <div className="chips">
                  <span className="glass">
                    {count} of {total} critters found
                  </span>
                  <span className="glass">
                    {BUSINESSES.filter(perkUnlocked).length} perks unlocked
                  </span>
                  <button
                    className="btn warm sm"
                    type="button"
                    onClick={() => {
                      const next = critters.find((c) => !got(c.id));
                      setSelected(next ? next.id : null);
                      setPanelMode("info");
                      document.getElementById("panel")?.scrollIntoView({ behavior: "smooth", block: "center" });
                    }}
                  >
                    Continue the trail
                  </button>
                </div>
              </div>
            </div>

            <div className="mapgrid">
              <div className="mapcard card">
                <div className="map3d">
                  <StorybookMap3D spots={spots} shops={shops} selectedId={selected} onSelect={onMapSelect} />
                  {/* phones: the panel is below the map, so show the tapped stop right here */}
                  {(() => {
                    const c = byId(selected);
                    if (!c) return null;
                    const found = got(c.id);
                    return (
                      <div className="mapsheet" role="dialog" aria-label={found ? c.name : "Mystery critter"}>
                        <button type="button" className="mapsheet-x" aria-label="Close" onClick={() => setSelected(null)}>
                          ×
                        </button>
                        <div className="eyebrow">{found ? "Found ✓" : "Mystery critter"}</div>
                        <strong>{found ? c.name : "???"}</strong>
                        <p>{c.clue}</p>
                        <button
                          type="button"
                          className="btn primary"
                          onClick={() => document.getElementById("panel")?.scrollIntoView({ behavior: "smooth", block: "start" })}
                        >
                          {found ? "See this critter" : "I found it, collect"} ↓
                        </button>
                      </div>
                    );
                  })()}
                </div>
                <div className="mapfoot">
                  <span>Real North Shore streets</span>
                  <span>Tap a ? for its clue · tap a sign for the shop</span>
                </div>
              </div>
              <aside className="panel card" id="panel" aria-live="polite">
                {renderPanel()}
              </aside>
            </div>

            <div className="sec">
              <h3>Happening on the trail</h3>
              <button className="linkbtn" type="button" onClick={() => show("local")}>
                See all
              </button>
            </div>
            <div className="rail">
              {allEvents.map((e) => (
                evCard(e)
              ))}
            </div>
            <div className="sec">
              <h3>Local spots on the trail</h3>
              <button className="linkbtn" type="button" onClick={() => show("local")}>
                Browse all
              </button>
            </div>
            <div className="rail">
              {BUSINESSES.map((b) => (
                bizCard(b)
              ))}
            </div>
          </section>
        )}

        {tab === "local" && (
          <section>
            <div className="intro">
              <div>
                <h2>Local spots</h2>
                <p>The shops, cafés and studios along the trail. Find a critter to unlock its host&apos;s perk, or pop in for a bonus clue.</p>
              </div>
            </div>
            <p className="clue" style={{ marginBottom: 16, fontSize: ".88rem" }}>
              {BIZ_NOTE}
            </p>
            <div className="filters">
              {[
                ["all", "All"],
                ["food", "Food & drink"],
                ["shop", "Shops"],
                ["fun", "Things to do"],
                ["perk", "Perk unlocked"],
              ].map(([k, label]) => (
                <button key={k} type="button" className="chip" aria-pressed={bizFilter === k} onClick={() => setBizFilter(k)}>
                  {label}
                </button>
              ))}
            </div>
            <div className="bgrid">
              {BUSINESSES.filter((b) => bizFilter === "all" || (bizFilter === "perk" ? perkUnlocked(b) : b.group === bizFilter)).map((b) => (
                bizCard(b)
              ))}
            </div>
            <div className="sec">
              <h3>Upcoming events</h3>
            </div>
            <div className="bgrid">
              {allEvents.map((e) => (
                evCard(e)
              ))}
            </div>
          </section>
        )}

        {tab === "passport" && (
          <section>
            <div className="passport card">
              <div className="pp-head">
                <svg className="pp-avatar" viewBox="-60 -60 120 120" aria-hidden="true">
                  <circle r="56" fill="#fff" />
                  <circle r="50" fill="#F2B33D" />
                  <g transform="scale(.85)" dangerouslySetInnerHTML={{ __html: STICKER_ART.pip }} />
                </svg>
                <div>
                  <div className="eyebrow">Shore Critter Trail passport</div>
                  <h2>{S.name}</h2>
                  <div className="pp-meta">
                    <span className="mono">No. NS-{String(318 + S.name.length * 7).padStart(4, "0")}</span>
                    <span>Issued {fmt(S.issued)}</span>
                  </div>
                </div>
                <svg className="pp-ring" viewBox="0 0 100 100" aria-label="Trail progress">
                  <circle cx="50" cy="50" r="42" stroke="rgba(255,255,255,.25)" strokeWidth="10" className="pp-arc" />
                  <circle cx="50" cy="50" r="42" stroke="#F2B33D" strokeWidth="10" strokeLinecap="round" className="pp-arc" transform="rotate(-90 50 50)" strokeDasharray={C} strokeDashoffset={C * (1 - count / total)} />
                  <text x="50" y="57" textAnchor="middle" fontFamily="Fraunces, Georgia, serif" fontWeight="700" fontSize="22" fill="currentColor">
                    {count}/{total}
                  </text>
                </svg>
              </div>
              <div className="pp-body">
                <div>
                  <div className="section-h">
                    <h3>Stickers</h3>
                    <span className="hint">{count < total ? `${total - count} still hiding` : "Complete!"}</span>
                  </div>
                  <div className="stickergrid">
                    {critters.map((c) => {
                      const h = got(c.id);
                      return (
                        <button key={c.id} type="button" className={`slot ${h ? "got" : ""}`} onClick={() => setModal({ type: "profile", id: c.id })}>
                          <Sticker c={c} locked={!h} />
                          <b>{h ? c.name : "Mystery critter"}</b>
                          {h ? <span className="stamp">{fmt(S.collected[c.id]).replace(/, \d{4}/, "")}</span> : <span className="lockedtxt">Not found yet</span>}
                        </button>
                      );
                    })}
                  </div>
                </div>
                <div>
                  <div className="section-h">
                    <h3>My perks</h3>
                    <span className="hint">Show at the counter to use</span>
                  </div>
                  <div className="wallet">
                    {BUSINESSES.map((b) => {
                      const u = perkUnlocked(b);
                      const used = S.used[b.id];
                      return (
                        <button key={b.id} type="button" className={`perkc ${u ? "" : "locked"} ${used ? "used" : ""}`} onClick={() => setModal({ type: "biz", id: b.id })}>
                          <span className="logo" style={{ color: b.color }}>
                            {b.name[0]}
                          </span>
                          <span>
                            <b>{b.perk}</b>
                            <small>
                              {b.name} · {used ? "Used " + fmt(used) : u ? "Ready to use" : unlockHow(b)}
                            </small>
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
                <div className="give">
                  <div>
                    <div className="eyebrow">Launch giveaway · proposed with the North Shore BIA</div>
                    <h3 style={{ fontSize: "1.2rem", margin: "4px 0" }}>iPad mini prize draw</h3>
                    <p className="hint">3 critters = 1 entry. Finish the trail for 3 more. Each bonus stamp from a local spot adds 1.</p>
                    <div className="progress" style={{ marginTop: 10 }} aria-hidden="true">
                      <i style={{ width: `${Math.min(count / total, 1) * 100}%` }} />
                    </div>
                  </div>
                  <div className="big">
                    {entries}
                    <small>{entries === 1 ? "entry" : "entries"}</small>
                  </div>
                </div>
                <div>
                  <div className="section-h">
                    <h3>Badges</h3>
                  </div>
                  <div className="badges">
                    {badges.map((b) => (
                      <div key={b.id} className={`badge ${b.on ? "on" : "off"}`}>
                        <div className="medal">{b.m}</div>
                        <div>
                          <b>{b.name}</b>
                          <small>{b.on ? "Earned" : b.desc}</small>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </section>
        )}

        {tab === "critters" && (
          <section>
            <div className="intro">
              <div>
                <h2>Meet the critters</h2>
                <p>Each micro mural has its own critter, its own dance, a host spot and a nearby stop to explore. Locked critters stay a mystery until you find them.</p>
              </div>
            </div>
            <div className="dir">
              {critters.map((c) => {
                const h = got(c.id);
                return (
                  <button key={c.id} type="button" className="ccard card" onClick={() => setModal({ type: "profile", id: c.id })}>
                    <Sticker c={c} locked={!h} />
                    <div>
                      <h3>{h ? c.name : "???"}</h3>
                      <p>{h ? c.species : "Find this critter to reveal it"}</p>
                      <p>{c.host}</p>
                      <span className={`pill ${h ? "got" : "no"}`}>{h ? "Collected" : "Locked"}</span>
                    </div>
                  </button>
                );
              })}
            </div>
          </section>
        )}

        {tab === "admin" && (
          <section>
            <div className="intro">
              <div>
                <h2>The Critter Effect</h2>
              </div>
              <button
                className="btn alt sm"
                type="button"
                onClick={() => {
                  update(freshSeed());
                  setSelected(null);
                  setAddMsg("");
                  toast("Demo reset to sample progress");
                }}
              >
                Reset demo
              </button>
            </div>
            <div className="stats">
              {[
                ["318", "Explorers signed up"],
                [totalScans.toLocaleString("en-CA"), "Visits to host businesses"],
                [critters.reduce((a, c) => a + (c.redeemed || 0), 0).toLocaleString("en-CA"), "Business perks used"],
                ["4.6", "Stops per outing"],
                ["34%", "From outside Kamloops"],
                ["3", "Graffiti reports on murals"],
              ].map(([v, l]) => (
                <div key={l} className="stat card">
                  <b>{v}</b>
                  <span>{l}</span>
                </div>
              ))}
            </div>
            <div className="admingrid">
              <div className="tablewrap card">
                <table>
                  <thead>
                    <tr>
                      <th>Critter</th>
                      <th>Host</th>
                      <th className="num">Visits</th>
                      <th className="num">Perks used</th>
                      <th>Share</th>
                      <th>Chip / QR link</th>
                    </tr>
                  </thead>
                  <tbody>
                    {critters.map((c) => (
                      <tr key={c.id}>
                        <td>
                          <div className="row">
                            <div style={{ width: 36 }}>
                              <Sticker c={c} locked={false} />
                            </div>
                            <b>{c.name}</b>
                          </div>
                        </td>
                        <td>{c.host}</td>
                        <td className="num">{(c.scans || 0).toLocaleString("en-CA")}</td>
                        <td className="num">{(c.redeemed || 0).toLocaleString("en-CA")}</td>
                        <td>
                          <div className="bar">
                            <i style={{ width: `${((c.scans || 0) / maxScans) * 100}%` }} />
                          </div>
                        </td>
                        <td className="mono">
                          #{c.id} · {c.code}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="panel card">
                <h3 style={{ fontSize: "1.15rem" }}>Add a critter</h3>
                <form className="add" onSubmit={addCritter}>
                  <label htmlFor="aName">
                    Critter name
                    <input id="aName" name="name" required placeholder="e.g. Pip" />
                  </label>
                  <label htmlFor="aSpecies">
                    Species
                    <input id="aSpecies" name="species" required placeholder="e.g. Western tanager" />
                  </label>
                  <label htmlFor="aHost">
                    Host business or property
                    <input id="aHost" name="host" required placeholder="e.g. Café on Tranquille" />
                  </label>
                  <label htmlFor="aColor">
                    Sticker colour
                    <select id="aColor" name="color">
                      <option value="#7C5CBF">Violet</option>
                      <option value="#D9573B">Poppy</option>
                      <option value="#3E8E5E">Pine</option>
                      <option value="#3A7D94">River</option>
                    </select>
                  </label>
                  <button className="btn" type="submit">
                    Add to trail
                  </button>
                  {addMsg && <div className="ok">{addMsg}</div>}
                </form>
                <p className="note">New critters get a code and appear on the 3D map, passport and critter list.</p>
              </div>
            </div>
          </section>
        )}
      </div>

      {modal && (
        <div className="scrim" onClick={(e) => e.target === e.currentTarget && closeModal()} onKeyDown={(e) => e.key === "Escape" && closeModal()}>
          <div className={`modal ${modal.type === "biz" ? "flush" : ""}`} role="dialog" aria-modal="true">
            {modalBody()}
          </div>
        </div>
      )}

      {showing && showingCritter && showingSpot && (
        <div className="showlayer">
          <PopOutReveal spot={showingSpot} number={critters.indexOf(showingCritter) + 1} total={total} onDone={finishCollect} />
        </div>
      )}

      {toastMsg && (
        <div
          role="status"
          style={{ position: "fixed", left: "50%", transform: "translateX(-50%)", bottom: "calc(84px + env(safe-area-inset-bottom,0px))", background: "var(--ink)", color: "#fff", padding: "10px 16px", borderRadius: 12, zIndex: 80, fontWeight: 600, fontSize: ".9rem", maxWidth: "calc(100% - 32px)", boxShadow: "0 8px 24px rgba(0,0,0,.2)" }}
        >
          {toastMsg}
        </div>
      )}
    </div>
  );
}
