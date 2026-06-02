import { TaskService } from "../../../services/task.service.js";
import { responseEnvelope } from "../../../core/helpers.js";

const create = async (req, res) => {
  const result = await TaskService.create(req.userId, req.validated);
  res.status(201).json(result);
};

const list = async (req, res) => {
  const result = await TaskService.list(req.userId, req.query);
  res.status(200).json(result);
};

const getOne = async (req, res) => {
  const result = await TaskService.findById(req.params.taskId, req.userId);
  res.status(200).json(result);
};

const update = async (req, res) => {
  const result = await TaskService.update(req.params.taskId, req.userId, req.validated);
  res.status(200).json(result);
};

const deleteTask = async (req, res) => {
  await TaskService.delete(req.params.taskId, req.userId);
  res.status(204).send();
};

const breakdown = async (req, res) => {
  const result = await TaskService.breakdownTask(req.params.taskId, req.userId);
  res.status(200).json(result);
};

const stuck = async (req, res) => {
  const result = await TaskService.getStuckHelper(req.params.taskId, req.userId, req.validated);
  res.status(200).json(result);
};

const rate = async (req, res) => {
  const result = await TaskService.rateTask(req.params.taskId, req.userId, req.validated);
  res.status(201).json(result);
};

export const TaskController = {
  create,
  list,
  getOne,
  update,
  delete: deleteTask,
  breakdown,
  stuck,
  rate,
};
