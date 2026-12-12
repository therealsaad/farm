import { supabase } from './supabase'

// Until server-authoritative pricing and inventory ship, refuse booking mutations.
const unavailable = () => ({ success: false, error: 'Booking changes are temporarily unavailable.' });
async function listBookings(userId) {
  if (!supabase) return { success: false, bookings: [], error: 'Booking service unavailable' };
  try {
    let query = supabase.from('bookings').select('*');
    if (userId) query = query.eq('user_id', userId);
    const { data, error } = await query.order('created_at', { ascending: false });
    if (error) throw error;
    return { success: true, bookings: data, error: null };
  } catch {
    return { success: false, bookings: [], error: 'Unable to load bookings' };
  }
}
export const bookingsDB = {
  createBooking: async () => unavailable(),
  getUserBookings: async userId => userId ? listBookings(userId) : { success: false, bookings: [], error: 'Sign in required' },
  getAllBookings: async () => ({ success: false, bookings: [], error: 'Owner-scoped booking access is not yet configured' }),
  updateBookingStatus: async () => unavailable(),
  deleteBooking: async () => unavailable(),
};
