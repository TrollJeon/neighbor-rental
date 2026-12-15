export function getAuthErrorMessage(error: unknown): string {
  const message =
    typeof error === 'object' &&
    error !== null &&
    'message' in error &&
    typeof error.message === 'string'
      ? error.message.toLowerCase()
      : ''
  const code =
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    typeof error.code === 'string'
      ? error.code.toLowerCase()
      : ''

  if (
    code === 'invalid_credentials' ||
    message.includes('invalid login credentials')
  ) {
    return '이메일 또는 비밀번호가 올바르지 않습니다.'
  }
  if (
    code === 'user_already_exists' ||
    message.includes('user already registered') ||
    message.includes('already registered')
  ) {
    return '이미 가입된 이메일입니다.'
  }
  if (
    code === 'email_not_confirmed' ||
    message.includes('email not confirmed')
  ) {
    return '이메일 인증을 완료한 후 로그인해 주세요.'
  }
  if (
    code === 'weak_password' ||
    message.includes('password should be at least') ||
    message.includes('weak password')
  ) {
    return '비밀번호 보안 기준을 충족하지 않습니다. 더 안전한 비밀번호를 입력해 주세요.'
  }
  if (
    code === 'over_email_send_rate_limit' ||
    message.includes('rate limit')
  ) {
    return '요청이 잠시 제한되었습니다. 잠시 후 다시 시도해 주세요.'
  }
  if (
    message.includes('failed to fetch') ||
    message.includes('network') ||
    message.includes('fetch')
  ) {
    return '네트워크 연결을 확인한 후 다시 시도해 주세요.'
  }

  return '요청을 처리하지 못했습니다. 잠시 후 다시 시도해 주세요.'
}
