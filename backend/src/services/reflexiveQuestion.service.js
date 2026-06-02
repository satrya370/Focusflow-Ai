/**
 * ReflexiveQuestionService — Generate AI-powered reflective questions.
 *
 * Two modes:
 *  1. Legacy: generateQuestions(userId) — behavior-triggered questions (existing)
 *  2. Nightly: generateNightlyReflection(userId) — 9 PM full daily reflection queue
 *
 * Nightly queue:
 *  Q1 (choice): mood → Journal.mood
 *  Q2 (choice): stress → Journal.stress
 *  Q3 (choice): kondisi hari ini → Journal.content
 *  Q4 (paragraph): AI pattern question → Journal.content
 *  Q5 (paragraph): AI struggle question → Journal.content
 *
 * Queue state: pending → active → answered/expired. 15 min timeout between answers.
 */

import crypto from "crypto";
import { GeneratedQuestionRepository } from "../repositories/generatedQuestion.repository.js";
import { QuestionTemplateRepository } from "../repositories/questionTemplate.repository.js";
import { UserBehaviorProfileRepository } from "../repositories/userBehaviorProfile.repository.js";
import { JournalRepository } from "../repositories/journal.repository.js";
import { ReportingService } from "./reporting.service.js";
import { SubtaskPatternService } from "./subtaskPattern.service.js";
import { generateJSON } from "../modules/ai/index.js";
import { buildNightlyReflectionPrompt } from "../modules/ai/prompts/nightlyReflection.js";
import { logger } from "../core/helpers.js";

// ─── Constants ──────────────────────────────────────────────────────────────

const MOOD_CHOICES = [
  { value: "focused", label: "🎯 Fokus" },
  { value: "energetic", label: "⚡ Bersemangat" },
  { value: "calm", label: "🧘 Tenang" },
  { value: "motivated", label: "🔥 Termotivasi" },
  { value: "anxious", label: "😰 Cemas" },
  { value: "frustrated", label: "😤 Frustasi" },
  { value: "tired", label: "😴 Lelah" },
  { value: "overwhelmed", label: "🌊 Kewalahan" },
];

const STRESS_CHOICES = Array.from({ length: 10 }, (_, i) => ({
  value: String(i + 1),
  label: String(i + 1),
}));

const DAY_CONDITION_CHOICES = [
  { value: "productive", label: "🚀 Produktif" },
  { value: "challenging", label: "💪 Menantang" },
  { value: "mixed", label: "🎢 Campuran" },
  { value: "restful", label: "🌿 Santai" },
  { value: "frustrating", label: "😤 Frustasi" },
];

const SESSION_QUESTION_COUNT = 5;
const TIMEOUT_MINUTES = 15;

// ─── Question builders ──────────────────────────────────────────────────────

function buildQuestionRow(sessionId, order, data) {
  return {
    sessionId,
    questionOrder: order,
    questionType: data.type,
    question: data.question,
    options: data.options || null,
    triggerType: "nightly_reflection",
    sentVia: "telegram",
    status: "pending",
    answerTarget: data.target,
  };
}

function buildSessionQuestions(sessionId, patternQuestion, struggleQuestion) {
  return [
    buildQuestionRow(sessionId, 1, {
      type: "choice",
      question: "Bagaimana suasana hati kamu malam ini?",
      options: MOOD_CHOICES,
      target: "journal.mood",
    }),
    buildQuestionRow(sessionId, 2, {
      type: "choice",
      question: "Tingkat stres kamu hari ini? (1-10)",
      options: STRESS_CHOICES,
      target: "journal.stress",
    }),
    buildQuestionRow(sessionId, 3, {
      type: "choice",
      question: "Bagaimana kamu menggambarkan hari ini?",
      options: DAY_CONDITION_CHOICES,
      target: "journal.content",
    }),
    buildQuestionRow(sessionId, 4, {
      type: "paragraph",
      question: patternQuestion,
      options: null,
      target: "journal.content",
    }),
    buildQuestionRow(sessionId, 5, {
      type: "paragraph",
      question: struggleQuestion,
      options: null,
      target: "journal.content",
    }),
  ];
}

// ─── AI generation ──────────────────────────────────────────────────────────

const nightReflectionSchema = {
  type: "object",
  properties: {
    openingInsight: { type: "string" },
    patternQuestion: { type: "string" },
    struggleQuestion: { type: "string" },
  },
  required: ["openingInsight", "patternQuestion", "struggleQuestion"],
  additionalProperties: false,
};

async function generateNightReflection(userId) {
  const today = new Date();
  today.setUTCHours(0, 0, 0, 0);

  const [daily, patterns, bottleneck, burnout, disparity, moodCorr] = await Promise.all([
    ReportingService.getDailyReport(userId, today),
    SubtaskPatternService.getPatterns(userId, 1),
    SubtaskPatternService.getBottlenecks(userId, 1).catch(() => null),
    SubtaskPatternService.getBurnoutSignals(userId, 7).catch(() => null),
    SubtaskPatternService.getDisparity(userId, 7).catch(() => null),
    SubtaskPatternService.getMoodCorrelation(userId, 7).catch(() => null),
  ]);

  const prompt = buildNightlyReflectionPrompt({
    daily,
    patterns,
    bottleneck,
    burnout,
    disparity,
    moodCorr,
  });

  const result = await generateJSON(prompt, nightReflectionSchema, {
    temperature: 0.7,
    max_tokens: 1024,
  });

  if (!result) {
    return {
      openingInsight: "Tidak ada insight hari ini. Semoga hari esok lebih baik!",
      patternQuestion: "Apa hal paling berkesan yang kamu kerjakan hari ini?",
      struggleQuestion: "Apakah ada tugas yang terasa lebih sulit dari biasanya hari ini?",
    };
  }

  return result;
}

// ─── Nightly Reflection ─────────────────────────────────────────────────────

export async function generateNightlyReflection(userId) {
  try {
    const existing = await GeneratedQuestionRepository.findActiveSession(userId);
    if (existing) {
      logger.info(`[Reflexive] User ${userId} already has active session ${existing.sessionId}`);
      return existing;
    }

    const sessionId = crypto.randomUUID();
    const ai = await generateNightReflection(userId);
    const rows = buildSessionQuestions(sessionId, ai.patternQuestion, ai.struggleQuestion);

    const created = [];
    for (const row of rows) {
      const q = await GeneratedQuestionRepository.create(userId, row);
      created.push(q);
    }

    // Activate Q1
    if (created.length > 0) {
      await GeneratedQuestionRepository.setActive(created[0].id);
    }

    logger.info(`[Reflexive] Nightly reflection session ${sessionId} created for ${userId}`);
    return { sessionId, questions: created, openingInsight: ai.openingInsight };
  } catch (err) {
    logger.error(`[Reflexive] Nightly reflection failed for ${userId}: ${err.message}`);
    return null;
  }
}

// ─── Answer handling ────────────────────────────────────────────────────────

/**
 * Process a user's answer to a question. Advances queue, handles journal persistence.
 * @returns {{ answered: Object, next: Object|null, sessionComplete: boolean, journalCreated: boolean }}
 */
export async function processAnswer(questionId, answer) {
  const q = await GeneratedQuestionRepository.findById(questionId);
  if (!q || q.status === "answered" || q.status === "expired") {
    return { answered: null, next: null, sessionComplete: false, journalCreated: false, error: "question_not_found" };
  }

  const updated = await GeneratedQuestionRepository.updateAnswer(questionId, answer);

  if (!q.sessionId) {
    return { answered: updated, next: null, sessionComplete: true, journalCreated: false };
  }

  // Find next pending in session
  const next = await GeneratedQuestionRepository.activateNextInSession(q.sessionId);

  let sessionComplete = false;
  let journalCreated = false;

  if (next) {
    await GeneratedQuestionRepository.setActive(next.id);
  } else {
    // All questions answered → finalize
    sessionComplete = true;
    journalCreated = await finalizeSession(q.userId, q.sessionId);
  }

  return { answered: updated, next, sessionComplete, journalCreated };
}

/**
 * Collect all answers in a session and create a Journal entry.
 * Q1→mood, Q2→stress, Q3-Q5→content.
 */
async function finalizeSession(userId, sessionId) {
  try {
    const all = await GeneratedQuestionRepository.findBySessionId(sessionId);

    let mood = null;
    let stress = null;
    const contentParts = [];

    for (const q of all) {
      if (!q.answer) continue;
      switch (q.answerTarget) {
        case "journal.mood":
          mood = q.answer;
          break;
        case "journal.stress":
          stress = parseInt(q.answer, 10) || null;
          break;
        case "journal.content":
          contentParts.push(q.answer);
          break;
      }
    }

    if (contentParts.length === 0) contentParts.push("Refleksi malam via Telegram.");

    await JournalRepository.create(userId, {
      content: contentParts.join("\n\n"),
      mood,
      stress,
    });

    logger.info(`[Reflexive] Journal created for session ${sessionId}`);
    return true;
  } catch (err) {
    logger.error(`[Reflexive] Finalize session ${sessionId} failed: ${err.message}`);
    return false;
  }
}

// ─── Timeout cleanup ────────────────────────────────────────────────────────

export async function expireTimedOutSessions() {
  try {
    const timedOut = await GeneratedQuestionRepository.findTimedOutSessions();
    for (const { sessionId } of timedOut) {
      // Finalize whatever answers exist
      const all = await GeneratedQuestionRepository.findBySessionId(sessionId);
      const userId = all[0]?.userId;
      if (userId) {
        await finalizeSession(userId, sessionId);
      }
      await GeneratedQuestionRepository.expireSession(sessionId);
      logger.info(`[Reflexive] Timed out session ${sessionId}`);
    }
    return timedOut.length;
  } catch (err) {
    logger.error(`[Reflexive] Timeout cleanup failed: ${err.message}`);
    return 0;
  }
}

// ─── Legacy: Generate behavior-triggered questions (kept for backward compat) ─

const questionOutputSchema = {
  type: "object",
  properties: { question: { type: "string" } },
  required: ["question"],
  additionalProperties: false,
};

const buildReflexivePrompt = (profile, template, context) => {
  const { triggerType, basePrompt } = template;
  const data = context || {};
  let prompt = basePrompt;

  if (triggerType === "bad_task") {
    const badTask = profile.recentBadTasks?.[0] || {};
    prompt = basePrompt.replace("{taskTitle}", badTask.title || "tugas itu").replace("{rating}", String(badTask.rating || 0)).replace("{note}", badTask.note || "tanpa catatan");
  } else if (triggerType === "overfocus") {
    prompt = basePrompt.replace("{taskTitle}", data.taskTitle || "tugas itu").replace("{actualMinutes}", String(data.actualMinutes || 0)).replace("{plannedMinutes}", String(data.plannedMinutes || 0));
  } else if (triggerType === "journal_blocker") {
    const blocker = profile.recentBlockers?.[0] || {};
    prompt = basePrompt.replace("{blockerType}", blocker.type || "distraction").replace("{description}", blocker.description || "sesuatu");
  } else if (triggerType === "missed_habit") {
    prompt = basePrompt.replace("{habitName}", data.habitName || "kebiasaan itu");
  } else if (triggerType === "low_completion_day") {
    const rate = Math.round((profile.avgCompletionRate || 0) * 100);
    prompt = basePrompt.replace("{completed}", String(Math.round(rate * 10 / 100))).replace("{total}", "10").replace("{rate}", String(rate));
  } else if (triggerType === "improving_trend") {
    const curr = Math.round((profile.avgCompletionRate || 0) * 100);
    prompt = basePrompt.replace("{prevRate}", String(Math.max(0, curr - 10))).replace("{currRate}", String(curr));
  } else if (triggerType === "declining_trend") {
    const curr = Math.round((profile.avgCompletionRate || 0) * 100);
    prompt = basePrompt.replace("{prevRate}", String(Math.min(100, curr + 10))).replace("{currRate}", String(curr));
  }

  return `Kamu adalah asisten produktivitas yang hangat. Tanyakan SATU pertanyaan reflektif. Jangan mendiagnosis. Maksimal 2 kalimat. Ramah dan suportif.\n\nKonteks: ${prompt}\n\nBuat SATU pertanyaan saja. Return JSON: {"question": "..."}`;
};

export async function generateQuestions(userId) {
  const profile = await UserBehaviorProfileRepository.findByUserId(userId);
  if (!profile) {
    logger.info(`[Reflexive] No behavior profile for ${userId}, skipping`);
    return [];
  }

  const triggers = [];
  if (profile.recentBadTasks?.length > 0) triggers.push("bad_task");
  if (profile.recentOverfocus >= 2) triggers.push("overfocus");
  if (profile.recentBlockers?.length > 0) triggers.push("journal_blocker");
  if (profile.recentMissedHabits > 0) triggers.push("missed_habit");
  if (profile.avgCompletionRate < 0.5) triggers.push("low_completion_day");
  if (profile.recentBlockers?.[0]?.count >= 3) triggers.push("high_distraction_day");

  if (triggers.length === 0) return [];

  const questions = [];
  for (const trigger of triggers.slice(0, 2)) {
    try {
      const templates = await QuestionTemplateRepository.findByTrigger(trigger);
      if (!templates || templates.length === 0) continue;

      const template = templates[0];
      const context = trigger === "overfocus"
        ? { actualMinutes: 60, plannedMinutes: 25, taskTitle: "tugas" }
        : {};

      const prompt = buildReflexivePrompt(profile, template, context);
      const result = await generateJSON(prompt, questionOutputSchema, { temperature: 0.6, max_tokens: 512 });

      if (!result?.question) continue;

      const generated = await GeneratedQuestionRepository.create(userId, {
        question: result.question,
        triggerType: trigger,
        behaviorContext: {
          profile: {
            avgCompletionRate: profile.avgCompletionRate,
            overfocusTendency: profile.overfocusTendency,
          },
          template: template.trigger,
        },
        sentVia: "in_app",
      });

      questions.push(generated);
    } catch (err) {
      logger.error(`[Reflexive] Failed to generate ${trigger} question: ${err.message}`);
    }
  }

  return questions;
}

export async function getPendingQuestions(userId) {
  return GeneratedQuestionRepository.findPending(userId, 10, 0);
}

export const ReflexiveQuestionService = {
  generateQuestions,
  generateNightlyReflection,
  processAnswer,
  expireTimedOutSessions,
  getPendingQuestions,
};
