/**
 * Build a monthly report prompt with RAG context (4 weekly highlights + last month).
 * Output: trackingLog (list-style) + summary (AI narrative, present-first, Indonesian).
 *
 * @param {Object} ctx
 * @param {Object} ctx.agg - aggregated monthly numbers
 * @param {Array} ctx.weeklyHighlights - array of weekly aiHighlights
 * @param {Object|null} ctx.lastMonth - previous month aiHighlights
 * @returns {string} prompt
 */
export function buildMonthlyReportPrompt(ctx) {
  const { agg, weeklyHighlights, lastMonth } = ctx;

  const parts = [`Kamu adalah pelatih produktivitas yang hangat dan suportif. Buat laporan BULANAN dalam Bahasa Indonesia.
Fokus pada perkembangan bulan INI — bulan lalu hanya disebut jika ada tren jangka panjang yang relevan.
Gunakan bahasa manusia yang natural, hindari istilah klinis.`];

  // ── DATA BULAN INI ──────────────────────────────────────────────────
  parts.push(`
DATA BULAN INI:
- Task dibuat: ${agg.tasksCreated || 0}
- Task selesai: ${agg.tasksCompleted || 0}
- Completion rate: ${Math.round((agg.completionRate || 0) * 100)}%
- Sesi fokus: ${agg.sessionsDone || 0}
- Total waktu fokus: ${Math.round((agg.totalFocusMin || 0) / 60)} jam
- Overfocus: ${agg.overfocusCount || 0} kali
- Journal ditulis: ${agg.journalsWritten || 0}
- Blocker tercatat: ${agg.blockerCount || 0}
- Mood dominan: ${agg.dominantMood || "tidak jelas"}
- Bad task (rating <= 2): ${agg.badTaskCount || 0}
${agg.completionTrend?.length ? `- Tren completion: ${agg.completionTrend.map(d => `M${d.week}:${Math.round(d.rate * 100)}%`).join(", ")}` : ""}`);

  // ── HIGHLIGHT MINGGUAN ──────────────────────────────────────────────
  if (weeklyHighlights && weeklyHighlights.length > 0) {
    parts.push(`
RINGKASAN PER MINGGU:
${weeklyHighlights.map((w, i) => `  Minggu ${i + 1}: ${typeof w === "string" ? w : w?.weekSummary || JSON.stringify(w).slice(0, 200)}`).join("\n")}`);
  }

  // ── RAG: BULAN LALU ────────────────────────────────────────────────
  if (lastMonth) {
    parts.push(`
KONTEKS BULAN LALU (hanya jika relevan):
${typeof lastMonth === "string" ? lastMonth : JSON.stringify(lastMonth).slice(0, 300)}`);
  }

  // ── PERBANDINGAN ────────────────────────────────────────────────────
  if (agg.vsPreviousMonth) {
    const v = agg.vsPreviousMonth;
    parts.push(`
PERBANDINGAN DENGAN BULAN LALU:
- Task selesai: ${v.tasksCompletedDelta > 0 ? "+" : ""}${v.tasksCompletedDelta || 0}
- Fokus menit: ${v.focusMinDelta > 0 ? "+" : ""}${v.focusMinDelta || 0}
- Completion rate: ${v.completionRateDelta > 0 ? "+" : ""}${Math.round((v.completionRateDelta || 0) * 100)}%`);
  }

  // ── OUTPUT ──────────────────────────────────────────────────────────
  parts.push(`
Buat laporan bulanan. Return JSON saja:
{
  "trackingLog": [
    "string (1 observasi faktual per item, bahasa manusia, list-style, maks 10 item, contoh: 'Minggu pertama jadi yang paling produktif dengan 14 task selesai')"
  ],
  "monthSummary": "string (3-5 kalimat, narasi hangat, gambaran besar bulan ini, connect ke bulan lalu hanya jika ada tren)",
  "mainInsight": "string (satu insight paling penting bulan ini, 2-3 kalimat)",
  "progressAreas": ["string (2-3 area yang berkembang baik)"],
  "watchAreas": ["string (2-3 hal yang perlu diperhatikan, bahasa lembut)"],
  "nextMonthSuggestion": "string (1 prioritas konkret untuk bulan depan, maks 30 kata)"
}

Aturan:
- JANGAN gunakan istilah klinis
- trackingLog: observasi konkret, bukan opini
- monthSummary: tinjauan luas, hangat, spesifik
- watchAreas: observasi lembut, bukan kritik
- Return HANYA JSON`);

  return parts.join("\n");
}

export const monthlyReportOutputSchema = {
  type: "object",
  properties: {
    trackingLog: { type: "array", items: { type: "string" } },
    monthSummary: { type: "string" },
    mainInsight: { type: "string" },
    progressAreas: { type: "array", items: { type: "string" } },
    watchAreas: { type: "array", items: { type: "string" } },
    nextMonthSuggestion: { type: "string" },
  },
  required: ["monthSummary", "mainInsight", "progressAreas", "watchAreas", "nextMonthSuggestion"],
  additionalProperties: false,
};
