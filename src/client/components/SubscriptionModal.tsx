import { useEffect, useState } from "preact/hooks";
import { cycle } from "../../shared/recurrence";
import type { Op } from "../../shared/sync";
import type { Person, Subscription, Unit } from "../../shared/types";
import { parseEuroCents, personColor } from "../format";
import { DentilCornice } from "./Architecture";

interface SubscriptionModalProps {
  subscription: Subscription | null;
  people: Person[];
  defaultPersonIds: string[];
  today: string;
  onClose: () => void;
  onCommit: (ops: Op[]) => Promise<void>;
}

const UNITS: { value: Unit; label: string }[] = [
  { value: "day", label: "Days" },
  { value: "week", label: "Weeks" },
  { value: "month", label: "Months" },
  { value: "year", label: "Years" }
];

export function SubscriptionModal({
  subscription,
  people,
  defaultPersonIds,
  today,
  onClose,
  onCommit
}: SubscriptionModalProps) {
  const isEdit = subscription !== null;
  const initialNextPayment = subscription ? cycle(subscription, today).renewal : today;

  const [name, setName] = useState(subscription?.name ?? "");
  const [amount, setAmount] = useState(subscription ? (subscription.amount_cents / 100).toFixed(2) : "");
  const [everyN, setEveryN] = useState(String(subscription?.every_n ?? 1));
  const [unit, setUnit] = useState<Unit>(subscription?.unit ?? "month");
  const [nextPayment, setNextPayment] = useState(initialNextPayment);
  const [remindBefore, setRemindBefore] = useState(
    subscription ? (subscription.notify_days_before === null ? "" : String(subscription.notify_days_before)) : "3"
  );
  const [personIds, setPersonIds] = useState<string[]>(
    subscription ? [...subscription.person_ids] : [...defaultPersonIds]
  );
  const [active, setActive] = useState(subscription?.active ?? true);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  const togglePerson = (id: string) => {
    setPersonIds(prev => (prev.includes(id) ? prev.filter(p => p !== id) : [...prev, id]));
  };

  const handleSubmit = async (event: Event) => {
    event.preventDefault();
    setError(null);

    const amountCents = parseEuroCents(amount);
    if (amountCents === null) {
      setError("Enter a valid amount in euros.");
      return;
    }

    const parsedEveryN = Number(everyN.trim());
    if (!Number.isInteger(parsedEveryN) || parsedEveryN <= 0) {
      setError("Recurrence interval must be a positive whole number.");
      return;
    }

    const trimmedRemind = remindBefore.trim();
    let notifyDays: number | null = null;
    if (trimmedRemind.length > 0) {
      const parsedDays = Number(trimmedRemind);
      if (!Number.isInteger(parsedDays) || parsedDays < 0) {
        setError("Reminder days must be 0 or greater.");
        return;
      }
      notifyDays = parsedDays;
    }

    const anchorDate =
      subscription && nextPayment === initialNextPayment ? subscription.anchor_date : nextPayment;

    setSaving(true);
    try {
      const id = subscription?.id ?? crypto.randomUUID();
      await onCommit([
        {
          kind: "put",
          table: "subscriptions",
          id,
          fields: {
            name: name.trim(),
            amount_cents: amountCents,
            every_n: parsedEveryN,
            unit,
            anchor_date: anchorDate,
            person_ids: personIds,
            notify_days_before: notifyDays,
            active
          }
        }
      ]);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save subscription.");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!subscription) return;
    setSaving(true);
    setError(null);
    try {
      await onCommit([{ kind: "del", table: "subscriptions", id: subscription.id }]);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not delete subscription.");
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end md:items-center justify-center bg-[#1C1610] md:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="sub-modal-title"
      onClick={e => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <form
        onSubmit={handleSubmit}
        className="subscription-sheet surface-vellum w-full md:w-[524px] max-h-[92vh] md:max-h-[90vh] flex flex-col border-t-[1.5px] md:border-[1.5px] border-[#B0893E] shadow-[0_24px_60px_rgba(0,0,0,0.55)] overflow-hidden"
      >
        <DentilCornice compact />

        <div className="flex-1 overflow-y-auto modal-body px-[19px] md:px-7 pt-5 pb-[18px] flex flex-col gap-4">
          {/* Header */}
          <div className="flex items-center justify-between pb-[17px] border-b border-[#6B5D47]/35">
            <h2
              id="sub-modal-title"
              className="font-display font-bold text-[15px] md:text-[17px] tracking-[2.2px] uppercase text-[#1C1610] m-0"
            >
              {isEdit ? "Edit Subscription" : "Add Subscription"}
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

          {/* Name */}
          <label className="flex flex-col gap-1.5">
            <span className="font-display font-bold text-[10px] tracking-[1.4px] uppercase text-[#6B5D47]">
              Name
            </span>
            <input
              type="text"
              required
              autoFocus
              name="subscriptionName"
              value={name}
              onInput={e => setName((e.currentTarget as HTMLInputElement).value)}
              className="mani-field w-full px-3 font-body font-medium text-[16px]"
            />
          </label>

          {/* Amount + Every */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <label className="flex flex-col gap-1.5">
              <span className="font-display font-bold text-[10px] tracking-[1.4px] uppercase text-[#6B5D47]">
                Amount
              </span>
              <div className="mani-field flex items-center px-3 gap-2">
                <span className="font-display text-[15px] text-[#6B5D47] select-none">€</span>
                <input
                  type="text"
                  inputMode="decimal"
                  required
                  value={amount}
                  onInput={e => setAmount((e.currentTarget as HTMLInputElement).value)}
                  className="w-full h-full bg-transparent border-0 outline-none font-display font-bold text-[15px] text-[#1C1610]"
                />
              </div>
            </label>

            <div className="flex flex-col gap-1.5">
              <span className="font-display font-bold text-[10px] tracking-[1.4px] uppercase text-[#6B5D47]">
                Every
              </span>
              <div className="flex items-center gap-2">
                <input
                  type="number"
                  min={1}
                  step={1}
                  required
                  aria-label="Every count"
                  value={everyN}
                  onInput={e => setEveryN((e.currentTarget as HTMLInputElement).value)}
                  className="mani-field w-[58px] shrink-0 px-3 font-display font-bold text-[15px] text-center"
                />
                <select
                  aria-label="Recurrence unit"
                  value={unit}
                  onChange={e => setUnit((e.currentTarget as HTMLSelectElement).value as Unit)}
                  className="mani-field mani-select flex-1 pl-3 font-body font-medium text-[16px] cursor-pointer"
                >
                  {UNITS.map(u => (
                    <option key={u.value} value={u.value}>
                      {u.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          {/* Next Payment + Remind Before */}
          <div className="grid grid-cols-2 gap-3 md:gap-4">
            <label className="flex flex-col gap-1.5">
              <span className="font-display font-bold text-[10px] tracking-[1.4px] uppercase text-[#6B5D47]">
                Next Payment
              </span>
              <div className="mani-date">
              <input
                type="date" aria-label="Next Payment"
                required
                value={nextPayment}
                onInput={e => setNextPayment((e.currentTarget as HTMLInputElement).value)}
                className="mani-field w-full px-3 font-body font-medium text-[15px] md:text-[16px]"
              />
                <span aria-hidden="true">{nextPayment}</span>
              </div>
            </label>

            <label className="flex flex-col gap-1.5">
              <span className="font-display font-bold text-[10px] tracking-[1.4px] uppercase text-[#6B5D47]">
                Remind Before
              </span>
              <div className="mani-field flex items-center px-3 gap-2">
                <input
                  type="number"
                  min={0}
                  step={1}
                  value={remindBefore}
                  onInput={e => setRemindBefore((e.currentTarget as HTMLInputElement).value)}
                  className="w-full h-full bg-transparent border-0 outline-none font-display font-bold text-[15px] text-[#1C1610]"
                />
                <span className="font-display font-bold text-[10px] tracking-[1.2px] uppercase text-[#6B5D47] shrink-0 select-none">
                  Days
                </span>
              </div>
            </label>
          </div>

          {/* People */}
          <div className="flex flex-col gap-2">
            <span className="font-display font-bold text-[10px] tracking-[1.4px] uppercase text-[#6B5D47]">
              People
            </span>
            <div className="flex flex-wrap gap-2">
              {people.map((person, index) => {
                const selected = personIds.includes(person.id);
                const dotColor = selected ? "#E8D29B" : personColor(person.color, index);
                return (
                  <button
                    key={person.id}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => togglePerson(person.id)}
                    className={
                      selected
                        ? "h-[30px] px-3.5 inline-flex items-center gap-2 font-display font-bold text-[10px] tracking-[1.4px] uppercase bg-[#7D2E20] text-[#FAF5E8] border border-[#7D2E20] cursor-pointer"
                        : "h-[30px] px-3.5 inline-flex items-center gap-2 font-display font-bold text-[10px] tracking-[1.4px] uppercase surface-travertine text-[#1C1610] border border-[#6B5D47]/45 cursor-pointer"
                    }
                  >
                    <span
                      className="w-[6px] h-[6px] rounded-full shrink-0"
                      style={{ backgroundColor: dotColor }}
                    />
                    {person.name}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Active toggle */}
          <div className="flex items-center justify-between pt-2">
            <span className="font-display font-bold text-[10px] tracking-[1.4px] uppercase text-[#1C1610]">
              Active
            </span>
            <button
              type="button"
              role="switch"
              aria-checked={active}
              aria-label="Active"
              onClick={() => setActive(v => !v)}
              className={`relative w-[39px] h-[21px] rounded-full border transition-colors cursor-pointer ${
                active
                  ? "bg-[#7D2E20] border-[#7D2E20]"
                  : "bg-[#E4DAC6] border-[#6B5D47]/55"
              }`}
            >
              <span
                className={`block w-[16px] h-[16px] rounded-full bg-[#FAF5E8] shadow-sm transition-transform ${
                  active ? "translate-x-[19px]" : "translate-x-[2px]"
                }`}
              />
            </button>
          </div>

          {error && (
            <p role="alert" className="m-0 font-body font-medium text-[14px] text-[#7D2E20]">
              {error}
            </p>
          )}
        </div>

        {/* Footer */}
        <div className="mx-[19px] md:mx-7 pb-6 pt-[17px] border-t border-[#6B5D47]/35 flex items-center justify-between gap-3">
          <div>
            {isEdit && (
              <button
                type="button"
                disabled={saving}
                onClick={handleDelete}
                className="btn-danger h-[36px] px-[14px] inline-flex items-center justify-center"
              >
                Delete
              </button>
            )}
          </div>
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              disabled={saving}
              onClick={onClose}
              className="btn-surface h-[36px] px-4 inline-flex items-center justify-center"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="btn-primary h-[36px] px-5 inline-flex items-center justify-center"
            >
              Save
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}
