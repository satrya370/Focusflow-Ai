import { TimerTemplateRepository } from "../repositories/timerTemplate.repository.js";
import { NotFoundError } from "../core/errors.js";
import { responseEnvelope } from "../core/helpers.js";
import { POMODORO_DEFAULTS } from "../core/constants.js";

/**
 * TimerTemplate Service — Business logic for timer templates
 */
export const TimerTemplateService = {
  /**
   * Create a new timer template
   */
  create: async (userId, data) => {
    // If setting as default, unset other defaults
    if (data.isDefault) {
      await TimerTemplateRepository.updateManyDefaults(userId);
    }

    const template = await TimerTemplateRepository.create(userId, data);
    return responseEnvelope(template);
  },

  /**
   * List all templates for a user
   */
  list: async (userId, filters = {}) => {
    const templates = await TimerTemplateRepository.findAll(userId, filters);
    return responseEnvelope(templates);
  },

  /**
   * Get a single template by ID
   */
  findById: async (templateId, userId) => {
    const template = await TimerTemplateRepository.findById(templateId, userId);

    if (!template) {
      throw new NotFoundError("TimerTemplate");
    }

    return responseEnvelope(template);
  },

  /**
   * Update a template
   */
  update: async (templateId, userId, data) => {
    const updated = await TimerTemplateRepository.update(templateId, userId, data);

    if (!updated) {
      throw new NotFoundError("TimerTemplate");
    }

    return responseEnvelope(updated);
  },

  /**
   * Delete a template
   */
  delete: async (templateId, userId) => {
    const template = await TimerTemplateRepository.findById(templateId, userId);

    if (!template) {
      throw new NotFoundError("TimerTemplate");
    }

    await TimerTemplateRepository.delete(templateId, userId);
    return { success: true };
  },

  /**
   * Get default template for user
   */
  getDefault: async (userId) => {
    let template = await TimerTemplateRepository.findDefault(userId);

    // If no default exists, create one
    if (!template) {
      template = await TimerTemplateRepository.create(userId, {
        name: "Pomodoro",
        type: "pomodoro",
        workMinutes: POMODORO_DEFAULTS.WORK,
        shortBreakMinutes: POMODORO_DEFAULTS.SHORT_BREAK,
        longBreakMinutes: POMODORO_DEFAULTS.LONG_BREAK,
        longBreakInterval: POMODORO_DEFAULTS.LONG_BREAK_INTERVAL,
        isDefault: true,
        isActive: true,
      });
    }

    return responseEnvelope(template);
  },
};