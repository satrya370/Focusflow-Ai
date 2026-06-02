import { TimerPlanService } from "../../../services/timerPlan.service.js";

const setTaskPlan = async (req, res) => {
  const result = await TimerPlanService.setTaskPlan(
    req.userId,
    req.params.taskId,
    req.validated
  );
  res.status(200).json(result);
};

const getTaskPlan = async (req, res) => {
  const result = await TimerPlanService.getTaskPlan(req.userId, req.params.taskId);
  res.status(200).json(result);
};

const setSubtaskPlan = async (req, res) => {
  const result = await TimerPlanService.setSubtaskPlan(
    req.userId,
    req.params.taskId,
    req.params.subtaskId,
    req.validated
  );
  res.status(200).json(result);
};

const getSubtaskPlan = async (req, res) => {
  const result = await TimerPlanService.getSubtaskPlan(
    req.userId,
    req.params.taskId,
    req.params.subtaskId
  );
  res.status(200).json(result);
};

export const TimerPlanController = {
  setTaskPlan,
  getTaskPlan,
  setSubtaskPlan,
  getSubtaskPlan,
};
