import prisma from "../db/index.js";

/**
 * UserBehaviorProfile Repository — Prisma queries for UserBehaviorProfile model
 * All methods return plain JS objects (not Prisma proxies)
 */
export const UserBehaviorProfileRepository = {
  /**
   * Upsert a user behavior profile (create or update)
   * @param {string} userId
   * @param {Object} data - Fields to upsert
   * @returns {Promise<Object>}
   */
  upsert(userId, data) {
    return prisma.userBehaviorProfile.upsert({
      where: { userId },
      create: { userId, ...data },
      update: { ...data, lastUpdated: new Date() },
    });
  },

  /**
   * Find a behavior profile for a specific user
   * @param {string} userId
   * @returns {Promise<Object|null>}
   */
  findByUserId(userId) {
    return prisma.userBehaviorProfile.findUnique({
      where: { userId },
    });
  },

  /**
   * Find all behavior profiles (all users who have active profiles)
   * @returns {Promise<Array>}
   */
  findAll() {
    return prisma.userBehaviorProfile.findMany({
      select: { userId: true, lastUpdated: true },
    });
  },
};