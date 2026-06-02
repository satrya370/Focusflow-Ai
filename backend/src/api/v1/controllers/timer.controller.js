import { TimerService } from "../../../services/timer.service.js";
import { TimerAnalyticsService } from "../../../services/timerAnalytics.service.js";
import { responseEnvelope } from "../../../core/helpers.js";

const start = async (req, res) => {
  const result = await TimerService.start(req.userId, req.validated);
  res.status(201).json(result);
};

const getActive = async (req, res) => {
  const result = await TimerService.getActive(req.userId);
  res.status(200).json(result);
};

const list = async (req, res) => {
  const { status, taskId, templateId, startDate, endDate, page = 1, limit = 20 } = req.query;

  const filters = {};
  if (status) filters.status = status;
  if (taskId) filters.taskId = taskId;
  if (templateId) filters.templateId = templateId;
  if (startDate) filters.startDate = new Date(startDate);
  if (endDate) filters.endDate = new Date(endDate);

  const parsedPage = Math.max(1, parseInt(page, 10) || 1);
  const parsedLimit = Math.min(100, Math.max(1, parseInt(limit, 10) || 20));
  const skip = (parsedPage - 1) * parsedLimit;

  const result = await TimerService.list(req.userId, filters, { skip, take: parsedLimit });
  res.status(200).json(result);
};

const getOne = async (req, res) => {
  const result = await TimerService.findById(req.params.sessionId, req.userId);
  res.status(200).json(result);
};

const complete = async (req, res) => {
  const result = await TimerService.complete(req.params.sessionId, req.userId, req.validated);
  res.status(200).json(result);
};

const markAlarmElapsed = async (req, res) => {
  const result = await TimerService.markAlarmElapsed(
    req.params.sessionId,
    req.userId,
    req.validated
  );
  res.status(200).json(result);
};

const cancel = async (req, res) => {
  const result = await TimerService.cancel(req.params.sessionId, req.userId, req.validated);
  res.status(200).json(result);
};

const update = async (req, res) => {
  const result = await TimerService.update(req.params.sessionId, req.userId, req.validated);
  res.status(200).json(result);
};

const remove = async (req, res) => {
  await TimerService.delete(req.params.sessionId, req.userId);
  res.status(204).send();
};

const getStats = async (req, res) => {
  const result = await TimerService.getStats(req.userId);
  res.status(200).json(result);
};

const getDailyStats = async (req, res) => {
  const { date } = req.query;
  const result = await TimerAnalyticsService.getDailyStats(
    req.userId,
    date ? new Date(date) : new Date()
  );
  res.status(200).json(result);
};

const getWeeklyStats = async (req, res) => {
  const { weekStart } = req.query;
  const result = await TimerAnalyticsService.getWeeklyStats(
    req.userId,
    weekStart ? new Date(weekStart) : new Date()
  );
  res.status(200).json(result);
};

const getMonthlyStats = async (req, res) => {
  const { year, month } = req.query;
  const currentYear = new Date().getFullYear();
  const currentMonth = new Date().getMonth() + 1;

  const result = await TimerAnalyticsService.getMonthlyStats(
    req.userId,
    parseInt(year, 10) || currentYear,
    parseInt(month, 10) || currentMonth
  );
  res.status(200).json(result);
};

const getFocusQuality = async (req, res) => {
  const { days = 7 } = req.query;
  const result = await TimerAnalyticsService.getFocusQuality(req.userId, parseInt(days, 10));
  res.status(200).json(result);
};

const expireSession = async (req, res) => {
  const result = await TimerService.markExpired(req.params.sessionId, req.userId);
  res.status(200).json(result);
};

const expireAll = async (req, res) => {
  const result = await TimerService.markExpiredSessions();
  res.status(200).json(result);
};

export const TimerController = {
  start,
  getActive,
  list,
  getOne,
  complete,
  markAlarmElapsed,
  cancel,
  update,
  delete: remove,
  getStats,
  getDailyStats,
  getWeeklyStats,
  getMonthlyStats,
  getFocusQuality,
  expireSession,
  expireAll,
};