import { useId } from "preact/hooks";

export function DentilCornice({ compact = false }: { compact?: boolean }) {
  return (
    <div
      aria-hidden="true"
      className={compact ? "dentil-cornice dentil-cornice--compact" : "dentil-cornice"}
    />
  );
}

// Geometry and gradients exported from figma 56:339 (.cache/figma-definitive/pilaster-spec.json).
export function IonicPilaster() {
  const id = useId();
  return (
    <div aria-hidden="true" className="ionic-pilaster hidden md:flex flex-col items-stretch w-[48px] shrink-0 select-none">
      <svg width="48" height="44" viewBox="0 0 48 44" fill="none" className="block shrink-0">
      <g clip-path={`url(#${id}-clip0_56_340)`}>
      <path d="M48 0H0V4H48V0Z" fill="#B0893E"/>
      <path d="M47 4H1V8H47V4Z" fill={`url(#${id}-paint0_linear_56_340)`}/>
      <path d="M46 8H2V9.5H46V8Z" fill="#A6977B"/>
      <path d="M45 9.5H3V28.5H45V9.5Z" fill={`url(#${id}-paint1_linear_56_340)`}/>
      <path d="M16 12H32" stroke="#B0893E"/>
      <path d="M20 24C21.436 24 22.6 21.9853 22.6 19.5C22.6 17.0147 21.436 15 20 15C18.5641 15 17.4 17.0147 17.4 19.5C17.4 21.9853 18.5641 24 20 24Z" fill="#F7F1E3" stroke="#A68B52"/>
      <path d="M24 24C25.436 24 26.6 21.9853 26.6 19.5C26.6 17.0147 25.436 15 24 15C22.5641 15 21.4 17.0147 21.4 19.5C21.4 21.9853 22.5641 24 24 24Z" fill="#F7F1E3" stroke="#A68B52"/>
      <path d="M28 24C29.436 24 30.6 21.9853 30.6 19.5C30.6 17.0147 29.436 15 28 15C26.5641 15 25.4 17.0147 25.4 19.5C25.4 21.9853 26.5641 24 28 24Z" fill="#F7F1E3" stroke="#A68B52"/>
      <path d="M9.5 27.5C13.9183 27.5 17.5 23.9183 17.5 19.5C17.5 15.0817 13.9183 11.5 9.5 11.5C5.08172 11.5 1.5 15.0817 1.5 19.5C1.5 23.9183 5.08172 27.5 9.5 27.5Z" fill={`url(#${id}-paint2_radial_56_340)`} stroke-width="1.2" stroke="#9C7A36"/>
      <path d="M15.2 14.5C12.8 12.2 8.19999 12.4 5.79999 15.2C3.59999 17.8 4.19999 21.8 6.79999 23.8C9.19999 25.5 12.4 24.8 13.7 22.4C14.8 20.4 13.9 17.8 11.9 17C10.3 16.4 8.49999 17.2 8.09999 18.8C7.79999 20 8.59999 21.1 9.79999 21.1" stroke-width="1.25" stroke-linecap="round" stroke="#8C6A28"/>
      <path d="M9.80002 21C10.5732 21 11.2 20.3732 11.2 19.6C11.2 18.8268 10.5732 18.2 9.80002 18.2C9.02683 18.2 8.40002 18.8268 8.40002 19.6C8.40002 20.3732 9.02683 21 9.80002 21Z" fill="#B0893E"/>
      <path d="M38.5 27.5C42.9183 27.5 46.5 23.9183 46.5 19.5C46.5 15.0817 42.9183 11.5 38.5 11.5C34.0817 11.5 30.5 15.0817 30.5 19.5C30.5 23.9183 34.0817 27.5 38.5 27.5Z" fill={`url(#${id}-paint3_radial_56_340)`} stroke-width="1.2" stroke="#9C7A36"/>
      <path d="M32.8 14.5C35.2 12.2 39.8 12.4 42.2 15.2C44.4 17.8 43.8 21.8 41.2 23.8C38.8 25.5 35.6 24.8 34.3 22.4C33.2 20.4 34.1 17.8 36.1 17C37.7 16.4 39.5 17.2 39.9 18.8C40.2 20 39.4 21.1 38.2 21.1" stroke-width="1.25" stroke-linecap="round" stroke="#8C6A28"/>
      <path d="M38.2 21C38.9732 21 39.6 20.3732 39.6 19.6C39.6 18.8268 38.9732 18.2 38.2 18.2C37.4268 18.2 36.8 18.8268 36.8 19.6C36.8 20.3732 37.4268 21 38.2 21Z" fill="#B0893E"/>
      <path d="M42.5 29H5.5C4.67157 29 4 29.6716 4 30.5C4 31.3284 4.67157 32 5.5 32H42.5C43.3284 32 44 31.3284 44 30.5C44 29.6716 43.3284 29 42.5 29Z" fill={`url(#${id}-paint4_linear_56_340)`} stroke-width="0.6" stroke="#B5A689"/>
      <path d="M45 32.5H3V34.5H45V32.5Z" fill="#B0893E"/>
      <path d="M48 34.5H0V44H48V34.5Z" fill={`url(#${id}-paint5_linear_56_340)`}/>
      </g>
      <defs>
      <linearGradient id={`${id}-paint0_linear_56_340`} x1="0" y1="4" x2="0" y2="8" gradientUnits="userSpaceOnUse">
      <stop stop-color="#FAF6EC"/>
      <stop offset="1" stop-color="#DDD2BC"/>
      </linearGradient>
      <linearGradient id={`${id}-paint1_linear_56_340`} x1="0" y1="9.5" x2="0" y2="28.5" gradientUnits="userSpaceOnUse">
      <stop stop-color="#E5DAC3"/>
      <stop offset="0.5" stop-color="#F6F0E2"/>
      <stop offset="1" stop-color="#D7C9AE"/>
      </linearGradient>
      <radialGradient id={`${id}-paint2_radial_56_340`} cx="0" cy="0" r="1" gradientUnits="userSpaceOnUse" gradientTransform="translate(7.1 17.1) scale(11.2)">
      <stop stop-color="#FCF8EE"/>
      <stop offset="1" stop-color="#DDD0B6"/>
      </radialGradient>
      <radialGradient id={`${id}-paint3_radial_56_340`} cx="0" cy="0" r="1" gradientUnits="userSpaceOnUse" gradientTransform="translate(36.1 17.1) scale(11.2)">
      <stop stop-color="#FCF8EE"/>
      <stop offset="1" stop-color="#DDD0B6"/>
      </radialGradient>
      <linearGradient id={`${id}-paint4_linear_56_340`} x1="-3.57628e-08" y1="29" x2="-3.57628e-08" y2="32" gradientUnits="userSpaceOnUse">
      <stop stop-color="#FAF5E8"/>
      <stop offset="1" stop-color="#C8B99D"/>
      </linearGradient>
      <linearGradient id={`${id}-paint5_linear_56_340`} x1="0" y1="34.5" x2="0" y2="44" gradientUnits="userSpaceOnUse">
      <stop stop-color="#574830" stop-opacity="0.22"/>
      <stop offset="1" stop-color="#574830" stop-opacity="0"/>
      </linearGradient>
      <clipPath id={`${id}-clip0_56_340`}>
      <rect width="48" height="44" fill="white"/>
      </clipPath>
      </defs>
      
      </svg>
      <div className="ionic-shaft relative flex-1">
        <span className="ionic-flute" style={{ left: "6.5px" }} />
        <span className="ionic-flute" style={{ left: "14px" }} />
        <span className="ionic-flute" style={{ left: "21.5px" }} />
        <span className="ionic-flute" style={{ left: "29px" }} />
        <span className="ionic-flute" style={{ left: "36.5px" }} />
      </div>
      <svg width="48" height="40" viewBox="0 0 48 40" fill="none" className="block shrink-0">
      <g clip-path={`url(#${id}-clip0_56_364)`}>
      <path d="M48 0H0V4H48V0Z" fill={`url(#${id}-paint0_linear_56_364)`}/>
      <path d="M45 4H3V6H45V4Z" fill="#B0893E"/>
      <path d="M43 6H5C3.34315 6 2 7.34315 2 9C2 10.6569 3.34315 12 5 12H43C44.6569 12 46 10.6569 46 9C46 7.34315 44.6569 6 43 6Z" fill={`url(#${id}-paint1_linear_56_364)`} stroke-width="0.6" stroke="#B5A689"/>
      <path d="M44 12H4V17H44V12Z" fill={`url(#${id}-paint2_linear_56_364)`}/>
      <path d="M43.5 17H4.5C2.567 17 1 18.567 1 20.5C1 22.433 2.567 24 4.5 24H43.5C45.433 24 47 22.433 47 20.5C47 18.567 45.433 17 43.5 17Z" fill={`url(#${id}-paint3_linear_56_364)`} stroke-width="0.6" stroke="#B5A689"/>
      <path d="M48 24H0V34H48V24Z" fill={`url(#${id}-paint4_linear_56_364)`}/>
      <path d="M48 34H0V40H48V34Z" fill="#B0893E"/>
      </g>
      <defs>
      <linearGradient id={`${id}-paint0_linear_56_364`} x1="0" y1="0" x2="0" y2="4" gradientUnits="userSpaceOnUse">
      <stop stop-color="#574830" stop-opacity="0"/>
      <stop offset="1" stop-color="#574830" stop-opacity="0.16"/>
      </linearGradient>
      <linearGradient id={`${id}-paint1_linear_56_364`} x1="2" y1="6" x2="2" y2="12" gradientUnits="userSpaceOnUse">
      <stop stop-color="#FCF8EE"/>
      <stop offset="0.45" stop-color="#EAE0CA"/>
      <stop offset="1" stop-color="#BFAF92"/>
      </linearGradient>
      <linearGradient id={`${id}-paint2_linear_56_364`} x1="-5.96046e-08" y1="12" x2="-5.96046e-08" y2="17" gradientUnits="userSpaceOnUse">
      <stop stop-color="#B8A98B"/>
      <stop offset="0.6" stop-color="#DDD2BC"/>
      <stop offset="1" stop-color="#EFE7D5"/>
      </linearGradient>
      <linearGradient id={`${id}-paint3_linear_56_364`} x1="1" y1="17" x2="1" y2="24" gradientUnits="userSpaceOnUse">
      <stop stop-color="#FCF8EE"/>
      <stop offset="0.45" stop-color="#EAE0CA"/>
      <stop offset="1" stop-color="#BFAF92"/>
      </linearGradient>
      <linearGradient id={`${id}-paint4_linear_56_364`} x1="0" y1="24" x2="0" y2="34" gradientUnits="userSpaceOnUse">
      <stop stop-color="#F6F0E2"/>
      <stop offset="1" stop-color="#D7CAAF"/>
      </linearGradient>
      <clipPath id={`${id}-clip0_56_364`}>
      <rect width="48" height="40" fill="white"/>
      </clipPath>
      </defs>
      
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
