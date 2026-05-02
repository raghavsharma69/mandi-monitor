import React, { useState, useEffect, useRef, useCallback } from "react";

// ── API ──────────────────────────────────────────────────────
const DATA_GOV_API_KEY = "579b464db66ec23bdd000001fb7f78813a0c46277ae949522007d36a";
const DATASET_ID       = "9ef84268-d588-465a-a308-a864a43d0070";

// Your 9 mandis — only these will be shown
const YOUR_MANDIS = [
  "Jawra", "Ratlam", "Mandsore", "Neemuch",
  "Badnawar", "Indore", "Ujjain", "Nagda", "Mandsaur"
];

// Agmarknet sometimes spells mandis differently — map them here
const MANDI_ALIASES = {
  "Mandsaur":  "Mandsore",
  "Mandsour":  "Mandsore",
  "Mandsor":   "Mandsore",
  "Jaora":     "Jawra",
  "Jaura":     "Jawra",
};

function normalizeMandi(raw = "") {
  const t = raw.trim();
  if (MANDI_ALIASES[t]) return MANDI_ALIASES[t];
  return YOUR_MANDIS.find(m => m.toLowerCase() === t.toLowerCase()) || t;
}
function isYourMandi(raw = "") {
  const n = normalizeMandi(raw);
  return YOUR_MANDIS.some(m => m.toLowerCase() === n.toLowerCase());
}

const AGMARKNET_URL = () =>
  `https://api.data.gov.in/resource/${DATASET_ID}` +
  `?api-key=${DATA_GOV_API_KEY}` +
  `&format=json` +
  `&filters%5Bstate%5D=Madhya+Pradesh` +
  `&limit=500&offset=0`;

// ── localStorage keys ────────────────────────────────────────
const LS_TODAY     = "mandi_today";
const LS_PREV      = "mandi_previous";
const LS_HINDI_MAP = "mandi_hindi_map";
const LS_HASH      = "mandi_last_hash";

// ── Commodity list with Hindi + emoji ────────────────────────
const MP_COMMODITIES = [
  { name: "Wheat",           hindi: "गेहूँ",       emoji: "🌾", base: 2275 },
  { name: "Soybean",         hindi: "सोयाबीन",     emoji: "🫘", base: 4600 },
  { name: "Maize",           hindi: "मक्का",       emoji: "🌽", base: 1870 },
  { name: "Mustard",         hindi: "सरसों",       emoji: "🌼", base: 5650 },
  { name: "Gram (Chana)",    hindi: "चना",         emoji: "🟡", base: 5400 },
  { name: "Lentil (Masoor)", hindi: "मसूर",        emoji: "🔴", base: 5800 },
  { name: "Urad Dal",        hindi: "उड़द दाल",   emoji: "⚫", base: 6800 },
  { name: "Moong Dal",       hindi: "मूंग दाल",   emoji: "🟢", base: 7200 },
  { name: "Onion",           hindi: "प्याज",       emoji: "🧅", base: 1200 },
  { name: "Garlic",          hindi: "लहसुन",       emoji: "🧄", base: 8500 },
  { name: "Tomato",          hindi: "टमाटर",       emoji: "🍅", base:  900 },
  { name: "Potato",          hindi: "आलू",         emoji: "🥔", base: 1100 },
  { name: "Cotton",          hindi: "कपास",        emoji: "🌿", base: 6620 },
  { name: "Paddy (Rice)",    hindi: "धान",         emoji: "🍚", base: 2183 },
  { name: "Jowar",           hindi: "ज्वार",       emoji: "🌾", base: 2970 },
  { name: "Bajra",           hindi: "बाजरा",       emoji: "🌾", base: 2350 },
  { name: "Rice",            hindi: "चावल",        emoji: "🍚", base: 3500 },
  { name: "Arhar (Tur)",     hindi: "अरहर दाल",   emoji: "🟤", base: 7000 },
  { name: "Groundnut",       hindi: "मूंगफली",     emoji: "🥜", base: 5800 },
  { name: "Sunflower",       hindi: "सूरजमुखी",   emoji: "🌻", base: 6015 },
  { name: "Ginger",          hindi: "अदरक",        emoji: "🫚", base: 4000 },
  { name: "Turmeric",        hindi: "हल्दी",       emoji: "🟡", base: 7500 },
  { name: "Chilli",          hindi: "मिर्च",       emoji: "🌶️", base: 9000 },
  { name: "Coriander",       hindi: "धनिया",       emoji: "🌿", base: 6500 },
  { name: "Cumin",           hindi: "जीरा",        emoji: "🌿", base: 25000 },
  { name: "Fennel",          hindi: "सौंफ",        emoji: "🌿", base: 9000 },
  { name: "Cabbage",         hindi: "पत्तागोभी",   emoji: "🥬", base:  600 },
  { name: "Cauliflower",     hindi: "फूलगोभी",     emoji: "🥦", base:  800 },
  { name: "Brinjal",         hindi: "बैंगन",       emoji: "🍆", base:  700 },
  { name: "Ladies Finger",   hindi: "भिंडी",       emoji: "🌿", base: 1200 },
  { name: "Peas",            hindi: "मटर",         emoji: "🟢", base: 2500 },
  { name: "Banana",          hindi: "केला",        emoji: "🍌", base: 1200 },
  { name: "Mango",           hindi: "आम",          emoji: "🥭", base: 3000 },
  { name: "Pomegranate",     hindi: "अनार",        emoji: "🍎", base: 8000 },
];

// ── Helpers ──────────────────────────────────────────────────
function todayStr() { return new Date().toISOString().slice(0, 10); }

function loadHindiMap() {
  try { return JSON.parse(localStorage.getItem(LS_HINDI_MAP)) || {}; } catch { return {}; }
}
function saveHindiMap(map) {
  try { localStorage.setItem(LS_HINDI_MAP, JSON.stringify(map)); } catch {}
}
function resolveHindi(name, hindiMap) {
  if (hindiMap[name]) return hindiMap[name];
  const found = MP_COMMODITIES.find(c => c.name.toLowerCase() === name.toLowerCase());
  return found?.hindi || name;
}
function resolveEmoji(name) {
  const found = MP_COMMODITIES.find(c => c.name.toLowerCase() === name.toLowerCase());
  return found?.emoji || "🌾";
}
function simpleHash(rows) {
  return rows.map(r => `${r.commodity}|${r.mandi}|${r.modal}`).sort().join(",");
}
function randPrice(base) {
  const modal = base + Math.round((Math.random() - 0.5) * base * 0.1 / 5) * 5;
  return { min: modal - Math.round((Math.random()*100+30)/5)*5, max: modal + Math.round((Math.random()*150+50)/5)*5, modal };
}
function generateDemoData() {
  const rows = [];
  MP_COMMODITIES.slice(0, 16).forEach(crop => {
    YOUR_MANDIS.slice(0, Math.floor(Math.random()*4)+2).forEach(mandi => {
      rows.push({ commodity: crop.name, mandi, ...randPrice(crop.base) });
    });
  });
  return rows;
}
function rowKey(r) { return `${r.commodity}||${r.mandi}`; }
function annotateChanges(todayRows, prevRows) {
  const prevMap = {};
  (prevRows || []).forEach(r => { prevMap[rowKey(r)] = r; });
  return todayRows.map(row => {
    const prev = prevMap[rowKey(row)];
    if (!prev)                    return { ...row, status: "new",     prevModal: null };
    if (prev.modal !== row.modal) return { ...row, status: "changed", prevModal: prev.modal };
    return                               { ...row, status: "same",    prevModal: prev.modal };
  });
}
function getTimeUntil5PM() {
  const now = new Date(), target = new Date();
  target.setHours(17, 0, 0, 0);
  if (now >= target) target.setDate(target.getDate() + 1);
  const diff = target - now;
  return { h: Math.floor(diff/3600000), m: Math.floor((diff%3600000)/60000), s: Math.floor((diff%60000)/1000), diff };
}

// ── Notifications ────────────────────────────────────────────
async function requestNotifPermission() {
  if (!("Notification" in window)) return false;
  if (Notification.permission === "granted") return true;
  const result = await Notification.requestPermission();
  return result === "granted";
}
function sendNotification(title, body) {
  if (Notification.permission === "granted") {
    new Notification(title, { body });
  }
}

// ── Main Component ───────────────────────────────────────────
export default function MPMandiWhatsApp() {
  const [data,          setData]          = useState([]);
  const [dataSource,    setDataSource]    = useState(null);
  const [loading,       setLoading]       = useState(false);
  const [lastFetched,   setLastFetched]   = useState(null);
  const [countdown,     setCountdown]     = useState(getTimeUntil5PM());
  const [copied,        setCopied]        = useState(false);
  const [msgLang,       setMsgLang]       = useState("hi");
  const [filterComm,    setFilterComm]    = useState("All");
  const [filterMandi,   setFilterMandi]   = useState("All");
  const [view,          setView]          = useState("all");
  const [hindiMap,      setHindiMap]      = useState(loadHindiMap);
  const [editValues,    setEditValues]    = useState({});
  const [savedFlash,    setSavedFlash]    = useState({});
  const [notifStatus,   setNotifStatus]   = useState(
    "Notification" in window ? Notification.permission : "unsupported"
  );
  const [newDataBanner, setNewDataBanner] = useState(null);
  const hasFetchedToday = useRef(false);

  // Load saved data on mount
  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(LS_TODAY));
      const prev  = JSON.parse(localStorage.getItem(LS_PREV));
      if (saved && saved.date === todayStr() && saved.rows?.length) {
        setData(annotateChanges(saved.rows, prev?.rows));
        setLastFetched(new Date(saved.fetchedAt));
        setDataSource("📦 Loaded from today's saved data");
      }
    } catch {}
  }, []);

  // Init translate editor values
  useEffect(() => {
    const allNames = [...new Set([...data.map(r => r.commodity), ...MP_COMMODITIES.map(c => c.name)])].sort();
    const init = {};
    allNames.forEach(name => { init[name] = hindiMap[name] || ""; });
    setEditValues(init);
  }, [data, hindiMap]);

  function saveAndAnnotate(freshRows) {
    const today = todayStr();
    try {
      const existing = JSON.parse(localStorage.getItem(LS_TODAY));
      if (existing && existing.date !== today) localStorage.setItem(LS_PREV, JSON.stringify(existing));
      const prev    = JSON.parse(localStorage.getItem(LS_PREV));
      const now     = new Date();
      const newHash = simpleHash(freshRows);
      const oldHash = localStorage.getItem(LS_HASH) || "";
      const isNew   = newHash !== oldHash;
      localStorage.setItem(LS_HASH, newHash);
      localStorage.setItem(LS_TODAY, JSON.stringify({ date: today, rows: freshRows, fetchedAt: now.toISOString() }));
      const annotated = annotateChanges(freshRows, prev?.rows);
      setData(annotated);
      setLastFetched(now);
      if (isNew) {
        const changed = annotated.filter(r => r.status !== "same").length;
        const body = changed > 0
          ? `${changed} price changes across your mandis`
          : `Fresh prices loaded for ${YOUR_MANDIS.join(", ")}`;
        setNewDataBanner("🔔 " + body);
        sendNotification("🌾 Mandi Prices Updated", body);
        setTimeout(() => setNewDataBanner(null), 8000);
      }
      return annotated;
    } catch {
      setData(freshRows);
      setLastFetched(new Date());
      return freshRows;
    }
  }

  const fetchPrices = useCallback(async () => {
    setLoading(true);
    setNewDataBanner(null);
    try {
      const res = await fetch(AGMARKNET_URL(), { signal: AbortSignal.timeout(12000) });
      if (res.ok) {
        const json = await res.json();
        if (json.records?.length > 0) {
          const rows = json.records
            .filter(r => isYourMandi(r.market || r.Market || ""))
            .map(r => ({
              commodity: (r.commodity || r.Commodity || "").trim(),
              mandi:     normalizeMandi(r.market || r.Market || ""),
              min:       parseInt(r.min_price   || r.Min_Price   || 0),
              max:       parseInt(r.max_price   || r.Max_Price   || 0),
              modal:     parseInt(r.modal_price || r.Modal_Price || 0),
            }))
            .filter(r => r.modal > 0 && r.commodity);
          if (rows.length > 0) {
            saveAndAnnotate(rows);
            setDataSource("✅ Live data — Agmarknet (data.gov.in)");
            setLoading(false);
            return;
          }
        }
      }
    } catch {}
    await new Promise(r => setTimeout(r, 900));
    saveAndAnnotate(generateDemoData());
    setDataSource("⚠️ API unavailable — showing demo data");
    setLoading(false);
  }, []);

  // Countdown + auto-fetch at 5 PM
  useEffect(() => {
    const tick = setInterval(() => {
      setCountdown(getTimeUntil5PM());
      const now = new Date();
      if (now.getHours()===17 && now.getMinutes()===0 && now.getSeconds()===0 && !hasFetchedToday.current) {
        hasFetchedToday.current = true;
        fetchPrices();
      }
      if (now.getHours()!==17) hasFetchedToday.current = false;
    }, 1000);
    return () => clearInterval(tick);
  }, [fetchPrices]);

  async function enableNotifications() {
    const ok = await requestNotifPermission();
    setNotifStatus(ok ? "granted" : "denied");
  }

  function saveTranslation(name) {
    const val = (editValues[name] || "").trim();
    if (!val) return;
    const updated = { ...hindiMap, [name]: val };
    setHindiMap(updated);
    saveHindiMap(updated);
    setSavedFlash(f => ({ ...f, [name]: true }));
    setTimeout(() => setSavedFlash(f => ({ ...f, [name]: false })), 1800);
  }
  function clearTranslation(name) {
    const updated = { ...hindiMap };
    delete updated[name];
    setHindiMap(updated);
    saveHindiMap(updated);
    setEditValues(v => ({ ...v, [name]: "" }));
  }

  // Derived data
  const changedRows    = data.filter(r => r.status === "new" || r.status === "changed");
  const newCount       = data.filter(r => r.status === "new").length;
  const changedCount   = data.filter(r => r.status === "changed").length;
  const sameCount      = data.filter(r => r.status === "same").length;
  const activeRows     = view === "changed" ? changedRows : data;
  const commodityOpts  = ["All", ...new Set(activeRows.map(d => d.commodity))].sort();
  const mandiOpts      = ["All", ...YOUR_MANDIS.filter(m => activeRows.some(r => r.mandi === m))];
  const filtered       = activeRows.filter(row =>
    (filterComm  === "All" || row.commodity === filterComm) &&
    (filterMandi === "All" || row.mandi     === filterMandi)
  );

  const allCommodityNames = [...new Set([...data.map(r => r.commodity), ...MP_COMMODITIES.map(c => c.name)])].sort();
  const untranslated = allCommodityNames.filter(name => {
    const hasUser    = !!hindiMap[name];
    const hasBuiltIn = MP_COMMODITIES.some(c => c.name.toLowerCase() === name.toLowerCase());
    return !hasUser && !hasBuiltIn;
  });

  // WhatsApp message
  const grouped = {};
  (view === "changed" ? changedRows : data).forEach(row => {
    if (!grouped[row.commodity]) grouped[row.commodity] = { rows: [] };
    grouped[row.commodity].rows.push(row);
  });
  function buildMessage() {
    if (!lastFetched) return "";
    const dateStr = lastFetched.toLocaleDateString("en-IN", { day:"numeric", month:"short", year:"numeric" });
    const timeStr = lastFetched.toLocaleTimeString("en-IN", { hour:"2-digit", minute:"2-digit" });
    const isHindi = msgLang === "hi";
    let msg = isHindi
      ? `🌾 *मंडी भाव — मध्यप्रदेश*\n📅 ${dateStr}  🕔 ${timeStr} बजे\n`
      : `🌾 *Mandi Prices — Madhya Pradesh*\n📅 ${dateStr}  🕔 ${timeStr}\n`;
    msg += `━━━━━━━━━━━━━━━━━━━\n\n`;
    Object.entries(grouped).forEach(([commodity, { rows }]) => {
      const hindi = resolveHindi(commodity, hindiMap);
      const emoji = resolveEmoji(commodity);
      msg += `${emoji} *${isHindi ? hindi : commodity}*\n`;
      rows.forEach(r => {
        const tag = r.status==="new" ? " 🆕" : r.status==="changed" ? (r.modal>(r.prevModal||0)?" ▲":" ▼") : "";
        msg += isHindi
          ? `  📍 ${r.mandi}: ₹${r.modal.toLocaleString("en-IN")}/क्विं${tag}\n     (न्यू: ₹${r.min} | अधि: ₹${r.max})\n`
          : `  📍 ${r.mandi}: ₹${r.modal.toLocaleString("en-IN")}/qtl${tag}\n     (Min: ₹${r.min} | Max: ₹${r.max})\n`;
      });
      msg += "\n";
    });
    msg += `━━━━━━━━━━━━━━━━━━━\n`;
    msg += isHindi ? `📊 _दर ₹/क्विंटल में_\n🔗 _स्रोत: Agmarknet_` : `📊 _Rates in ₹/Quintal_\n🔗 _Source: Agmarknet_`;
    return msg;
  }
  const message = buildMessage();
  function copyMessage() {
    navigator.clipboard.writeText(message);
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  }

  function statusColor(s) {
    if (s === "new")     return { bg: "#0d2b3a", text: "#5ad4f0", label: "🆕 NEW" };
    if (s === "changed") return { bg: "#2b1a0d", text: "#f0aa5a", label: "📊 CHG" };
    return { bg: "transparent", text: "#3a6a3a", label: "" };
  }
  const pct = Math.max(0, Math.min(100, 100 - (countdown.diff/(24*3600000))*100));

  // ── render ───────────────────────────────────────────────────
  return (
    <div style={{ minHeight:"100vh", background:"#0a0f0a", fontFamily:"'Segoe UI',sans-serif", color:"#e2f0d9" }}>

      {/* Header */}
      <div style={{ background:"linear-gradient(90deg,#0d2b0d,#163316,#0d2b0d)", borderBottom:"1px solid #1e4a1e", padding:"14px 20px", display:"flex", alignItems:"center", justifyContent:"space-between", flexWrap:"wrap", gap:"10px" }}>
        <div style={{ display:"flex", alignItems:"center", gap:"12px" }}>
          <div style={{ background:"#1e4a1e", borderRadius:"10px", padding:"8px 12px", fontSize:"22px" }}>🌾</div>
          <div>
            <div style={{ fontWeight:700, fontSize:"17px", color:"#7dcf5a" }}>MP Mandi भाव</div>
            <div style={{ fontSize:"10px", color:"#4a7a3a" }}>{YOUR_MANDIS.join(" • ")}</div>
          </div>
        </div>
        <div style={{ display:"flex", gap:"8px", alignItems:"center", flexWrap:"wrap" }}>
          {notifStatus !== "granted" && notifStatus !== "unsupported" && (
            <button onClick={enableNotifications} style={{ background:"#2b2a0d", border:"1px solid #5a5a0d", color:"#f0d45a", padding:"7px 12px", borderRadius:"8px", cursor:"pointer", fontSize:"12px", fontWeight:600 }}>
              🔔 Enable Alerts
            </button>
          )}
          {notifStatus === "granted" && (
            <span style={{ background:"#0d2b0d", color:"#7dcf5a", padding:"5px 10px", borderRadius:"20px", fontSize:"11px" }}>🔔 Alerts ON</span>
          )}
          {lastFetched && (
            <span style={{ fontSize:"11px", color:"#4a7a3a", background:"#0d2b0d", padding:"4px 10px", borderRadius:"20px" }}>
              ✅ {lastFetched.toLocaleTimeString("en-IN",{hour:"2-digit",minute:"2-digit"})}
            </span>
          )}
          <button onClick={fetchPrices} disabled={loading} style={{ background:loading?"#1a3a1a":"#25680a", border:"none", color:"white", padding:"8px 16px", borderRadius:"8px", cursor:loading?"not-allowed":"pointer", fontSize:"13px", fontWeight:600, display:"flex", alignItems:"center", gap:"6px" }}>
            {loading ? <><span style={{display:"inline-block",animation:"spin 0.8s linear infinite"}}>⟳</span> Fetching...</> : "⟳ Fetch Now"}
          </button>
        </div>
      </div>

      <div style={{ maxWidth:"900px", margin:"0 auto", padding:"16px" }}>

        {/* New data banner */}
        {newDataBanner && (
          <div style={{ background:"linear-gradient(90deg,#0d3a1a,#0d2b0d)", border:"1px solid #3aaa2a", borderRadius:"10px", padding:"12px 16px", marginBottom:"12px", display:"flex", alignItems:"center", gap:"10px", animation:"fadeIn 0.4s" }}>
            <span style={{ fontSize:"20px" }}>🔔</span>
            <span style={{ color:"#7dcf5a", fontWeight:600, fontSize:"13px" }}>{newDataBanner}</span>
            <button onClick={()=>setNewDataBanner(null)} style={{ marginLeft:"auto", background:"none", border:"none", color:"#3a6a3a", cursor:"pointer", fontSize:"16px" }}>✕</button>
          </div>
        )}

        {/* Countdown */}
        <div style={{ background:"linear-gradient(135deg,#0d2218,#0d1a0d)", border:"1px solid #1e4a2a", borderRadius:"12px", padding:"16px 20px", marginBottom:"12px", display:"flex", alignItems:"center", gap:"20px", flexWrap:"wrap" }}>
          <div style={{ flex:1 }}>
            <div style={{ fontSize:"12px", color:"#4a8a5a", marginBottom:"6px" }}>⏰ Next auto-fetch at 5:00 PM</div>
            <div style={{ fontSize:"26px", fontWeight:700, color:"#7dcf5a", letterSpacing:"2px", fontVariantNumeric:"tabular-nums" }}>
              {String(countdown.h).padStart(2,"0")}:{String(countdown.m).padStart(2,"0")}:{String(countdown.s).padStart(2,"0")}
            </div>
          </div>
          <div style={{ flex:2 }}>
            <div style={{ fontSize:"11px", color:"#3a6a3a", marginBottom:"6px" }}>Progress to 5 PM</div>
            <div style={{ background:"#0d1a0d", borderRadius:"6px", height:"8px", overflow:"hidden" }}>
              <div style={{ height:"100%", borderRadius:"6px", background:"linear-gradient(90deg,#2a8a1a,#7dcf5a)", width:`${pct}%`, transition:"width 1s linear" }} />
            </div>
          </div>
        </div>

        {/* Data source + pills */}
        {dataSource && (
          <div style={{ marginBottom:"12px" }}>
            <div style={{ background:dataSource.startsWith("✅")?"#0d2b0d":"#2b1a0d", border:`1px solid ${dataSource.startsWith("✅")?"#1e4a1e":"#4a3a1e"}`, borderRadius:"8px", padding:"8px 14px", fontSize:"12px", color:dataSource.startsWith("✅")?"#7dcf5a":"#dcaf5a", marginBottom:"8px" }}>{dataSource}</div>
            {data.length > 0 && (
              <div style={{ display:"flex", gap:"8px", flexWrap:"wrap" }}>
                <span style={{ background:"#0d2b3a", color:"#5ad4f0", padding:"4px 12px", borderRadius:"20px", fontSize:"12px" }}>🆕 {newCount} New</span>
                <span style={{ background:"#2b1a0d", color:"#f0aa5a", padding:"4px 12px", borderRadius:"20px", fontSize:"12px" }}>📊 {changedCount} Changed</span>
                <span style={{ background:"#0d1a0d", color:"#3a6a3a", padding:"4px 12px", borderRadius:"20px", fontSize:"12px" }}>✓ {sameCount} Same</span>
                {untranslated.length > 0 && (
                  <span onClick={()=>setView("translate")} style={{ background:"#2b2a0d", color:"#f0d45a", padding:"4px 12px", borderRadius:"20px", fontSize:"12px", cursor:"pointer" }}>
                    ⚠️ {untranslated.length} Hindi missing →
                  </span>
                )}
              </div>
            )}
          </div>
        )}

        {/* Tabs */}
        <div style={{ display:"flex", marginBottom:"16px", background:"#0d1a0d", borderRadius:"10px", padding:"4px" }}>
          {[
            ["all",       `📊 All (${data.length})`],
            ["changed",   `🔔 Changed (${changedRows.length})`],
            ["message",   "💬 WhatsApp"],
            ["translate", `🈯 Hindi${untranslated.length>0?" ("+untranslated.length+"!)":""}`],
          ].map(([key, label]) => (
            <button key={key} onClick={()=>setView(key)} style={{ flex:1, padding:"10px 4px", border:"none", borderRadius:"8px", background:view===key?"#1e4a1e":"transparent", color:view===key?"#7dcf5a":key==="translate"&&untranslated.length>0?"#f0d45a":"#3a6a3a", cursor:"pointer", fontWeight:view===key?700:400, fontSize:"12px", transition:"all 0.15s" }}>
              {label}
            </button>
          ))}
        </div>

        {/* ── ALL / CHANGED TABLE ── */}
        {(view==="all"||view==="changed") && (
          <>
            {!data.length && !loading && (
              <div style={{ textAlign:"center", padding:"60px 20px", background:"#0d1a0d", borderRadius:"12px", border:"1px dashed #1e4a1e" }}>
                <div style={{ fontSize:"40px", marginBottom:"12px" }}>🌾</div>
                <div style={{ color:"#4a7a3a", fontSize:"14px", marginBottom:"6px" }}>Prices auto-fetch at 5 PM daily</div>
                <div style={{ color:"#2a4a2a", fontSize:"12px", marginBottom:"20px" }}>{YOUR_MANDIS.join(" • ")}</div>
                <button onClick={fetchPrices} style={{ background:"#25680a", border:"none", color:"white", padding:"12px 28px", borderRadius:"8px", cursor:"pointer", fontSize:"14px", fontWeight:700 }}>⟳ Load Now</button>
              </div>
            )}
            {loading && (
              <div style={{ textAlign:"center", padding:"60px 20px" }}>
                <div style={{ fontSize:"36px", marginBottom:"12px", animation:"spin 1s linear infinite", display:"inline-block" }}>⟳</div>
                <div style={{ color:"#4a7a3a" }}>Fetching prices for your mandis...</div>
              </div>
            )}
            {view==="changed" && !loading && data.length>0 && changedRows.length===0 && (
              <div style={{ textAlign:"center", padding:"50px 20px", background:"#0d1a0d", borderRadius:"12px", border:"1px solid #1e4a1e" }}>
                <div style={{ fontSize:"32px", marginBottom:"10px" }}>✅</div>
                <div style={{ color:"#4a7a3a", fontSize:"14px" }}>No price changes since yesterday.</div>
              </div>
            )}
            {!loading && filtered.length>0 && (
              <>
                <div style={{ display:"flex", gap:"10px", marginBottom:"14px", flexWrap:"wrap", alignItems:"center" }}>
                  <span style={{ fontSize:"12px", color:"#3a6a3a" }}>Filter:</span>
                  <select value={filterComm} onChange={e=>setFilterComm(e.target.value)} style={{ background:"#0d1a0d", border:"1px solid #1e4a1e", color:"#7dcf5a", padding:"6px 10px", borderRadius:"6px", fontSize:"12px" }}>
                    {commodityOpts.map(c=><option key={c}>{c}</option>)}
                  </select>
                  <select value={filterMandi} onChange={e=>setFilterMandi(e.target.value)} style={{ background:"#0d1a0d", border:"1px solid #1e4a1e", color:"#7dcf5a", padding:"6px 10px", borderRadius:"6px", fontSize:"12px" }}>
                    {mandiOpts.map(m=><option key={m}>{m}</option>)}
                  </select>
                  <span style={{ marginLeft:"auto", fontSize:"12px", color:"#3a6a3a" }}>{filtered.length} records</span>
                </div>
                <div style={{ borderRadius:"12px", overflow:"hidden", border:"1px solid #1e3a1e" }}>
                  <div style={{ display:"grid", gridTemplateColumns:"2fr 1.5fr 1fr 1fr 1.2fr 1fr", background:"#0d2b0d", padding:"10px 14px", fontSize:"11px", color:"#4a8a4a", fontWeight:700, textTransform:"uppercase", letterSpacing:"0.5px" }}>
                    <div>Commodity</div><div>Mandi</div>
                    <div style={{textAlign:"right"}}>Min ₹</div>
                    <div style={{textAlign:"right"}}>Max ₹</div>
                    <div style={{textAlign:"right"}}>Modal ₹</div>
                    <div style={{textAlign:"center"}}>Status</div>
                  </div>
                  <div style={{ maxHeight:"450px", overflowY:"auto" }}>
                    {filtered.map((row, i) => {
                      const sc    = statusColor(row.status);
                      const diff  = row.prevModal ? row.modal - row.prevModal : null;
                      const hindi = resolveHindi(row.commodity, hindiMap);
                      const emoji = resolveEmoji(row.commodity);
                      const missingHindi = hindi === row.commodity;
                      return (
                        <div key={i} style={{ display:"grid", gridTemplateColumns:"2fr 1.5fr 1fr 1fr 1.2fr 1fr", padding:"9px 14px", borderTop:"1px solid #0d1a0d", background:row.status!=="same"?sc.bg:(i%2===0?"#0a140a":"#0c170c"), fontSize:"13px", alignItems:"center" }}>
                          <div style={{ display:"flex", alignItems:"center", gap:"7px" }}>
                            <span>{emoji}</span>
                            <div>
                              <div style={{ color:"#c8e8a8", fontWeight:600, fontSize:"13px" }}>{row.commodity}</div>
                              <div style={{ color:missingHindi?"#f0d45a":"#3a6a3a", fontSize:"10px" }}>{missingHindi?"⚠️ Hindi missing":hindi}</div>
                            </div>
                          </div>
                          <div style={{ color:"#7a9a6a", fontSize:"12px" }}>📍 {row.mandi}</div>
                          <div style={{ textAlign:"right", color:"#5a8a5a" }}>₹{row.min.toLocaleString("en-IN")}</div>
                          <div style={{ textAlign:"right", color:"#5a8a5a" }}>₹{row.max.toLocaleString("en-IN")}</div>
                          <div style={{ textAlign:"right" }}>
                            <div style={{ color:"#7dcf5a", fontWeight:700 }}>₹{row.modal.toLocaleString("en-IN")}</div>
                            {diff!==null && <div style={{ fontSize:"10px", color:diff>0?"#5adc5a":"#ff7a5a" }}>{diff>0?"▲":"▼"} ₹{Math.abs(diff)}</div>}
                          </div>
                          <div style={{ textAlign:"center", fontSize:"11px", color:sc.text, fontWeight:600 }}>{sc.label||"—"}</div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </>
            )}
          </>
        )}

        {/* ── WHATSAPP ── */}
        {view==="message" && (
          !data.length ? (
            <div style={{ textAlign:"center", padding:"50px 20px", background:"#0d1a0d", borderRadius:"12px", border:"1px dashed #1e4a1e" }}>
              <div style={{ color:"#4a7a3a", fontSize:"14px", marginBottom:"16px" }}>Fetch prices first</div>
              <button onClick={fetchPrices} style={{ background:"#25680a", border:"none", color:"white", padding:"11px 24px", borderRadius:"8px", cursor:"pointer", fontSize:"14px", fontWeight:700 }}>⟳ Fetch & Generate</button>
            </div>
          ) : (
            <>
              <div style={{ display:"flex", gap:"10px", marginBottom:"14px", flexWrap:"wrap", alignItems:"center" }}>
                <span style={{ fontSize:"12px", color:"#3a6a3a" }}>Language:</span>
                {[["hi","हिंदी 🇮🇳"],["en","English"]].map(([l,label])=>(
                  <button key={l} onClick={()=>setMsgLang(l)} style={{ background:msgLang===l?"#1e4a1e":"#0d1a0d", border:`1px solid ${msgLang===l?"#4a9a2a":"#1e3a1e"}`, color:msgLang===l?"#7dcf5a":"#3a6a3a", padding:"5px 12px", borderRadius:"20px", cursor:"pointer", fontSize:"12px" }}>{label}</button>
                ))}
              </div>
              <div style={{ background:"#0a1a0a", border:"1px solid #1e4a1e", borderRadius:"12px", overflow:"hidden", marginBottom:"14px" }}>
                <div style={{ background:"#075e54", padding:"10px 16px", display:"flex", alignItems:"center", gap:"8px" }}>
                  <div style={{ width:"32px", height:"32px", borderRadius:"50%", background:"#128c7e", display:"flex", alignItems:"center", justifyContent:"center", fontSize:"16px" }}>👨‍🌾</div>
                  <div>
                    <div style={{ color:"white", fontWeight:600, fontSize:"13px" }}>Farmer Group</div>
                    <div style={{ color:"#8fcfca", fontSize:"11px" }}>WhatsApp Preview</div>
                  </div>
                </div>
                <div style={{ padding:"14px", maxHeight:"400px", overflowY:"auto" }}>
                  <div style={{ background:"#1a3a1e", borderRadius:"0 10px 10px 10px", padding:"12px 14px", display:"inline-block", maxWidth:"90%" }}>
                    <pre style={{ margin:0, whiteSpace:"pre-wrap", wordBreak:"break-word", fontSize:"12px", lineHeight:"1.7", color:"#c8f0a8", fontFamily:"'Segoe UI',sans-serif" }}>{message}</pre>
                  </div>
                </div>
              </div>
              <div style={{ display:"flex", gap:"10px", flexWrap:"wrap" }}>
                <button onClick={copyMessage} style={{ flex:1, background:copied?"#1a5a1a":"#163316", border:`1px solid ${copied?"#4aaa2a":"#1e4a1e"}`, color:copied?"#7dcf5a":"#a8d878", padding:"13px 20px", borderRadius:"10px", cursor:"pointer", fontSize:"14px", fontWeight:700, display:"flex", alignItems:"center", justifyContent:"center", gap:"8px" }}>
                  {copied ? "✅ Copied!" : "📋 Copy Message"}
                </button>
                <button onClick={()=>window.open(`https://wa.me/?text=${encodeURIComponent(message)}`,"_blank")} style={{ flex:1, background:"#075e54", border:"none", color:"white", padding:"13px 20px", borderRadius:"10px", cursor:"pointer", fontSize:"14px", fontWeight:700, display:"flex", alignItems:"center", justifyContent:"center", gap:"8px" }}>
                  💬 Open in WhatsApp
                </button>
              </div>
            </>
          )
        )}

        {/* ── HINDI TRANSLATE ── */}
        {view==="translate" && (
          <div>
            <div style={{ background:"#0d2b0d", border:"1px solid #1e4a1e", borderRadius:"10px", padding:"12px 16px", marginBottom:"16px", fontSize:"13px", color:"#7dcf5a" }}>
              ✏️ Type the Hindi name for any crop and press Save or Enter. Saved names appear in your WhatsApp message and price table.
            </div>
            {untranslated.length > 0 && (
              <div style={{ marginBottom:"20px" }}>
                <div style={{ fontSize:"12px", color:"#f0d45a", marginBottom:"8px", fontWeight:700 }}>⚠️ Missing translations ({untranslated.length})</div>
                {untranslated.map(name => (
                  <TranslateRow key={name} name={name} editValues={editValues} setEditValues={setEditValues} savedFlash={savedFlash} hindiMap={hindiMap} onSave={saveTranslation} onClear={clearTranslation} highlight />
                ))}
              </div>
            )}
            <div style={{ fontSize:"12px", color:"#4a7a3a", marginBottom:"8px", fontWeight:700 }}>All commodities</div>
            {allCommodityNames.map(name => (
              <TranslateRow key={name} name={name} editValues={editValues} setEditValues={setEditValues} savedFlash={savedFlash} hindiMap={hindiMap} onSave={saveTranslation} onClear={clearTranslation} />
            ))}
          </div>
        )}

      </div>

      <style>{`
        @keyframes spin   { from{transform:rotate(0deg)}   to{transform:rotate(360deg)} }
        @keyframes fadeIn { from{opacity:0;transform:translateY(-6px)} to{opacity:1;transform:translateY(0)} }
        ::-webkit-scrollbar{width:6px}
        ::-webkit-scrollbar-track{background:#0a140a}
        ::-webkit-scrollbar-thumb{background:#1e4a1e;border-radius:3px}
      `}</style>
    </div>
  );
}

// ── Translate row ────────────────────────────────────────────
function TranslateRow({ name, editValues, setEditValues, savedFlash, hindiMap, onSave, onClear, highlight }) {
  const builtIn = MP_COMMODITIES.find(c => c.name.toLowerCase() === name.toLowerCase());
  const userVal = hindiMap[name];
  const hasTranslation = !!(userVal || builtIn?.hindi);
  return (
    <div style={{ display:"flex", alignItems:"center", gap:"10px", padding:"8px 12px", marginBottom:"6px", background:highlight&&!hasTranslation?"#1a1200":"#0d1a0d", border:`1px solid ${highlight&&!hasTranslation?"#4a3a00":"#1e3a1e"}`, borderRadius:"8px", flexWrap:"wrap" }}>
      <div style={{ minWidth:"160px" }}>
        <div style={{ color:"#c8e8a8", fontSize:"13px", fontWeight:600 }}>{name}</div>
        {builtIn?.hindi && !userVal && <div style={{ color:"#3a6a3a", fontSize:"11px" }}>Built-in: {builtIn.hindi}</div>}
        {userVal && <div style={{ color:"#7dcf5a", fontSize:"11px" }}>✅ Your override: {userVal}</div>}
      </div>
      <input
        value={editValues[name] || ""}
        onChange={e => setEditValues(v => ({ ...v, [name]: e.target.value }))}
        onKeyDown={e => e.key==="Enter" && onSave(name)}
        placeholder={builtIn?.hindi || "हिंदी नाम लिखें..."}
        style={{ flex:1, minWidth:"140px", background:"#0a140a", border:"1px solid #2a4a2a", color:"#e2f0d9", padding:"7px 10px", borderRadius:"6px", fontSize:"13px" }}
      />
      <button onClick={()=>onSave(name)} style={{ background:savedFlash[name]?"#1a5a1a":"#1e4a1e", border:"none", color:savedFlash[name]?"#7dcf5a":"#a8d878", padding:"7px 14px", borderRadius:"6px", cursor:"pointer", fontSize:"12px", fontWeight:700, minWidth:"58px" }}>
        {savedFlash[name]?"✅":"Save"}
      </button>
      {userVal && (
        <button onClick={()=>onClear(name)} style={{ background:"#2b0d0d", border:"1px solid #4a1e1e", color:"#f07a7a", padding:"7px 10px", borderRadius:"6px", cursor:"pointer", fontSize:"12px" }}>✕</button>
      )}
    </div>
  );
}