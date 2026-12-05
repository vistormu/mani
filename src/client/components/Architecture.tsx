export function DentilCornice({ compact = false }: { compact?: boolean }) {
  return (
    <div
      aria-hidden="true"
      className={compact ? "dentil-cornice dentil-cornice--compact" : "dentil-cornice"}
    />
  );
}

export function IonicPilaster() {
  return (
    <div
      aria-hidden="true"
      className="hidden md:flex flex-col items-stretch w-[48px] shrink-0 select-none bg-[#EAE1CE]"
    >
      {/* Ionic Volute Capital */}
      <svg viewBox="0 0 48 34" className="w-[48px] h-[34px] shrink-0 block" fill="none">
        <rect x="0" y="0" width="48" height="4" fill="#EFE8D8" />
        <line x1="0" y1="4" x2="48" y2="4" stroke="#B0893E" strokeWidth="1.2" />
        <rect x="2" y="5" width="44" height="22" fill="#F2EBDC" stroke="#B0893E" strokeOpacity="0.45" strokeWidth="0.8" />
        {/* Left spiral volute */}
        <circle cx="10" cy="15" r="6.5" stroke="#8C6D32" strokeWidth="1.2" fill="#F7F2E6" />
        <circle cx="10" cy="15" r="3.6" stroke="#8C6D32" strokeWidth="1" />
        <circle cx="10" cy="15" r="1.2" fill="#8C6D32" />
        {/* Right spiral volute */}
        <circle cx="38" cy="15" r="6.5" stroke="#8C6D32" strokeWidth="1.2" fill="#F7F2E6" />
        <circle cx="38" cy="15" r="3.6" stroke="#8C6D32" strokeWidth="1" />
        <circle cx="38" cy="15" r="1.2" fill="#8C6D32" />
        {/* Central echinus */}
        <path d="M17 11.5h14M18 15h12M19 18.5h10" stroke="#8C6D32" strokeWidth="1" strokeLinecap="round" />
        {/* Astragal moulding */}
        <rect x="3" y="27" width="42" height="3" fill="#DED1B8" />
        <line x1="2" y1="31" x2="46" y2="31" stroke="#B0893E" strokeWidth="1" />
        <line x1="2" y1="33" x2="46" y2="33" stroke="#6B5D47" strokeOpacity="0.4" strokeWidth="1" />
      </svg>

      {/* Fluted Shaft */}
      <div className="flex-1 mx-[5px] ionic-flutes" />

      {/* Attic Base */}
      <svg viewBox="0 0 48 24" className="w-[48px] h-[24px] shrink-0 block" fill="none">
        <line x1="3" y1="1" x2="45" y2="1" stroke="#6B5D47" strokeOpacity="0.45" strokeWidth="1" />
        <rect x="3" y="2" width="42" height="5" fill="#F2EBDC" stroke="#6B5D47" strokeOpacity="0.3" strokeWidth="0.8" />
        <rect x="1.5" y="8" width="45" height="6" fill="#E6DAC3" stroke="#6B5D47" strokeOpacity="0.35" strokeWidth="0.8" />
        <rect x="0" y="15" width="48" height="7" fill="#EFE8D8" />
        <line x1="0" y1="22.5" x2="48" y2="22.5" stroke="#B0893E" strokeWidth="2.5" />
      </svg>
    </div>
  );
}

export function OrnamentalDivider() {
  return (
    <div aria-hidden="true" className="flex items-center gap-3 my-4">
      <div className="flex-1 h-px bg-[#6B5D47]/25" />
      <svg viewBox="0 0 44 10" className="w-[44px] h-[10px] shrink-0" fill="none">
        <path d="M2 5c4-3.5 9-3.5 13 0-4 3.5-9 3.5-13 0Z" stroke="#B0893E" strokeWidth="1.1" />
        <circle cx="8.5" cy="5" r="1.1" fill="#B0893E" />
        <circle cx="22" cy="5" r="1.4" fill="#B0893E" />
        <path d="M29 5c4-3.5 9-3.5 13 0-4 3.5-9 3.5-13 0Z" stroke="#B0893E" strokeWidth="1.1" />
        <circle cx="35.5" cy="5" r="1.1" fill="#B0893E" />
      </svg>
      <div className="flex-1 h-px bg-[#6B5D47]/25" />
    </div>
  );
}

export function GearIcon() {
  return (
    <svg viewBox="0 0 16 16" className="w-[13px] h-[13px] shrink-0" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="8" cy="8" r="2.5" />
      <path d="M8 1.5v1.6M8 12.9v1.6M1.5 8h1.6M12.9 8h1.6M3.4 3.4l1.1 1.1M11.5 11.5l1.1 1.1M12.6 3.4l-1.1 1.1M4.5 11.5l-1.1 1.1" />
    </svg>
  );
}
