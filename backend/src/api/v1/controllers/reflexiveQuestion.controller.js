import { ReflexiveQuestionService } from "../../../services/reflexiveQuestion.service.js";
import { GeneratedQuestionRepository } from "../../../repositories/generatedQuestion.repository.js";
import { logger } from "../../../core/helpers.js";

/**
 * Get pending (unanswered) reflexive questions for the authenticated user
 */
const getPendingQuestions = async (req, res) => {
  const userId = req.user.id;
  const questions = await ReflexiveQuestionService.getPendingQuestions(userId);

  res.json({
    success: true,
    data: questions,
  });
};

/**
 * Manually trigger reflexive question generation for the authenticated user
 */
const generateQuestions = async (req, res) => {
  const userId = req.user.id;
  const questions = await ReflexiveQuestionService.generateQuestions(userId);

  logger.info(`[ReflexiveQuestionController] Generated ${questions.length} questions for ${userId}`);

  res.status(201).json({
    success: true,
    data: questions,
  });
};

/**
 * Submit an answer to a reflexive question
 */
const answerQuestion = async (req, res) => {
  const userId = req.user.id;
  const { questionId, answer } = req.validated;

  const question = await GeneratedQuestionRepository.findById(questionId);

  if (!question || question.userId !== userId) {
    return res.status(404).json({
      success: false,
      error: "Question not found",
      code: "QUESTION_NOT_FOUND",
    });
  }

  if (question.wasAnswered) {
    return res.status(409).json({
      success: false,
      error: "Question already answered",
      code: "ALREADY_ANSWERED",
    });
  }

  const updated = await GeneratedQuestionRepository.updateAnswer(questionId, answer);

  res.json({
    success: true,
    data: updated,
  });
};

export const reflexiveQuestionController = {
  getPendingQuestions,
  generateQuestions,
  answerQuestion,
};