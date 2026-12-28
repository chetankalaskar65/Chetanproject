import { createClient } from 'npm:@supabase/supabase-js@2'

Deno.serve(async (request) => {
  try {
    const authHeader = request.headers.get('Authorization')
    if (!authHeader) return new Response(JSON.stringify({ error: 'Authorization required' }), { status: 401 })

    const supabaseUrl = Deno.env.get('SUPABASE_URL')
    const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')
    if (!supabaseUrl || !serviceRoleKey) {
      return new Response(JSON.stringify({ error: 'Server configuration missing' }), { status: 500 })
    }

    const caller = createClient(supabaseUrl, Deno.env.get('SUPABASE_ANON_KEY') ?? '', {
      global: { headers: { Authorization: authHeader } },
    })
    const { data: auth } = await caller.auth.getUser()
    if (!auth.user) return new Response(JSON.stringify({ error: 'Invalid session' }), { status: 401 })

    const { data: profile } = await caller.from('profiles').select('role').eq('id', auth.user.id).single()
    if (!profile || !['OWNER', 'ADMIN'].includes(profile.role)) {
      return new Response(JSON.stringify({ error: 'Insufficient permission' }), { status: 403 })
    }

    const body = await request.json()
    if (!body.action) {
      return new Response(JSON.stringify({ error: 'action is required' }), { status: 400 })
    }

    const admin = createClient(supabaseUrl, serviceRoleKey)
    if (body.action === 'invite') {
      if (!body.email) return new Response(JSON.stringify({ error: 'email is required' }), { status: 400 })
      const { error } = await admin.auth.admin.inviteUserByEmail(body.email)
      if (error) throw error
    } else if (!body.userId) {
      return new Response(JSON.stringify({ error: 'userId is required' }), { status: 400 })
    } else if (body.action === 'suspend' || body.action === 'restore') {
      const suspended = body.action === 'suspend'
      const { error } = await admin.from('profiles').update({ suspended }).eq('id', body.userId)
      if (error) throw error
    } else if (body.action === 'role' && ['OWNER', 'ADMIN', 'SUB-ADMIN', 'USER'].includes(body.role)) {
      if (body.role === 'OWNER' && profile.role !== 'OWNER') {
        return new Response(JSON.stringify({ error: 'Only an owner can grant owner authority' }), { status: 403 })
      }
      const { error } = await admin.from('profiles').update({ role: body.role }).eq('id', body.userId)
      if (error) throw error
    } else {
      return new Response(JSON.stringify({ error: 'Unsupported action' }), { status: 400 })
    }

    await caller.from('activity_logs').insert({
      actor_id: auth.user.id,
      action: `USER_${body.action.toUpperCase()}`,
      entity_type: 'profile',
      entity_id: body.userId,
      new_data: body,
    })
    return new Response(JSON.stringify({ ok: true }), { status: 200 })
  } catch (error) {
    return new Response(JSON.stringify({ error: error instanceof Error ? error.message : 'Operation failed' }), { status: 500 })
  }
})
