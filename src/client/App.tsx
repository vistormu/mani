import { useCallback, useEffect, useMemo, useState } from "preact/hooks";
import { daysBetween } from "../shared/dates";
import { cycle } from "../shared/recurrence";
import { stats } from "../shared/stats";
import type { Op } from "../shared/sync";
import type { Person, Subscription } from "../shared/types";
import { DentilCornice, GearIcon, IonicPilaster, OrnamentalDivider } from "./components/Architecture";
import { SettingsModal } from "./components/SettingsModal";
import { SubscriptionModal } from "./components/SubscriptionModal";
import { formatCadence, formatCurrency, formatRenewal, localToday, personColor, progressFillBackground } from "./format";
import { syncClient, type ClientStoreState } from "./sync";

const URGENT_DAYS = 3;

export function App() {
  const [store, setStore] = useState<ClientStoreState>(() => syncClient.getSnapshot());
  const [selectedPersonId, setSelectedPersonId] = useState<string | null>(null);
  const [editingSub, setEditingSub] = useState<Subscription | "new" | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);

  useEffect(() => {
    const unsubscribe = syncClient.subscribe(() => setStore(syncClient.getSnapshot()));
    void syncClient.start();
    return () => {
      unsubscribe();
      syncClient.stop();
    };
  }, []);

  const [today, setToday] = useState(localToday);

  // Keep "today" fresh for long-lived tabs: on return to the app and at local midnight.
  useEffect(() => {
    const refresh = () => setToday(localToday());
    const onVisible = () => { if (document.visibilityState === "visible") refresh(); };
    document.addEventListener("visibilitychange", onVisible);
    const now = new Date();
    const nextMidnight = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1).getTime();
    const timer = setTimeout(refresh, nextMidnight - now.getTime() + 1000);
    return () => {
      document.removeEventListener("visibilitychange", onVisible);
      clearTimeout(timer);
    };
  }, [today]);

  const livePeople = useMemo(
    () =>
      store.state.people
        .filter(p => !p.deleted)
        .sort((a, b) => a.created_at.localeCompare(b.created_at) || a.name.localeCompare(b.name)),
    [store.state.people]
  );

  // Clear filter if the filtered person was deleted.
  useEffect(() => {
    if (selectedPersonId && !livePeople.some(p => p.id === selectedPersonId)) {
      setSelectedPersonId(null);
    }
  }, [livePeople, selectedPersonId]);

  const peopleById = useMemo(() => new Map<string, Person>(livePeople.map(p => [p.id, p])), [livePeople]);
  const personColorById = useMemo(
    () => new Map<string, string>(livePeople.map((p, index) => [p.id, personColor(p.color, index)])),
    [livePeople]
  );

  const ntfyUrl = useMemo(() => {
    const row = store.state.settings.find(s => s.id === "ntfy_url" && !s.deleted);
    return typeof row?.value === "string" ? row.value : "";
  }, [store.state.settings]);

  const liveSubs = useMemo(
    () => store.state.subscriptions.filter(s => !s.deleted),
    [store.state.subscriptions]
  );

  const visibleSubs = useMemo(() => {
    const filtered = selectedPersonId
      ? liveSubs.filter(s => s.person_ids.includes(selectedPersonId))
      : liveSubs;

    const withCycle = filtered.map(sub => {
      const c = cycle(sub, today);
      const days = daysBetween(today, c.renewal);
      const urgent = sub.active && (days <= URGENT_DAYS || (sub.notify_days_before !== null && days <= sub.notify_days_before));
      return { sub, cycle: c, days, urgent };
    });

    return withCycle.sort((a, b) => {
      if (a.sub.active !== b.sub.active) return a.sub.active ? -1 : 1;
      if (a.sub.active) {
        const cmp = a.cycle.renewal.localeCompare(b.cycle.renewal);
        if (cmp !== 0) return cmp;
      }
      return a.sub.name.localeCompare(b.sub.name);
    });
  }, [liveSubs, selectedPersonId, today]);

  const totals = useMemo(
    () => stats(liveSubs, selectedPersonId ?? undefined),
    [liveSubs, selectedPersonId]
  );

  const formOpen = editingSub !== null || settingsOpen;
  const closeForms = useCallback(() => {
    setEditingSub(null);
    setSettingsOpen(false);
  }, []);

  const commit = (ops: Op[]) => syncClient.commit(ops);

  const syncDotColor =
    store.status === "synced"
      ? "#8FB974"
      : store.status === "syncing"
        ? "#E8D29B"
        : "#C04B37";

  const defaultPersonIds = useMemo(() => {
    if (selectedPersonId) return [selectedPersonId];
    return livePeople.map(p => p.id);
  }, [livePeople, selectedPersonId]);

  return (
    <div className="min-h-screen w-full surface-travertine md:py-8 md:px-4 flex flex-col items-center">
      {/* Main Pavilion Container */}
      <div className="w-full md:max-w-[840px] flex flex-col pavilion-shadow">
        <DentilCornice />

        {/* Header Band with Arched Fresco Lunette */}
        <header className="surface-travertine px-[15px] py-3 md:px-7 md:py-5">
          <div className="fresco-lunette h-[184px] md:h-[206px] flex flex-col justify-between px-[18px] py-[16px] md:px-7 md:py-6">
            {/* Top Bar */}
            <div className="flex items-center justify-between gap-2 px-4 md:px-7">
              {formOpen ? (
                <button
                  type="button"
                  onClick={closeForms}
                  aria-label="Back to ledger"
                  className="h-[32px] px-3 md:px-3.5 bg-[#1C1610]/82 border border-[#E8D29B]/75 inline-flex items-center gap-2 cursor-pointer"
                  data-sync-status={store.status}
                >
                  <span className="font-display font-bold text-[15px] md:text-[17px] tracking-[2.2px] uppercase text-[#FAF5E8] leading-none">
                    MANI
                  </span>
                  <span
                    aria-hidden="true"
                    className="w-[6px] h-[6px] rounded-full shrink-0"
                    style={{ backgroundColor: syncDotColor }}
                  />
                  <span aria-hidden="true" className="hidden md:inline font-body italic text-[14px] text-[#E8D29B]/90 leading-none">
                    {store.status}
                  </span>
                </button>
              ) : (
                <div
                  className="h-[32px] px-3 md:px-3.5 bg-[#1C1610]/82 border border-[#E8D29B]/75 inline-flex items-center gap-2"
                  data-sync-status={store.status}
                >
                  <span className="font-display font-bold text-[15px] md:text-[17px] tracking-[2.2px] uppercase text-[#FAF5E8] leading-none">
                    MANI
                  </span>
                  <span
                    aria-label={`Sync status: ${store.status}`}
                    className="w-[6px] h-[6px] rounded-full shrink-0"
                    style={{ backgroundColor: syncDotColor }}
                  />
                  <span className="hidden md:inline font-body italic text-[14px] text-[#E8D29B]/90 leading-none">
                    {store.status}
                  </span>
                </div>
              )}

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => { setEditingSub(null); setSettingsOpen(true); }}
                  aria-label="Settings"
                  className="btn-secondary h-[32px] w-[32px] md:w-auto md:px-3.5 inline-flex items-center justify-center gap-1.5"
                >
                  <GearIcon />
                  <span className="hidden md:inline">Settings</span>
                </button>
                <button
                  type="button"
                  onClick={() => { setSettingsOpen(false); setEditingSub("new"); }}
                  className="btn-primary h-[32px] px-3.5 md:px-4 inline-flex items-center justify-center"
                >
                  + Add
                </button>
              </div>
            </div>

            {/* Monthly & Yearly Totals */}
            <div className="flex items-end justify-between gap-4">
              <div className="flex flex-col">
                <span className="font-display font-bold text-[10px] tracking-[1.4px] uppercase text-[#E8D29B]">
                  Monthly
                </span>
                <span
                  data-testid="monthly-total"
                  className="font-display font-bold text-[30px] md:text-[36px] tracking-[0.5px] leading-[1.08] text-[#FAF5E8] drop-shadow-[0_2px_8px_rgba(28,22,16,0.55)]"
                >
                  {formatCurrency(totals.monthly_cents)}
                </span>
              </div>

              <div className="flex flex-col items-end">
                <span className="font-display font-bold text-[10px] tracking-[1.4px] uppercase text-[#E8D29B]">
                  Yearly
                </span>
                <span
                  data-testid="yearly-total"
                  className="font-display font-normal text-[20px] md:text-[24px] tracking-[0.4px] leading-[1.15] text-[#FAF5E8] drop-shadow-[0_2px_8px_rgba(28,22,16,0.55)]"
                >
                  {formatCurrency(totals.yearly_cents)}
                </span>
              </div>
            </div>
          </div>
        </header>

        <DentilCornice />

        {/* Body: Ionic Pilasters (Desktop) + Vellum Ledger */}
        <div className={`flex items-stretch flex-1 ledger-frame${formOpen ? " ledger-frame--form" : ""}`}>
          <IonicPilaster />

          {editingSub !== null ? (
            <SubscriptionModal
              key={editingSub === "new" ? "new" : editingSub.id}
              subscription={editingSub === "new" ? null : editingSub}
              people={livePeople}
              defaultPersonIds={defaultPersonIds}
              today={today}
              onClose={closeForms}
              onCommit={commit}
            />
          ) : settingsOpen ? (
            <SettingsModal
              people={livePeople}
              ntfyUrl={ntfyUrl}
              onClose={closeForms}
              onCommit={commit}
            />
          ) : (
          <section className="ledger flex-1 min-w-0 surface-vellum px-[15px] pt-[18px] pb-2 md:px-7 md:py-6">
            {/* Person Filter Pills */}
            <nav aria-label="Filter by person" className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                aria-pressed={selectedPersonId === null}
                onClick={() => setSelectedPersonId(null)}
                className={
                  selectedPersonId === null
                    ? "h-[30px] px-3.5 inline-flex items-center font-display font-bold text-[10px] tracking-[1.4px] uppercase bg-[#7D2E20] text-[#FAF5E8] border border-[#7D2E20] cursor-pointer"
                    : "h-[30px] px-3.5 inline-flex items-center font-display font-bold text-[10px] tracking-[1.4px] uppercase surface-travertine text-[#1C1610] border border-[#6B5D47]/45 cursor-pointer hover:border-[#B0893E]"
                }
              >
                All
              </button>

              {livePeople.map((person, index) => {
                const active = selectedPersonId === person.id;
                const dotColor = active ? "#E8D29B" : personColor(person.color, index);
                return (
                  <button
                    key={person.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setSelectedPersonId(active ? null : person.id)}
                    className={
                      active
                        ? "h-[30px] px-3.5 inline-flex items-center gap-2 font-display font-bold text-[10px] tracking-[1.4px] uppercase bg-[#7D2E20] text-[#FAF5E8] border border-[#7D2E20] cursor-pointer"
                        : "h-[30px] px-3.5 inline-flex items-center gap-2 font-display font-bold text-[10px] tracking-[1.4px] uppercase surface-travertine text-[#1C1610] border border-[#6B5D47]/45 cursor-pointer hover:border-[#B0893E]"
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
            </nav>

            {store.rejectedCount > 0 && (
              <div role="status" className="mt-2">
                <button
                  type="button"
                  data-testid="sync-notice"
                  onClick={syncClient.dismissRejected}
                  className="bg-transparent border-0 p-0 cursor-pointer font-body italic text-[14px] text-[#7D2E20] text-left"
                >
                  {store.rejectedCount === 1 ? "1 change was not accepted" : `${store.rejectedCount} changes were not accepted`} ×
                </button>
              </div>
            )}

            <OrnamentalDivider />

            {/* Subscription Ledger */}
            <div className="flex flex-col gap-[10px]" data-testid="subscription-list">
              {visibleSubs.map(({ sub, cycle: currentCycle, urgent }) => {
                const ownerNames = sub.person_ids
                  .map(id => peopleById.get(id)?.name)
                  .filter((n): n is string => Boolean(n))
                  .join(", ");
                const cadence = formatCadence(sub.every_n, sub.unit);
                const amountText = formatCurrency(sub.amount_cents);

                if (!sub.active) {
                  return (
                    <button
                      key={sub.id}
                      type="button"
                      onClick={() => setEditingSub(sub)}
                      data-testid="subscription-row"
                      className="subscription-row w-full text-left surface-travertine border border-[#6B5D47]/35 px-[14px] py-[12px] md:px-[18px] md:py-[14px] cursor-pointer hover:border-[#B0893E] transition-colors"
                    >
                      <div className="flex items-start md:items-baseline justify-between gap-3">
                        <div className="min-w-0">
                          <div className="flex flex-col md:flex-row md:items-baseline md:gap-2">
                            <span className="font-body font-bold text-[19px] md:text-[20px] leading-tight text-[#6B5D47]">
                              {sub.name}
                            </span>
                            {ownerNames && (
                              <span className="font-body italic text-[14px] text-[#6B5D47]/85">
                                <span className="hidden md:inline">({ownerNames})</span>
                                <span className="md:hidden">{ownerNames}</span>
                              </span>
                            )}
                          </div>
                        </div>

                        <div className="flex flex-col-reverse md:flex-row md:items-baseline items-end md:gap-3 shrink-0">
                          <span className="font-body italic text-[14px] text-[#6B5D47]/85">
                            {cadence}
                          </span>
                          <span className="font-display font-bold text-[15px] text-[#6B5D47]">
                            {amountText}
                          </span>
                        </div>
                      </div>

                      <div className="mt-2 font-display font-bold text-[10px] tracking-[1.4px] uppercase text-[#6B5D47]">
                        Paused
                      </div>
                    </button>
                  );
                }

                const progressPct =
                  currentCycle.progress > 0 ? Math.max(2, Math.round(currentCycle.progress * 1000) / 10) : 0;
                const ownerColors = sub.person_ids
                  .map(id => personColorById.get(id))
                  .filter((c): c is string => Boolean(c));
                const progressBackground = progressFillBackground(ownerColors);

                return (
                  <button
                    key={sub.id}
                    type="button"
                    onClick={() => setEditingSub(sub)}
                    data-testid="subscription-row"
                    className={`subscription-row w-full text-left surface-vellum px-[14px] py-[12px] md:px-[18px] md:py-[14px] cursor-pointer transition-colors ${
                      urgent
                        ? "urgent border-[1.5px] border-[#B0893E]"
                        : "border border-[#6B5D47]/30 hover:border-[#B0893E]/80"
                    }`}
                  >
                    <div className="flex items-start md:items-baseline justify-between gap-3">
                      <div className="min-w-0">
                        <div className="flex flex-col md:flex-row md:items-baseline md:gap-2">
                          <span className="font-body font-bold text-[19px] md:text-[20px] leading-tight text-[#1C1610]">
                            {sub.name}
                          </span>
                          {ownerNames && (
                            <span className="font-body italic text-[14px] text-[#6B5D47]">
                              <span className="hidden md:inline">({ownerNames})</span>
                              <span className="md:hidden">{ownerNames}</span>
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="flex flex-col-reverse md:flex-row md:items-baseline items-end md:gap-3 shrink-0">
                        <span className="font-body italic text-[14px] text-[#6B5D47]">
                          {cadence}
                        </span>
                        <span className="font-display font-bold text-[15px] text-[#1C1610]">
                          {amountText}
                        </span>
                      </div>
                    </div>

                    {/* Cycle Progress Bar + Aligned Renewal Date */}
                    <div className="mt-2.5 md:mt-3 flex items-center gap-3 md:gap-4">
                      <div className="flex-1 h-[6px] bg-[#6B5D47]/10 overflow-hidden">
                        <div
                          data-testid="cycle-progress-fill"
                          className="h-full"
                          style={{ width: `${progressPct}%`, background: progressBackground }}
                        />
                      </div>
                      <span
                        className={`w-[104px] md:w-[128px] shrink-0 text-right font-body font-medium text-[14px] leading-none whitespace-nowrap ${
                          urgent ? "text-[#7D2E20]" : "text-[#6B5D47]"
                        }`}
                      >
                        <span className="hidden md:inline">{formatRenewal(currentCycle.renewal, today, false)}</span>
                        <span className="md:hidden">{formatRenewal(currentCycle.renewal, today, true)}</span>
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </section>
          )}

          <IonicPilaster />
        </div>
      </div>

    </div>
  );
}
