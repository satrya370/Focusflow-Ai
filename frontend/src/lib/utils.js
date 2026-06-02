import { format, formatDistanceToNow, isToday, isYesterday, startOfDay, endOfDay, startOfWeek, endOfWeek, subDays, isSameDay } from "date-fns";
import { id } from "date-fns/locale";

/**
 * Format a date for display
 * @param {Date|string} date
 * @param {string} formatStr
 */
export const formatDate = (date, formatStr = "PPP") => {
  return format(new Date(date), formatStr, { locale: id });
};

/**
 * Format time ago (e.g., "2 jam lalu")
 * @param {Date|string} date
 */
export const timeAgo = (date) => {
  return formatDistanceToNow(new Date(date), { addSuffix: true, locale: id });
};

/**
 * Check if date is today
 */
export const isDateToday = (date) => isToday(new Date(date));

/**
 * Check if date is yesterday
 */
export const isDateYesterday = (date) => isYesterday(new Date(date));

/**
 * Get smart label: "Hari ini", "Kemarin", or date
 * @param {Date|string} date
 */
export const smartDateLabel = (date) => {
  const d = new Date(date);
  if (isToday(d)) return "Hari ini";
  if (isYesterday(d)) return "Kemarin";
  return formatDate(d, "d MMM");
};

/**
 * Get start of today
 */
export const startOfToday = () => startOfDay(new Date());

/**
 * Get end of today
 */
export const endOfToday = () => endOfDay(new Date());

/**
 * Get start of current week (Monday)
 */
export const startOfThisWeek = () => startOfWeek(new Date(), { locale: id });

/**
 * Get end of current week (Sunday)
 */
export const endOfThisWeek = () => endOfWeek(new Date(), { locale: id });

/**
 * Get date N days ago
 * @param {number} days
 */
export const daysAgo = (days) => subDays(new Date(), days);

/**
 * Format duration in minutes to human readable
 * @param {number} minutes
 */
export const formatMinutes = (minutes) => {
  if (!minutes || minutes < 1) return "0 menit";
  if (minutes < 60) return `${minutes} menit`;
  const hours = Math.floor(minutes / 60);
  const mins = minutes % 60;
  if (mins === 0) return `${hours} jam`;
  return `${hours} jam ${mins} menit`;
};

/**
 * Format timer display (MM:SS)
 * @param {number} totalSeconds
 */
export const formatTimerDisplay = (totalSeconds) => {
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
};

/**
 * Parse timer minutes to seconds
 * @param {number} minutes
 */
export const minutesToSeconds = (minutes) => minutes * 60;

/**
 * Truncate text with ellipsis
 * @param {string} text
 * @param {number} maxLength
 */
export const truncate = (text, maxLength = 80) => {
  if (!text || text.length <= maxLength) return text;
  return text.slice(0, maxLength).trimEnd() + "...";
};

/**
 * Capitalize first letter
 * @param {string} str
 */
export const capitalize = (str) => {
  if (!str) return "";
  return str.charAt(0).toUpperCase() + str.slice(1);
};

/**
 * Status display labels (Indonesian)
 */
export const STATUS_LABELS = {
  pending: "Menunggu",
  in_progress: "Sedang Dikerjakan",
  done: "Selesai",
  skipped: "Dilompati",
  failed: "Gagal",
  stuck: "Buntu",
  active: "Aktif",
  completed: "Selesai",
  cancelled: "Dibatalkan",
};

export const getStatusLabel = (status) => STATUS_LABELS[status] || status;

/**
 * Mood labels
 */
export const MOOD_LABELS = {
  focused: "Fokus",
  energetic: "Bersemangat",
  calm: "Tenang",
  motivated: "Termotivasi",
  anxious: "Cemas",
  frustrated: "Frustasi",
  tired: "Lelah",
  overwhelmed: "Kewalahan",
};