import React, { useMemo, useState } from "react";
import { CheckCircle2, AlertTriangle, XCircle, PenLine, Plus, X, Copy, Download } from "lucide-react";

// ---- paleta (editorský stůl) ----
const ink = "#141B2C";
const paper = "#F4EFE2";
const paperSoft = "#EDE7D6";
const line = "#D8CFB4";
const brass = "#B08D3E";
const pen = "#A8402F";
const sage = "#5C7A4F";
const inkText = "#241E14";
const paperMuted = "#7A7260";
const serpBlue = "#1a0dab";
const serpGreen = "#006621";
const serpGray = "#4d5156";

function escapeRegex(s) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function countWords(text) {
  const m = text.trim().match(/[\p{L}\p{N}'-]+/gu);
  return m ? m.length : 0;
}

function countOccurrences(text, phrase) {
  if (!phrase.trim()) return 0;
  const re = new RegExp(escapeRegex(phrase.trim()), "gi");
  const m = text.match(re);
  return m ? m.length : 0;
}

function slugify(text) {
  return text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function findLinks(text) {
  const re = /(https?:\/\/[^\s)]+)|(www\.[^\s)]+)/gi;
  const m = text.match(re);
  return m ? m : [];
}

function StatusIcon({ status }) {
  const size = 16;
  if (status === "ok") return <CheckCircle2 size={size} color={sage} style={{ flexShrink: 0 }} />;
  if (status === "warn") return <AlertTriangle size={size} color={brass} style={{ flexShrink: 0 }} />;
  return <XCircle size={size} color={pen} style={{ flexShrink: 0 }} />;
}

function highlightNodes(text, mainKw, secKws) {
  const terms = [];
  if (mainKw.trim()) terms.push({ term: mainKw.trim(), type: "main" });
  secKws
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean)
    .forEach((k) => terms.push({ term: k, type: "sec" }));

  if (terms.length === 0 || !text) return text;

  const sorted = [...terms].sort((a, b) => b.term.length - a.term.length);
  const pattern = sorted.map((t) => escapeRegex(t.term)).join("|");
  let re;
  try {
    re = new RegExp(`(${pattern})`, "gi");
  } catch {
    return text;
  }
  const parts = text.split(re);

  return parts.map((part, i) => {
    const match = sorted.find((t) => t.term.toLowerCase() === part.toLowerCase());
    if (match) {
      const style =
        match.type === "main"
          ? { borderBottom: `2px solid ${pen}`, backgroundColor: "rgba(168,64,47,0.12)" }
          : { borderBottom: `2px dashed ${sage}`, backgroundColor: "rgba(92,122,79,0.12)" };
      return (
        <mark key={i} style={{ ...style, color: "inherit", borderRadius: "2px", padding: "0 1px" }}>
          {part}
        </mark>
      );
    }
    return <React.Fragment key={i}>{part}</React.Fragment>;
  });
}

let headingIdCounter = 0;
let historyIdCounter = 0;

export default function App() {
  const [mainKw, setMainKw] = useState("");
  const [secKw, setSecKw] = useState("");
  const [title, setTitle] = useState("");
  const [meta, setMeta] = useState("");
  const [body, setBody] = useState("");
  const [domain, setDomain] = useState("");
  const [headings, setHeadings] = useState([]);
  const [newHeadingText, setNewHeadingText] = useState("");
  const [newHeadingLevel, setNewHeadingLevel] = useState(2);
  const [history, setHistory] = useState([]);
  const [slugCopied, setSlugCopied] = useState(false);
  const [targetWords, setTargetWords] = useState("");

  const analysis = useMemo(() => {
    const totalWords = countWords(body);
    const kwWordCount = mainKw.trim() ? mainKw.trim().split(/\s+/).length : 1;
    const occ = countOccurrences(body, mainKw);
    const density = totalWords > 0 ? ((occ * kwWordCount) / totalWords) * 100 : 0;

    const firstChunk = body.trim().split(/\n\s*\n/)[0] || "";
    const first100 = body.trim().split(/\s+/).slice(0, 100).join(" ");
    const inFirstPara =
      mainKw.trim() &&
      (firstChunk.toLowerCase().includes(mainKw.trim().toLowerCase()) ||
        first100.toLowerCase().includes(mainKw.trim().toLowerCase()));

    const kwInHeading =
      mainKw.trim() && headings.some((h) => h.text.toLowerCase().includes(mainKw.trim().toLowerCase()));
    const h2Count = headings.filter((h) => h.level === 2).length;

    const seenHeadings = new Set();
    let dupHeadings = 0;
    headings.forEach((h) => {
      const k = h.text.trim().toLowerCase();
      if (k && seenHeadings.has(k)) dupHeadings++;
      else if (k) seenHeadings.add(k);
    });

    const sentences = body
      .split(/[.!?]+/)
      .map((s) => s.trim())
      .filter(Boolean);
    const sentenceWordCounts = sentences.map((s) => countWords(s));
    const avgSentence =
      sentenceWordCounts.length > 0
        ? sentenceWordCounts.reduce((a, b) => a + b, 0) / sentenceWordCounts.length
        : 0;
    const longSentences = sentenceWordCounts.filter((c) => c > 28).length;

    const stuffedSentences = mainKw.trim()
      ? sentences.filter((s) => countOccurrences(s, mainKw) >= 2).length
      : 0;

    const paragraphs = body
      .split(/\n\s*\n/)
      .map((p) => p.trim())
      .filter(Boolean);
    const longParagraphs = paragraphs.filter((p) => countWords(p) > 150).length;

    const links = findLinks(body);
    const domainTrim = domain.trim().replace(/^https?:\/\//, "").replace(/^www\./, "");
    const internalLinks = domainTrim
      ? links.filter((l) => l.toLowerCase().includes(domainTrim.toLowerCase())).length
      : null;
    const externalLinks = domainTrim ? links.length - internalLinks : null;

    const titleLen = title.trim().length;
    const metaLen = meta.trim().length;
    const kwInTitle = mainKw.trim() && title.toLowerCase().includes(mainKw.trim().toLowerCase());

    const slug = slugify(title);
    const kwInSlug = mainKw.trim() && slug.includes(slugify(mainKw));

    const items = [
      {
        label: "Klíčové slovo v SEO titulku",
        status: !mainKw.trim() ? "warn" : kwInTitle ? "ok" : "bad",
        detail: !mainKw.trim() ? "Nejdřív zadej hlavní klíčové slovo." : kwInTitle ? "Titulek klíčové slovo obsahuje." : "Titulek klíčové slovo neobsahuje.",
      },
      {
        label: "Délka SEO titulku (50–60 znaků)",
        status: titleLen === 0 ? "warn" : titleLen >= 50 && titleLen <= 60 ? "ok" : "bad",
        detail: `${titleLen} znaků`,
      },
      {
        label: "Délka meta popisu (150–160 znaků)",
        status: metaLen === 0 ? "warn" : metaLen >= 150 && metaLen <= 160 ? "ok" : "bad",
        detail: `${metaLen} znaků`,
      },
      {
        label: "Klíčové slovo v URL (slug)",
        status: !mainKw.trim() || !slug ? "warn" : kwInSlug ? "ok" : "bad",
        detail: !mainKw.trim() || !slug ? "Čeká na klíčové slovo a titulek." : kwInSlug ? "Slug klíčové slovo obsahuje." : "Slug klíčové slovo neobsahuje.",
      },
      {
        label: "Klíčové slovo v prvním odstavci",
        status: !mainKw.trim() ? "warn" : inFirstPara ? "ok" : "bad",
        detail: !mainKw.trim() ? "Čeká na klíčové slovo." : inFirstPara ? "Nalezeno v úvodu." : "V prvních ~100 slovech chybí.",
      },
      {
        label: "Klíčové slovo v nadpisu (H2)",
        status: headings.length === 0 ? "warn" : !mainKw.trim() ? "warn" : kwInHeading ? "ok" : "bad",
        detail: headings.length === 0 ? "Zatím nemáš zadané žádné nadpisy." : kwInHeading ? "Alespoň jeden nadpis ho obsahuje." : "V nadpisech chybí.",
      },
      {
        label: "Struktura nadpisů",
        status: h2Count >= 2 ? "ok" : h2Count === 1 ? "warn" : "bad",
        detail: `${headings.length} nadpisů celkem, ${h2Count}× H2.`,
      },
      {
        label: "Duplicitní nadpisy",
        status: dupHeadings === 0 ? "ok" : "bad",
        detail: dupHeadings === 0 ? "Žádné duplicitní nadpisy." : `${dupHeadings}× se nadpis opakuje.`,
      },
      {
        label: "Hustota klíčového slova (0,5–2,5 %)",
        status: !mainKw.trim() || totalWords === 0 ? "warn" : density >= 0.5 && density <= 2.5 ? "ok" : "bad",
        detail: `${density.toFixed(2)} % (${occ}× v textu)`,
      },
      {
        label: "Nepřirozené opakování",
        status: !mainKw.trim() ? "warn" : stuffedSentences === 0 ? "ok" : "bad",
        detail: stuffedSentences === 0 ? "Klíčové slovo se v jedné větě neopakuje zbytečně." : `${stuffedSentences}× klíčové slovo 2krát a víc v jedné větě.`,
      },
      {
        label: "Délka vět",
        status: longSentences === 0 ? "ok" : longSentences <= 2 ? "warn" : "bad",
        detail: `průměr ${avgSentence.toFixed(0)} slov/větu, ${longSentences} dlouhých vět (>28 slov)`,
      },
      {
        label: "Délka odstavců",
        status: longParagraphs === 0 ? "ok" : longParagraphs === 1 ? "warn" : "bad",
        detail: `${longParagraphs} odstavců přes 150 slov (hůř se čte na mobilu).`,
      },
      {
        label: "Odkazy v textu",
        status: links.length === 0 ? "bad" : "ok",
        detail:
          links.length === 0
            ? "Článek zatím neobsahuje žádný odkaz."
            : domainTrim
            ? `${links.length} odkazů celkem (${internalLinks} interních, ${externalLinks} externích)`
            : `${links.length} odkazů celkem. Zadej doménu webu pro rozlišení interní/externí.`,
      },
    ];

    const score = Math.round((items.filter((i) => i.status === "ok").length / items.length) * 100);

    return { totalWords, density, items, score, occ, slug, titleLen, metaLen };
  }, [mainKw, secKw, title, meta, body, domain, headings]);

  const gaugePos = Math.min((analysis.density / 4) * 100, 100);
  const readingMin = Math.max(1, Math.round(analysis.totalWords / 200));
  const targetNum = parseInt(targetWords, 10);
  const targetProgress = targetNum > 0 ? Math.min((analysis.totalWords / targetNum) * 100, 100) : 0;

  const labelStyle = { color: inkText, fontFamily: "Georgia, 'Iowan Old Style', serif" };
  const inputStyle = { backgroundColor: paper, border: `1px solid ${line}`, color: inkText };
  const monoStyle = { fontFamily: "'IBM Plex Mono', 'Courier New', monospace" };

  function addHeading() {
    if (!newHeadingText.trim()) return;
    setHeadings((h) => [...h, { id: ++headingIdCounter, level: newHeadingLevel, text: newHeadingText.trim() }]);
    setNewHeadingText("");
  }

  function removeHeading(id) {
    setHeadings((h) => h.filter((x) => x.id !== id));
  }

  function saveSnapshot() {
    setHistory((h) => [
      ...h,
      { id: ++historyIdCounter, label: `Verze ${h.length + 1}`, score: analysis.score, words: analysis.totalWords },
    ]);
  }

  function copySlug() {
    try {
      navigator.clipboard.writeText(analysis.slug);
      setSlugCopied(true);
      setTimeout(() => setSlugCopied(false), 1500);
    } catch {
      // clipboard nedostupný
    }
  }

  function buildReport() {
    const lines = [];
    lines.push(`SEO REPORT — ${title || "(bez titulku)"}`);
    lines.push(`Skóre: ${analysis.score}%`);
    lines.push("");
    lines.push(`Hlavní klíčové slovo: ${mainKw || "-"}`);
    lines.push(`Vedlejší klíčová slova: ${secKw || "-"}`);
    lines.push(`SEO titulek (${analysis.titleLen} znaků): ${title || "-"}`);
    lines.push(`Meta popis (${analysis.metaLen} znaků): ${meta || "-"}`);
    lines.push(`URL slug: ${analysis.slug || "-"}`);
    lines.push(`Počet slov: ${analysis.totalWords}`);
    lines.push("");
    lines.push("Checklist:");
    analysis.items.forEach((i) => lines.push(`[${i.status.toUpperCase()}] ${i.label} — ${i.detail}`));
    return lines.join("\n");
  }

  function downloadReport() {
    try {
      const content = buildReport();
      const blob = new Blob([content], { type: "text/plain;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `seo-report-${analysis.slug || "clanek"}.txt`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } catch {
      // stažení se nezdařilo — report zůstává jen v appce
    }
  }

  const slugStatus = !analysis.slug ? "warn" : analysis.slug.length <= 60 ? "ok" : analysis.slug.length <= 75 ? "warn" : "bad";
  const displayDomain = domain.trim() || "vaseweb.cz";

  return (
    <div className="min-h-screen w-full" style={{ backgroundColor: ink }}>
      <div className="max-w-5xl mx-auto px-4 py-6 sm:py-10">
        <div className="flex items-start justify-between mb-6 sm:mb-8 flex-wrap gap-3">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <PenLine size={18} color={brass} />
              <span className="text-xs tracking-widest uppercase" style={{ ...monoStyle, color: brass }}>
                SEO asistent
              </span>
            </div>
            <h1 className="text-2xl sm:text-3xl" style={{ ...labelStyle, color: paper, fontWeight: 600, letterSpacing: "-0.01em" }}>
              Redakční stůl
            </h1>
          </div>
          <div className="text-xs sm:text-sm px-3 py-2 rounded" style={{ ...monoStyle, backgroundColor: "rgba(244,239,226,0.08)", color: paper }}>
            {analysis.totalWords} slov · {readingMin} min čtení · skóre {analysis.score}%
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-4 sm:gap-5">
          {/* levý sloupec */}
          <div className="md:col-span-7 flex flex-col gap-4">
            <div className="rounded-xl p-4 sm:p-5" style={{ backgroundColor: paperSoft, border: `1px solid ${line}` }}>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-xs uppercase tracking-wide block mb-1" style={{ ...monoStyle, color: paperMuted }}>
                    Hlavní klíčové slovo
                  </label>
                  <input value={mainKw} onChange={(e) => setMainKw(e.target.value)} placeholder="např. domácí kompostování" className="w-full rounded px-3 py-2 text-sm outline-none" style={inputStyle} />
                </div>
                <div>
                  <label className="text-xs uppercase tracking-wide block mb-1" style={{ ...monoStyle, color: paperMuted }}>
                    Vedlejší klíčová slova (čárkou)
                  </label>
                  <input value={secKw} onChange={(e) => setSecKw(e.target.value)} placeholder="kompostér, kompost zahrada" className="w-full rounded px-3 py-2 text-sm outline-none" style={inputStyle} />
                </div>
              </div>

              <div className="mt-3">
                <label className="text-xs uppercase tracking-wide block mb-1" style={{ ...monoStyle, color: paperMuted }}>
                  SEO titulek
                </label>
                <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Titulek, který uvidí lidé ve výsledcích vyhledávání" className="w-full rounded px-3 py-2 text-sm outline-none" style={inputStyle} />
              </div>

              <div className="mt-3">
                <label className="text-xs uppercase tracking-wide block mb-1" style={{ ...monoStyle, color: paperMuted }}>
                  Meta popis
                </label>
                <textarea value={meta} onChange={(e) => setMeta(e.target.value)} placeholder="Krátký popisek pod titulkem ve výsledcích vyhledávání" rows={2} className="w-full rounded px-3 py-2 text-sm outline-none resize-none" style={inputStyle} />
              </div>

              <div className="mt-3">
                <label className="text-xs uppercase tracking-wide block mb-1" style={{ ...monoStyle, color: paperMuted }}>
                  Doména webu (nepovinné)
                </label>
                <input value={domain} onChange={(e) => setDomain(e.target.value)} placeholder="mujweb.cz" className="w-full rounded px-3 py-2 text-sm outline-none" style={inputStyle} />
              </div>

              {/* SERP preview */}
              {(title || meta) && (
                <div className="mt-4">
                  <div className="text-xs uppercase tracking-wide mb-2" style={{ ...monoStyle, color: paperMuted }}>
                    Náhled ve vyhledávání
                  </div>
                  <div className="rounded px-4 py-3" style={{ backgroundColor: "#ffffff", border: `1px solid ${line}` }}>
                    <div className="text-sm" style={{ color: serpGreen, fontFamily: "Arial, sans-serif" }}>
                      {displayDomain}
                      {analysis.slug ? ` › ${analysis.slug}` : ""}
                    </div>
                    <div
                      className="text-lg mt-0.5"
                      style={{
                        color: serpBlue,
                        fontFamily: "Arial, sans-serif",
                        overflow: "hidden",
                        textOverflow: "ellipsis",
                        whiteSpace: "nowrap",
                        maxWidth: "560px",
                      }}
                    >
                      {title || "Titulek se zobrazí zde"}
                    </div>
                    <div
                      className="text-sm mt-0.5"
                      style={{
                        color: serpGray,
                        fontFamily: "Arial, sans-serif",
                        display: "-webkit-box",
                        WebkitLineClamp: 2,
                        WebkitBoxOrient: "vertical",
                        overflow: "hidden",
                      }}
                    >
                      {meta || "Meta popis se zobrazí zde."}
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* nadpisy */}
            <div className="rounded-xl p-4 sm:p-5" style={{ backgroundColor: paperSoft, border: `1px solid ${line}` }}>
              <label className="text-xs uppercase tracking-wide block mb-2" style={{ ...monoStyle, color: paperMuted }}>
                Nadpisy článku
              </label>
              {headings.length > 0 && (
                <div className="flex flex-col gap-1.5 mb-3">
                  {headings.map((h) => (
                    <div key={h.id} className="flex items-center gap-2 rounded px-2 py-1.5" style={{ backgroundColor: paper, border: `1px solid ${line}` }}>
                      <span className="text-xs px-1.5 py-0.5 rounded" style={{ ...monoStyle, backgroundColor: brass, color: paper }}>
                        H{h.level}
                      </span>
                      <span className="text-sm flex-1" style={{ color: inkText }}>
                        {h.text}
                      </span>
                      <button onClick={() => removeHeading(h.id)} aria-label="Odebrat nadpis" className="p-1 rounded hover:opacity-70">
                        <X size={14} color={pen} />
                      </button>
                    </div>
                  ))}
                </div>
              )}
              <div className="flex gap-2">
                <select value={newHeadingLevel} onChange={(e) => setNewHeadingLevel(Number(e.target.value))} className="rounded px-2 py-2 text-sm outline-none" style={inputStyle}>
                  <option value={1}>H1</option>
                  <option value={2}>H2</option>
                  <option value={3}>H3</option>
                </select>
                <input
                  value={newHeadingText}
                  onChange={(e) => setNewHeadingText(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && addHeading()}
                  placeholder="Text nadpisu"
                  className="flex-1 rounded px-3 py-2 text-sm outline-none"
                  style={inputStyle}
                />
                <button onClick={addHeading} className="rounded px-3 py-2 text-sm flex items-center gap-1" style={{ backgroundColor: sage, color: paper }}>
                  <Plus size={14} /> Přidat
                </button>
              </div>
            </div>

            <div className="rounded-xl p-4 sm:p-5 flex-1" style={{ backgroundColor: paperSoft, border: `1px solid ${line}` }}>
              <div className="flex items-center justify-between mb-2 flex-wrap gap-2">
                <label className="text-xs uppercase tracking-wide" style={{ ...monoStyle, color: paperMuted }}>
                  Text článku (odkazy piš jako celé URL)
                </label>
                <div className="flex items-center gap-2">
                  <span className="text-xs" style={{ ...monoStyle, color: paperMuted }}>
                    cíl slov:
                  </span>
                  <input
                    value={targetWords}
                    onChange={(e) => setTargetWords(e.target.value.replace(/\D/g, ""))}
                    placeholder="1200"
                    className="w-16 rounded px-2 py-1 text-xs outline-none"
                    style={inputStyle}
                  />
                </div>
              </div>

              {targetNum > 0 && (
                <div className="mb-3">
                  <div className="h-2 rounded-full overflow-hidden" style={{ backgroundColor: paper, border: `1px solid ${line}` }}>
                    <div className="h-full" style={{ width: `${targetProgress}%`, backgroundColor: targetProgress >= 100 ? sage : brass }} />
                  </div>
                  <div className="text-xs mt-1" style={{ ...monoStyle, color: paperMuted }}>
                    {analysis.totalWords} / {targetNum} slov ({Math.round(targetProgress)} %)
                  </div>
                </div>
              )}

              <textarea value={body} onChange={(e) => setBody(e.target.value)} placeholder="Piš sem svůj článek..." rows={14} className="w-full rounded px-3 py-3 text-sm leading-relaxed outline-none resize-y" style={inputStyle} />

              {body && (
                <div className="mt-4">
                  <div className="text-xs uppercase tracking-wide mb-2" style={{ ...monoStyle, color: paperMuted }}>
                    Náhled s vyznačením
                  </div>
                  <div className="rounded px-3 py-3 text-sm leading-relaxed whitespace-pre-wrap" style={{ backgroundColor: paper, border: `1px solid ${line}`, color: inkText }}>
                    {highlightNodes(body, mainKw, secKw)}
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* pravý sloupec */}
          <div className="md:col-span-5">
            <div className="rounded-xl p-4 sm:p-5 md:sticky md:top-6 flex flex-col gap-4" style={{ backgroundColor: paperSoft, border: `1px solid ${line}` }}>
              <div>
                <div className="text-xs uppercase tracking-wide mb-2" style={{ ...monoStyle, color: paperMuted }}>
                  Hustota klíčového slova
                </div>
                <div className="relative h-3 rounded-full overflow-hidden" style={{ border: `1px solid ${line}` }}>
                  <div className="absolute inset-0" style={{ background: `linear-gradient(to right, ${brass} 0%, ${sage} 14%, ${sage} 62%, ${pen} 100%)` }} />
                  <div className="absolute top-0 bottom-0" style={{ left: `calc(${gaugePos}% - 1px)`, width: "2px", backgroundColor: inkText }} />
                </div>
                <div className="flex justify-between text-xs mt-1" style={{ ...monoStyle, color: paperMuted }}>
                  <span>0 %</span>
                  <span>2 %</span>
                  <span>4 %+</span>
                </div>
              </div>

              <div className="flex flex-col gap-2.5">
                {analysis.items.map((item, i) => (
                  <div key={i} className="flex items-start gap-2">
                    <StatusIcon status={item.status} />
                    <div>
                      <div className="text-sm" style={{ color: inkText, fontWeight: 500 }}>
                        {item.label}
                      </div>
                      <div className="text-xs" style={{ ...monoStyle, color: paperMuted }}>
                        {item.detail}
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              {/* slug generátor */}
              <div>
                <div className="text-xs uppercase tracking-wide mb-2" style={{ ...monoStyle, color: paperMuted }}>
                  URL adresa (slug)
                </div>
                <div className="flex items-center gap-2 rounded px-3 py-2" style={{ backgroundColor: paper, border: `1px solid ${line}` }}>
                  <StatusIcon status={slugStatus} />
                  <span className="text-sm flex-1 truncate" style={{ ...monoStyle, color: inkText }}>
                    {analysis.slug || "— zadej titulek —"}
                  </span>
                  {analysis.slug && (
                    <button onClick={copySlug} aria-label="Kopírovat slug" className="p-1 rounded hover:opacity-70">
                      <Copy size={14} color={paperMuted} />
                    </button>
                  )}
                </div>
                <div className="text-xs mt-1" style={{ ...monoStyle, color: paperMuted }}>
                  {slugCopied ? "Zkopírováno." : `${analysis.slug.length} znaků (ideál do 60)`}
                </div>
              </div>

              {/* historie skóre */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <div className="text-xs uppercase tracking-wide" style={{ ...monoStyle, color: paperMuted }}>
                    Historie skóre (jen pro tuto session)
                  </div>
                  <button onClick={saveSnapshot} className="text-xs px-2 py-1 rounded" style={{ backgroundColor: brass, color: paper, ...monoStyle }}>
                    Uložit stav
                  </button>
                </div>
                {history.length === 0 ? (
                  <div className="text-xs" style={{ ...monoStyle, color: paperMuted }}>
                    Zatím žádné uložené verze.
                  </div>
                ) : (
                  <div className="flex flex-col gap-1.5">
                    {history.map((h) => (
                      <div key={h.id} className="flex items-center gap-2">
                        <span className="text-xs w-16 shrink-0" style={{ ...monoStyle, color: paperMuted }}>
                          {h.label}
                        </span>
                        <div className="flex-1 h-2 rounded-full overflow-hidden" style={{ backgroundColor: paper, border: `1px solid ${line}` }}>
                          <div className="h-full" style={{ width: `${h.score}%`, backgroundColor: h.score >= 70 ? sage : h.score >= 40 ? brass : pen }} />
                        </div>
                        <span className="text-xs w-10 text-right shrink-0" style={{ ...monoStyle, color: inkText }}>
                          {h.score}%
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* export */}
              <button onClick={downloadReport} className="rounded px-3 py-2 text-sm flex items-center justify-center gap-2" style={{ backgroundColor: ink, color: paper }}>
                <Download size={14} /> Stáhnout report
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
