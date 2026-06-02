import axios from "axios";
import { config } from "../../../config/index.js";

/**
 * adaCODE AI Provider
 * Base URL: https://api.adacode.ai/v1
 * Models: claude-sonnet-4-6, MiniMax-M2.7, MiniMax-M2.5, gemini-3-flash, etc.
 */
export const getAdacodeProvider = () => {
  const apiKey = config.ai.adacodeApiKey;
  const baseURL = config.ai.adacodeBaseUrl;

  if (!apiKey) {
    throw new Error("ADACODE_API_KEY is not set");
  }

  const client = axios.create({
    baseURL,
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    timeout: 60000, // 60s timeout for AI calls
  });

  return {
    name: "adacode",

    /**
     * Send a chat completion request
     * @param {string} model - Model ID (e.g., "claude-sonnet-4-6", "MiniMax-M2.7")
     * @param {Array} messages - Array of { role, content } objects
     * @param {Object} options - Optional parameters (temperature, max_tokens, etc.)
     */
    async chat(model, messages, options = {}) {
      const response = await client.post("/chat/completions", {
        model,
        messages,
        ...options,
      });

      return response.data;
    },

    /**
     * Parse the content from a chat completion response
     * @param {Object} data - Response data from chat()
     */
    parseContent(data) {
      if (!data.choices || data.choices.length === 0) {
        return null;
      }
      return data.choices[0].message.content;
    },

    /**
     * List available models
     */
    async listModels() {
      const response = await client.get("/models");
      return response.data;
    },
  };
};