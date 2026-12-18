import type { Session } from '@supabase/supabase-js'

export const testSession: Session = {
  access_token: 'access-token',
  token_type: 'bearer',
  expires_in: 3600,
  expires_at: 4102444800,
  refresh_token: 'refresh-token',
  user: {
    id: 'user-001',
    app_metadata: { provider: 'email', providers: ['email'] },
    user_metadata: {},
    aud: 'authenticated',
    created_at: '2026-01-01T00:00:00.000Z',
    email: 'member@example.com',
  },
}
