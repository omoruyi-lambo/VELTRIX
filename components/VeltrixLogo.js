/**
 * SoreloLogo — reusable logo component.
 * File kept as SORELOLogo.js to avoid updating every import path.
 */
import Image from 'next/image';
import Link from 'next/link';

export default function SORELOLogo({
  variant  = 'default',
  height   = 48,
  href     = '/',
  className = '',
}) {
  const width = Math.round(height * 2.4);

  const img = (
    <Image
      src="/Sorelo-logo.png"
      alt="SORELO — Banking, made more intelligent."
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
