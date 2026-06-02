import React, { useState } from "react";
import { Modal, Button, Input, Slider, Checkbox } from "../../../components/ui";

/**
 * Template builder modal - create custom timer template
 * @param {boolean} isOpen - Modal open state
 * @param {function} onClose - Close handler
 * @param {function} onSave - Save handler
 * @param {object} initialData - Initial template data for editing
 */
export function TemplateBuilder({
  isOpen,
  onClose,
  onSave,
  initialData = null,
}) {
  const [formData, setFormData] = useState(
    initialData || {
      name: "",
      workMinutes: 25,
      shortBreakMinutes: 5,
      longBreakMinutes: 15,
      longBreakInterval: 4,
      autoStartBreak: false,
      autoStartWork: false,
      soundEnabled: true,
      notificationEnabled: true,
    }
  );

  const [errors, setErrors] = useState({});

  const handleChange = (field, value) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
    // Clear error for this field
    if (errors[field]) {
      setErrors((prev) => ({ ...prev, [field]: null }));
    }
  };

  const validate = () => {
    const newErrors = {};

    if (!formData.name.trim()) {
      newErrors.name = "Nama template wajib diisi";
    }

    if (formData.workMinutes < 1 || formData.workMinutes > 180) {
      newErrors.workMinutes = "Durasi kerja harus 1-180 menit";
    }

    if (formData.shortBreakMinutes < 1 || formData.shortBreakMinutes > 60) {
      newErrors.shortBreakMinutes = "Istirahat pendek harus 1-60 menit";
    }

    if (formData.longBreakMinutes < 1 || formData.longBreakMinutes > 60) {
      newErrors.longBreakMinutes = "Istirahat panjang harus 1-60 menit";
    }

    if (formData.longBreakInterval < 1 || formData.longBreakInterval > 10) {
      newErrors.longBreakInterval = "Interval harus 1-10 sesi";
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = () => {
    if (validate()) {
      onSave(formData);
      onClose();
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={initialData ? "Edit Template" : "Buat Template Custom"}
      size="lg"
      footer={
        <>
          <Button onClick={onClose} variant="ghost">
            Batal
          </Button>
          <Button onClick={handleSubmit} variant="primary">
            {initialData ? "Simpan Perubahan" : "Buat Template"}
          </Button>
        </>
      }
    >
      <div className="space-y-6">
        {/* Name */}
        <Input
          label="Nama Template"
          placeholder="Contoh: Sprint Malam"
          value={formData.name}
          onChange={(e) => handleChange("name", e.target.value)}
          error={errors.name}
          required
        />

        {/* Work Duration */}
        <Slider
          label="Durasi Kerja"
          value={formData.workMinutes}
          onChange={(val) => handleChange("workMinutes", val)}
          min={1}
          max={180}
          step={1}
          unit=" menit"
          showValue
        />

        {/* Short Break */}
        <Slider
          label="Istirahat Pendek"
          value={formData.shortBreakMinutes}
          onChange={(val) => handleChange("shortBreakMinutes", val)}
          min={1}
          max={60}
          step={1}
          unit=" menit"
          showValue
        />

        {/* Long Break */}
        <Slider
          label="Istirahat Panjang"
          value={formData.longBreakMinutes}
          onChange={(val) => handleChange("longBreakMinutes", val)}
          min={1}
          max={60}
          step={1}
          unit=" menit"
          showValue
        />

        {/* Long Break Interval */}
        <Slider
          label="Sesi Sebelum Istirahat Panjang"
          value={formData.longBreakInterval}
          onChange={(val) => handleChange("longBreakInterval", val)}
          min={1}
          max={10}
          step={1}
          unit=" sesi"
          showValue
        />

        {/* Options */}
        <div className="space-y-3 pt-4 border-t border-gray-200 dark:border-gray-700">
          <h4 className="text-sm font-semibold text-gray-700 dark:text-gray-300">
            Pengaturan
          </h4>

          <Checkbox
            checked={formData.autoStartBreak}
            onChange={(checked) => handleChange("autoStartBreak", checked)}
            label="Mulai istirahat otomatis"
            description="Istirahat dimulai otomatis setelah sesi selesai"
          />

          <Checkbox
            checked={formData.autoStartWork}
            onChange={(checked) => handleChange("autoStartWork", checked)}
            label="Mulai sesi berikutnya otomatis"
            description="Sesi kerja berikutnya dimulai otomatis setelah istirahat"
          />

          <Checkbox
            checked={formData.soundEnabled}
            onChange={(checked) => handleChange("soundEnabled", checked)}
            label="Aktifkan suara notifikasi"
            description="Mainkan suara saat timer selesai"
          />

          <Checkbox
            checked={formData.notificationEnabled}
            onChange={(checked) => handleChange("notificationEnabled", checked)}
            label="Aktifkan notifikasi browser"
            description="Tampilkan notifikasi browser saat timer selesai"
          />
        </div>
      </div>
    </Modal>
  );
}
