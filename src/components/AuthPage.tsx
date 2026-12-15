import { useState, type FormEvent } from 'react'
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../hooks/useAuth'
import { getAuthErrorMessage } from '../utils/authErrors'

type AuthPageProps = {
  mode: 'login' | 'signup'
}

type AuthLocationState = {
  from?: unknown
}

function getReturnTo(value: unknown): string {
  if (typeof value !== 'string') return '/'
  if (!value.startsWith('/') || value.startsWith('//')) return '/'

  const pathname = value.split(/[?#]/, 1)[0]
  if (pathname === '/login' || pathname === '/signup') return '/'
  return value
}

function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
}

function PasswordInput({
  id,
  label,
  value,
  onChange,
  visible,
  onToggleVisibility,
  autoComplete,
  describedBy,
  invalid,
  onBlur,
}: {
  id: string
  label: string
  value: string
  onChange: (value: string) => void
  visible: boolean
  onToggleVisibility: () => void
  autoComplete: 'current-password' | 'new-password'
  describedBy?: string
  invalid: boolean
  onBlur?: () => void
}) {
  const toggleId = `${id}-visibility`
  const errorId = invalid ? `${id}-error` : undefined
  const descriptionIds = [describedBy, errorId, toggleId]
    .filter(Boolean)
    .join(' ')

  return (
    <div className="auth-field">
      <label htmlFor={id}>{label}</label>
      <div className="auth-password-control">
        <input
          id={id}
          name={id}
          type={visible ? 'text' : 'password'}
          value={value}
          autoComplete={autoComplete}
          aria-invalid={invalid}
          aria-describedby={descriptionIds || undefined}
          onBlur={onBlur}
          onChange={(event) => onChange(event.target.value)}
        />
        <button
          className="auth-password-toggle"
          type="button"
          aria-pressed={visible}
          aria-label={visible ? '비밀번호 숨기기' : '비밀번호 표시'}
          aria-describedby={toggleId}
          onClick={onToggleVisibility}
        >
          {visible ? '숨기기' : '보기'}
        </button>
      </div>
      <span className="visually-hidden" id={toggleId}>
        비밀번호 표시 여부 전환
      </span>
    </div>
  )
}

function AuthPage({ mode }: AuthPageProps) {
  const isSignup = mode === 'signup'
  const location = useLocation()
  const navigate = useNavigate()
  const { session, isLoading, sessionError } = useAuth()
  const locationState = location.state as AuthLocationState | null
  const returnTo = getReturnTo(locationState?.from)

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [showConfirmPassword, setShowConfirmPassword] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [authFlowCompleted, setAuthFlowCompleted] = useState(false)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [emailError, setEmailError] = useState<string | null>(null)
  const [passwordError, setPasswordError] = useState<string | null>(null)
  const [confirmPasswordError, setConfirmPasswordError] = useState<
    string | null
  >(null)

  if (!isLoading && session && !isSubmitting && !authFlowCompleted) {
    return <Navigate to="/" replace />
  }

  const validateEmail = (value: string) => {
    const nextError = isValidEmail(value.trim())
      ? null
      : '올바른 이메일 주소를 입력해 주세요.'
    setEmailError(nextError)
    return nextError === null
  }

  const validatePassword = (value: string) => {
    const nextError = isSignup
      ? value.length >= 6
        ? null
        : '비밀번호를 6자 이상 입력해 주세요.'
      : value.length > 0
        ? null
        : '비밀번호를 입력해 주세요.'
    setPasswordError(nextError)
    return nextError === null
  }

  const validateConfirmPassword = (value: string, passwordValue = password) => {
    const nextError =
      value.length > 0 && value === passwordValue
        ? null
        : '비밀번호가 일치하지 않습니다.'
    setConfirmPasswordError(nextError)
    return nextError === null
  }

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setErrorMessage(null)
    setNotice(null)

    const isEmailValid = validateEmail(email)
    const isPasswordValid = validatePassword(password)
    const isConfirmPasswordValid = isSignup
      ? validateConfirmPassword(confirmPassword)
      : true

    if (!isEmailValid || !isPasswordValid || !isConfirmPasswordValid) return

    setIsSubmitting(true)
    try {
      const { supabaseClient } = await import('../lib/supabseClient')
      if (isSignup) {
        const { data, error } = await supabaseClient.auth.signUp({
          email: email.trim(),
          password,
        })
        if (error) {
          setErrorMessage(getAuthErrorMessage(error))
        } else if (data.session) {
          setAuthFlowCompleted(true)
          navigate(returnTo, { replace: true })
        } else {
          setNotice(
            '인증 메일을 발송했습니다. 이메일 확인 후 로그인해 주세요.',
          )
        }
      } else {
        const { data, error } = await supabaseClient.auth.signInWithPassword({
          email: email.trim(),
          password,
        })
        if (error) {
          setErrorMessage(getAuthErrorMessage(error))
        } else if (data.session) {
          setAuthFlowCompleted(true)
          navigate(returnTo, { replace: true })
        } else {
          setErrorMessage(
            getAuthErrorMessage(
              new Error('로그인 세션을 확인하지 못했습니다.'),
            ),
          )
        }
      }
    } catch (error) {
      setErrorMessage(getAuthErrorMessage(error))
    } finally {
      setIsSubmitting(false)
    }
  }

  if (isLoading) {
    return (
      <main className="auth-page">
        <p className="auth-loading" role="status">
          로그인 상태를 확인하고 있습니다.
        </p>
      </main>
    )
  }

  return (
    <main className="auth-page">
      <section className="auth-card" aria-labelledby="auth-heading">
        <Link className="auth-brand" to="/">
          우리동네 물건 대여
        </Link>
        <h1 id="auth-heading">{isSignup ? '회원가입' : '로그인'}</h1>
        <p className="auth-intro">
          {isSignup
            ? '이메일과 비밀번호로 계정을 만들어 보세요.'
            : '계정에 로그인해 계속 이용해 보세요.'}
        </p>

        {(errorMessage || sessionError) && (
          <p className="auth-message auth-message-error" role="alert">
            {errorMessage ?? sessionError}
          </p>
        )}
        {notice && (
          <p className="auth-message auth-message-success" role="status">
            {notice}
          </p>
        )}

        <form className="auth-form" onSubmit={handleSubmit} noValidate>
          <div className="auth-field">
            <label htmlFor="auth-email">이메일</label>
            <input
              id="auth-email"
              name="email"
              type="email"
              autoComplete="email"
              value={email}
              aria-invalid={emailError !== null}
              aria-describedby={emailError ? 'auth-email-error' : undefined}
              onBlur={() => {
                if (email) validateEmail(email)
              }}
              onChange={(event) => {
                setEmail(event.target.value)
                if (emailError) validateEmail(event.target.value)
              }}
            />
            {emailError && (
              <span className="auth-field-error" id="auth-email-error">
                {emailError}
              </span>
            )}
          </div>

          <div className="auth-field-group">
            <PasswordInput
              id="auth-password"
              label="비밀번호"
              value={password}
              onChange={(value) => {
                setPassword(value)
                if (passwordError) validatePassword(value)
                if (isSignup && confirmPassword) {
                  validateConfirmPassword(confirmPassword, value)
                }
              }}
              visible={showPassword}
              onToggleVisibility={() => setShowPassword((visible) => !visible)}
              autoComplete={isSignup ? 'new-password' : 'current-password'}
              describedBy={isSignup ? 'auth-password-help' : undefined}
              invalid={passwordError !== null}
              onBlur={() => {
                if (password) validatePassword(password)
              }}
            />
            {isSignup && (
              <p className="auth-field-help" id="auth-password-help">
                비밀번호는 6자 이상이어야 합니다.
              </p>
            )}
            {passwordError && (
              <span className="auth-field-error" id="auth-password-error">
                {passwordError}
              </span>
            )}
          </div>

          {isSignup && (
            <div className="auth-field-group">
              <PasswordInput
                id="auth-confirm-password"
                label="비밀번호 확인"
                value={confirmPassword}
                onChange={(value) => {
                  setConfirmPassword(value)
                  if (confirmPasswordError) {
                    validateConfirmPassword(value)
                  }
                }}
                visible={showConfirmPassword}
                onToggleVisibility={() =>
                  setShowConfirmPassword((visible) => !visible)
                }
                autoComplete="new-password"
                invalid={confirmPasswordError !== null}
                onBlur={() => {
                  if (confirmPassword) {
                    validateConfirmPassword(confirmPassword)
                  }
                }}
              />
              {confirmPasswordError && (
                <span
                  className="auth-field-error"
                  id="auth-confirm-password-error"
                >
                  {confirmPasswordError}
                </span>
              )}
            </div>
          )}

          <button
            className="auth-submit-button"
            type="submit"
            disabled={isSubmitting}
          >
            {isSubmitting
              ? '처리 중...'
              : isSignup
                ? '회원가입'
                : '로그인'}
          </button>
        </form>

        <p className="auth-switch">
          {isSignup ? '이미 계정이 있으신가요?' : '계정이 없으신가요?'}{' '}
          <Link
            to={isSignup ? '/login' : '/signup'}
            state={{ from: returnTo }}
          >
            {isSignup ? '로그인' : '회원가입'}
          </Link>
        </p>
        <Link className="auth-home-link" to="/">
          홈으로 돌아가기
        </Link>
      </section>
    </main>
  )
}

export default AuthPage
