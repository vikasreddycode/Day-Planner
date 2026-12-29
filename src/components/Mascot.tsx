export type MascotMood = 'victory' | 'critic' | 'study' | 'money' | 'tired' | 'steady';

export function Mascot({ mood, className = 'w-16 h-16' }: { mood: MascotMood; className?: string }) {
  const f = '#ffe4c4';
  if (mood === 'critic') {
    return (
      <svg className={className} viewBox="0 0 100 100" aria-hidden="true">
        <g className="m-shake">
          <circle cx="80" cy="22" r="10" fill="#ff4d79" />
          <text x="80" y="26" textAnchor="middle" fill="#fff" fontSize="13" fontWeight="bold">!</text>
          <rect x="33" y="52" width="34" height="33" rx="14" fill="#9c2754" />
          <path d="M33 60 L20 45" stroke={f} strokeWidth="7" strokeLinecap="round" />
          <circle cx="50" cy="35" r="18" fill={f} />
          <path d="M32 30 Q50 14 68 30" fill="#2d193d" />
          <line x1="38" y1="29" x2="47" y2="33" stroke="#1e1e3f" strokeWidth="2.6" />
          <line x1="62" y1="29" x2="53" y2="33" stroke="#1e1e3f" strokeWidth="2.6" />
          <circle cx="43" cy="36" r="2.4" fill="#1e1e3f" />
          <circle cx="57" cy="36" r="2.4" fill="#1e1e3f" />
          <path d="M43 46 Q50 41 57 46" stroke="#a62c4e" strokeWidth="2.8" fill="none" strokeLinecap="round" />
        </g>
      </svg>
    );
  }
  if (mood === 'victory') {
    return (
      <svg className={className} viewBox="0 0 100 100" aria-hidden="true">
        <circle cx="16" cy="24" r="4" fill="#ffe26a" />
        <circle cx="84" cy="22" r="4" fill="#6ee2ff" />
        <circle cx="24" cy="14" r="2.5" fill="#ff7ed4" />
        <g className="m-bob">
          <path d="M36 52 L16 84 L50 78 L84 84 L64 52 Z" fill="#ff5d8f" />
          <path className="m-arm-l" d="M35 55 L18 32" stroke={f} strokeWidth="8" strokeLinecap="round" />
          <path className="m-arm-r" d="M65 55 L82 32" stroke={f} strokeWidth="8" strokeLinecap="round" />
          <rect x="34" y="50" width="32" height="32" rx="12" fill="#22a6b3" />
          <polygon points="50,56 53,62 60,62 54,66 56,72 50,68 44,72 46,66 40,62 47,62" fill="#c4ff6d" />
          <circle cx="50" cy="34" r="17" fill={f} />
          <circle cx="43" cy="34" r="2.4" fill="#1e1e3f" />
          <circle cx="57" cy="34" r="2.4" fill="#1e1e3f" />
          <path d="M43 42 Q50 48 57 42" stroke="#d95f76" strokeWidth="2.8" strokeLinecap="round" fill="none" />
        </g>
      </svg>
    );
  }
  if (mood === 'study') {
    return (
      <svg className={className} viewBox="0 0 100 100" aria-hidden="true">
        <g className="m-bob">
          <g className="m-bulb">
            <circle cx="79" cy="22" r="9" fill="#ffe66d" />
          </g>
          <rect x="33" y="51" width="34" height="33" rx="13" fill="#5b4594" />
          <circle cx="50" cy="34" r="17" fill={f} />
          <rect x="37" y="30" width="11" height="8" rx="3" fill="none" stroke="#1e1e3f" strokeWidth="2.2" />
          <rect x="52" y="30" width="11" height="8" rx="3" fill="none" stroke="#1e1e3f" strokeWidth="2.2" />
          <rect x="28" y="64" width="44" height="22" rx="4" fill="#6ee2ff" />
        </g>
      </svg>
    );
  }
  if (mood === 'money') {
    return (
      <svg className={className} viewBox="0 0 100 100" aria-hidden="true">
        <g className="m-bob">
          <g className="m-coin">
            <circle cx="77" cy="26" r="10" fill="#ffd15c" />
            <text x="77" y="30" textAnchor="middle" fill="#6b4400" fontSize="11" fontWeight="bold">₹</text>
          </g>
          <rect x="33" y="52" width="34" height="32" rx="14" fill="#2b7a69" />
          <circle cx="50" cy="35" r="17" fill={f} />
          <circle cx="43" cy="35" r="2.5" fill="#1e1e3f" />
          <circle cx="57" cy="35" r="2.5" fill="#1e1e3f" />
          <path d="M43 43 Q50 48 57 43" stroke="#d95f76" strokeWidth="2.6" fill="none" />
        </g>
      </svg>
    );
  }
  if (mood === 'tired') {
    return (
      <svg className={className} viewBox="0 0 100 100" aria-hidden="true">
        <g className="m-bob">
          <text className="m-zzz" x="72" y="25" fill="#9cc4ff" fontSize="13" fontWeight="bold">Z</text>
          <rect x="33" y="54" width="34" height="30" rx="14" fill="#4f4875" />
          <circle cx="50" cy="37" r="17" fill={f} />
          <path d="M39 36 Q43 39 47 36 M53 36 Q57 39 61 36" stroke="#1e1e3f" strokeWidth="2.4" fill="none" />
        </g>
      </svg>
    );
  }
  return (
    <svg className={className} viewBox="0 0 100 100" aria-hidden="true">
      <g className="m-bob">
        <rect x="33" y="52" width="34" height="32" rx="14" fill="#6d65d6" />
        <circle cx="50" cy="35" r="17" fill={f} />
        <circle cx="43" cy="35" r="2.5" fill="#1e1e3f" />
        <circle cx="57" cy="35" r="2.5" fill="#1e1e3f" />
        <path d="M43 43 Q50 47 57 43" stroke="#d95f76" strokeWidth="2.5" fill="none" />
      </g>
    </svg>
  );
}
