import { NextResponse } from 'next/server';
import { verifySoreloAdmin } from '@/lib/adminAuthorization';
import { writeAuditLog } from '@/lib/db/auditLog';
import { validateBeneficiaryPayload } from '@/lib/beneficiaries';
import { maskIban, normalizeIban } from '@/lib/iban';

const READ_ROLES = new Set(['super_admin', 'admin', 'operations', 'compliance', 'approver']);
const MANAGE_ROLES = new Set(['super_admin', 'admin']);

function canRead(auth) {
  return Boolean(auth && (auth.source === 'owner' || READ_ROLES.has(auth.role)));
}

function canManage(auth) {
  return Boolean(auth && (auth.source === 'owner' || MANAGE_ROLES.has(auth.role)));
}

function safeState(row) {
  if (!row) return null;
  return {
    id: row.id,
    beneficiary_name: row.beneficiary_name,
    bank_name: row.bank_name,
    iban: maskIban(row.iban_normalized || row.iban),
    bic_swift: row.bic_swift,
    country_code: row.country_code,
    currency: row.currency,
    verification_status: row.verification_status,
    is_active: row.is_active,
  };
}

async function writeAudit(auth, eventType, description, { entityId = null, before = null, after = null } = {}) {
  try {
    await writeAuditLog({
      eventType,
      entityType: 'beneficiary_directory',
      entityId,
      actorId: auth.user.id,
      actorRole: auth.role,
      source: 'admin',
      description,
      beforeState: safeState(before),
      afterState: safeState(after),
    });
  } catch (auditError) {
    console.error('[SORELO] Beneficiary audit log failed:', auditError.message);
  }
}

/** GET /api/admin/beneficiaries — Saved Beneficiaries directory (or ?scope=customer) */
export async function GET(request) {
  try {
    const auth = await verifySoreloAdmin(request);
    if (!auth || !canRead(auth)) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

    const { searchParams } = new URL(request.url);
    const scope = (searchParams.get('scope') || 'directory').toLowerCase();
    const query = (searchParams.get('q') || '').trim().toLowerCase();

    if (scope === 'customer') {
      const { data: beneficiaries, error } = await auth.supabase.from('beneficiaries')
        .select('id,user_id,nickname,recipient_name,recipient_type,bank_name,account_number,iban,bic,currency_code,country_code,is_active,created_at')
        .order('created_at', { ascending: false }).limit(1000);
      if (error) return NextResponse.json({ error: error.message }, { status: 500 });

      const { data: users, error: usersError } = await auth.supabase.auth.admin.listUsers({ page: 1, perPage: 1000 });
      if (usersError) return NextResponse.json({ error: usersError.message }, { status: 500 });
      const emailById = new Map((users?.users || []).map(user => [user.id, user.email || '']));
      const rows = (beneficiaries || []).map(item => ({ ...item, customerEmail: emailById.get(item.user_id) || '' }));
      const filtered = query
        ? rows.filter(item => `${item.nickname} ${item.recipient_name} ${item.bank_name || ''} ${item.customerEmail} ${item.country_code || ''}`.toLowerCase().includes(query))
        : rows;
      return NextResponse.json({ beneficiaries: filtered });
    }

    const { data, error } = await auth.supabase.from('beneficiary_directory')
      .select('*').order('created_at', { ascending: false }).limit(1000);
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });

    const normalizedQuery = normalizeIban(query);
    const rows = (data || []).filter(row => {
      if (!query) return true;
      const haystack = `${row.beneficiary_name} ${row.bank_name} ${row.iban_normalized} ${row.bic_swift || ''} ${row.country} ${row.country_code} ${row.currency}`.toLowerCase();
      return haystack.includes(query) || (normalizedQuery && row.iban_normalized.includes(normalizedQuery));
    });
    return NextResponse.json({ beneficiaries: rows });
  } catch (error) {
    console.error('[SORELO] Admin beneficiaries GET failed:', error.message);
    return NextResponse.json({ error: 'Unable to load saved beneficiaries.' }, { status: 500 });
  }
}

/** POST /api/admin/beneficiaries — add a beneficiary to the directory */
export async function POST(request) {
  try {
    const auth = await verifySoreloAdmin(request);
    if (!canManage(auth)) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

    const body = await request.json().catch(() => ({}));
    const { record, error: validationError } = validateBeneficiaryPayload(body);
    if (validationError) return NextResponse.json({ error: validationError }, { status: 400 });

    const { data: duplicate } = await auth.supabase.from('beneficiary_directory')
      .select('id').eq('iban_normalized', record.iban_normalized).maybeSingle();
    if (duplicate) {
      return NextResponse.json({ error: 'A beneficiary with this IBAN already exists.' }, { status: 409 });
    }

    const { data, error } = await auth.supabase.from('beneficiary_directory')
      .insert(record).select('*').single();
    if (error) {
      if (error.code === '23505') {
        return NextResponse.json({ error: 'A beneficiary with this IBAN already exists.' }, { status: 409 });
      }
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    await writeAudit(auth, 'beneficiary.created',
      `Saved beneficiary added: ${record.bank_name} (${maskIban(record.iban_normalized)})`,
      { entityId: data.id, after: data });
    return NextResponse.json({ beneficiary: data }, { status: 201 });
  } catch (error) {
    console.error('[SORELO] Admin beneficiaries POST failed:', error.message);
    return NextResponse.json({ error: 'Unable to save beneficiary.' }, { status: 500 });
  }
}

/** PATCH /api/admin/beneficiaries — edit a beneficiary, its status or active flag */
export async function PATCH(request) {
  try {
    const auth = await verifySoreloAdmin(request);
    if (!canManage(auth)) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

    const body = await request.json().catch(() => ({}));
    if (!body.id) return NextResponse.json({ error: 'id required' }, { status: 400 });

    const { data: existing, error: existingError } = await auth.supabase.from('beneficiary_directory')
      .select('*').eq('id', body.id).maybeSingle();
    if (existingError) return NextResponse.json({ error: existingError.message }, { status: 500 });
    if (!existing) return NextResponse.json({ error: 'Beneficiary not found.' }, { status: 404 });

    const { record, error: validationError } = validateBeneficiaryPayload(body, { existing });
    if (validationError) return NextResponse.json({ error: validationError }, { status: 400 });

    const { data, error } = await auth.supabase.from('beneficiary_directory')
      .update(record).eq('id', body.id).select('*').single();
    if (error) {
      if (error.code === '23505') {
        return NextResponse.json({ error: 'A beneficiary with this IBAN already exists.' }, { status: 409 });
      }
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    let eventType = 'beneficiary.updated';
    if (existing.verification_status !== 'verified' && data.verification_status === 'verified') eventType = 'beneficiary.verified';
    else if (existing.is_active !== data.is_active) eventType = data.is_active ? 'beneficiary.activated' : 'beneficiary.deactivated';

    await writeAudit(auth, eventType,
      `Saved beneficiary updated: ${data.bank_name} (${maskIban(data.iban_normalized)})`,
      { entityId: data.id, before: existing, after: data });
    return NextResponse.json({ beneficiary: data });
  } catch (error) {
    console.error('[SORELO] Admin beneficiaries PATCH failed:', error.message);
    return NextResponse.json({ error: 'Unable to update beneficiary.' }, { status: 500 });
  }
}

/** DELETE /api/admin/beneficiaries — remove a beneficiary from the directory */
export async function DELETE(request) {
  try {
    const auth = await verifySoreloAdmin(request);
    if (!canManage(auth)) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

    const body = await request.json().catch(() => ({}));
    const id = body.id || new URL(request.url).searchParams.get('id');
    if (!id) return NextResponse.json({ error: 'id required' }, { status: 400 });

    const { data: existing, error: existingError } = await auth.supabase.from('beneficiary_directory')
      .select('*').eq('id', id).maybeSingle();
    if (existingError) return NextResponse.json({ error: existingError.message }, { status: 500 });
    if (!existing) return NextResponse.json({ error: 'Beneficiary not found.' }, { status: 404 });

    const { error } = await auth.supabase.from('beneficiary_directory').delete().eq('id', id);
    if (error) return NextResponse.json({ error: error.message }, { status: 400 });

    await writeAudit(auth, 'beneficiary.deleted',
      `Saved beneficiary deleted: ${existing.bank_name} (${maskIban(existing.iban_normalized)})`,
      { entityId: id, before: existing });
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('[SORELO] Admin beneficiaries DELETE failed:', error.message);
    return NextResponse.json({ error: 'Unable to delete beneficiary.' }, { status: 500 });
  }
}
