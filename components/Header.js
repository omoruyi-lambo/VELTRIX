'use client';

import { useState } from 'react';
import Link from 'next/link';
import VeltrixLogo from './VeltrixLogo';

const navLinks = [
  { label: 'Home', href: '/' },
  {
    label: 'Personal',
    href: '/personal-banking',
    children: [
      { label: 'Personal Banking', href: '/personal-banking' },
      { label: 'Savings Accounts', href: '/savings' },
      { label: 'Money Transfers',  href: '/money-transfers' },
    ],
  },
  {
    label: 'Business',
    href: '/business-banking',
    children: [
      { label: 'Business Banking',  href: '/business-banking' },
      { label: 'Business Services', href: '/business-services' },
      { label: 'Contact Sales',     href: '/contact-sales' },
    ],
  },
  {
    label: 'Investments',
    href: '/investment-overview',
    children: [
      { label: 'Investment Overview', href: '/investment-overview' },
      { label: 'Share Trading',       href: '/share-trading' },
      { label: 'Financial Planning',  href: '/financial-planning' },
    ],
  },
  {
    label: 'Support',
    href: '/faq',
    children: [
      { label: 'FAQs',       href: '/faq' },
      { label: 'Contact Us', href: '/contact' },
      { label: 'Security',   href: '/security' },
    ],
  },
  {
    label: 'About',
    href: '/about',
    children: [
      { label: 'About VELTRIX', href: '/about' },
      { label: 'Company',       href: '/company' },
      { label: 'Careers',       href: '/careers' },
    ],
  },
];

function DropdownMenu({ items }) {
  return (
    <div className="absolute top-full left-1/2 -translate-x-1/2 mt-1 w-48 bg-white rounded-lg shadow-xl border border-[#e8edf4] py-1 z-50">
      {items.map((item) => (
        <Link
          key={item.label}
          href={item.href}
          className="block px-4 py-2.5 text-sm text-[#10233D] hover:bg-[#F0F3F8] hover:text-[#2687B4] transition-colors"
        >
          {item.label}
        </Link>
      ))}
    </div>
  );
}

export default function Header() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [openDropdown, setOpenDropdown] = useState(null);
  const [openMobileAccordion, setOpenMobileAccordion] = useState(null);
  const [searchOpen, setSearchOpen] = useState(false);

  const handleDropdownToggle = (label) => {
    setOpenDropdown(openDropdown === label ? null : label);
  };

  const handleMobileAccordion = (label) => {
    setOpenMobileAccordion(openMobileAccordion === label ? null : label);
  };

  return (
    <>
      <header className="fixed top-0 left-0 right-0 z-50 bg-[#071D36] border-b border-white/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16">

            {/* Logo */}
            <VeltrixLogo variant="light" height={40} href="/" className="flex-shrink-0" />

            {/* Desktop Nav */}
            <nav className="hidden lg:flex items-center gap-1">
              {navLinks.map((link) => (
                <div key={link.label} className="relative group">
                  {link.children ? (
                    <button
                      onMouseEnter={() => setOpenDropdown(link.label)}
                      onMouseLeave={() => setOpenDropdown(null)}
                      className={`flex items-center gap-1 px-3 py-2 text-sm font-medium rounded-md transition-colors ${
                        link.label === 'Home'
                          ? 'text-[#2687B4] border-b-2 border-[#2687B4]'
                          : 'text-white/80 hover:text-white'
                      }`}
                    >
                      {link.label}
                      <i className="fa-solid fa-chevron-down text-[9px] opacity-60" />
                    </button>
                  ) : (
                    <Link
                      href={link.href}
                      className="flex items-center px-3 py-2 text-sm font-medium text-[#2687B4] border-b-2 border-[#2687B4] transition-colors"
                    >
                      {link.label}
                    </Link>
                  )}

                  {link.children && openDropdown === link.label && (
                    <div
                      onMouseEnter={() => setOpenDropdown(link.label)}
                      onMouseLeave={() => setOpenDropdown(null)}
                    >
                      <DropdownMenu items={link.children} />
                    </div>
                  )}
                </div>
              ))}
            </nav>

            {/* Desktop Actions */}
            <div className="hidden lg:flex items-center gap-3">
              {/* Search */}
              <div className="relative flex items-center">
                {searchOpen && (
                  <input
                    type="text"
                    autoFocus
                    onBlur={() => setSearchOpen(false)}
                    placeholder="Search..."
                    className="absolute right-8 w-44 bg-white/10 text-white placeholder-white/40 text-sm px-3 py-1.5 rounded-md border border-white/20 outline-none"
                  />
                )}
                <button
                  onClick={() => setSearchOpen(!searchOpen)}
                  className="text-white/70 hover:text-white p-2 rounded-md transition-colors"
                  aria-label="Search"
                >
                  <i className="fa-solid fa-magnifying-glass text-base" />
                </button>
              </div>

              <Link
                href="/login"
                className="px-4 py-1.5 text-sm font-medium text-white border border-white/30 rounded-full hover:border-white/60 transition-colors"
              >
                Login
              </Link>
              <Link
                href="/register"
                className="px-4 py-1.5 text-sm font-semibold text-white bg-[#2687B4] rounded-full hover:bg-[#1f6fa0] transition-colors"
              >
                Open Account
              </Link>
            </div>

            {/* Mobile hamburger */}
            <button
              onClick={() => setMobileOpen(!mobileOpen)}
              className="lg:hidden p-2 text-white/80 hover:text-white"
              aria-label="Toggle menu"
            >
              <i className={`fa-solid ${mobileOpen ? 'fa-xmark' : 'fa-bars'} text-xl`} />
            </button>
          </div>
        </div>
      </header>

      {/* Mobile drawer overlay */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/60 lg:hidden"
          onClick={() => setMobileOpen(false)}
        />
      )}

      {/* Mobile drawer */}
      <div
        className={`fixed top-0 right-0 h-full w-72 max-w-[85vw] z-50 bg-[#071D36] shadow-2xl transform transition-transform duration-300 lg:hidden ${
          mobileOpen ? 'translate-x-0' : 'translate-x-full'
        }`}
      >
        <div className="flex items-center justify-between px-5 h-16 border-b border-white/10">
          <VeltrixLogo variant="light" height={36} href="/" />
          <button
            onClick={() => setMobileOpen(false)}
            className="text-white/60 hover:text-white p-1"
            aria-label="Close menu"
          >
            <i className="fa-solid fa-xmark text-xl" />
          </button>
        </div>

        <nav className="overflow-y-auto h-[calc(100%-4rem)] pb-8">
          {navLinks.map((link) => (
            <div key={link.label} className="border-b border-white/5">
              {link.children ? (
                <>
                  <button
                    onClick={() => handleMobileAccordion(link.label)}
                    className="w-full flex items-center justify-between px-5 py-3.5 text-sm font-medium text-white/80 hover:text-white hover:bg-white/5 transition-colors"
                  >
                    {link.label}
                    <i className={`fa-solid fa-chevron-down text-[10px] transition-transform duration-200 ${openMobileAccordion === link.label ? 'rotate-180' : ''}`} />
                  </button>
                  {openMobileAccordion === link.label && (
                    <div className="bg-white/5">
                      {link.children.map((child) => (
                        <Link
                          key={child.label}
                          href={child.href}
                          className="block px-8 py-2.5 text-sm text-white/60 hover:text-white transition-colors"
                          onClick={() => setMobileOpen(false)}
                        >
                          {child.label}
                        </Link>
                      ))}
                    </div>
                  )}
                </>
              ) : (
                <Link
                  href={link.href}
                  className="block px-5 py-3.5 text-sm font-medium text-[#2687B4] hover:bg-white/5 transition-colors"
                  onClick={() => setMobileOpen(false)}
                >
                  {link.label}
                </Link>
              )}
            </div>
          ))}

          <div className="px-5 pt-6 flex flex-col gap-3">
            <Link
              href="/login"
              className="w-full text-center py-2.5 text-sm font-medium text-white border border-white/30 rounded-full hover:border-white/60 transition-colors"
              onClick={() => setMobileOpen(false)}
            >
              Login
            </Link>
            <Link
              href="/register"
              className="w-full text-center py-2.5 text-sm font-semibold text-white bg-[#2687B4] rounded-full hover:bg-[#1f6fa0] transition-colors"
              onClick={() => setMobileOpen(false)}
            >
              Open Account
            </Link>
          </div>
        </nav>
      </div>
    </>
  );
}
