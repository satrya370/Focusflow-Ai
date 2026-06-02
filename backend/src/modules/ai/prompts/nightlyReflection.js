/**
 * Build a nightly reflection prompt with all pattern context.
 *
 * @param {Object} ctx
 * @param {Object} ctx.daily — daily summary stats
 * @param {Object} ctx.patterns — from SubtaskPatternService.getPatterns()
 * @param {Object|null} ctx.bottleneck — bottleneck detection result
 * @param {Object|null} ctx.burnout — burnout detection result
 * @param {Object|null} ctx.disparity — disparity detection result
 * @param {Object|null} ctx.moodCorr — mood-performance correlation
 * @returns {string} prompt
 */
export function buildNightlyReflectionPrompt(ctx) {
  const { daily, patterns, bottleneck, burnout, disparity, moodCorr } = ctx;

  const patternBlocks = [];

  if (bottleneck?.detected && bottleneck.worstBottleneck) {
    const b = bottleneck.worstBottleneck;
    patternBlocks.push(
      `- Pola bottleneck: subtask "${b.taskTitleSample}" di posisi ${b.position} membuat subtask berikutnya "${b.nextTaskSample}" sering bermasalah (${Math.round(b.problemRate * 100)}% dari kejadian).`
    );
  }

  if (burnout?.detected && burnout.signals) {
    const sigs = [];
    if (burnout.signals.decliningCompletion?.detected) sigs.push("penurunan completion rate");
    if (burnout.signals.escalatingDelay?.detected) sigs.push("peningkatan delay pengerjaan");
    if (burnout.signals.increasingFailures?.detected) sigs.push("meningkatnya task gagal");
    if (burnout.signals.breakDisciplineDecline?.detected) sigs.push("penurunan disiplin istirahat");
    if (sigs.length > 0) {
      patternBlocks.push(`- Sinyal kelelahan: ${sigs.join(", ")}. Level: ${burnout.level}.`);
    }
  }

  if (disparity?.detected) {
    patternBlocks.push(
      `- Disparitas performa: subtask pendek completion rate ${Math.round(disparity.shortStats.completionRate * 100)}%, subtask panjang ${Math.round(disparity.longStats.completionRate * 100)}%. Severity: ${disparity.severity}.`
    );
  }

  if (moodCorr?.correlationDetected) {
    const bestMood = moodCorr.moodCorrelations?.[0];
    if (bestMood) {
      patternBlocks.push(
        `- Korelasi mood: saat mood "${bestMood.mood}", completion rate cenderung lebih tinggi (${Math.round(bestMood.avgCompletionRate * 100)}% vs rata-rata).`
      );
    }
  }

  if (patterns?.avoidance?.hasAvoidance) {
    const avoided = patterns.avoidance.cluster?.clusterLabels || [];
    if (avoided.length > 0) {
      patternBlocks.push(`- Tipe tugas yang sering dihindari: ${avoided.join(", ")}.`);
    }
  }

  const energy = patterns?.energy;
  if (energy?.peakHours?.length) {
    patternBlocks.push(
      `- Jam fokus terbaik hari ini: ${energy.peakHours.map((h) => `${h}:00`).join(", ")}.`
    );
  }

  const patternText = patternBlocks.length > 0 ? patternBlocks.join("\n") : "Tidak ada pola signifikan terdeteksi hari ini.";

  const worstGroup = patterns?.groupedPatterns
    ? Object.entries(patterns.groupedPatterns)
        .sort((a, b) => a[1].avgDelay - b[1].avgDelay)
        .slice(-3)
        .map(([k, s]) => `"${k}" (delay ${s.avgDelay} menit, rating ${s.avgRating})`)
        .join(", ")
    : "tidak tersedia";

  return `Kamu adalah asisten reflektif yang hangat dan suportif. Gunakan Bahasa Indonesia yang natural dan santai, seperti teman ngobrol. JANGAN gunakan bahasa klinis atau diagnosis.

DATA HARI INI:
- Task selesai: ${daily.tasksCompleted || 0}, gagal: ${daily.tasksFailed || 0}, fokus: ${daily.totalFocusMin || 0} menit
- Sesi fokus: ${daily.sessionsDone || 0}, blocker tercatat: ${daily.blockerCount || 0}
- Mood journal: ${daily.journalMood || "tidak ada"}
- Completion rate: ${Math.round((daily.completionRate || 0) * 100)}%

POLA YANG TERDETEKSI:
${patternText}

PERFORMA TERENDAH:
${worstGroup}

Buat SATU insight singkat (2 kalimat) tentang pola hari ini, dan DUA pertanyaan reflektif:

1. Pertanyaan tentang POLA: tanyakan sesuatu yang membuat user merenungkan pola yang terdeteksi. Gunakan bahasa santai. Contoh: "Hari ini research task kamu sering bikin step berikutnya tertunda. Menurut kamu, apa yang bikin 'Research' jadi agak berat buat dilanjutin?"

2. Pertanyaan tentang TASK TERSUSAH: tanyakan tentang task yang paling lama atau paling banyak delay-nya. Tunjukkan data spesifik. Contoh: "Kamu habiskan 90 menit di 'Design UI' — sesi terpanjang hari ini. Itu ngebantu atau malah bikin capek?"

Return JSON SAJA, tanpa markdown:
{
  "openingInsight": "string (2 kalimat insight Bahasa Indonesia tentang pola hari ini)",
  "patternQuestion": "string (1 pertanyaan reflektif tentang pola, Bahasa Indonesia santai)",
  "struggleQuestion": "string (1 pertanyaan tentang task tersulit hari ini, Bahasa Indonesia, dengan data spesifik)"
}`;
}
