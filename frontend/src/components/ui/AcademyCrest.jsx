import logoCrest from '../../assets/logos/logo-crest.png';
import logoColor from '../../assets/logos/logo-color.png';
import logoLetterhead from '../../assets/logos/logo-letterhead.png';

export function AcademyCrest({ variant = 'crest', className = 'w-9 h-9', alt = 'Lumen Scholars Academy' }) {
  const src =
    variant === 'color'
      ? logoColor
      : variant === 'letterhead'
        ? logoLetterhead
        : logoCrest;

  return (
    <img
      src={src}
      alt={alt}
      className={`object-contain select-none ${className}`}
    />
  );
}
