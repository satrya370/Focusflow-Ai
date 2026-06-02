import React from "react";
import { Card, Badge } from "../../../components/ui/index.jsx";
import { Lightbulb, CheckCircle2, TrendingUp, ArrowRight } from "lucide-react";
import { smartDateLabel } from "../../../lib/utils.js";

/**
 * Props: { insight }
 * insight shape: { summary, wins, patterns, tomorrowSuggestion, date,
 *                   generatedAt, tasksCompleted, sessionsDone, focusMinutes }
 */
export default function DailyInsightCard({ insight }) {
  if (!insight) return null;

  const displayDate = insight.generatedAt || insight.date;
  const wins = insight.wins || [];
  const patterns = insight.patterns || [];

  return (
    <Card className="border-l-4 border-l-blue-500">
      {/* Header */}
      <div className="flex items-center gap-2 mb-4">
        <Lightbulb className="w-4 h-4 text-blue-500" />
        <span className="text-sm font-medium text-gray-700 dark:text-gray-200">
          Wawasan Harian
        </span>
        <Badge variant="blue">{smartDateLabel(displayDate)}</Badge>
        <Badge variant="yellow">AI</Badge>
      </div>

      {/* Summary */}
      <p className="text-gray-900 dark:text-gray-100 mb-4">{insight.summary}</p>

      {/* Wins */}
      {wins.length > 0 && (
        <div className="mb-4">
          <h4 className="text-sm font-medium text-gray-700 dark:text-gray-300 mb-2 flex items-center gap-1">
            <CheckCircle2 className="w-3.5 h-3.5 text-green-500" />
            Yang Berhasil
          </h4>
          <ul className="space-y-1">
            {wins.map((win, i) => (
              <li
                key={i}
                className="text-sm text-gray-600 dark:text-gray-400 flex items-start gap-2"
              >
                <span className="text-green-500 mt-0.5">✓</span>
                {win}
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Patterns */}
      {patterns.length > 0 && (
        <div className="mb-4">
          <h4 className="text-sm font-medium text-gray-700 dark:text-gray-300 mb-2 flex items-center gap-1">
            <TrendingUp className="w-3.5 h-3.5 text-gray-500" />
            Pattern &amp; Saran
          </h4>
          <div className="space-y-2">
            {patterns.map((p, i) => (
              <div
                key={i}
                className="p-3 rounded-lg bg-gray-50 dark:bg-gray-700/50"
              >
                <p className="text-sm text-gray-700 dark:text-gray-300">
                  <span className="font-medium">Observasi:</span>{" "}
                  {p.observation}
                </p>
                <p className="text-sm text-blue-600 dark:text-blue-400 mt-1">
                  <span className="font-medium">Saran:</span> {p.suggestion}
                </p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Tomorrow suggestion */}
      {insight.tomorrowSuggestion && (
        <div className="p-3 rounded-lg bg-blue-50 dark:bg-blue-900/30 flex items-start gap-2">
          <ArrowRight className="w-4 h-4 text-blue-500 mt-0.5 shrink-0" />
          <p className="text-sm text-blue-800 dark:text-blue-300">
            <span className="font-medium">Saran besok:</span>{" "}
            {insight.tomorrowSuggestion}
          </p>
        </div>
      )}
    </Card>
  );
}
