import { UserRepository } from "../repositories/user.repository.js";
import { UnauthorizedError } from "../core/errors.js";

/**
 * API Key Authentication Middleware
 * Expects header: X-API-Key: <user-api-key>
 * Attaches req.userId and req.user to the request
 */
export const requireAuth = async (req, res, next) => {
  try {
    const apiKey = req.headers["x-api-key"];

    if (!apiKey) {
      return next(new UnauthorizedError("Missing X-API-Key header"));
    }

    const user = await UserRepository.findByApiKey(apiKey);

    if (!user) {
      return next(new UnauthorizedError("Invalid API key"));
    }

    req.userId = user.id;
    req.user = user;
    next();
  } catch (err) {
    next(err);
  }
};
