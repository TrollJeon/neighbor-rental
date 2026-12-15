import { Camera, MessageCircle } from 'lucide-react'
import { Link } from 'react-router-dom'

const currentYear = new Date().getFullYear()

function Footer() {
  return (
    <footer className="site-footer">
      <div className="footer-content">
        <div className="footer-main">
          <section className="footer-brand">
            <Link className="footer-service-name" to="/#home">
              우리동네 물건 대여
            </Link>
            <p>이웃과 필요한 물건을 나누는 서비스</p>
          </section>

          <nav className="footer-links" aria-label="바로가기">
            <h2>바로가기</h2>
            <ul className="footer-social-list">
              <li>
                <a
                  className="footer-social-link"
                  href="https://www.instagram.com/"
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="인스타그램"
                  title="인스타그램"
                >
                  <Camera aria-hidden="true" size={24} strokeWidth={2} />
                </a>
              </li>
              <li>
                <a
                  className="footer-social-link"
                  href="https://pf.kakao.com/"
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="카카오채널"
                  title="카카오채널"
                >
                  <MessageCircle aria-hidden="true" size={24} strokeWidth={2} />
                </a>
              </li>
            </ul>
          </nav>

          <section className="footer-contact">
            <h2>연락처</h2>
            <address>
              <p>대전광역시 서구 나눔로 24, 2층</p>
              <a href="tel:042-633-8976">042-633-8976</a>
              <a href="mailto:contect@kakai.com">contect@kakai.com</a>
            </address>
          </section>
        </div>

        <div className="footer-copyright">
          © {currentYear} 우리동네 물건 대여
        </div>
      </div>
    </footer>
  )
}

export default Footer
