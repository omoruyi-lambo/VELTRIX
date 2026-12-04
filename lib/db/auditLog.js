/**
 * VELTRIX — Immutable Audit Log Service
 * Server-side only. Never import in client components.
 */
import { getSupabaseServiceClient } from '@/lib/supabase/serviceClient';

/**
 * Writes an immutable audit log entry.
 * @param {object} params
 */
export async function writeAuditLog({
  institutionId = null,
  eventType,
  entityType = null,
  entityId = null,
  actorId = null,
  actorRole = null,
  source = 'system',
  description,
  beforeState = null,
  afterState = null,
  ipAddress = null,
  userAgent = null,
  metadata = {},
}) {
  if (!eventType || !description) {
    throw new Error('[VELTRIX] writeAuditLog: eventType and description are required.');
  }

  const supabase = getSupabaseServiceClient();

  const { error } = await supabase.from('audit_logs').insert({
    institution_id: institutionId,
    event_type:     eventType,
    entity_type:    entityType,
    entity_id:      entityId,
    actor_id:       actorId,
    actor_role:     actorRole,
    source,
    description,
    before_state:   beforeState,
    after_state:    afterState,
    ip_address:     ipAddress,
    user_agent:     userAgent,
    metadata,
  });

  if (error) {
    // Audit failures are logged to stderr but never silently swallowed
    console.error('[VELTRIX] Audit log write failed:', error.message);
    throw new Error(`Audit log write failed: ${error.message}`);
  }
}
