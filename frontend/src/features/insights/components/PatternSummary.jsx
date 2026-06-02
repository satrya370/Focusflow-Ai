import React from "react";
import { Card, Badge } from "../../../components/ui/index.jsx";
import { AlertTriangle, Zap, CheckCircle } from "lucide-react";

/**
 * EnergySlot — displays a single peak hour range
 */
function EnergySlot({ label, score }) {
  const scoreColor =
    score >= 80
      ? "text-green-600 dark:text-green-400"
      : score >= 60
      ? "text-blue-600 dark:text-blue-400"
      : "text-gray-500 dark:text-gray-400";

  return (
    <div className="flex items-center gap-2 px-3 py-1.5 bg-gray-50 dark:bg-gray-700/50 rounded-lg">
      <Zap className={`w-4 h-4 ${scoreColor}`} />
      <span className="text-sm font-medium text-gray-700 dark:text-gray-300">
        {label}
      </span>
      <span className={`text-xs ${scoreColor}`}>{score}%</span>
    </div>
  );
}

/**
 * PatternSummary — top-level summary card showing key behavior insights
 *
 * @param {Object} props
 * @param {Object} [props.bestGroup]   - Best performing subtask group
 * @param {string} [props.bestGroup.groupLabel]
 * @param {number} [props.bestGroup.avgRating]
 * @param {number} [props.bestGroup.totalCount]
 * @param {Object} [props.worstGroup]  - Worst performing subtask group
 * @param {string} [props.worstGroup.groupLabel]
 * @param {number} [props.worstGroup.avgRating]
 * @param {number} [props.worstGroup.avgDelayMinutes]
 * @param {boolean} [props.worstGroup.hasAvoidance]
 * @param {number} [props.worstGroup.avoidanceCount]
 * @param {Array<{label:string,score:number}>} [props.peakHours] - Energy peak slots
 * @param {number} [props.windowDays] - Time window label (e.g. 7)
 */
export function PatternSummary({
  bestGroup = null,
  worstGroup = null,
  peakHours = [],
  windowDays = 7,
}) {
  return (
    <Card className="border border-blue-200 dark:border-blue-800" padding>
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-lg font-semibold text-gray-900 dark:text-white flex items-center gap-2">
          📊 Pola Fokus ({windowDays} Hari Terakhir)
        </h2>
      </div>

      <div className="space-y-4">
        {/* Best Group */}
        {bestGroup ? (
          <div className="flex items-start gap-3 p-3 rounded-lg bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800">
            <CheckCircle className="w-5 h-5 text-green-600 dark:text-green-400 mt-0.5 flex-shrink-0" />
            <div>
              <div className="flex items-center gap-2 mb-1">
                <p className="text-sm font-semibold text-green-800 dark:text-green-300">
                  ✅ Terbaik: "{bestGroup.groupLabel}"
                </p>
                <Badge variant="green" className="text-xs">
                  Avg Rating {bestGroup.avgRating.toFixed(1)}
                </Badge>
              </div>
              <p className="text-xs text-green-700 dark:text-green-400">
                {bestGroup.totalCount} subtask diselesaikan dengan rating tinggi.
              </p>
            </div>
          </div>
        ) : (
          <div className="p-3 rounded-lg bg-gray-50 dark:bg-gray-800 text-center">
            <p className="text-sm text-gray-500 dark:text-gray-400">
              Belum ada data cukup untuk menentukan pola terbaik.
            </p>
          </div>
        )}

        {/* Worst Group */}
        {worstGroup ? (
          <div className="flex items-start gap-3 p-3 rounded-lg bg-orange-50 dark:bg-orange-900/20 border border-orange-200 dark:border-orange-800">
            <AlertTriangle className="w-5 h-5 text-orange-600 dark:text-orange-400 mt-0.5 flex-shrink-0" />
            <div className="flex-1">
              <div className="flex items-center gap-2 mb-1 flex-wrap">
                <p className="text-sm font-semibold text-orange-800 dark:text-orange-300">
                  ⚠️ Perlu Perhatian: "{worstGroup.groupLabel}"
                </p>
                <Badge variant="orange" className="text-xs">
                  Avg Rating {worstGroup.avgRating.toFixed(1)}
                </Badge>
              </div>
              <p className="text-xs text-orange-700 dark:text-orange-400">
                Rata-rata tertunda {Math.round(worstGroup.avgDelayMinutes)} menit per subtask.
              </p>
              {worstGroup.hasAvoidance && (
                <div className="mt-1.5 flex items-center gap-1">
                  <AlertTriangle className="w-3.5 h-3.5 text-red-500" />
                  <span className="text-xs font-medium text-red-600 dark:text-red-400">
                    Hindari {worstGroup.avoidanceCount}×
                  </span>
                </div>
              )}
            </div>
          </div>
        ) : (
          <div className="p-3 rounded-lg bg-gray-50 dark:bg-gray-800 text-center">
            <p className="text-sm text-gray-500 dark:text-gray-400">
              Tidak ada grup yang membutuhkan perhatian khusus.
            </p>
          </div>
        )}

        {/* Peak Hours */}
        {peakHours.length > 0 && (
          <div>
            <p className="text-sm font-medium text-gray-700 dark:text-gray-300 mb-2 flex items-center gap-1.5">
              <Zap className="w-4 h-4 text-yellow-500" />
              Jam Energi Tertinggi
            </p>
            <div className="flex flex-wrap gap-2">
              {peakHours.map((slot, i) => (
                <EnergySlot key={i} label={slot.label} score={slot.score} />
              ))}
            </div>
          </div>
        )}

        {/* No peak hours */}
        {peakHours.length === 0 && (
          <div className="flex items-center gap-2 text-sm text-gray-500 dark:text-gray-400">
            <Zap className="w-4 h-4" />
            <span>Belum cukup data untuk menentukan jam energi.</span>
          </div>
        )}
      </div>
    </Card>
  );
}

export default PatternSummary;