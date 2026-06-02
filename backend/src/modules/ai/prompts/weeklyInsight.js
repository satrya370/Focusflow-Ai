/**
 * Build a weekly report prompt with RAG context (7 daily reflections + last week).
 * Output: trackingLog (list-style) + summary (AI narrative, present-first, Indonesian).
 *
 * @param {Object} ctx
 * @param {Object} ctx.agg - aggregated weekly numbers
 * @param {string[]} ctx.dailyReflections - array of 7 daily aiReflection strings
 * @param {Object|null} ctx.lastWeek - previous week aiHighlights
 * @param {Object} ctx.detectors - aggregated detector results
 * @returns {string} prompt
 */
export function buildWeeklyReportPrompt(ctx) {
  const { agg, dailyReflections, lastWeek, detectors } = ctx;

  const parts = [`Kamu adalah pelatih produktivitas yang hangat dan suportif. Buat laporan MINGGUAN dalam Bahasa Indonesia.
Fokus pada perkembangan minggu INI — minggu lalu hanya disebut jika ada tren yang relevan.
Gunakan bahasa manusia yang natural.`];

  // ── DATA MINGGU INI ──────────────────────────────────────────────────
  parts.push(`
DATA MINGGU INI:
- Task dibuat: ${agg.tasksCreated || 0}
- Task selesai: ${agg.tasksCompleted || 0}
- Completion rate: ${Math.round((agg.completionRate || 0) * 100)}%
- Sesi fokus: ${agg.sessionsDone || 0}
- Total waktu fokus: ${agg.totalFocusMin || 0} menit
- Overfocus: ${agg.overfocusCount || 0} kali
- Journal ditulis: ${agg.journalsWritten || 0} dari 7 hari
- Blocker tercatat: ${agg.blockerCount || 0}
- Habit completion: ${Math.round((agg.habitCompletionRate || 0) * 100)}%
- Mood dominan: ${agg.dominantMood || "tidak jelas"}
- Bad task (rating <= 2): ${agg.badTaskCount || 0}
${agg.topBlockers?.length ? `- Blocker paling sering: ${agg.topBlockers.map(b => `${b.type}(${b.count}x)`).join(", ")}` : ""}
${agg.bestWindow ? `- Jam paling produktif: ${agg.bestWindow}` : ""}
${agg.worstWindow ? `- Jam paling sulit: ${agg.worstWindow}` : ""}`);

  // ── REFLEKSI HARIAN ─────────────────────────────────────────────────
  if (dailyReflections && dailyReflections.length > 0) {
    parts.push(`
CERMINAN HARIAN MINGGU INI:
${dailyReflections.map((r, i) => `  Hari ${i + 1}: ${r || "tidak ada catatan"}`).join("\n")}`);
  }

  // ── DETEKTOR ────────────────────────────────────────────────────────
  parts.push(`
SINYAL POLA MINGGU INI:`);
  if (detectors.bottleneck?.detected) {
    parts.push(`- Bottleneck: ${detectors.bottleneck.summary || "terdeteksi"}`);
  }
  if (detectors.burnout?.detected) {
    parts.push(`- Sinyal burnout: ${detectors.burnout.level || ""}, score ${detectors.burnout.score || 0}/100`);
  }
  if (detectors.energy?.peakHours?.length) {
    parts.push(`- Jam puncak: ${detectors.energy.peakHours.map(h => `${h}:00`).join(", ")}`);
  }
  if (detectors.avoidance) {
    parts.push(`- Pola menghindar: ${JSON.stringify(detectors.avoidance).slice(0, 150)}`);
  }

  // ── RAG: MINGGU LALU ────────────────────────────────────────────────
  if (lastWeek) {
    parts.push(`
KONTEKS MINGGU LALU (hanya jika relevan):
${typeof lastWeek === "string" ? lastWeek : JSON.stringify(lastWeek).slice(0, 300)}`);
  }

  // ── COMPARISON ──────────────────────────────────────────────────────
  if (agg.vsPreviousWeek) {
    const v = agg.vsPreviousWeek;
    parts.push(`
PERBANDINGAN DENGAN MINGGU LALU:
- Task selesai: ${v.tasksCompletedDelta > 0 ? "+" : ""}${v.tasksCompletedDelta || 0}
- Fokus menit: ${v.focusMinDelta > 0 ? "+" : ""}${v.focusMinDelta || 0}
- Completion rate: ${v.completionRateDelta > 0 ? "+" : ""}${Math.round((v.completionRateDelta || 0) * 100)}%`);
  }

  // ── OUTPUT ──────────────────────────────────────────────────────────
  parts.push(`
Buat laporan mingguan. Return JSON saja:
{
  "trackingLog": [
    "string (1 observasi per item, bahasa manusia, list-style, maks 8 item, contoh: 'Senin dan Selasa jadi hari paling produktif dengan 4 sesi fokus')"
  ],
  "weekSummary": "string (2-4 kalimat, narasi hangat, fokus minggu ini, sebut koneksi ke minggu lalu hanya jika ada tren jelas)",
  "mainInsight": "string (satu insight paling penting minggu ini, 1-2 kalimat)",
  "habitInsights": [
    { "habitName": "string", "insight": "string" }
  ],
  "progressAreas": ["string (1-3 hal yang berjalan baik)"],
  "watchAreas": ["string (1-3 hal yang perlu diperhatikan, bahasa lembut)"],
  "nextWeekSuggestion": "string (1 prioritas konkret untuk minggu depan, maks 20 kata)"
}

Aturan:
- JANGAN gunakan istilah klinis
- trackingLog: observasi konkret, bukan opini
- summary: 80% fokus minggu ini, hangat, spesifik
- watchAreas: observasi lembut, bukan kritik
- Return HANYA JSON`);

  return parts.join("\n");
}

export const weeklyReportOutputSchema = {
  type: "object",
  properties: {
    trackingLog: { type: "array", items: { type: "string" } },
    weekSummary: { type: "string" },
    mainInsight: { type: "string" },
    habitInsights: {
      type: "array",
      items: {
        type: "object",
        properties: { habitName: { type: "string" }, insight: { type: "string" } },
        required: ["habitName", "insight"],
      },
    },
    progressAreas: { type: "array", items: { type: "string" } },
    watchAreas: { type: "array", items: { type: "string" } },
    nextWeekSuggestion: { type: "string" },
  },
  required: ["weekSummary", "mainInsight", "habitInsights", "progressAreas", "watchAreas", "nextWeekSuggestion"],
  additionalProperties: false,
};
