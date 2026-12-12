import { supabase } from './supabase'

function toView(row) {
  const [firstName, ...rest] = (row.name || '').trim().split(/\s+/)
  return { ...row, firstName, lastName: rest.join(' ') }
}

export const userProfilesDB = {
  async fetchProfile(userId) {
    if (!supabase || !userId) return null
    const { data, error } = await supabase.from('profiles')
      .select('id,name,email,phone,avatar').eq('id', userId).maybeSingle()
    if (error) return null
    return data ? toView(data) : null
  },
  async updateProfile(userId, updates) {
    if (!supabase || !userId) return { success: false, error: 'Profile service unavailable' }
    const safe = {}
    if ('name' in updates) safe.name = updates.name
    else if ('firstName' in updates || 'lastName' in updates) {
      safe.name = [updates.firstName,updates.lastName].filter(Boolean).join(' ').trim()
    }
    if ('phone' in updates) safe.phone = updates.phone
    if ('avatar' in updates) safe.avatar = updates.avatar
    if (!Object.keys(safe).length) return { success: false, error: 'No editable fields supplied' }
    const { data, error } = await supabase.from('profiles').update(safe).eq('id',userId)
      .select('id,name,email,phone,avatar').single()
    if (error) return { success: false, error: 'Unable to save profile' }
    return { success: true, data: toView(data) }
  },
}
