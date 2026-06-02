import prisma from "../db/index.js";

/**
 * User Repository — Prisma queries for User model
 * All methods return plain JS objects (not Prisma proxies)
 */
export const UserRepository = {
  /**
   * Find a user by ID
   * @param {string} id - User UUID
   * @returns {Promise<Object|null>}
   */
  findById(id) {
    return prisma.user.findUnique({ where: { id } });
  },

  /**
   * Find a user by API key
   * @param {string} apiKey
   * @returns {Promise<Object|null>}
   */
  findByApiKey(apiKey) {
    return prisma.user.findUnique({ where: { apiKey } });
  },

  /**
   * Find a user by email
   * @param {string} email
   * @returns {Promise<Object|null>}
   */
  findByEmail(email) {
    return prisma.user.findUnique({ where: { email } });
  },

  /**
   * Create a new user
   * @param {Object} data - { id, email, name, apiKey, timezone }
   * @returns {Promise<Object>}
   */
  create(data) {
    return prisma.user.create({ data });
  },

  /**
   * Update a user
   * @param {string} id
   * @param {Object} data - fields to update
   * @returns {Promise<Object>}
   */
  update(id, data) {
    return prisma.user.update({ where: { id }, data });
  },

  /**
   * Delete a user
   * @param {string} id
   * @returns {Promise<Object>}
   */
  delete(id) {
    return prisma.user.delete({ where: { id } });
  },

  /**
   * List all users
   * @returns {Promise<Array>}
   */
  findAll() {
    return prisma.user.findMany({
      orderBy: { createdAt: "desc" },
    });
  },

  /**
   * Find users with activity within a date range (for scheduler jobs)
   * @param {Date} since - Only users with activity after this date
   * @returns {Promise<Array>}
   */
  findActiveSince(since) {
    return prisma.user.findMany({
      where: {
        OR: [
          { tasks: { some: { createdAt: { gte: since } } } },
          { focusSessions: { some: { startedAt: { gte: since } } } },
          { journals: { some: { createdAt: { gte: since } } } },
        ],
      },
      select: { id: true },
      orderBy: { id: "asc" },
    });
  },
};