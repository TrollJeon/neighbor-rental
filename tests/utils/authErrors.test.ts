import { describe, expect, it } from 'vitest'
import { getAuthErrorMessage } from '../../src/utils/authErrors'

describe('한국어 인증 오류 안내', () => {
  it('[CI-AUTH-001] 알려진 Supabase 오류와 알 수 없는 오류를 한국어로 안내한다', () => {
    expect(
      getAuthErrorMessage({
        code: 'invalid_credentials',
        message: 'Invalid login credentials',
      }),
    ).toBe('이메일 또는 비밀번호가 올바르지 않습니다.')
    expect(
      getAuthErrorMessage({
        code: 'user_already_exists',
        message: 'User already registered',
      }),
    ).toBe('이미 가입된 이메일입니다.')
    expect(
      getAuthErrorMessage({
        code: 'email_not_confirmed',
        message: 'Email not confirmed',
      }),
    ).toBe('이메일 인증을 완료한 후 로그인해 주세요.')
    expect(
      getAuthErrorMessage({
        code: 'weak_password',
        message: 'Password should be at least 6 characters',
      }),
    ).toContain('비밀번호')
    expect(
      getAuthErrorMessage({
        code: 'over_email_send_rate_limit',
        message: 'rate limit exceeded',
      }),
    ).toContain('잠시 후')
    expect(getAuthErrorMessage(new Error('Failed to fetch'))).toContain(
      '네트워크',
    )
    expect(getAuthErrorMessage(new Error('raw server response'))).toBe(
      '요청을 처리하지 못했습니다. 잠시 후 다시 시도해 주세요.',
    )
  })
})
