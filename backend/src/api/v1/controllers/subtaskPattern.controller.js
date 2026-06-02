import { SubtaskPatternService } from "../../../services/subtaskPattern.service.js";

const getPatternsSummary = async (req, res) => {
  const userId = req.user.id;
  const windowDays = parseInt(req.query.windowDays) || 30;
  const groupBy = req.query.groupBy || "cluster";
  const patterns = await SubtaskPatternService.computeAllPatterns(userId, { windowDays, groupBy });
  res.json(patterns);
};

const getAvoidancePatterns = async (req, res) => {
  const userId = req.user.id;
  const windowDays = parseInt(req.query.windowDays) || 30;
  const result = await SubtaskPatternService.detectAvoidance(userId, windowDays);
  res.json(result);
};

const getEnergyPatterns = async (req, res) => {
  const userId = req.user.id;
  const windowDays = parseInt(req.query.windowDays) || 30;
  const result = await SubtaskPatternService.getEnergyProfile(userId, windowDays);
  res.json(result);
};

const getWorstGroups = async (req, res) => {
  const userId = req.user.id;
  const windowDays = parseInt(req.query.windowDays) || 30;
  const limit = parseInt(req.query.limit) || 3;
  const result = await SubtaskPatternService.getWorstPerformingGroups(userId, windowDays, limit);
  res.json(result);
};

const getBestGroups = async (req, res) => {
  const userId = req.user.id;
  const windowDays = parseInt(req.query.windowDays) || 30;
  const limit = parseInt(req.query.limit) || 3;
  const result = await SubtaskPatternService.getBestPerformingGroups(userId, windowDays, limit);
  res.json(result);
};

const getDisparity = async (req, res) => {
  const userId = req.user.id;
  const windowDays = parseInt(req.query.windowDays) || 30;
  const result = await SubtaskPatternService.getDisparity(userId, windowDays);
  res.json(result);
};

const getBurnoutSignals = async (req, res) => {
  const userId = req.user.id;
  const windowDays = parseInt(req.query.windowDays) || 7;
  const result = await SubtaskPatternService.getBurnoutSignals(userId, windowDays);
  res.json(result);
};

const getBottlenecks = async (req, res) => {
  const userId = req.user.id;
  const windowDays = parseInt(req.query.windowDays) || 30;
  const result = await SubtaskPatternService.getBottlenecks(userId, windowDays);
  res.json(result);
};

const getMoodCorrelation = async (req, res) => {
  const userId = req.user.id;
  const windowDays = parseInt(req.query.windowDays) || 30;
  const result = await SubtaskPatternService.getMoodCorrelation(userId, windowDays);
  res.json(result);
};

export const SubtaskPatternController = {
  getPatternsSummary,
  getAvoidancePatterns,
  getEnergyPatterns,
  getWorstGroups,
  getBestGroups,
  getDisparity,
  getBurnoutSignals,
  getBottlenecks,
  getMoodCorrelation,
};