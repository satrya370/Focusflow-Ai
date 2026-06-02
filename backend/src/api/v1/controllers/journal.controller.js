import { JournalService } from "../../../services/journal.service.js";

const list = async (req, res) => {
  const result = await JournalService.listJournals(req.userId, req.query);
  res.status(200).json(result);
};

const getOne = async (req, res) => {
  const result = await JournalService.getJournal(req.params.journalId, req.userId);
  res.status(200).json(result);
};

const create = async (req, res) => {
  const result = await JournalService.createJournal(req.userId, req.validated);
  res.status(201).json(result);
};

const update = async (req, res) => {
  const result = await JournalService.updateJournal(req.params.journalId, req.userId, req.validated);
  res.status(200).json(result);
};

const remove = async (req, res) => {
  await JournalService.deleteJournal(req.params.journalId, req.userId);
  res.status(200).json({ success: true });
};

export const JournalController = { list, getOne, create, update, remove };
