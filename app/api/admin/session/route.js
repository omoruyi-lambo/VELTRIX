import { NextResponse } from 'next/server';
import { verifySoreloAdmin } from '@/lib/adminAuthorization';

export async function GET(request) {
  const auth = await verifySoreloAdmin(request);
  if (!auth) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  return NextResponse.json({
    userId: auth.user.id,
    email: auth.user.email,
    role: auth.role,
    superAdmin: auth.source === 'owner' || auth.role === 'super_admin',
  });
}
