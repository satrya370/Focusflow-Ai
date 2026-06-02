import React from "react";
import { Clock, Plus } from "lucide-react";
import { Card, Badge } from "../../../components/ui";
import { BUILTIN_TEMPLATES } from "../../../api/timerTemplate";

/**
 * Template selector - choose timer preset
 * @param {string} selectedId - Selected template ID
 * @param {function} onSelect - Selection handler
 * @param {array} customTemplates - User custom templates
 * @param {function} onCreateCustom - Create custom template handler
 */
export function TemplateSelector({
  selectedId,
  onSelect,
  customTemplates = [],
  onCreateCustom,
}) {
  const allTemplates = [
    ...Object.entries(BUILTIN_TEMPLATES).map(([id, template]) => ({
      id,
      ...template,
      isBuiltin: true,
    })),
    ...customTemplates.map((t) => ({ ...t, isBuiltin: false })),
  ];

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold text-gray-700 dark:text-gray-300">
          Pilih Template
        </h3>
        <button
          onClick={onCreateCustom}
          className="text-xs text-blue-600 hover:text-blue-700 dark:text-blue-400 font-medium flex items-center gap-1 cursor-pointer"
        >
          <Plus className="w-3 h-3" />
          Custom
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
        {allTemplates.map((template) => (
          <button
            key={template.id}
            onClick={() => onSelect(template)}
            className={`text-left p-3 rounded-lg border-2 transition-all cursor-pointer ${
              selectedId === template.id
                ? "border-blue-600 bg-blue-50 dark:bg-blue-900/20"
                : "border-gray-200 dark:border-gray-700 hover:border-gray-300 dark:hover:border-gray-600"
            }`}
          >
            <div className="flex items-start justify-between gap-2">
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  <Clock className="w-4 h-4 text-gray-400 flex-shrink-0" />
                  <span className="font-medium text-sm text-gray-900 dark:text-white truncate">
                    {template.name}
                  </span>
                </div>
                <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                  {template.description}
                </p>
              </div>
              {!template.isBuiltin && (
                <Badge variant="blue" className="text-xs">
                  Custom
                </Badge>
              )}
            </div>
          </button>
        ))}
      </div>
    </div>
  );
}
