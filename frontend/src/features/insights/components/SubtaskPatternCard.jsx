import React from "react";
import { Card, Badge } from "../../../components/ui/index.jsx";
import { TrendingUp, TrendingDown, Minus, AlertTriangle } from "lucide-react";

/**
 * Trend direction indicator
 * @param {"up"|"down"|"stable"} trend
 */
const TrendIcon = ({ trend }) => {
  if (trend === "up") {
    return <TrendingUp className="w-4 h-4 text-green-500" />;
  }
  if (trend === "down") {
    return <TrendingDown className="w-4 h-4 text-red-500" />;
  }
  return <Minus className="w-4 h-4 text-gray-400" />;
};

/**
 * Get border color class based on performance tier
 */
const getBorderClass = (tier) => {
  switch (tier) {
    case "best":
      return "border-l-4 border-l-green-500";
    case "worst":
      return "border-l-4 border-l-red-500";
    case "improving":
      return "border-l-4 border-l-blue-500";
    case "declining":
      return "border-l-4 border-l-orange-500";
    default:
      return "border-l-4 border-l-gray-300 dark:border-l-gray-600";
  }
};

/**
 * SubtaskPatternCard — displays behavior stats for one similarity group
 *
 * @param {Object} props
 * @param {string} props.groupLabel       - Human-readable group name (e.g., "Setup", "Review")
 * @param {number} props.avgRating        - Average rating (1–5)
 * @param {number} props.avgDelayMinutes  - Average delay in minutes
 * @param {number} props.completionRate   - Completion rate 0–100
 * @param {number} props.totalCount       - Total subtask completions in window
 * @param {"up"|"down"|"stable"} props.trend - Trend direction
 * @param {"best"|"worst"|"improving"|"declining"|"neutral"} [props.tier]
 * @param {boolean} [props.hasAvoidance]  - Show avoidance warning
 * @param {number} [props.avoidanceCount] - Number of avoidance events
 * @param {string[]} [props.exampleTitles] - Example subtask titles
 */
export function SubtaskPatternCard({
  groupLabel,
  avgRating,
  avgDelayMinutes,
  completionRate,
  totalCount,
  trend = "stable",
  tier = "neutral",
  hasAvoidance = false,
  avoidanceCount = 0,
  exampleTitles = [],
}) {
  const borderClass = getBorderClass(tier);
  const ratingColor =
    avgRating >= 4
      ? "text-green-600 dark:text-green-400"
      : avgRating >= 2.5
      ? "text-yellow-600 dark:text-yellow-400"
      : "text-red-600 dark:text-red-400";

  return (
    <Card className={`${borderClass}`} padding>
      {/* Header */}
      <div className="flex items-start justify-between gap-3 mb-4">
        <div className="flex-1">
          <h3 className="text-base font-semibold text-gray-900 dark:text-white">
            {groupLabel}
          </h3>
          {tier === "best" && (
            <Badge variant="green" className="mt-1">
              ✅ Best Performing
            </Badge>
          )}
          {tier === "worst" && (
            <Badge variant="red" className="mt-1">
              ⚠️ Needs Attention
            </Badge>
          )}
          {tier === "improving" && (
            <Badge variant="blue" className="mt-1">
              📈 Improving
            </Badge>
          )}
          {tier === "declining" && (
            <Badge variant="orange" className="mt-1">
              📉 Declining
            </Badge>
          )}
          {hasAvoidance && (
            <div className="flex items-center gap-1 mt-2">
              <AlertTriangle className="w-3.5 h-3.5 text-orange-500" />
              <span className="text-xs font-medium text-orange-600 dark:text-orange-400">
                Avoided {avoidanceCount}× this week
              </span>
            </div>
          )}
        </div>

        {/* Trend indicator */}
        <div className="flex items-center gap-1 bg-gray-50 dark:bg-gray-700/50 px-2 py-1 rounded-lg">
          <TrendIcon trend={trend} />
          <span className="text-xs text-gray-500 dark:text-gray-400 capitalize">
            {trend}
          </span>
        </div>
      </div>

      {/* Stats grid */}
      <div className="grid grid-cols-3 gap-4 mb-4">
        <div>
          <p className="text-xs text-gray-500 dark:text-gray-400 mb-0.5">Avg Rating</p>
          <p className={`text-lg font-bold ${ratingColor}`}>{avgRating.toFixed(1)}</p>
        </div>
        <div>
          <p className="text-xs text-gray-500 dark:text-gray-400 mb-0.5">Avg Delay</p>
          <p className="text-lg font-bold text-gray-900 dark:text-white">
            {avgDelayMinutes >= 60
              ? `${Math.round(avgDelayMinutes / 60)}h`
              : `${Math.round(avgDelayMinutes)}m`}
          </p>
        </div>
        <div>
          <p className="text-xs text-gray-500 dark:text-gray-400 mb-0.5">Completion</p>
          <p className="text-lg font-bold text-gray-900 dark:text-white">
            {completionRate}%
          </p>
        </div>
      </div>

      <div className="text-xs text-gray-500 dark:text-gray-400 mb-3">
        {totalCount} subtask completions in this period
      </div>

      {/* Example titles */}
      {exampleTitles.length > 0 && (
        <div className="pt-3 border-t border-gray-100 dark:border-gray-700">
          <p className="text-xs font-medium text-gray-500 dark:text-gray-400 mb-2">
            Example subtasks:
          </p>
          <ul className="space-y-1">
            {exampleTitles.slice(0, 3).map((title, i) => (
              <li
                key={i}
                className="text-sm text-gray-700 dark:text-gray-300 truncate"
                title={title}
              >
                • {title}
              </li>
            ))}
          </ul>
        </div>
      )}
    </Card>
  );
}

export default SubtaskPatternCard;
