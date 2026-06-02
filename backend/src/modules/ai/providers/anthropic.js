import Anthropic from "@anthropic-ai/sdk";
import { config } from "../../../config/index.js";

/**
 * Anthropic Claude Provider
 */
export const getAnthropicProvider = () => {
  const apiKey = config.ai.anthropicApiKey;

  if (!apiKey) {
    throw new Error("ANTHROPIC_API_KEY is not set");
  }

  const client = new Anthropic({ apiKey });

  return {
    name: "anthropic",

    async chat(model, messages, options = {}) {
      const response = await client.messages.create({
        model: model || "claude-sonnet-4-6",
        max_tokens: options.max_tokens || 2048,
        temperature: options.temperature ?? 0.7,
        messages: messages.map((m) => ({
          role: m.role,
          content: m.content,
        })),
      });

      return {
        choices: [
          {
            message: {
              content: response.content[0]?.type === "text" ? response.content[0].text : "",
            },
          },
        ],
      };
    },

    parseContent(data) {
      return data?.choices?.[0]?.message?.content ?? null;
    },

    async listModels() {
      return { models: ["claude-sonnet-4-6", "claude-3-5-sonnet", "claude-3-opus", "claude-3-haiku"] };
    },
  };
};