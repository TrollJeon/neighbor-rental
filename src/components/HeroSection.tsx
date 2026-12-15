import heroIllustration from '../assets/neighborhood-hero.svg'

function HeroSection() {
  return (
    <section className="hero-section">
      <div className="hero-content">
        <div className="hero-copy">
          <span className="hero-eyebrow">필요할 때 가까운 이웃과 함께</span>
          <h1>필요한 물건, 우리 동네에서 빌려요</h1>
          <p>가까운 이웃에게 필요한 물건을 합리적인 가격으로 빌려보세요.</p>
          <a className="hero-button" href="#items">
            물품 둘러보기
            <span aria-hidden="true">→</span>
          </a>
        </div>
        <div className="hero-artwork">
          <img
            src={heroIllustration}
            alt="이웃과 필요한 물건을 나누는 모습을 그린 일러스트"
          />
        </div>
      </div>
    </section>
  )
}

export default HeroSection
