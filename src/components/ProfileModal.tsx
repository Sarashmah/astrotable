import React, { useRef, useState } from 'react';
import { Download, Plus, Trash2, Upload, X } from 'lucide-react';
import { useAstroStore } from '../store/useAstroStore';
import { UI_TEXT } from '../i18n/translations';
import { formatLocalDateTime } from '../engine/math';
import { SavedProfile } from '../engine/types';

interface ProfileModalProps {
  open: boolean;
  onClose: () => void;
}

export const ProfileModal: React.FC<ProfileModalProps> = ({ open, onClose }) => {
  const {
    lang,
    profiles,
    activeProfileId,
    saveCurrentAsProfile,
    loadProfile,
    deleteProfile,
    importProfiles,
  } = useAstroStore();
  const t = UI_TEXT[lang];
  const [name, setName] = useState('');
  const [notes, setNotes] = useState('');
  const fileRef = useRef<HTMLInputElement>(null);

  if (!open) return null;

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    saveCurrentAsProfile(name, notes);
    setName('');
    setNotes('');
  };

  const handleExportAll = () => {
    const blob = new Blob([JSON.stringify(profiles, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `astrotable-profiles-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImport = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        if (Array.isArray(parsed)) {
          importProfiles(parsed as SavedProfile[]);
        }
      } catch {
        // ignore invalid json
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-[2px] p-4">
      <div className="w-full max-w-xl obs-panel border obs-border-strong rounded-md shadow-2xl overflow-hidden flex flex-col max-h-[85vh]">
        <div className="flex items-center justify-between px-4 py-2.5 border-b obs-border">
          <h2 className="font-mono-num text-xs font-bold uppercase tracking-wider">
            {t.profiles} ({profiles.length})
          </h2>
          <div className="flex items-center gap-2">
            <button
              onClick={() => fileRef.current?.click()}
              className="flex items-center gap-1 px-2 py-1 rounded border obs-border hover:bg-[var(--bg-hover)] text-[11px] cursor-pointer"
            >
              <Upload className="w-3 h-3" />
              {t.importJson}
            </button>
            <input ref={fileRef} type="file" accept=".json" className="hidden" onChange={handleImport} />
            <button
              onClick={handleExportAll}
              className="flex items-center gap-1 px-2 py-1 rounded border obs-border hover:bg-[var(--bg-hover)] text-[11px] cursor-pointer"
            >
              <Download className="w-3 h-3" />
              {t.exportAllProfiles}
            </button>
            <button
              onClick={onClose}
              className="p-1 rounded hover:bg-[var(--bg-hover)] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Save current form */}
        <form onSubmit={handleSave} className="p-3 border-b obs-border bg-[var(--bg-elevated)]/60 space-y-2">
          <div className="flex gap-2">
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={t.profileNamePlaceholder}
              className="flex-1 px-2.5 py-1.5 rounded obs-panel border obs-border text-xs outline-none focus:border-[var(--accent-primary)]"
            />
            <button
              type="submit"
              className="flex items-center gap-1 px-3 py-1.5 rounded bg-[var(--accent-primary)] text-white text-xs font-medium hover:opacity-90 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              {t.saveProfile}
            </button>
          </div>
          <input
            type="text"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder={t.profileNotesPlaceholder}
            className="w-full px-2.5 py-1 rounded obs-panel border obs-border text-xs outline-none focus:border-[var(--accent-primary)]"
          />
        </form>

        {/* Profiles list */}
        <div className="flex-1 overflow-y-auto divide-y divide-[var(--border-hairline)]">
          {profiles.length === 0 ? (
            <div className="p-8 text-center text-xs text-[var(--text-muted)]">{t.noProfiles}</div>
          ) : (
            profiles.map((p) => {
              const isActive = p.id === activeProfileId;
              return (
                <div
                  key={p.id}
                  className={`flex items-center justify-between px-4 py-2.5 hover:bg-[var(--bg-hover)]/70 transition-colors ${
                    isActive ? 'bg-[var(--accent-primary)]/10' : ''
                  }`}
                >
                  <button
                    onClick={() => {
                      loadProfile(p.id);
                      onClose();
                    }}
                    className="flex-1 text-left cursor-pointer"
                  >
                    <div className="flex items-center gap-2">
                      <span className="font-medium text-xs text-[var(--text-primary)]">{p.name}</span>
                      {isActive && (
                        <span className="text-[10px] font-mono-num px-1.5 py-0.2 rounded bg-[var(--accent-primary)]/20 text-[var(--accent-primary)]">
                          ACTIVE
                        </span>
                      )}
                    </div>
                    <div className="mt-0.5 font-mono-num text-[11px] text-[var(--text-secondary)]">
                      {formatLocalDateTime(
                        new Date(p.utcIso),
                        p.location.timezone,
                        p.location.manualUtcOffsetMinutes
                      )}{' '}
                      · {lang === 'zh' ? p.location.name : p.location.nameEn || p.location.name} (
                      {p.location.latitude.toFixed(2)}°, {p.location.longitude.toFixed(2)}°)
                    </div>
                    {p.notes && (
                      <div className="mt-0.5 text-[11px] text-[var(--text-muted)]">{p.notes}</div>
                    )}
                  </button>
                  <button
                    onClick={() => deleteProfile(p.id)}
                    className="p-1.5 rounded text-[var(--text-muted)] hover:text-[var(--accent-red)] hover:bg-[var(--accent-red)]/10 cursor-pointer"
                    title="Delete"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};
