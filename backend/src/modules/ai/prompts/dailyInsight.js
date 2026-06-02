/**
 * Build a daily report prompt with RAG context (yesterday's insight) + detector data.
 * Output: trackingLog (list-style) + summary (AI narrative, present-first, Indonesian).
 *
 * @param {Object} ctx
 * @param {Object} ctx.raw - aggregate numbers
 * @param {Object} ctx.detectors - all 6 detector outputs
 * @param {string|null} ctx.yesterdayInsight - yesterday's aiReflection (RAG context)
 * @returns {string} prompt
 */
export function buildDailyReportPrompt(ctx) {
  const { raw, detectors, yesterdayInsight } = ctx;

  const parts = [`Kamu adalah pelatih produktivitas yang hangat dan suportif. Buat laporan harian dalam Bahasa Indonesia.
Fokus utama pada hari INI — kemarin hanya disebut jika benar-benar relevan sebagai koneksi ringan.
Gunakan bahasa manusia yang natural, bukan bahasa komputer atau syntax.`];

  // ── DATA HARI INI ──────────────────────────────────────────────────────
  parts.push(`
DATA HARI INI:
- Task dibuat: ${raw.tasksCreated || 0}
- Task selesai: ${raw.tasksCompleted || 0}
- Task gagal/skip: ${raw.tasksFailed || 0}
- Subtotal selesai: ${raw.subtasksDone || 0} dari ${raw.subtasksCreated || 0}
- Sesi fokus selesai: ${raw.sessionsDone || 0}
- Total waktu fokus: ${raw.totalFocusMin || 0} menit
- Overfocus terdeteksi: ${raw.overfocusCount || 0} kali
- Blocker tercatat: ${raw.blockerCount || 0}
- Journal ditulis: ${raw.journalWritten ? "Ya" : "Tidak"}
- Mood journal: ${raw.journalMood || "tidak dicatat"}
- Stres (1-10): ${raw.journalStress ?? "tidak dicatat"}
- Rating task rata-rata: ${raw.avgTaskRating != null ? raw.avgTaskRating : "tidak ada"}
- Completion rate: ${Math.round((raw.completionRate || 0) * 100)}%`);

  // ── DETEKTOR ──────────────────────────────────────────────────────────
  parts.push(`
SINYAL POLA HARI INI:`);

  if (detectors.bottleneck?.detected) {
    parts.push(`- Bottleneck terdeteksi: ${detectors.bottleneck.summary || ""}`);
  }
  if (detectors.burnout?.detected) {
    parts.push(`- Sinyal burnout: level ${detectors.burnout.level || "unknown"}, score ${detectors.burnout.score || 0}/100`);
  }
  if (detectors.disparity?.detected) {
    parts.push(`- Disparitas estimasi: ${detectors.disparity.narrative || ""}`);
  }
  if (detectors.avoidance?.[0]?.hasAvoidance) {
    const a = detectors.avoidance[0];
    if (a.cluster?.detected) {
      parts.push(`- Pola menghindar terdeteksi di cluster: ${a.cluster.clusterLabels?.join(", ") || ""}`);
    }
  }
  if (detectors.energy?.peakHours?.length) {
    parts.push(`- Jam puncak energi: ${detectors.energy.peakHours.map(h => `${h}:00`).join(", ")}`);
    if (detectors.energy.routineHours?.length) {
      parts.push(`- Jam rutinitas (bukan peak): ${detectors.energy.routineHours.map(h => `${h}:00`).join(", ")}`);
    }
  }
  if (detectors.moodCorrelation) {
    parts.push(`- Korelasi mood: ${JSON.stringify(detectors.moodCorrelation).slice(0, 200)}`);
  }

  // ── RAG CONTEXT: KEMARIN ──────────────────────────────────────────────
  if (yesterdayInsight) {
    parts.push(`
KONTEKS KEMARIN (hanya jika relevan):
Kemarin: ${yesterdayInsight}`);
  }

  // ── OUTPUT ────────────────────────────────────────────────────────────
  parts.push(`
Buat laporan harian. Return JSON saja:
{
  "trackingLog": [
    "string (1 observasi faktual per item, list-style, bahasa manusia, contoh: '3 task diselesaikan sebelum jam 10 pagi — sebagian besar di cluster desain')",
    "string (maks 6 item, tidak perlu dipaksakan)"
  ],
  "summary": "string (2-4 kalimat, narasi hangat, fokus hari ini, connect ke kemarin hanya jika ada benang merah yang natural)",
  "wins": ["string (1-2 hal positif hari ini, boleh kosong kalau memang tidak ada)"],
  "patterns": [
    { "observation": "string (pola yang teramati)", "suggestion": "string (saran kecil yang achievable)" }
  ],
  "tomorrowSuggestion": "string (1 aksi konkret untuk besok, maks 20 kata, spesifik)"
}

Aturan:
- JANGAN gunakan istilah klinis (ADHD, depresi, anxiety, gangguan, diagnosis, gejala, terapi)
- JANGAN gunakan markdown, syntax komputer, atau bullet point teknis di dalam string
- trackingLog: daftar observasi konkret, bukan opini, bahasa manusia natural
- summary: hangat, spesifik, non-judgmental, 80% fokus hari ini
- patterns.suggestion: aksi kecil yang bisa dilakukan besok
- Return HANYA JSON, tidak ada teks lain`);

  return parts.join("\n");
}

export const dailyReportOutputSchema = {
  type: "object",
  properties: {
    trackingLog: { type: "array", items: { type: "string" } },
    summary: { type: "string" },
    wins: { type: "array", items: { type: "string" } },
    patterns: {
      type: "array",
      items: {
        type: "object",
        properties: {
          observation: { type: "string" },
          suggestion: { type: "string" },
        },
        required: ["observation", "suggestion"],
      },
    },
    tomorrowSuggestion: { type: "string" },
  },
  required: ["summary", "wins", "patterns", "tomorrowSuggestion"],
  additionalProperties: false,
};
