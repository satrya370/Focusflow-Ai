/**
 * Reflection Frameworks — Psychological lenses for journal analysis.
 *
 * Each framework has:
 *  - name: short identifier
 *  - triggers: keywords/phrases that activate this lens (checked against journal content)
 *  - lens: 2-4 sentences of evidence-based reflection guidance
 *
 * These are static, pre-written lenses — NOT AI-generated. They give the AI a
 * structured way to interpret user journals without clinical diagnosis language.
 *
 * All language follows safety rules: no diagnostic terms, focus on patterns and
 * gentle observations.
 */

export const FRAMEWORKS = [
  {
    name: "task_friction",
    triggers: ["stuck", "susah", "ga bisa", "buntu", "mentok", "macet", "gak jalan", "no progress", "stagnan"],
    lens: `Task friction often comes from three sources: (1) task ambiguity — the task is too large or the first step is unclear; (2) perfectionism block — standards are set too high before starting; (3) decision fatigue — too many approach options cause paralysis. The most effective intervention is usually defining a single clear micro-step (2-5 minutes) that can be done immediately.`,
  },
  {
    name: "avoidance_pattern",
    triggers: ["nunda", "besok aja", "males", "gak mood", "malas", "skip", "lewat", "tunda", "nanti aja"],
    lens: `Avoidance typically has roots in: (1) fear of failure — "what if I can't do it well?"; (2) task aversion — the task itself feels unpleasant or boring; (3) overwhelm paralysis — too many things need to be done at once. The gentle counter-pattern is to commit to just 5 minutes of the avoided task with no expectation of completion. Often, starting is the only barrier.`,
  },
  {
    name: "progress_blindness",
    triggers: ["gak ada progress", "jalan di tempat", "ga maju", "gak kemana-mana", "sia-sia", "percuma", "buang waktu"],
    lens: `Progress blindness occurs when the user focuses on output (finished results) rather than input (focus time invested). Common pattern: 2 hours of deep focus feels like "no progress" because no visible artifact was produced. Help the user reframe: focus sessions ARE progress, even when the output isn't visible yet. Track focus minutes as a metric.`,
  },
  {
    name: "energy_mismatch",
    triggers: ["capek", "lelah", "ngantuk", "gak fokus", "gak konsen", "konsentrasi buyar", "pusing", "mumet"],
    lens: `Energy mismatch happens when task complexity doesn't match energy level at that time of day. A demanding task at a low-energy hour will feel harder than it actually is. The fix is not more willpower — it's realigning tasks to match energy windows. Light tasks at low-energy hours, demanding tasks at peak hours.`,
  },
  {
    name: "overfocus_crash",
    triggers: ["lama banget", "gak berhenti", "kebablasan", "lupa waktu", "keasikan", "over", "terlalu lama"],
    lens: `Overfocus (hyperfocus) sessions often lead to a crash 1-2 hours afterward. The pattern: 90+ minutes of intense focus → cognitive depletion → next task fails. This is not a motivation problem — it's physiological. The gentle solution is to practice deliberate disengagement: set a timer and stop even when you feel you could continue. The energy saved prevents the next-task crash.`,
  },
  {
    name: "deadline_anxiety",
    triggers: ["deadline", "harus selesai", "kepepet", "mepet", "buru-buru", "terburu", "kejar tayang"],
    lens: `Deadline pressure has two effects: (1) positive stress — it can temporarily increase focus and output; (2) tunnel vision — quality drops and other tasks are completely ignored. After a deadline sprint, there is often a productivity dip as the mind recovers. A sustainable pattern is to create artificial "soft deadlines" 1-2 days before the real one.`,
  },
  {
    name: "comparison_trap",
    triggers: ["temen", "orang lain", "lebih cepet", "lebih jago", "kenapa dia", "kalah", "tertinggal"],
    lens: `Comparison thinking often amplifies task friction by adding social pressure. The user compares their internal experience (confusion, slow progress) with others' external presentation (clean output, fast completion). Remind the user gently: every person's workflow is different. What looks fast from the outside often has invisible struggles. Focus on personal trend, not relative position.`,
  },
  {
    name: "recovery_deficit",
    triggers: ["ga sempet istirahat", "nonstop", "terus-terusan", "gak ada jeda", "full day", "seharian", "burnout"],
    lens: `Recovery deficit builds cumulatively: skipped breaks, back-to-back sessions, no buffer between tasks. It shows up as gradually declining session quality — not a sudden crash. The remedy is not a day off (though that helps) but deliberate micro-recovery: 2-minute reset between every session, even if it feels unnecessary. Consistent short breaks prevent cumulative drain better than occasional long rests.`,
  },
];

/**
 * Detect which frameworks are active based on trigger words in journal content.
 * Returns the matched framework objects (may be empty).
 *
 * @param {string} content — journal text
 * @returns {Array<{ name: string, lens: string }>}
 */
export function detectActiveLenses(content) {
  if (!content || typeof content !== "string") return [];

  const lower = content.toLowerCase();
  return FRAMEWORKS
    .filter((f) => f.triggers.some((t) => lower.includes(t)))
    .map(({ name, lens }) => ({ name, lens }));
}
