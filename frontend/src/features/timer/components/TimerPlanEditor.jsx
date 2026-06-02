import React from "react";
import { Button, Checkbox, Input, Modal } from "../../../components/ui";
import { getTimerTemplates } from "../../../api/timerTemplate";

const DEFAULT_PLAN = {
  templateId: "",
  workMinutes: 25,
  shortBreakMinutes: 5,
  soundEnabled: true,
  notificationEnabled: true,
};

// Fields to coerce to number (empty string → null)
const numericFields = ["workMinutes", "shortBreakMinutes"];

const toFormData = (plan) => ({
  ...DEFAULT_PLAN,
  ...(plan || {}),
  templateId: plan?.templateId || "",
});

const toPayload = (formData) => {
  const payload = { templateId: formData.templateId || null };
  for (const field of numericFields) {
    payload[field] = formData[field] === "" ? null : Number(formData[field]);
  }
  // Always include toggles
  payload.soundEnabled = formData.soundEnabled;
  payload.notificationEnabled = formData.notificationEnabled;
  return payload;
};

export function TimerPlanEditor({ isOpen, onClose, title, initialPlan, onSave }) {
  const [formData, setFormData] = React.useState(toFormData(initialPlan));
  const [templates, setTemplates] = React.useState([]);
  const [saving, setSaving] = React.useState(false);

  React.useEffect(() => {
    setFormData(toFormData(initialPlan));
  }, [initialPlan, isOpen]);

  React.useEffect(() => {
    if (!isOpen) return;
    getTimerTemplates({ isActive: true })
      .then((res) => setTemplates(res.data || []))
      .catch(() => setTemplates([]));
  }, [isOpen]);

  const updateField = (field, value) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
  };

  const handleTemplateChange = (templateId) => {
    const template = templates.find((item) => item.id === templateId);
    setFormData((prev) => ({
      ...prev,
      templateId,
      workMinutes: template?.workMinutes ?? prev.workMinutes,
      shortBreakMinutes: template?.shortBreakMinutes ?? prev.shortBreakMinutes,
    }));
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      await onSave(toPayload(formData));
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={title || "Pengaturan Timer"}
      size="lg"
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>Batal</Button>
          <Button onClick={handleSave} loading={saving}>Simpan</Button>
        </>
      }
    >
      <div className="space-y-4">
        <div className="space-y-1">
          <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">
            Template
          </label>
          <select
            value={formData.templateId}
            onChange={(event) => handleTemplateChange(event.target.value)}
            className="w-full px-3 py-2 rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            <option value="">Manual</option>
            {templates.map((template) => (
              <option key={template.id} value={template.id}>{template.name}</option>
            ))}
          </select>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <Input
            label="Durasi fokus (menit)"
            type="number"
            min={1}
            max={120}
            value={formData.workMinutes}
            onChange={(event) => updateField("workMinutes", event.target.value)}
          />
          <Input
            label="Istirahat (menit)"
            type="number"
            min={0}
            max={60}
            value={formData.shortBreakMinutes}
            onChange={(event) => updateField("shortBreakMinutes", event.target.value)}
          />
          <p className="text-xs text-gray-400 -mt-2">
            Setel 0 untuk menonaktifkan istirahat antar sub-tugas
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
          <Checkbox
            checked={formData.soundEnabled}
            onChange={(checked) => updateField("soundEnabled", checked)}
            label="Aktifkan suara"
          />
          <Checkbox
            checked={formData.notificationEnabled}
            onChange={(checked) => updateField("notificationEnabled", checked)}
            label="Aktifkan notifikasi"
          />
        </div>
      </div>
    </Modal>
  );
}
