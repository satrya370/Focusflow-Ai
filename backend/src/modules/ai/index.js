import { getAnthropicProvider } from "./providers/anthropic.js";
import { getOpenAIProvider } from "./providers/openai.js";
import { getOpenRouterProvider } from "./providers/openrouter.js";
import { getAdacodeProvider } from "./providers/adacode.js";
import { config } from "../../config/index.js";
import { AIError } from "../../core/errors.js";
import { logger } from "../../core/helpers.js";

const PROVIDERS = {
  anthropic: getAnthropicProvider,
  openai: getOpenAIProvider,
  openrouter: getOpenRouterProvider,
  adacode: getAdacodeProvider,
};

export const AVAILABLE_MODELS = {
  adacode: [
    "claude-sonnet-4-6",
    "claude-sonnet-4-5",
    "claude-sonnet-4-5-thinking",
    "MiniMax-M2.7",
    "MiniMax-M2.7-highspeed",
    "MiniMax-M2.5",
    "MiniMax-M2.5-highspeed",
    "MiniMax-M2.1",
    "MiniMax-M2.1-highspeed",
    "MiniMax-M2",
    "MiniMax-Text-01",
    "qwen3-coder-plus",
    "qwen3.5-plus",
    "qwen-max",
    "qwen-turbo",
    "qwen3-coder-flash",
  ],
  anthropic: [
    "claude-sonnet-4-6",
    "claude-3-5-sonnet-20241022",
    "claude-3-opus-20240229",
    "claude-3-haiku-20240307",
  ],
  openai: [
    "gpt-4o",
    "gpt-4o-mini",
    "gpt-4-turbo",
    "gpt-3.5-turbo",
  ],
  openrouter: [
    "deepseek/deepseek-v4-flash",
    "moonshotai/Kimi-K2.6",
    "moonshotai/Kimi-K2.5",
    "moonshotai/kimi-k2",
    "deepseek/deepseek-v4-pro",
    "deepseek/deepseek-chat-v3",
    "qwen/qwen3.5-plus-20260420",
    "qwen/qwen3.6-flash",
    "minimax/minimax-m2.5",
    "minimax/minimax-m2.7",
    "xiaomi/mimo-v2.5-pro",
  ],
};

// Default models per provider
export const DEFAULT_MODELS = {
  adacode: "claude-sonnet-4-6",
  anthropic: "claude-sonnet-4-6",
  openai: "gpt-4o-mini",
  openrouter: "deepseek/deepseek-v4-flash",
};

// Fallback model when primary is not available
export const FALLBACK_MODELS = {
  adacode: {
    "gemini-3-flash": "MiniMax-M2.7-highspeed", // gemini not available, use MiniMax highspeed
  },
};

/**
 * Get the active AI provider instance
 */
export const getAiProvider = () => {
  const providerName = config.ai.provider || "anthropic";
  const factory = PROVIDERS[providerName];

  if (!factory) {
    throw new AIError(
      `Unknown AI provider: ${providerName}. Available: ${Object.keys(PROVIDERS).join(", ")}`
    );
  }

  return factory();
};

/**
 * Get the default model for the active provider
 */
export const getDefaultModel = () => {
  const providerName = config.ai.provider || "anthropic";
  return DEFAULT_MODELS[providerName] || "claude-sonnet-4-6";
};

/**
 * Call AI and return the response content
 * @param {string} prompt - The prompt string
 * @param {Object} schema - Expected Zod schema for output (optional)
 * @param {Object} options - Additional options (model, temperature, etc.)
 */
export const generateText = async (prompt, schema = null, options = {}) => {
  const provider = getAiProvider();
  const model = options.model || getDefaultModel();

  const messages = [{ role: "user", content: prompt }];

  try {
    logger.info(`[AI] Calling ${provider.name} with model ${model}`);
    const startTime = Date.now();

    const response = await provider.chat(model, messages, {
      temperature: options.temperature || 0.7,
      max_tokens: options.max_tokens || 2048,
    });

    const content = provider.parseContent(response);
    const duration = Date.now() - startTime;

    logger.info(`[AI] Response received in ${duration}ms from ${provider.name}`);

    // If schema is provided, parse and validate (for future Zod integration)
    if (schema && content) {
      // Placeholder for Zod validation
      return content;
    }

    return content;
  } catch (error) {
    logger.error(`[AI] Error from ${provider.name}:`, error.message);
    throw new AIError(`AI generation failed: ${error.message}`);
  }
};

/**
 * Call AI with a JSON-mode prompt and return parsed JSON
 * @param {string} prompt - The prompt (should instruct JSON output)
 * @param {Object} schema - Zod schema for output validation
 * @param {Object} options - Additional options
 */
export const generateJSON = async (prompt, schema, options = {}) => {
  const provider = getAiProvider();
  const model = options.model || getDefaultModel();

  // Add JSON instruction to prompt
  const jsonPrompt = `${prompt}\n\nIMPORTANT: Return ONLY valid JSON matching this schema. No markdown, no explanation.`;

  const messages = [{ role: "user", content: jsonPrompt }];

  try {
    logger.info(`[AI] Calling ${provider.name} for JSON output with model ${model}`);
    const startTime = Date.now();

    const response = await provider.chat(model, messages, {
      temperature: options.temperature || 0.3, // Lower temp for structured output
      max_tokens: options.max_tokens || 4096,
    });

    const rawContent = provider.parseContent(response);
    const duration = Date.now() - startTime;

    logger.info(`[AI] JSON response received in ${duration}ms`);

    if (!rawContent) return null;

    // Parse JSON
    let parsed;
    try {
      // Strip markdown code blocks if present
      const cleaned = rawContent.replace(/```json\s*/g, "").replace(/```\s*/g, "").trim();
      parsed = JSON.parse(cleaned);
    } catch (parseError) {
      logger.error("[AI] JSON parse error:", parseError.message);
      logger.error("[AI] Raw response:", rawContent.slice(0, 200));
      throw new AIError(`AI returned invalid JSON: ${parseError.message}`);
    }

    // Validate with Zod if schema provided
    if (schema) {
      const result = schema.safeParse(parsed);
      if (!result.success) {
        logger.error("[AI] Zod validation failed:", result.error.message);
        throw new AIError(`AI output validation failed: ${result.error.message}`);
      }
      return result.data;
    }

    return parsed;
  } catch (error) {
    logger.error(`[AI] JSON generation error from ${provider.name}:`, error.message);
    throw new AIError(`AI JSON generation failed: ${error.message}`);
  }
};

export default {
  getAiProvider,
  getDefaultModel,
  generateText,
  generateJSON,
  AVAILABLE_MODELS,
  DEFAULT_MODELS,
};