import React, { useState, useEffect } from "react";
import { PageWrapper, Card, Button, Textarea, Badge, Select, LoadingSpinner, EmptyState } from "../components/ui/index.jsx";
import { smartDateLabel, timeAgo, MOOD_LABELS } from "../lib/utils.js";
import { fetchJournals as fetchJournalsApi, createJournal as createJournalApi } from "../api/journals.js";
import { BookOpen, Send, Star } from "lucide-react";

const MOOD_OPTIONS = [
  { value: "focused", label: "🎯 Fokus" },
  { value: "energetic", label: "⚡ Bersemangat" },
  { value: "calm", label: "🧘 Tenang" },
  { value: "motivated", label: "🔥 Termotivasi" },
  { value: "anxious", label: "😰 Cemas" },
  { value: "frustrated", label: "😤 Frustasi" },
  { value: "tired", label: "😴 Lelah" },
  { value: "overwhelmed", label: "🌊 Kewalahan" },
];

/**
 * Journal page — Write and review journal entries
 */
export default function Journal() {
  const [journals, setJournals] = useState([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [newContent, setNewContent] = useState("");
  const [newMood, setNewMood] = useState("");
  const [newStress, setNewStress] = useState("");
  const [reviewing, setReviewing] = useState(null);

  useEffect(() => {
    fetchJournals();
  }, []);

  const fetchJournals = async () => {
    try {
      setLoading(true);
      const res = await fetchJournalsApi({ limit: 20 });
      if (res?.data) {
        setJournals(res.data);
      }
    } catch (err) {
      console.error("[Journal] Error:", err);
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!newContent.trim()) return;

    try {
      setSubmitting(true);
      const res = await createJournalApi({
        content: newContent,
        mood: newMood || null,
        stress: newStress ? Number(newStress) : null,
      });
      if (res?.data) {
        setJournals([res.data, ...journals]);
      }
      setNewContent("");
      setNewMood("");
      setNewStress("");
    } catch (err) {
      console.error("[Journal] Error:", err);
    } finally {
      setSubmitting(false);
    }
  };

  const handleReview = async (journalId) => {
    try {
      setReviewing(journalId);
      // TODO: Call API
      // await api.post(`/journals/${journalId}/review`);

      // Simulate review delay
      await new Promise((r) => setTimeout(r, 1000));
      setReviewing(null);
    } catch (err) {
      console.error("[Journal] Review error:", err);
      setReviewing(null);
    }
  };

  if (loading) {
    return (
      <PageWrapper title="Jurnal" description="Refleksi dan catat progressmu">
        <div className="flex items-center justify-center py-20">
          <LoadingSpinner size="lg" />
        </div>
      </PageWrapper>
    );
  }

  return (
    <PageWrapper
      title="Jurnal"
      description="Refleksi dan catat progressmu setiap hari"
      actions={
        <Badge variant="blue">{journals.length} entri</Badge>
      }
    >
      {/* Write New Entry */}
      <Card title="Tulis Entri Baru">
        <form onSubmit={handleSubmit} className="space-y-4">
          <Textarea
            placeholder="Apa yang kamu kerjakan hari ini? Apa yang berjalan baik? Apa yang jadi penghalang? Ceritakan di sini..."
            value={newContent}
            onChange={(e) => setNewContent(e.target.value)}
            rows={5}
            required
          />
          <div className="flex items-center justify-between">
            <Select
              value={newMood}
              onChange={(e) => setNewMood(e.target.value)}
              options={MOOD_OPTIONS}
              placeholder="Pilih mood (opsional)"
              className="w-48"
            />
            <div className="flex items-center gap-3 flex-1">
              <label className="text-sm text-gray-600 dark:text-gray-400 whitespace-nowrap">
                Tingkat Stres
              </label>
              <input
                type="range"
                min="1"
                max="10"
                value={newStress || 5}
                onChange={(e) => setNewStress(Number(e.target.value))}
                className="flex-1 h-2 bg-gray-200 rounded-lg appearance-none cursor-pointer dark:bg-gray-700 accent-blue-600"
              />
              <span className="text-sm font-medium text-gray-900 dark:text-white w-6 text-center">
                {newStress || "—"}
              </span>
            </div>
            <Button type="submit" loading={submitting}>
              <Send className="w-4 h-4 mr-1" />
              Simpan
            </Button>
          </div>
        </form>
      </Card>

      {/* Journal Entries */}
      {journals.length === 0 ? (
        <EmptyState
          icon={BookOpen}
          title="Belum ada entri jurnal"
          description="Tulis entri pertamamu untuk memulai refleksi."
        />
      ) : (
        <div className="space-y-4">
          <h2 className="text-lg font-semibold text-gray-900 dark:text-white">
            Riwayat Jurnal
          </h2>
          {journals.map((journal) => (
            <Card key={journal.id}>
              <div className="flex items-start justify-between gap-4">
                <div className="flex-1">
                  <div className="flex items-center gap-2 mb-2">
                    <span className="text-sm text-gray-500 dark:text-gray-400">
                      {smartDateLabel(journal.createdAt)}
                    </span>
                    {journal.mood && (
                      <Badge variant="blue">
                        {MOOD_LABELS[journal.mood]}
                      </Badge>
                    )}
                    {journal.stress && (
                      <Badge variant="orange">
                        Stres: {journal.stress}/10
                      </Badge>
                    )}
                  </div>
                  <p className="text-gray-900 dark:text-gray-100 whitespace-pre-wrap">
                    {journal.content}
                  </p>
                  {journal.tags?.length > 0 && (
                    <div className="flex gap-2 mt-2">
                      {journal.tags.map((tag) => (
                        <span
                          key={tag}
                          className="px-2 py-0.5 text-xs rounded-full bg-gray-100 dark:bg-gray-700 text-gray-600 dark:text-gray-400"
                        >
                          #{tag}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              {/* AI Review Button */}
              <div className="mt-4 pt-4 border-t border-gray-100 dark:border-gray-700">
                {!journal.reviewedAt ? (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => handleReview(journal.id)}
                    loading={reviewing === journal.id}
                    disabled={reviewing !== null}
                  >
                    <Star className="w-4 h-4 mr-1" />
                    Minta AI Review
                  </Button>
                ) : (
                  <p className="text-sm text-green-600 dark:text-green-400">
                    ✓ Sudah di-review oleh AI
                  </p>
                )}
              </div>
            </Card>
          ))}
        </div>
      )}
    </PageWrapper>
  );
}