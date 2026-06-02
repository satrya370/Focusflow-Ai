import { TimerTemplateService } from "../../../services/timerTemplate.service.js";
import { responseEnvelope } from "../../../core/helpers.js";

const create = async (req, res) => {
  const result = await TimerTemplateService.create(req.userId, req.validated);
  res.status(201).json(result);
};

const list = async (req, res) => {
  const { isActive } = req.query;
  const filters = {};

  if (isActive !== undefined) {
    filters.isActive = isActive === "true";
  }

  const result = await TimerTemplateService.list(req.userId, filters);
  res.status(200).json(result);
};

const getOne = async (req, res) => {
  const result = await TimerTemplateService.findById(req.params.templateId, req.userId);
  res.status(200).json(result);
};

const update = async (req, res) => {
  const result = await TimerTemplateService.update(req.params.templateId, req.userId, req.validated);
  res.status(200).json(result);
};

const remove = async (req, res) => {
  await TimerTemplateService.delete(req.params.templateId, req.userId);
  res.status(204).send();
};

const getDefault = async (req, res) => {
  const result = await TimerTemplateService.getDefault(req.userId);
  res.status(200).json(result);
};

export const TimerTemplateController = {
  create,
  list,
  getOne,
  update,
  delete: remove,
  getDefault,
};