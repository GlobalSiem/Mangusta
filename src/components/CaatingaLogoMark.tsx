interface CaatingaLogoMarkProps {
  className?: string;
}

/**
 * Selo em traço de xilogravura harmonizado com a identidade visual do Mangusta:
 * moldura em marrom café, sol espiralado carmesim, monólitos e mandacaru.
 */
export function CaatingaLogoMark({className = 'h-10 w-10'}: CaatingaLogoMarkProps) {
  return (
    <svg
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className={className}
    >
      {/* Base creme e moldura dupla de xilogravura */}
      <circle cx="32" cy="32" r="30" fill="#FAF4E4" stroke="#2E1612" strokeWidth="2.4" />
      <circle
        cx="32"
        cy="32"
        r="26"
        stroke="#B42323"
        strokeWidth="1.2"
        strokeDasharray="2.5 2.5"
      />

      {/* Sol carmesim inspirado na espiral da marca */}
      <circle cx="43" cy="20" r="6" fill="#B42323" fillOpacity="0.16" stroke="#B42323" strokeWidth="1.8" />
      <path
        d="M43 10.2V12.4M43 27.6V29.8M33.2 20H35.4M50.6 20H52.8M36 13L37.6 14.6M48.4 25.4L50 27M50 13L48.4 14.6M37.6 25.4L36 27"
        stroke="#B42323"
        strokeWidth="1.6"
        strokeLinecap="square"
      />

      {/* Serras e monólitos do sertão cearense */}
      <path
        d="M9.5 41.5L17 33.5L23.5 36.5L31 31L39.5 35.5L47 32.5L54.5 41.5"
        stroke="#2E1612"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M12 46.5H52"
        stroke="#2E1612"
        strokeWidth="2"
        strokeLinecap="square"
      />
      <path
        d="M15 49.5H49"
        stroke="#B42323"
        strokeWidth="1.4"
        strokeLinecap="square"
      />

      {/* Mandacaru central em marrom café da marca */}
      <path
        d="M29.5 46.5V21C29.5 18.8 31.1 17.2 33 17.2C34.9 17.2 36.5 18.8 36.5 21V46.5"
        fill="#3D1E19"
        stroke="#2E1612"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
      {/* Braço esquerdo do mandacaru */}
      <path
        d="M29.5 34.5H23.8C22 34.5 20.6 33.1 20.6 31.3V25.5C20.6 24 21.8 22.8 23.3 22.8C24.8 22.8 26 24 26 25.5V30H29.5"
        fill="#3D1E19"
        stroke="#2E1612"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
      {/* Braço direito do mandacaru */}
      <path
        d="M36.5 38H42C43.8 38 45.2 36.6 45.2 34.8V29.8C45.2 28.3 44 27.1 42.5 27.1C41 27.1 39.8 28.3 39.8 29.8V33.6H36.5"
        fill="#3D1E19"
        stroke="#2E1612"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
      {/* Sulcos internos estilo goiva de madeira */}
      <path d="M33 21V44" stroke="#FAF4E4" strokeWidth="1.2" strokeLinecap="round" strokeOpacity="0.85" />
    </svg>
  );
}

/**
 * Ícone discreto de cacto mandacaru em xilogravura nas cores da logomarca.
 */
export function CactusIcon({
  className = 'h-4 w-4',
  variant = 'default',
}: {
  className?: string;
  variant?: 'default' | 'on-dark';
}) {
  const fill = variant === 'on-dark' ? '#FAF4E4' : '#3D1E19';
  const stroke = variant === 'on-dark' ? '#FAF4E4' : '#2E1612';
  const gouge = variant === 'on-dark' ? '#3D1E19' : '#FAF4E4';

  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className={className}
    >
      {/* Braço esquerdo */}
      <path
        d="M9.6 13.8H6.5C5.4 13.8 4.5 12.9 4.5 11.8V8.5C4.5 7.5 5.3 6.7 6.3 6.7C7.3 6.7 8.1 7.5 8.1 8.5V10.9H9.6"
        fill={fill}
        stroke={stroke}
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* Braço direito */}
      <path
        d="M14.4 15.6H17.5C18.6 15.6 19.5 14.7 19.5 13.6V10.4C19.5 9.4 18.7 8.6 17.7 8.6C16.7 8.6 15.9 9.4 15.9 10.4V12.7H14.4"
        fill={fill}
        stroke={stroke}
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* Tronco central do mandacaru */}
      <path
        d="M9.6 20.5V5.2C9.6 3.9 10.7 2.8 12 2.8C13.3 2.8 14.4 3.9 14.4 5.2V20.5H9.6Z"
        fill={fill}
        stroke={stroke}
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
      {/* Base de solo sertanejo e sulco de goiva */}
      <path d="M5.5 20.8H18.5" stroke={stroke} strokeWidth="1.6" strokeLinecap="round" />
      <path d="M12 5.8V18" stroke={gouge} strokeWidth="1.15" strokeLinecap="round" strokeOpacity="0.85" />
    </svg>
  );
}

/**
 * Ornamento linear inspirado em xilogravura de cordel nordestina com mandacaru central.
 */
export function CaatingaMotifDivider({className = ''}: {className?: string}) {
  return (
    <div className={`flex items-center gap-3.5 ${className}`} aria-hidden="true">
      <span className="h-[1.5px] flex-1 bg-[#2E1612]/25" />
      <svg width="116" height="24" viewBox="0 0 116 24" fill="none">
        <path d="M4 12L10 7L16 12L10 17L4 12Z" fill="#FAF4E4" stroke="#2E1612" strokeWidth="1.5" />
        <path d="M21 12H39" stroke="#B42323" strokeWidth="1.5" strokeLinecap="round" />
        <circle cx="44" cy="12" r="1.6" fill="#B42323" />
        {/* Pequeno cacto mandacaru talhado no centro */}
        <path
          d="M55.6 14.2H53.1C52.2 14.2 51.5 13.5 51.5 12.6V9.8C51.5 9 52.1 8.4 52.9 8.4C53.7 8.4 54.3 9 54.3 9.8V11.6H55.6"
          fill="#3D1E19"
          stroke="#2E1612"
          strokeWidth="1.4"
          strokeLinejoin="round"
        />
        <path
          d="M60.4 15.5H62.9C63.8 15.5 64.5 14.8 64.5 13.9V11.1C64.5 10.3 63.9 9.7 63.1 9.7C62.3 9.7 61.7 10.3 61.7 11.1V12.9H60.4"
          fill="#3D1E19"
          stroke="#2E1612"
          strokeWidth="1.4"
          strokeLinejoin="round"
        />
        <path
          d="M55.6 20V5.2C55.6 4.1 56.7 3.2 58 3.2C59.3 3.2 60.4 4.1 60.4 5.2V20H55.6Z"
          fill="#3D1E19"
          stroke="#2E1612"
          strokeWidth="1.4"
          strokeLinejoin="round"
        />
        <path d="M51 20.5H65" stroke="#2E1612" strokeWidth="1.4" strokeLinecap="round" />
        <circle cx="72" cy="12" r="1.6" fill="#B42323" />
        <path d="M77 12H95" stroke="#B42323" strokeWidth="1.5" strokeLinecap="round" />
        <path d="M100 12L106 7L112 12L106 17L100 12Z" fill="#FAF4E4" stroke="#2E1612" strokeWidth="1.5" />
      </svg>
      <span className="h-[1.5px] flex-1 bg-[#2E1612]/25" />
    </div>
  );
}
