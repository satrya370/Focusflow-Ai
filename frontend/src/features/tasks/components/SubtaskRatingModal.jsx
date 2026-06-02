import React, { useState } from "react";
import { Modal, Button } from "../../../components/ui";

const RATING_OPTIONS = [
  { value: 1, emoji: "😫", label: "Sulit - butuh usaha besar" },
  { value: 2, emoji: "😕", label: "Lumayan sulit" },
  { value: 3, emoji: "😐", label: "Netral" },
  { value: 4, emoji: "🙂", label: "Cukup mudah" },
  { value: 5, emoji: "🌟", label: "Sangat mudah - hampir tanpa effort" },
];

/**
 * SubtaskRatingModal - Popup modal for quick subtask difficulty rating
 * @param {boolean} isOpen - Controls modal visibility
 * @param {function} onClose - Callback when modal is closed/dismissed
 * @param {object} subtask - Subtask being rated { id, title }
 * @param {function} onRate - Callback with rating value (1-5)
 */
export function SubtaskRatingModal({ isOpen, onClose, subtask, onRate }) {
  const [selectedRating, setSelectedRating] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  const handleRate = async (rating) => {
    setSelectedRating(rating);
    setSubmitting(true);
    try {
      if (onRate) {
        await onRate(rating);
      }
      onClose();
    } catch (error) {
      console.error("[SubtaskRatingModal] Failed to submit rating:", error);
    } finally {
      setSubmitting(false);
      setSelectedRating(null);
    }
  };

  const handleClose = () => {
    if (!submitting) {
      setSelectedRating(null);
      onClose();
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={handleClose}
      title="Bagaimana rasanya?"
      size="sm"
    >
      <div className="space-y-4">
        <p className="text-sm text-gray-600 dark:text-gray-400 text-center">
          Seberapa sulit menyelesaikan subtask ini?
        </p>

        {subtask?.title && (
          <p className="text-sm font-medium text-gray-800 dark:text-gray-200 text-center px-2">
            "{subtask.title}"
          </p>
        )}

        <div className="flex justify-center gap-3 py-2">
          {RATING_OPTIONS.map((option) => (
            <button
              key={option.value}
              onClick={() => handleRate(option.value)}
              disabled={submitting}
              className={`
                flex flex-col items-center gap-1 p-3 rounded-xl transition-all cursor-pointer
                disabled:opacity-50 disabled:cursor-not-allowed
                ${selectedRating === option.value
                  ? "bg-blue-100 dark:bg-blue-900/30 ring-2 ring-blue-500 scale-110"
                  : "bg-gray-50 dark:bg-gray-700 hover:bg-gray-100 dark:hover:bg-gray-600 hover:scale-105"
                }
              `}
              title={option.label}
            >
              <span className="text-3xl">{option.emoji}</span>
              <span className="text-xs text-gray-500 dark:text-gray-400">
                {option.value}
              </span>
            </button>
          ))}
        </div>

        <div className="flex justify-between text-xs text-gray-400 dark:text-gray-500 px-2">
          <span>Sulit</span>
          <span>Mudah</span>
        </div>
      </div>
    </Modal>
  );
}