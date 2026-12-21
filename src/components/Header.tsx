import { useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { useAuth } from '../hooks/useAuth'
import { navigationItems } from '../data/navigation'
import { getAuthErrorMessage } from '../utils/authErrors'

type HeaderProps = {
  wishlistCount: number
}

function Header({ wishlistCount }: HeaderProps) {
  const [isMenuOpen, setIsMenuOpen] = useState(false)
  const [isSigningOut, setIsSigningOut] = useState(false)
  const [signOutError, setSignOutError] = useState<string | null>(null)
  const location = useLocation()
  const { session, isLoading, signOut } = useAuth()
  const visibleNavigationItems = navigationItems.filter(
    (item) => !item.requiresAuth || Boolean(session),
  )
  const currentPath =
    location.pathname === '/login' || location.pathname === '/signup'
      ? '/'
      : `${location.pathname}${location.search}${location.hash}`
  const authRouteState = { from: currentPath }

  const handleSignOut = async () => {
    setIsSigningOut(true)
    setSignOutError(null)
    try {
      setSignOutError(await signOut())
    } catch (error) {
      setSignOutError(getAuthErrorMessage(error))
    } finally {
      setIsSigningOut(false)
    }
  }

  const renderAuthControls = (mobile = false) => (
    <div
      className={mobile ? 'mobile-auth-controls' : 'auth-controls'}
      role="group"
      aria-label="계정 메뉴"
    >
      {isLoading ? (
        <span className="auth-loading-label" role="status">
          확인 중...
        </span>
      ) : session ? (
        <>
          <span
            className="auth-user-email"
            title={session.user.email ?? '로그인됨'}
          >
            {session.user.email ?? '로그인됨'}
          </span>
          <button
            className="auth-logout-button"
            type="button"
            disabled={isSigningOut}
            onClick={() => void handleSignOut()}
          >
            {isSigningOut ? '로그아웃 중...' : '로그아웃'}
          </button>
        </>
      ) : (
        <>
          <Link
            className="auth-login-link"
            to="/login"
            state={authRouteState}
            onClick={() => setIsMenuOpen(false)}
          >
            로그인
          </Link>
          <Link
            className="auth-signup-link"
            to="/signup"
            state={authRouteState}
            onClick={() => setIsMenuOpen(false)}
          >
            회원가입
          </Link>
        </>
      )}
    </div>
  )

  return (
    <header className="site-header" id="home">
      <div className="header-content">
        <Link className="brand" to="/" onClick={() => setIsMenuOpen(false)}>
          우리동네 물건 대여
        </Link>

        <nav
          className={`primary-navigation${isMenuOpen ? ' is-open' : ''}`}
          aria-label="주 메뉴"
        >
          {visibleNavigationItems.map((item) => (
            <Link
              className="navigation-link"
              to={item.href}
              key={item.label}
              onClick={() => setIsMenuOpen(false)}
            >
              {item.label}
              {item.href === '/wishlist' && (
                <span className="wishlist-count" aria-label={`${wishlistCount}개`}>
                  {wishlistCount}
                </span>
              )}
            </Link>
          ))}
        </nav>

        <div className="header-actions">
          {renderAuthControls()}
          <button
            aria-controls="mobile-navigation"
            aria-expanded={isMenuOpen}
            aria-label={isMenuOpen ? '메뉴 닫기' : '메뉴 열기'}
            className={`menu-toggle${isMenuOpen ? ' is-open' : ''}`}
            onClick={() => setIsMenuOpen((isOpen) => !isOpen)}
            type="button"
          >
            <span />
            <span />
            <span />
          </button>
        </div>
      </div>
      <nav
        className={`mobile-navigation${isMenuOpen ? ' is-open' : ''}`}
        id="mobile-navigation"
        aria-label="모바일 주 메뉴"
        aria-hidden={!isMenuOpen}
      >
        {visibleNavigationItems.map((item) => (
          <Link
            className="navigation-link"
            to={item.href}
            key={item.label}
            onClick={() => setIsMenuOpen(false)}
            tabIndex={isMenuOpen ? 0 : -1}
          >
            {item.label}
            {item.href === '/wishlist' && (
              <span className="wishlist-count" aria-label={`${wishlistCount}개`}>
                {wishlistCount}
              </span>
            )}
          </Link>
        ))}
        {renderAuthControls(true)}
      </nav>
      {signOutError && (
        <p className="auth-header-error" role="alert">
          {signOutError}
        </p>
      )}
    </header>
  )
}

export default Header
