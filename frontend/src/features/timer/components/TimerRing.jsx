import React from "react";

/**
 * SVG circular progress ring for timer
 * @param {number} progress - Progress percentage (0-100)
 * @param {number} size - Ring diameter in pixels
 * @param {number} strokeWidth - Ring stroke width
 * @param {string} color - Ring color (blue, green, red, yellow, purple)
 * @param {React.ReactNode} children - Content inside the ring
 */
export function TimerRing({
  progress = 0,
  size = 240,
  strokeWidth = 8,
  color = "blue",
  children,
  className = "",
}) {
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (progress / 100) * circumference;

  const colors = {
    blue: "#2563EB",
    green: "#16A34A",
    red: "#DC2626",
    yellow: "#EAB308",
    purple: "#9333EA",
    amber: "#F59E0B",
  };

  // Change color to amber when < 20% remaining
  const ringColor = progress > 80 ? colors.amber : colors[color];

  return (
    <div className={`relative inline-flex items-center justify-center ${className}`}>
      <svg width={size} height={size} className="transform -rotate-90">
        {/* Background circle */}
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="currentColor"
          strokeWidth={strokeWidth}
          className="text-gray-200 dark:text-gray-700"
        />
        {/* Progress circle */}
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={ringColor}
          strokeWidth={strokeWidth}
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          strokeLinecap="round"
          className="transition-all duration-1000 ease-linear"
        />
      </svg>
      {/* Content inside ring */}
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        {children}
      </div>
    </div>
  );
}
