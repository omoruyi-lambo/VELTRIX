import { NextResponse } from 'next/server';
import { verifySoreloAdmin } from '@/lib/adminAuthorization';

function isSuperAdmin(auth) {
  return auth.source === 'owner' || auth.role === 'super_admin';
}

export async function GET(request) {
  try {
    const auth = await verifySoreloAdmin(request);
    if (!auth) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    if (!isSuperAdmin(auth)) return NextResponse.json({ error: 'Super administrator access required' }, { status: 403 });

    const { searchParams } = new URL(request.url);
    const q = (searchParams.get('q') || '').trim().toLowerCase();
    const { data: authData, error } = await auth.supabase.auth.admin.listUsers({ page: 1, perPage: 1000 });
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });

    const users = authData?.users || [];
    const userIds = users.map(user => user.id);
    const { data: profiles } = userIds.length
      ? await auth.supabase.from('profiles').select('id, first_name, last_name').in('id', userIds)
      : { data: [] };
    const profileMap = new Map((profiles || []).map(profile => [profile.id, profile]));
    const getName = user => {
      const profile = profileMap.get(user.id);
      return [profile?.first_name, profile?.last_name].filter(Boolean).join(' ') ||
        [user.user_metadata?.first_name, user.user_metadata?.last_name].filter(Boolean).join(' ') ||
        user.email?.split('@')[0] || 'Customer';
    };
    let filtered = q ? users.filter(user => {
      const name = getName(user).toLowerCase();
      return name.includes(q) || user.email?.toLowerCase().includes(q) || user.id.toLowerCase().includes(q);
    }) : users;

    const ids = filtered.map(user => user.id);
    const { data: members } = ids.length
      ? await auth.supabase.from('institution_members').select('user_id, role, status').in('user_id', ids)
      : { data: [] };
    const roleMap = new Map((members || []).map(member => [member.user_id, member]));

    const { data: audit } = await auth.supabase
      .from('admin_role_audit').select('*').order('created_at', { ascending: false }).limit(100);

    return NextResponse.json({
      users: filtered.slice(0, 100).map(user => ({
        id: user.id,
        email: user.email,
        name: getName(user),
        registeredAt: user.created_at,
        role: roleMap.get(user.id)?.status === 'active' ? roleMap.get(user.id)?.role : 'customer',
      })),
      audit: audit || [],
    });
  } catch (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

export async function POST(request) {
  try {
    const auth = await verifySoreloAdmin(request);
    if (!auth) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    if (!isSuperAdmin(auth)) return NextResponse.json({ error: 'Super administrator access required' }, { status: 403 });

    const body = await request.json().catch(() => ({}));
    if (!body.userId) return NextResponse.json({ error: 'userId required' }, { status: 400 });
    if (!['customer','operations','approver','compliance','admin','super_admin'].includes(body.role)) {
      return NextResponse.json({ error: 'Invalid role' }, { status: 400 });
    }
    if (!body.reason?.trim()) return NextResponse.json({ error: 'A reason is required for every role change' }, { status: 400 });
    if (body.userId === auth.user.id) return NextResponse.json({ error: 'You cannot change your own role' }, { status: 400 });

    const { data, error } = await auth.supabase.rpc('set_sorelo_admin_role', {
      p_actor_id: auth.user.id,
      p_actor_authorized: true,
      p_target_user_id: body.userId,
      p_new_role: body.role,
      p_reason: body.reason.trim(),
    });
    if (error) return NextResponse.json({ error: error.message }, { status: 400 });
    return NextResponse.json(data);
  } catch (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
