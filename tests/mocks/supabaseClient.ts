import { vi } from 'vitest'

export const supabaseClientMock = {
  auth: {
    getSession: vi.fn(),
    onAuthStateChange: vi.fn(),
    signUp: vi.fn(),
    signInWithPassword: vi.fn(),
    signOut: vi.fn(),
  },
  from: vi.fn(),
  storage: {
    from: vi.fn(),
  },
}

export function createQueryMock(result: {
  data: unknown
  error: unknown
}) {
  const promise = Promise.resolve(result)
  const abortablePromise = Object.assign(promise, {
    abortSignal: vi.fn(() => promise),
  })

  const builder = {
    select: vi.fn(() => builder),
    order: vi.fn(() => abortablePromise),
    insert: vi.fn(() => abortablePromise),
  }

  return builder
}

export function resetSupabaseMock() {
  supabaseClientMock.auth.getSession.mockReset().mockResolvedValue({
    data: { session: null },
    error: null,
  })
  supabaseClientMock.auth.onAuthStateChange
    .mockReset()
    .mockImplementation(() => ({
      data: { subscription: { unsubscribe: vi.fn() } },
    }))
  supabaseClientMock.auth.signUp.mockReset()
  supabaseClientMock.auth.signInWithPassword.mockReset()
  supabaseClientMock.auth.signOut.mockReset().mockResolvedValue({ error: null })
  supabaseClientMock.from
    .mockReset()
    .mockImplementation(() => createQueryMock({ data: [], error: null }))
  supabaseClientMock.storage.from.mockReset().mockImplementation(() => ({
    upload: vi.fn().mockResolvedValue({ error: null }),
    getPublicUrl: vi.fn(() => ({
      data: { publicUrl: 'https://storage.example/item.png' },
    })),
    remove: vi.fn().mockResolvedValue({ error: null }),
  }))
}
