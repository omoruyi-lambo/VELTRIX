import { getSupabaseServiceClient } from '@/lib/supabase/serviceClient';

export async function verifySoreloAdmin(request) {
  const supabase = getSupabaseServiceClient();
  const token = (request.headers.get('authorization') || '').replace('Bearer ', '').trim();
  if (!token) return null;

  const { data: auth, error } = await supabase.auth.getUser(token);
  if (error || !auth?.user) return null;

  const ownerEmails = (process.env.ADMIN_EMAILS || 'isaiahomoruyi4@gmail.com')
    .split(',').map(v => v.trim().toLowerCase()).filter(Boolean);
  if (ownerEmails.includes(auth.user.email?.toLowerCase())) {
    return { supabase, user: auth.user, role: 'admin', source: 'owner' };
  }

  const { data: member } = await supabase
    .from('institution_members')
    .select('role, institution_id, status')
    .eq('user_id', auth.user.id)
    .eq('status', 'active')
    .in('role', ['super_admin', 'admin', 'operations', 'compliance', 'approver'])
    .maybeSingle();

  if (member) {
    return { supabase, user: auth.user, role: member.role, institutionId: member.institution_id, source: 'institution_member' };
  }

  const { data: agent } = await supabase
    .from('support_agents')
    .select('id, is_active')
    .eq('user_id', auth.user.id)
    .eq('is_active', true)
    .maybeSingle();

  if (agent) return { supabase, user: auth.user, role: 'agent', source: 'support_agent' };
  return null;
}
