// FocusFlow AI — UI Constants

export const TASK_STATUS_OPTIONS = [
  { value: "pending", label: "Menunggu", color: "gray" },
  { value: "in_progress", label: "Sedang Dikerjakan", color: "blue" },
  { value: "done", label: "Selesai", color: "green" },
  { value: "skipped", label: "Dilompati", color: "yellow" },
  { value: "failed", label: "Gagal", color: "red" },
  { value: "stuck", label: "Buntu", color: "orange" },
];

export const MOOD_OPTIONS = [
  { value: "focused", label: "Fokus", emoji: "🎯" },
  { value: "energetic", label: "Bersemangat", emoji: "⚡" },
  { value: "calm", label: "Tenang", emoji: "🧘" },
  { value: "motivated", label: "Termotivasi", emoji: "🔥" },
  { value: "anxious", label: "Cemas", emoji: "😰" },
  { value: "frustrated", label: "Frustasi", emoji: "😤" },
  { value: "tired", label: "Lelah", emoji: "😴" },
  { value: "overwhelmed", label: "Kewalahan", emoji: "🌊" },
];

export const DEFAULT_POMODORO_MINUTES = 25;
export const DEFAULT_SHORT_BREAK_MINUTES = 5;
export const DEFAULT_LONG_BREAK_MINUTES = 15;

export const POMODORO_PRESETS = [
  { label: "15 menit", minutes: 15 },
  { label: "25 menit", minutes: 25 },
  { label: "45 menit", minutes: 45 },
  { label: "60 menit", minutes: 60 },
  { label: "90 menit", minutes: 90 },
];

export const FOCUS_SESSION_STATUS_COLORS = {
  active: "blue",
  completed: "green",
  cancelled: "gray",
};

export const PRIORITY_COLORS = {
  high: "red",
  medium: "yellow",
  low: "green",
};

export const BLOCKER_TYPES = [
  "distraction",
  "procrastination",
  "fatigue",
  "perfectionism",
  "unclear_goal",
  "external_interrupt",
  "overwhelm",
  "other",
];

export const BLOCKER_TYPE_LABELS = {
  distraction: "Distraksi",
  procrastination: "Prokrastinasi",
  fatigue: "Kelelahan",
  perfectionism: "Perfekcionisme",
  unclear_goal: " Tujuan Tidak Jelas",
  external_interrupt: "Gangguan Eksternal",
  overwhelm: "Terlalu Banyak Beban",
  other: "Lainnya",
};