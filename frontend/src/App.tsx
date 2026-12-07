import { useState } from 'react'

type Game = {
  id: number
  title: string
  platform: string
  category: string
  price: string
  initials: string
  artClass: string
  tag?: string
}

const games: Game[] = [
  { id: 1, title: 'Starfall: Beyond', platform: 'PC · Steam', category: 'PC', price: '€39.99', initials: 'SB', artClass: 'art-space', tag: 'Bestseller' },
  { id: 2, title: 'Neon Drift', platform: 'PlayStation 5', category: 'PlayStation', price: '€24.50', initials: 'ND', artClass: 'art-neon', tag: '−30%' },
  { id: 3, title: 'Kingdoms of Ash', platform: 'PC · Steam', category: 'PC', price: '€44.99', initials: 'KA', artClass: 'art-kingdom', tag: 'New' },
  { id: 4, title: 'Wildwood Stories', platform: 'Nintendo Switch', category: 'Nintendo', price: '€32.00', initials: 'WS', artClass: 'art-wood' },
  { id: 5, title: 'Velocity League', platform: 'Xbox Series X|S', category: 'Xbox', price: '€18.75', initials: 'VL', artClass: 'art-velocity', tag: '−25%' },
  { id: 6, title: 'Echoes of Orion', platform: 'PlayStation 5', category: 'PlayStation', price: '€54.99', initials: 'EO', artClass: 'art-orion' },
  { id: 7, title: 'Dungeon Days', platform: 'PC · Steam', category: 'PC', price: '€12.49', initials: 'DD', artClass: 'art-dungeon' },
  { id: 8, title: 'Pixel Racers 2', platform: 'Xbox Series X|S', category: 'Xbox', price: '€21.99', initials: 'PR', artClass: 'art-pixel' },
]

const categories = ['All games', 'PC', 'PlayStation', 'Xbox', 'Nintendo']

function ProductCard({ game }: { game: Game }) {
  return (
    <article className="product-card">
      <div className={`game-art ${game.artClass}`} aria-label={`${game.title} artwork`}>
        {game.tag && <span className="game-tag">{game.tag}</span>}
        <span className="art-initials" aria-hidden="true">{game.initials}</span>
        <span className="art-caption">DIGITAL EDITION</span>
      </div>
      <div className="product-info">
        <div className="product-copy">
          <h3>{game.title}</h3>
          <p>{game.platform}</p>
        </div>
        <strong className="price">{game.price}</strong>
      </div>
    </article>
  )
}

function App() {
  const [searchText, setSearchText] = useState('')
  const [selectedCategory, setSelectedCategory] = useState('All games')

  const visibleGames = games.filter((game) => {
    const matchesCategory = selectedCategory === 'All games' || game.category === selectedCategory
    const matchesSearch = game.title.toLowerCase().includes(searchText.toLowerCase())
    return matchesCategory && matchesSearch
  })

  return (
    <div className="app-shell">
      <header className="site-header">
        <div className="header-main">
          <a className="store-name" href="#home" aria-label="GameMarket home">
            <span className="store-mark" aria-hidden="true">G</span>
            Game<span>Market</span>
          </a>
          <label className="search-box">
            <span className="search-icon" aria-hidden="true">⌕</span>
            <input
              type="search"
              placeholder="Search games, editions, platforms..."
              value={searchText}
              onChange={(event) => setSearchText(event.target.value)}
              aria-label="Search games"
            />
            <kbd>⌘ K</kbd>
          </label>
          <button className="account-button" type="button">Sign in</button>
        </div>
        <nav className="category-nav" aria-label="Game categories">
          {categories.map((category) => (
            <button
              className={selectedCategory === category ? 'category-link active' : 'category-link'}
              key={category}
              type="button"
              onClick={() => setSelectedCategory(category)}
              aria-pressed={selectedCategory === category}
            >
              {category}
            </button>
          ))}
          <span className="nav-note">Find your next adventure <span aria-hidden="true">↗</span></span>
        </nav>
      </header>

      <main id="home" className="main-content">
        <section className="welcome-banner" aria-labelledby="welcome-title">
          <div className="welcome-copy">
            <p className="eyebrow"><span className="live-dot" /> YOUR NEXT LEVEL STARTS HERE</p>
            <h1 id="welcome-title">Play more.<br /><span>Spend less.</span></h1>
            <p className="welcome-description">Great games, ready when you are. Find your next favorite at a price you’ll love.</p>
            <a className="browse-button" href="#games">Explore games <span aria-hidden="true">↓</span></a>
          </div>
          <div className="banner-decoration" aria-hidden="true">
            <div className="orbit orbit-one" />
            <div className="orbit orbit-two" />
            <div className="banner-spark spark-one">✳</div>
            <div className="banner-spark spark-two">✦</div>
            <div className="banner-token">GM<span>+</span></div>
            <div className="banner-glow" />
          </div>
          <div className="banner-index">01 <span>/ 03</span></div>
        </section>

        <section id="games" className="games-section" aria-labelledby="games-title">
          <div className="section-heading">
            <div>
              <p className="eyebrow section-eyebrow">A WORLD OF GAMES</p>
              <h2 id="games-title">Popular right now<span className="heading-period">.</span></h2>
            </div>
            <span className="results-count">{visibleGames.length} GAMES</span>
          </div>

          {visibleGames.length > 0 ? (
            <div className="product-grid">
              {visibleGames.map((game) => <ProductCard key={game.id} game={game} />)}
            </div>
          ) : (
            <p className="empty-message">No games found. Try another title or category.</p>
          )}
        </section>
      </main>

      <footer className="site-footer">
        <span>GAMEMARKET <span className="footer-separator">/</span> GOOD GAMES, GOOD TIMES.</span>
        <span>DEMO STORE <span className="footer-dot">●</span></span>
      </footer>
    </div>
  )
}

export default App
