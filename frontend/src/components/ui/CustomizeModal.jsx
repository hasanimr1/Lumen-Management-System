import { useEffect, useState } from 'react';
import { Palette, Check, Moon, Sun } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { THEME_PRESETS } from '../../utils/moduleTheme';
import { Modal } from './Modal';
import { Button } from './Button';

export function CustomizeModal({ open, onClose }) {
  const { academy, preferences, updateSettings } = useAuth();
  const [themePreset, setThemePreset] = useState(preferences.themePreset || 'lumen');
  const [darkMode, setDarkMode] = useState(Boolean(preferences.darkMode));
  const [compactMode, setCompactMode] = useState(Boolean(preferences.compactMode));
  const [showBatchPanel, setShowBatchPanel] = useState(preferences.showBatchPanel !== false);
  const [showFeesPanel, setShowFeesPanel] = useState(preferences.showFeesPanel !== false);
  const [showTestsPanel, setShowTestsPanel] = useState(preferences.showTestsPanel !== false);
  const [academyForm, setAcademyForm] = useState({
    name: academy.name || '',
    tagline: academy.tagline || '',
    timings: academy.timings || '',
    principal: academy.principal || '',
  });
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setThemePreset(preferences.themePreset || 'lumen');
    setDarkMode(Boolean(preferences.darkMode));
    setCompactMode(Boolean(preferences.compactMode));
    setShowBatchPanel(preferences.showBatchPanel !== false);
    setShowFeesPanel(preferences.showFeesPanel !== false);
    setShowTestsPanel(preferences.showTestsPanel !== false);
    setAcademyForm({
      name: academy.name || '',
      tagline: academy.tagline || '',
      timings: academy.timings || '',
      principal: academy.principal || '',
    });
  }, [open, academy, preferences]);

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await updateSettings({
        academy: academyForm,
        preferences: {
          themePreset,
          darkMode,
          compactMode,
          showBatchPanel,
          showFeesPanel,
          showTestsPanel,
        },
      });
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Customize Your Portal"
      subtitle="Switch Light or Dark Theme, color palette, academy details, and dashboard panels"
      maxWidth="max-w-xl"
    >
      <form onSubmit={handleSave} className="space-y-5">
        {/* Appearance Mode (Light vs Dark) */}
        <div>
          <p className="text-xs font-display font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-2.5">
            Appearance Mode
          </p>
          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => setDarkMode(false)}
              className={`flex items-center gap-3 p-3 rounded-xl border text-left transition-all cursor-pointer ${
                !darkMode
                  ? 'border-[#0E8F96] bg-teal-50/70 dark:bg-teal-950/40 ring-1 ring-[#0E8F96]'
                  : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700'
              }`}
            >
              <span className="w-8 h-8 rounded-lg bg-amber-100 text-amber-600 flex items-center justify-center shrink-0">
                <Sun className="w-4 h-4" />
              </span>
              <div>
                <p className="text-sm font-display font-semibold text-[#061B3F] dark:text-white">
                  Light Pastel
                </p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">Airy daylight view</p>
              </div>
            </button>

            <button
              type="button"
              onClick={() => setDarkMode(true)}
              className={`flex items-center gap-3 p-3 rounded-xl border text-left transition-all cursor-pointer ${
                darkMode
                  ? 'border-[#0E8F96] bg-teal-50/70 dark:bg-teal-950/50 ring-1 ring-[#0E8F96]'
                  : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700'
              }`}
            >
              <span className="w-8 h-8 rounded-lg bg-indigo-900 text-indigo-300 flex items-center justify-center shrink-0">
                <Moon className="w-4 h-4" />
              </span>
              <div>
                <p className="text-sm font-display font-semibold text-[#061B3F] dark:text-white">
                  Dark Theme
                </p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Evening slate mode
                </p>
              </div>
            </button>
          </div>
        </div>

        {/* Theme Preset Swatches */}
        <div>
          <p className="text-xs font-display font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-2.5 flex items-center gap-1.5">
            <Palette className="w-3.5 h-3.5 text-[#0E8F96]" />
            <span>Accent Palette</span>
          </p>
          <div className="grid grid-cols-2 gap-3">
            {Object.values(THEME_PRESETS).map((preset) => {
              const selected = themePreset === preset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => setThemePreset(preset.id)}
                  className={`flex items-center justify-between gap-3 p-3 rounded-xl border text-left transition-all cursor-pointer ${
                    selected
                      ? 'border-[#0E8F96] bg-teal-50/70 dark:bg-teal-950/40 ring-1 ring-[#0E8F96]'
                      : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700'
                  }`}
                >
                  <div>
                    <p className="text-sm font-display font-semibold text-[#061B3F] dark:text-white">
                      {preset.name}
                    </p>
                    <div className="flex items-center gap-1.5 mt-1.5">
                      {preset.swatch.map((hex) => (
                        <span
                          key={hex}
                          className="w-4 h-4 rounded-full border border-black/10"
                          style={{ backgroundColor: hex }}
                        />
                      ))}
                    </div>
                  </div>
                  {selected && (
                    <span className="w-6 h-6 rounded-full bg-[#0E8F96] text-white flex items-center justify-center shrink-0">
                      <Check className="w-3.5 h-3.5" />
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* Academy Identity */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label
              htmlFor="cust-name"
              className="block text-xs font-display font-semibold text-[#061B3F] dark:text-slate-200 mb-1.5"
            >
              Academy Name
            </label>
            <input
              id="cust-name"
              type="text"
              required
              value={academyForm.name}
              onChange={(e) => setAcademyForm({ ...academyForm, name: e.target.value })}
              className="w-full px-3.5 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-[#0E8F96]"
            />
          </div>
          <div>
            <label
              htmlFor="cust-principal"
              className="block text-xs font-display font-semibold text-[#061B3F] dark:text-slate-200 mb-1.5"
            >
              Principal / Owner Name
            </label>
            <input
              id="cust-principal"
              type="text"
              required
              value={academyForm.principal}
              onChange={(e) => setAcademyForm({ ...academyForm, principal: e.target.value })}
              className="w-full px-3.5 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-[#0E8F96]"
            />
          </div>
          <div>
            <label
              htmlFor="cust-tagline"
              className="block text-xs font-display font-semibold text-[#061B3F] dark:text-slate-200 mb-1.5"
            >
              Tagline
            </label>
            <input
              id="cust-tagline"
              type="text"
              value={academyForm.tagline}
              onChange={(e) => setAcademyForm({ ...academyForm, tagline: e.target.value })}
              className="w-full px-3.5 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-[#0E8F96]"
            />
          </div>
          <div>
            <label
              htmlFor="cust-timings"
              className="block text-xs font-display font-semibold text-[#061B3F] dark:text-slate-200 mb-1.5"
            >
              Evening Timings
            </label>
            <input
              id="cust-timings"
              type="text"
              value={academyForm.timings}
              onChange={(e) => setAcademyForm({ ...academyForm, timings: e.target.value })}
              className="w-full px-3.5 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-[#0E8F96]"
            />
          </div>
        </div>

        {/* Dashboard Panels & Density */}
        <div className="bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 rounded-xl p-4 space-y-3">
          <p className="text-xs font-display font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
            Home Screen Panels
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-sm dark:text-slate-200">
            <label className="flex items-center gap-2.5 cursor-pointer">
              <input
                type="checkbox"
                checked={showFeesPanel}
                onChange={(e) => setShowFeesPanel(e.target.checked)}
                className="w-4 h-4 accent-[#0E8F96]"
              />
              <span>Fee Collection Chart</span>
            </label>
            <label className="flex items-center gap-2.5 cursor-pointer">
              <input
                type="checkbox"
                checked={showBatchPanel}
                onChange={(e) => setShowBatchPanel(e.target.checked)}
                className="w-4 h-4 accent-[#0E8F96]"
              />
              <span>Batch Seat Capacity</span>
            </label>
            <label className="flex items-center gap-2.5 cursor-pointer">
              <input
                type="checkbox"
                checked={showTestsPanel}
                onChange={(e) => setShowTestsPanel(e.target.checked)}
                className="w-4 h-4 accent-[#0E8F96]"
              />
              <span>Recent Weekly Tests</span>
            </label>
            <label className="flex items-center gap-2.5 cursor-pointer">
              <input
                type="checkbox"
                checked={compactMode}
                onChange={(e) => setCompactMode(e.target.checked)}
                className="w-4 h-4 accent-[#0E8F96]"
              />
              <span>Extra Compact Density</span>
            </label>
          </div>
        </div>

        <div className="flex justify-end gap-3 pt-2">
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" variant="primary" disabled={saving}>
            {saving ? 'Saving...' : 'Save Customization'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
