import React, { useState } from "react";
import { PageWrapper, Card, Button, Input, Alert, Badge, LoadingSpinner } from "../components/ui/index.jsx";
import { useAppStore } from "../lib/store.js";
import api from "../lib/api.js";
import { Settings as SettingsIcon, Bot, Key, Bell, User } from "lucide-react";

/**
 * Settings page — User preferences and Telegram connection
 */
export default function Settings() {
  const {
    user,
    apiKey,
    telegramConnected,
    telegramChatId,
    setUser,
    setApiKey,
    setTelegramConnected,
    logout,
  } = useAppStore();

  const [loading, setLoading] = useState(false);
  const [apiKeyInput, setApiKeyInput] = useState(apiKey || "");
  const [testResult, setTestResult] = useState(null);

  const handleTestConnection = async () => {
    if (!apiKeyInput.trim()) return;

    try {
      setLoading(true);
      setTestResult(null);

      // Set API key and test
      setApiKey(apiKeyInput.trim());
      const res = await api.get("/health");

      setTestResult({ success: true, message: "Koneksi berhasil! API dapat diakses." });
    } catch (err) {
      setTestResult({ success: false, message: "Gagal terhubung. Periksa API key kamu." });
      setApiKey(null);
    } finally {
      setLoading(false);
    }
  };

  const handleTelegramConnect = async () => {
    // TODO: Implement Telegram OAuth flow
    // For now, mock the connection
    alert("Fitur koneksi Telegram akan segera hadir. Pastikan server Telegram webhook sudah berjalan.");
  };

  const handleTelegramDisconnect = async () => {
    if (!confirm("Putuskan koneksi Telegram?")) return;

    try {
      setLoading(true);
      // TODO: Call API
      // await api.delete("/telegram/disconnect");

      setTelegramConnected(false, null);
    } catch (err) {
      console.error("[Settings] Telegram disconnect error:", err);
    } finally {
      setLoading(false);
    }
  };

  return (
    <PageWrapper title="Pengaturan" description="Kelola akun dan preferensi">
      {/* API Key Settings */}
      <Card title="Kunci API" description="Gunakan API key untuk autentikasi">
        <div className="space-y-4">
          <p className="text-sm text-gray-600 dark:text-gray-400">
            API key diperlukan untuk mengakses backend FocusFlow AI. Kamu bisa mendapatkan API key dari seed data atau dashboard.
          </p>
          <div className="flex gap-2">
            <input
              type="text"
              value={apiKeyInput}
              onChange={(e) => setApiKeyInput(e.target.value)}
              placeholder="Masukkan API key..."
              className="flex-1 px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-blue-500 font-mono text-sm"
            />
            <Button
              onClick={handleTestConnection}
              loading={loading}
              disabled={!apiKeyInput.trim()}
            >
              Tes Koneksi
            </Button>
          </div>

          {testResult && (
            <Alert variant={testResult.success ? "success" : "error"}>
              {testResult.message}
            </Alert>
          )}

          {apiKey && (
            <div className="flex items-center gap-2 text-sm text-green-600 dark:text-green-400">
              <span>✓</span>
              <span>API key aktif</span>
            </div>
          )}
        </div>
      </Card>

      {/* Telegram Connection */}
      <Card
        title="Koneksi Telegram"
        description="Hubungkan akun Telegram untuk menerima reminder dan ringkasan"
      >
        <div className="space-y-4">
          {telegramConnected ? (
            <div className="space-y-4">
              <div className="flex items-center gap-3 p-4 rounded-lg bg-green-50 dark:bg-green-900/30 border border-green-200 dark:border-green-800">
                <div className="p-2 bg-green-100 dark:bg-green-900/50 rounded-full">
                  <Bot className="w-5 h-5 text-green-600 dark:text-green-400" />
                </div>
                <div className="flex-1">
                  <p className="font-medium text-gray-900 dark:text-white">
                    Telegram Terhubung
                  </p>
                  <p className="text-sm text-gray-500 dark:text-gray-400">
                    Chat ID: {telegramChatId}
                  </p>
                </div>
                <Badge variant="green">Aktif</Badge>
              </div>
              <Button
                variant="danger"
                onClick={handleTelegramDisconnect}
                loading={loading}
              >
                Putuskan Koneksi
              </Button>
            </div>
          ) : (
            <div className="space-y-4">
              <p className="text-sm text-gray-600 dark:text-gray-400">
                Hubungkan akun Telegram untuk menerima reminder tugas, ringkasan harian, dan berinteraksi dengan FocusFlow AI melalui bot Telegram.
              </p>
              <div className="flex items-center gap-3 p-4 rounded-lg bg-gray-50 dark:bg-gray-700/50">
                <div className="p-2 bg-gray-100 dark:bg-gray-600 rounded-full">
                  <Bot className="w-5 h-5 text-gray-500" />
                </div>
                <div className="flex-1">
                  <p className="font-medium text-gray-700 dark:text-gray-300">
                    Belum Terhubung
                  </p>
                  <p className="text-sm text-gray-500 dark:text-gray-400">
                    Hubungkan untuk mengaktifkan fitur Telegram
                  </p>
                </div>
              </div>
              <Button onClick={handleTelegramConnect} disabled>
                <Bot className="w-4 h-4 mr-1" />
                Hubungkan Telegram
              </Button>
              <p className="text-xs text-gray-400">
                ℹ️ Fitur Telegram akan segera hadir
              </p>
            </div>
          )}
        </div>
      </Card>

      {/* Notification Settings */}
      <Card
        title="Notifikasi"
        description="Atur preferensi notifikasi Telegram"
      >
        <div className="space-y-3">
          <label className="flex items-center gap-3">
            <input
              type="checkbox"
              defaultChecked
              className="w-4 h-4 text-blue-600 rounded focus:ring-blue-500"
            />
            <div>
              <p className="font-medium text-gray-900 dark:text-white">
                Ringkasan Harian
              </p>
              <p className="text-sm text-gray-500 dark:text-gray-400">
                Terima ringkasan aktivitas setiap malam pukul 21:00
              </p>
            </div>
          </label>
          <label className="flex items-center gap-3">
            <input
              type="checkbox"
              defaultChecked
              className="w-4 h-4 text-blue-600 rounded focus:ring-blue-500"
            />
            <div>
              <p className="font-medium text-gray-900 dark:text-white">
                Reminder Tugas
              </p>
              <p className="text-sm text-gray-500 dark:text-gray-400">
                Terima pengingat untuk tugas yang dijadwalkan
              </p>
            </div>
          </label>
          <label className="flex items-center gap-3">
            <input
              type="checkbox"
              className="w-4 h-4 text-blue-600 rounded focus:ring-blue-500"
            />
            <div>
              <p className="font-medium text-gray-900 dark:text-white">
                Weekly Summary
              </p>
              <p className="text-sm text-gray-500 dark:text-gray-400">
                Terima ringkasan mingguan setiap hari Senin
              </p>
            </div>
          </label>
        </div>
      </Card>

      {/* About */}
      <Card title="Tentang FocusFlow AI">
        <div className="space-y-2 text-sm text-gray-600 dark:text-gray-400">
          <p><strong>Version:</strong> 1.0.0</p>
          <p><strong>Tech Stack:</strong> React + Tailwind + Express + Prisma</p>
          <p><strong>AI Providers:</strong> Anthropic Claude, OpenAI, OpenRouter</p>
          <p className="mt-4 text-xs">
            FocusFlow AI adalah alat produktivitas dan refleksi, bukan alat diagnostik medis.
            Selalu gunakan bahasa yang aman dan non-klinis.
          </p>
        </div>
      </Card>
    </PageWrapper>
  );
}