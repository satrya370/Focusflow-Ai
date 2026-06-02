import { InsightSynthesisService } from "../../../services/insightSynthesis.service.js";
import { ReportingService } from "../../../services/reporting.service.js";
import { DailyInsightRepository } from "../../../repositories/dailyInsight.repository.js";
import { JournalRepository } from "../../../repositories/journal.repository.js";
import { logger } from "../../../core/helpers.js";

const getInsights = async (req, res) => {
  const userId = req.user.id;
  const limit = parseInt(req.query.limit) || 7;

  const dailyInsights = await DailyInsightRepository.findByUser(userId, limit);

  res.json({
    success: true,
    data: {
      daily: dailyInsights,
      weekly: [],
    },
  });
};

const triggerDailyInsight = async (req, res) => {
  const userId = req.user.id;
  const today = new Date();
  today.setUTCHours(0, 0, 0, 0);

  const { ai } = await ReportingService.computeDailyReport(userId, today);

  logger.info(`[InsightController] Daily report triggered for ${userId}`);

  res.status(201).json({
    success: true,
    data: { summary: ai?.summary || "Report generated" },
  });
};

const getJournalInsight = async (req, res) => {
  const userId = req.user.id;
  const { journalId } = req.params;

  const journal = await JournalRepository.findById(journalId);

  if (!journal || journal.userId !== userId) {
    return res.status(404).json({
      success: false,
      error: "Journal entry not found",
      code: "JOURNAL_NOT_FOUND",
    });
  }

  const insight = await InsightSynthesisService.synthesizeJournalInsight(userId, journal);

  res.json({
    success: true,
    data: insight,
  });
};

export const insightController = {
  getInsights,
  triggerDailyInsight,
  getJournalInsight,
};
