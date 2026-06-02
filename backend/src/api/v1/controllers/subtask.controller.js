import { SubtaskService } from "../../../services/subtask.service.js";

const create = async (req, res) => {
  const result = await SubtaskService.create(
    req.userId,
    req.params.taskId,
    req.validated
  );
  res.status(201).json(result);
};

const list = async (req, res) => {
  const result = await SubtaskService.listByTask(req.userId, req.params.taskId);
  res.status(200).json(result);
};

const getOne = async (req, res) => {
  const result = await SubtaskService.findById(req.params.subtaskId, req.userId);
  res.status(200).json(result);
};

const update = async (req, res) => {
  const result = await SubtaskService.update(req.params.subtaskId, req.userId, req.validated);
  res.status(200).json(result);
};

const remove = async (req, res) => {
  await SubtaskService.delete(req.params.subtaskId, req.userId);
  res.status(204).send();
};

const reorder = async (req, res) => {
  const result = await SubtaskService.reorder(
    req.userId,
    req.params.taskId,
    req.validated.orderedIds
  );
  res.status(200).json(result);
};

const rate = async (req, res) => {
  const result = await SubtaskService.rateSubtask(
    req.params.subtaskId,
    req.userId,
    { rating: req.validated.rating, ratedAfterDelayMinutes: req.validated.ratedAfterDelayMinutes }
  );
  res.status(200).json(result);
};

export const SubtaskController = {
  create,
  list,
  getOne,
  update,
  delete: remove,
  reorder,
  rate,
};