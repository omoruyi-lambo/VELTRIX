import Image from 'next/image';
import Link from 'next/link';

/**
 * Reusable VELTRIX logo component.
 *
 * Props:
 *   variant  — 'default' (colour on dark) | 'light' (white tinted for dark backgrounds)
 *   height   — rendered height in px (width scales proportionally, aspect ~2.4:1)
 *   href     — link destination, defaults to '/'
 *   className — extra classes on the wrapper
 */
export default function VeltrixLogo({
  variant = 'default',
  height = 48,
  href = '/',
  className = '',
}) {
  const width = Math.round(height * 2.4);

  const img = (
    <Image
      src="/veltrix-logo.png"
      alt="VELTRIX — Banking, made more intelligent."
      width={width}
      height={height}
      priority
      className={`object-contain ${variant === 'light' ? 'brightness-0 invert' : ''}`}
      style={{ width: 'auto', height: height }}
    />
  );

  if (!href) return <div className={`inline-flex items-center ${className}`}>{img}</div>;

  return (
    <Link href={href} className={`inline-flex items-center ${className}`}>
      {img}
    </Link>
  );
}
