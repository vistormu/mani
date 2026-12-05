import { useEffect, useRef, useState } from "preact/hooks";
import type { Op } from "../../shared/sync";
import type { Person } from "../../shared/types";
import { PERSON_PALETTE, personColor } from "../format";
import { DentilCornice } from "./Architecture";

interface SettingsModalProps {
  people: Person[];
  ntfyUrl: string;
  onClose: () => void;
  onCommit: (ops: Op[]) => Promise<void>;
}

interface DraftPerson {
  id: string;
  name: string;
  color: string;
  isNew: boolean;
}

export function SettingsModal({ people, ntfyUrl, onClose, onCommit }: SettingsModalProps) {
  const [drafts, setDrafts] = useState<DraftPerson[]>(() =>
    people.map((person, index) => ({
      id: person.id,
      name: person.name,
      color: personColor(person.color, index),
      isNew: false
    }))
  );
  const [deletedIds, setDeletedIds] = useState<string[]>([]);
  const [newName, setNewName] = useState("");
  const [topicUrl, setTopicUrl] = useState(ntfyUrl);
  const [error, setError] = useState<string | null>(null);
  const [testState, setTestState] = useState<"idle" | "sending" | "sent" | "failed">("idle");
  const [saving, setSaving] = useState(false);
  const sentTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => () => {
    if (sentTimer.current) clearTimeout(sentTimer.current);
  }, []);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  const appendDraftPerson = (rawName: string): DraftPerson[] => {
    const trimmed = rawName.trim();
    if (!trimmed) return drafts;
    const nextColor = PERSON_PALETTE[drafts.length % PERSON_PALETTE.length]!;
    const created: DraftPerson = {
      id: crypto.randomUUID(),
      name: trimmed,
      color: nextColor,
      isNew: true
    };
    const next = [...drafts, created];
    setDrafts(next);
    setNewName("");
    return next;
  };

  const cycleColor = (id: string) => {
    setDrafts(prev =>
      prev.map(person => {
        if (person.id !== id) return person;
        const idx = PERSON_PALETTE.indexOf(person.color as (typeof PERSON_PALETTE)[number]);
        const nextColor = PERSON_PALETTE[(idx + 1) % PERSON_PALETTE.length]!;
        return { ...person, color: nextColor };
      })
    );
  };

  const updateName = (id: string, value: string) => {
    setDrafts(prev => prev.map(person => (person.id === id ? { ...person, name: value } : person)));
  };

  const removeDraft = (person: DraftPerson) => {
    setDrafts(prev => prev.filter(p => p.id !== person.id));
    if (!person.isNew) {
      setDeletedIds(prev => [...prev, person.id]);
    }
  };

  const handleSave = async (event: Event) => {
    event.preventDefault();
    setError(null);

    const finalDrafts = newName.trim() ? appendDraftPerson(newName) : drafts;
    const existingById = new Map(people.map(p => [p.id, p]));
    const ops: Op[] = [];

    for (const id of deletedIds) {
      ops.push({ kind: "del", table: "people", id });
    }

    for (const draft of finalDrafts) {
      const trimmed = draft.name.trim();
      const orig = existingById.get(draft.id);
      if (draft.isNew || !orig || orig.name !== trimmed || orig.color !== draft.color) {
        ops.push({
          kind: "put",
          table: "people",
          id: draft.id,
          fields: { name: trimmed, color: draft.color }
        });
      }
    }

    const trimmedUrl = topicUrl.trim();
    if (trimmedUrl !== ntfyUrl) {
      if (trimmedUrl.length > 0) {
        ops.push({ kind: "put", table: "settings", id: "ntfy_url", fields: { value: trimmedUrl } });
      } else {
        ops.push({ kind: "del", table: "settings", id: "ntfy_url" });
      }
    }

    if (ops.length === 0) {
      onClose();
      return;
    }

    setSaving(true);
    try {
      await onCommit(ops);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save settings.");
      // Restore removed people (e.g. sole owner rejected) but keep unsaved name, color and new-person drafts.
      setDrafts(prev => {
        const edited = new Map(prev.map(draft => [draft.id, draft]));
        const existing = people.map((person, index) => edited.get(person.id) ?? {
          id: person.id,
          name: person.name,
          color: personColor(person.color, index),
          isNew: false
        });
        return [...existing, ...prev.filter(draft => draft.isNew)];
      });
      setDeletedIds([]);
    } finally {
      setSaving(false);
    }
  };

  const handleSendTest = async () => {
    setTestState("sending");
    setError(null);
    try {
      const response = await fetch("/api/notify/test", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: topicUrl.trim() || undefined })
      });
      if (!response.ok) {
        const text = await response.text().catch(() => "");
        setTestState("failed");
        setError(text || `Notification failed (${response.status}).`);
        return;
      }
      setTestState("sent");
      if (sentTimer.current) clearTimeout(sentTimer.current);
      sentTimer.current = setTimeout(() => setTestState("idle"), 2500);
    } catch {
      setTestState("failed");
      setError("Could not reach server.");
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end md:items-center justify-center bg-[#1C1610] md:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="settings-modal-title"
      onClick={e => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <form
        onSubmit={handleSave}
        className="settings-sheet surface-vellum w-full md:w-[524px] max-h-[92vh] md:max-h-[90vh] flex flex-col border-t-[1.5px] md:border-[1.5px] border-[#B0893E] shadow-[0_24px_60px_rgba(0,0,0,0.55)] overflow-hidden"
      >
        <DentilCornice compact />

        <div className="flex-1 overflow-y-auto modal-body px-[19px] md:px-7 pt-5 pb-[18px] flex flex-col gap-[17px]">
          {/* Header */}
          <div className="flex items-center justify-between pb-[17px] border-b border-[#6B5D47]/35">
            <h2
              id="settings-modal-title"
              className="font-display font-bold text-[15px] md:text-[17px] tracking-[2.2px] uppercase text-[#1C1610] m-0"
            >
              Settings
            </h2>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close"
              className="btn-surface w-[32px] h-[32px] flex items-center justify-center text-[15px] leading-none"
            >
              ×
            </button>
          </div>

          {/* Household */}
          <div className="flex flex-col gap-2">
            <span className="font-display font-bold text-[10px] tracking-[1.4px] uppercase text-[#6B5D47]">
              Household
            </span>

            {drafts.map(person => (
              <div
                key={person.id}
                className="mani-field flex items-center px-3 gap-2.5"
              >
                <button
                  type="button"
                  aria-label={`Cycle color for ${person.name}`}
                  onClick={() => cycleColor(person.id)}
                  className="w-[10px] h-[10px] rounded-full shrink-0 border-0 p-0 cursor-pointer"
                  style={{ backgroundColor: person.color }}
                />
                <input
                  type="text"
                  aria-label={`Name for ${person.name}`}
                  value={person.name}
                  onInput={e => updateName(person.id, (e.currentTarget as HTMLInputElement).value)}
                  className="flex-1 h-full bg-transparent border-0 outline-none font-body font-medium text-[16px] text-[#1C1610]"
                />
                <button
                  type="button"
                  aria-label={`Remove ${person.name}`}
                  onClick={() => removeDraft(person)}
                  className="w-[24px] h-[24px] flex items-center justify-center bg-transparent border-0 text-[#7D2E20] text-[16px] leading-none cursor-pointer"
                >
                  ×
                </button>
              </div>
            ))}

            <input
              type="text"
              placeholder="+ Add person"
              aria-label="Add person"
              value={newName}
              onInput={e => setNewName((e.currentTarget as HTMLInputElement).value)}
              onKeyDown={e => {
                if (e.key === "Enter" && newName.trim()) {
                  e.preventDefault();
                  appendDraftPerson(newName);
                }
              }}
              className="h-[40px] w-full px-3 bg-transparent border border-dashed border-[#6B5D47]/65 font-body italic text-[15px] text-[#1C1610] placeholder:text-[#6B5D47]/80 outline-none focus:border-[#B0893E]"
            />
          </div>

          <div className="h-px bg-[#6B5D47]/30" />

          {/* Ntfy Topic */}
          <label className="flex flex-col gap-1.5">
            <span className="font-display font-bold text-[10px] tracking-[1.4px] uppercase text-[#6B5D47]">
              Ntfy Topic
            </span>
            <input
              type="url"
              placeholder="https://ntfy.sh/mani-home"
              value={topicUrl}
              onInput={e => setTopicUrl((e.currentTarget as HTMLInputElement).value)}
              className="mani-field w-full px-3 font-body font-medium text-[16px] placeholder:italic placeholder:text-[#6B5D47]/70"
            />
          </label>

          {error && (
            <p role="alert" className="m-0 font-body font-medium text-[14px] text-[#7D2E20]">
              {error}
            </p>
          )}
        </div>

        {/* Footer */}
        <div className="mx-[19px] md:mx-7 pb-6 pt-[17px] border-t border-[#6B5D47]/35 flex items-center justify-between gap-3">
          <button
            type="button"
            disabled={testState === "sending" || saving}
            onClick={handleSendTest}
            className="btn-surface h-[36px] px-4 inline-flex items-center justify-center"
          >
            {testState === "sending" ? "Sending..." : testState === "sent" ? "Sent" : "Send Test"}
          </button>
          <button
            type="submit"
            disabled={saving}
            className="btn-primary h-[36px] px-6 inline-flex items-center justify-center"
          >
            Save
          </button>
        </div>
      </form>
    </div>
  );
}
