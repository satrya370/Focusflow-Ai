import React from "react";
import { Card, Badge } from "../../../components/ui/index.jsx";
import {
  TrendingUp,
  CheckCircle2,
  AlertTriangle,
  ArrowRight,
} from "lucide-react";
import { smartDateLabel } from "../../../lib/utils.js";

/**
 * Props: { insight }
 * insight shape: { weekSummary, mainInsight, habitInsights, progressAreas,
 *                   watchAreas, nextWeekSuggestion, date }
 */
export default function WeeklyInsightCard({ insight }) {
  if (!insight) return null;

  const progressAreas = insight.progressAreas || [];
  const watchAreas = insight.watchAreas || [];
  const habitInsights = insight.habitInsights || [];

  return (
    <Card className="border-l-4 border-l-purple-500">
      {/* Header */}
      <div className="flex items-center gap-2 mb-4">
        <TrendingUp className="w-4 h-4 text-purple-500" />
        <span className="text-sm font-medium text-gray-700 dark:text-gray-200">
          Ringkasan Mingguan
        </span>
        <Badge variant="purple">{smartDateLabel(insight.date)}</Badge>
        <Badge variant="yellow">AI</Badge>
      </div>

      {/* Week summary + main insight */}
      <p className="text-gray-900 dark:text-gray-100 mb-2">
        {insight.weekSummary}
      </p>
      {insight.mainInsight && (
        <p className="text-sm italic text-gray-600 dark:text-gray-400 mb-4">
          {insight.mainInsight}
        </p>
      )}

      {/* Progress areas */}
      {progressAreas.length > 0 && (
        <div className="mb-4">
          <h4 className="text-sm font-medium text-gray-700 dark:text-gray-300 mb-2 flex items-center gap-1">
            <CheckCircle2 className="w-3.5 h-3.5 text-green-500" />
            Area Kemajuan
          </h4>
          <ul className="space-y-1">
            {progressAreas.map((area, i) => (
              <li
                key={i}
                className="text-sm text-gray-600 dark:text-gray-400 flex items-start gap-2"
              >
                <span className="text-green-500 mt-0.5">✓</span>
                {area}
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Watch areas */}
      {watchAreas.length > 0 && (
        <div className="mb-4">
          <h4 className="text-sm font-medium text-gray-700 dark:text-gray-300 mb-2 flex items-center gap-1">
            <AlertTriangle className="w-3.5 h-3.5 text-amber-500" />
            Yang Perlu Diperhatikan
          </h4>
          <ul className="space-y-1">
            {watchAreas.map((area, i) => (
              <li
                key={i}
                className="text-sm text-gray-600 dark:text-gray-400 flex items-start gap-2"
              >
                <span className="text-amber-500 mt-0.5">!</span>
                {area}
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Habit insights */}
      {habitInsights.length > 0 && (
        <div className="mb-4">
          <h4 className="text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
            Insight Kebiasaan
          </h4>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {habitInsights.map((h, i) => (
              <div
                key={i}
                className="p-3 rounded-lg bg-gray-50 dark:bg-gray-700/50"
              >
                <p className="text-sm font-medium text-gray-800 dark:text-gray-200">
                  {h.habitName}
                </p>
                <p className="text-sm text-gray-600 dark:text-gray-400">
                  {h.insight}
                </p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Next week suggestion */}
      {insight.nextWeekSuggestion && (
        <div className="p-3 rounded-lg bg-purple-50 dark:bg-purple-900/30 flex items-start gap-2">
          <ArrowRight className="w-4 h-4 text-purple-500 mt-0.5 shrink-0" />
          <p className="text-sm text-purple-800 dark:text-purple-300">
            <span className="font-medium">Saran minggu depan:</span>{" "}
            {insight.nextWeekSuggestion}
          </p>
        </div>
      )}
    </Card>
  );
}