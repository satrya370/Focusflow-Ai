import { JournalRepository } from "../repositories/journal.repository.js";
import { JournalVectorService } from "./journalVector.service.js";
import { NotFoundError } from "../core/errors.js";
import { responseEnvelope } from "../core/helpers.js";

const listJournals = async (userId, filters = {}) => {
  const parsed = {
    mood: filters.mood || undefined,
    limit: parseInt(filters.limit, 10) || 20,
    offset: parseInt(filters.offset, 10) || 0,
  };
  const journals = await JournalRepository.findAll(userId, parsed);
  return responseEnvelope(journals);
};

const getJournal = async (journalId, userId) => {
  const journal = await JournalRepository.findById(journalId);
  if (!journal || journal.userId !== userId) throw new NotFoundError("Journal");
  return responseEnvelope(journal);
};

const createJournal = async (userId, data) => {
  const journal = await JournalRepository.create(userId, data);

  // Fire-and-forget: embed journal content in background (non-blocking)
  JournalVectorService.indexJournal(userId, journal).catch(() => {});

  return responseEnvelope(journal);
};

const updateJournal = async (journalId, userId, data) => {
  const existing = await JournalRepository.findById(journalId);
  if (!existing || existing.userId !== userId) throw new NotFoundError("Journal");
  const journal = await JournalRepository.update(journalId, data);

  // Re-index if content changed
  if (data.content && data.content !== existing.content) {
    JournalVectorService.indexJournal(userId, journal).catch(() => {});
  }

  return responseEnvelope(journal);
};

const deleteJournal = async (journalId, userId) => {
  const existing = await JournalRepository.findById(journalId);
  if (!existing || existing.userId !== userId) throw new NotFoundError("Journal");
  await JournalRepository.delete(journalId, userId);
  return { success: true };
};

export const JournalService = {
  listJournals,
  getJournal,
  createJournal,
  updateJournal,
  deleteJournal,
};
