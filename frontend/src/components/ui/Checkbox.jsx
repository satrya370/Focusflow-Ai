import React from "react";
import { Check } from "lucide-react";

/**
 * Checkbox component with label
 * @param {boolean} checked - Checked state
 * @param {function} onChange - Change handler
 * @param {string} label - Label text
 * @param {string} description - Optional description text
 * @param {boolean} disabled - Disabled state
 */
export function Checkbox({
  checked,
  onChange,
  label,
  description,
  disabled = false,
  className = "",
}) {
  return (
    <label
      className={`flex items-start gap-3 cursor-pointer ${
        disabled ? "opacity-50 cursor-not-allowed" : ""
      } ${className}`}
    >
      <div className="relative flex items-center justify-center mt-0.5">
        <input
          type="checkbox"
          checked={checked}
          onChange={(e) => onChange(e.target.checked)}
          disabled={disabled}
          className="sr-only"
        />
        <div
          className={`w-5 h-5 rounded border-2 transition-all ${
            checked
              ? "bg-blue-600 border-blue-600"
              : "bg-white dark:bg-gray-700 border-gray-300 dark:border-gray-600"
          } ${!disabled && "hover:border-blue-500"}`}
        >
          {checked && <Check className="w-4 h-4 text-white" strokeWidth={3} />}
        </div>
      </div>
      {(label || description) && (
        <div className="flex-1">
          {label && (
            <div className="text-sm font-medium text-gray-900 dark:text-white">
              {label}
            </div>
          )}
          {description && (
            <div className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
              {description}
            </div>
          )}
        </div>
      )}
    </label>
  );
}
