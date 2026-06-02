import { useState, useEffect } from "react";
import api from "../lib/api.js";

export function useReflexiveQuestions() {
  const [questions, setQuestions] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.get("/reflexive-questions/pending")
      .then((res) => setQuestions(res.data.data || []))
      .catch(() => {
        // Non-critical — silently handle
      })
      .finally(() => setLoading(false));
  }, []);

  return { questions, loading };
}