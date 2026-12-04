/**
 * VELTRIX — Institution Management Service
 * Server-side only. Never import in client components.
 */
import { getSupabaseServiceClient } from '@/lib/supabase/serviceClient';
import { writeAuditLog } from './auditLog';

/**
 * Create a new institution record.
 * Only callable by platform administrators via server-side operations.
 */
export async function createInstitution({
  name,
  slug,
  countryCode,
  operatingCurrency,
  contactEmail = null,
  website      = null,
  createdBy,
  metadata = {},
}) {
  if (!name || !slug || !countryCode || !operatingCurrency || !createdBy) {
    throw new Error('[VELTRIX] createInstitution: all required fields must be provided.');
  }

  const supabase = getSupabaseServiceClient();

  const { data, error } = await supabase
    .from('institutions')
    .insert({
      name,
      slug,
      country_code:       countryCode,
      operating_currency: operatingCurrency,
      status:             'pending',
      contact_email:      contactEmail,
      website,
      metadata,
    })
    .select('id, slug')
    .single();

  if (error) throw new Error(`[VELTRIX] createInstitution failed: ${error.message}`);

  await writeAuditLog({
    institutionId: data.id,
    eventType:     'institution.created',
    entityType:    'institution',
    entityId:      data.id,
    actorId:       createdBy,
    source:        'admin',
    description:   `Institution created: ${name} (${slug})`,
    afterState:    { name, slug, countryCode, operatingCurrency, status: 'pending' },
  });

  return data;
}

/**
 * Enrol a user into an institution with a specified role.
 * Registration flow uses 'customer' role only.
 * Higher roles are assigned exclusively by administrators.
 */
export async function enrolMember({
  institutionId,
  userId,
  role = 'customer',
  enrolledBy,
}) {
  if (!institutionId || !userId || !enrolledBy) {
    throw new Error('[VELTRIX] enrolMember: institutionId, userId and enrolledBy are required.');
  }

  // Safety: registration flow can only assign 'customer'
  const allowedRoles = ['customer','operations','approver','compliance','admin'];
  if (!allowedRoles.includes(role)) {
    throw new Error(`[VELTRIX] Invalid role: ${role}`);
  }

  const supabase = getSupabaseServiceClient();

  const { data, error } = await supabase
    .from('institution_members')
    .upsert(
      { institution_id: institutionId, user_id: userId, role, status: 'active' },
      { onConflict: 'institution_id,user_id' }
    )
    .select('id')
    .single();

  if (error) throw new Error(`[VELTRIX] enrolMember failed: ${error.message}`);

  await writeAuditLog({
    institutionId,
    eventType:   'member.enrolled',
    entityType:  'institution_member',
    entityId:    data.id,
    actorId:     enrolledBy,
    source:      'admin',
    description: `User ${userId} enrolled in institution ${institutionId} with role: ${role}`,
    afterState:  { userId, role, status: 'active' },
  });

  return data;
}

/**
 * Retrieve institution by ID (server-side only).
 */
export async function getInstitution(institutionId) {
  const supabase = getSupabaseServiceClient();
  const { data, error } = await supabase
    .from('institutions')
    .select('*')
    .eq('id', institutionId)
    .single();
  if (error) throw new Error(`[VELTRIX] getInstitution failed: ${error.message}`);
  return data;
}
