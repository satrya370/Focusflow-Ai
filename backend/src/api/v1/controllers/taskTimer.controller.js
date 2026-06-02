import { TaskTimerService } from "../../../services/taskTimer.service.js";

const startWorkflow = async (req, res) => {
  const result = await TaskTimerService.startWorkflow(req.userId, req.params.taskId);
  res.status(200).json(result);
};

const completeAndProgress = async (req, res) => {
  const result = await TaskTimerService.completeSubtaskAndProgress(
    req.userId,
    req.params.sessionId,
    req.validated
  );
  res.status(200).json(result);
};

const startNext = async (req, res) => {
  const result = await TaskTimerService.startNextSubtask(req.userId, req.params.taskId);
  res.status(200).json(result);
};

const skipSubtask = async (req, res) => {
  const result = await TaskTimerService.skipSubtask(
    req.userId,
    req.params.taskId,
    req.params.subtaskId
  );
  res.status(200).json(result);
};

const getStatus = async (req, res) => {
  const result = await TaskTimerService.getWorkflowStatus(req.userId, req.params.taskId);
  res.status(200).json(result);
};

export const TaskTimerController = {
  startWorkflow,
  completeAndProgress,
  startNext,
  skipSubtask,
  getStatus,
};
