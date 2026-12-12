import { supabase } from './supabase'

export function sessionUser(user) {
  const role = user.app_metadata?.role
  return {
    id: user.id,
    email: user.email,
    name: user.user_metadata?.name || user.email?.split('@')[0] || 'Guest',
    role: ['admin', 'superadmin'].includes(role) ? role : 'user',
    avatar: user.user_metadata?.avatar || null,
  }
}

function client() {
  if (!supabase) throw new Error('Authentication is currently unavailable')
  return supabase
}

export const supabaseAuthAPI = {
  async login(email, password) {
    const { data, error } = await client().auth.signInWithPassword({ email, password })
    if (error || !data.user || !data.session) throw new Error('Unable to sign in. Check your credentials and try again.')
    return { user: sessionUser(data.user), token: data.session.access_token }
  },
  async register(name, email, password, confirmPassword) {
    if (password !== confirmPassword) throw new Error('Passwords do not match')
    if (password.length < 8) throw new Error('Password must be at least 8 characters')
    const { data, error } = await client().auth.signUp({
      email, password, options: { data: { name } },
    })
    if (error || !data.user) throw new Error(error?.message || 'Unable to register')
    return { user: sessionUser(data.user), token: data.session?.access_token || '' }
  },
  async logout() {
    const { error } = await client().auth.signOut()
    if (error) throw error
    return { success: true }
  },
}
