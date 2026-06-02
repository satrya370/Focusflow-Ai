import React from "react";
import { Card, Badge } from "../../../components/ui/index.jsx";
import { MessageCircle } from "lucide-react";

/**
 * Props: { question }
 * question shape: { id, question, createdAt }
 */
export default function ReflexiveQuestionCard({ question }) {
  if (!question) return null;

  return (
    <Card className="border-l-4 border-l-yellow-400">
      <div className="flex items-center gap-2 mb-2">
        <MessageCircle className="w-4 h-4 text-yellow-500" />
        <span className="text-sm font-medium text-gray-700 dark:text-gray-200">
          Pertanyaan Reflektif
        </span>
        <Badge variant="yellow">AI</Badge>
      </div>
      <p className="text-gray-800 dark:text-gray-100 text-sm">
        {question.question}
      </p>
    </Card>
  );
}
