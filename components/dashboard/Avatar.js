'use client';

import { useEffect, useState } from 'react';
import { getSupabaseBrowserClient } from '@/lib/supabase/browserClient';

export function getInitials(profile, user) {
  if (profile?.first_name || profile?.last_name) {
    return `${profile.first_name?.[0] || ''}${profile.last_name?.[0] || ''}`.toUpperCase() || '?';
  }
  return (user?.email?.[0] || 'V').toUpperCase();
}

export default function Avatar({ profile, user, size = 'md', className = '', alt = '' }) {
  const [src, setSrc] = useState(null);
  const [failed, setFailed] = useState(false);
  const path = profile?.avatar_url;

  useEffect(() => {
    let active = true;

    if (!path) return () => { active = false; };
    if (/^https?:\/\//i.test(path)) {
      return () => { active = false; };
    }

    const supabase = getSupabaseBrowserClient();
    if (!supabase) return () => { active = false; };
    supabase.storage.from('profile-avatars').createSignedUrl(path, 3600)
      .then(({ data, error }) => {
        if (active && !error) {
          setSrc(data?.signedUrl || null);
          setFailed(false);
        }
      });

    return () => { active = false; };
  }, [path]);

  const sizes = { xs: 'w-8 h-8 text-[10px]', sm: 'w-10 h-10 text-xs', md: 'w-12 h-12 text-sm', lg: 'w-20 h-20 text-2xl' };
  const displaySrc = path ? (/^https?:\/\//i.test(path) ? path : src) : null;
  return (
    <div
      role={displaySrc && !failed ? 'img' : undefined}
      aria-label={displaySrc && !failed ? alt : undefined}
      className={`${sizes[size] || sizes.md} rounded-full bg-[#071D36] bg-center bg-cover flex items-center justify-center text-white font-bold flex-shrink-0 overflow-hidden ${className}`}
      style={displaySrc && !failed ? { backgroundImage: `url("${displaySrc.replaceAll('"', '%22')}")` } : undefined}
      onError={() => setFailed(true)}
    >
      {(!path || !displaySrc || failed) && getInitials(profile, user)}
    </div>
  );
}
