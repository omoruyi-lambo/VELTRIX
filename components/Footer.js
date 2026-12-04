import Link from 'next/link';
import VeltrixLogo from './VeltrixLogo';

const footerLinks = {
  'Personal Banking': [
    { label: 'Personal Banking', href: '/personal-banking' },
    { label: 'Savings Accounts', href: '/savings' },
    { label: 'Money Transfers',  href: '/money-transfers' },
    { label: 'View Pricing',     href: '/pricing' },
  ],
  'Business Banking': [
    { label: 'Business Banking',   href: '/business-banking' },
    { label: 'Business Services',  href: '/business-services' },
    { label: 'Register Interest',  href: '/register-interest' },
    { label: 'Contact Sales',      href: '/contact-sales' },
  ],
  Investments: [
    { label: 'Investment Overview', href: '/investment-overview' },
    { label: 'Share Trading',       href: '/share-trading' },
    { label: 'Financial Planning',  href: '/financial-planning' },
    { label: 'Register Interest',   href: '/register-interest' },
  ],
  Support: [
    { label: 'FAQs',            href: '/faq' },
    { label: 'Contact Us',      href: '/contact' },
    { label: 'Security Centre', href: '/security' },
    { label: 'Accessibility',   href: '/accessibility' },
  ],
};

const socialLinks = [
  { icon: 'fa-brands fa-x-twitter',  href: '#', label: 'X (Twitter)' },
  { icon: 'fa-brands fa-linkedin-in', href: '#', label: 'LinkedIn' },
  { icon: 'fa-brands fa-facebook-f',  href: '#', label: 'Facebook' },
  { icon: 'fa-brands fa-instagram',   href: '#', label: 'Instagram' },
  { icon: 'fa-brands fa-youtube',     href: '#', label: 'YouTube' },
];

export default function Footer() {
  const currentYear = 2026;

  return (
    <footer className="bg-[#071D36] text-white">
      {/* Main footer grid */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-14 pb-10">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-10">

          {/* Brand column */}
          <div className="sm:col-span-2 lg:col-span-2">
            <VeltrixLogo variant="light" height={52} href="/" className="mb-4" />
            <p className="text-white/50 text-sm leading-relaxed mb-6 max-w-xs">
              VELTRIX is a premium international digital banking platform built for the modern world — secure, fast and always with you.
            </p>
            <div className="flex items-center gap-2.5">
              {socialLinks.map((s) => (
                <a
                  key={s.label}
                  href={s.href}
                  aria-label={s.label}
                  className="w-8 h-8 rounded-full border border-white/15 flex items-center justify-center text-white/50 hover:text-white hover:border-white/40 transition-colors"
                >
                  <i className={`${s.icon} text-sm`} />
                </a>
              ))}
            </div>
          </div>

          {/* Link columns */}
          {Object.entries(footerLinks).map(([heading, links]) => (
            <div key={heading}>
              <h3 className="text-white font-semibold text-sm mb-4">{heading}</h3>
              <ul className="space-y-2.5">
                {links.map((link) => (
                  <li key={link.label}>
                    <Link
                      href={link.href}
                      className="text-white/50 text-sm hover:text-white transition-colors"
                    >
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </div>

      {/* Divider */}
      <div className="border-t border-white/8" />

      {/* Bottom bar */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-5">
        <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
          <p className="text-white/40 text-xs text-center sm:text-left">
            &copy; {currentYear} VELTRIX. All rights reserved.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-x-5 gap-y-2">
            {[
              { label: 'About Us',          href: '/about' },
              { label: 'Careers',           href: '/careers' },
              { label: 'Services',          href: '/services' },
              { label: 'Contact Us',        href: '/contact' },
              { label: 'Privacy Policy',    href: '/privacy' },
              { label: 'Terms & Conditions',href: '/terms' },
              { label: 'Cookies',           href: '/cookies' },
              { label: 'Accessibility',     href: '/accessibility' },
            ].map((item) => (
              <Link
                key={item.label}
                href={item.href}
                className="text-white/40 text-xs hover:text-white/70 transition-colors"
              >
                {item.label}
              </Link>
            ))}
          </div>
        </div>
      </div>
    </footer>
  );
}
