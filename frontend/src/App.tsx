import { useCallback, useEffect, useState, type FormEvent } from 'react'

type ApiProduct = {
  id: number
  name: string
  description: string | null
  platform: string | null
  region: string | null
  price: number
  created_at: string | null
}

type ApiOffer = {
  id: number
  product_id: number
  seller_name: string
  price: number
  region: string
  availability: number
}

type ApiBestSeller = {
  id: number
  name: string
  platform: string | null
  region: string | null
  price: number
  sold_units: number
}

type ApiDeal = {
  id: number
  name: string
  platform: string | null
  region: string | null
  product_price: number
  offer_price: number
  seller_name: string
}

type ApiBanner = {
  id: number
  title: string
  subtitle: string
  button_text: string
  button_target: string
  active: boolean
}

type Game = {
  id: number
  title: string
  platform: string
  description: string | null
  region: string | null
  category: string
  price: string
  priceValue: number
  initials: string
  artClass: string
  tag?: string
}

type BestSeller = {
  game: Game
  soldUnits: number
}

type Deal = {
  game: Game
  productPrice: number
  offerPrice: number
  sellerName: string
}

type CartItem = {
  offerId: number
  productId: number
  productName: string
  sellerName: string
  region: string
  price: number
}

type CheckoutResponseItem = {
  product_name: string
  seller_name: string
  region: string
  price: number
  digital_key: string
}

type CheckoutResponse = {
  order_id: number
  total: number
  status: 'simulated_paid'
  items: CheckoutResponseItem[]
}

type AuthUser = {
  id: number
  name: string
  email: string
}

type AuthMode = 'login' | 'register'

type OrderItem = {
  id: number
  offer_id: number
  product_name: string
  seller_name: string
  region: string
  price: number
}

type UserOrder = {
  id: number
  total: number
  status: string
  created_at: string
  items: OrderItem[]
}

type AppView = 'home' | 'details' | 'cart' | 'checkout' | 'orders'
type SortOption = 'recommended' | 'price-low-high' | 'price-high-low' | 'name-a-z' | 'name-z-a'

// Vite embeds this public API base URL during build. The local fallback keeps
// the existing WSL/PHP development setup working without extra configuration.
const apiBaseUrl = (import.meta.env.VITE_API_BASE_URL || 'http://127.0.0.1:8000/api').replace(/\/+$/, '')
const productsApiUrl = `${apiBaseUrl}/products`
const bestSellersApiUrl = `${apiBaseUrl}/home/best-sellers`
const dealsApiUrl = `${apiBaseUrl}/home/deals`
const bannerApiUrl = `${apiBaseUrl}/home/banner`
const checkoutApiUrl = `${apiBaseUrl}/checkout`
const authApiBaseUrl = apiBaseUrl
const ordersApiUrl = `${apiBaseUrl}/orders`
const cartStorageKey = 'gamemarket-cart'

const artClasses = [
  'art-space',
  'art-neon',
  'art-kingdom',
  'art-wood',
  'art-velocity',
  'art-orion',
  'art-dungeon',
  'art-pixel',
]

const categories = ['All games', 'PC', 'PlayStation', 'Xbox', 'Nintendo']

function formatPrice(price: number): string {
  return `€${price.toFixed(2)}`
}

function getEditDistance(first: string, second: string): number {
  let previousRow = Array.from({ length: second.length + 1 }, (_, index) => index)

  for (let rowIndex = 1; rowIndex <= first.length; rowIndex += 1) {
    const currentRow = [rowIndex]

    for (let columnIndex = 1; columnIndex <= second.length; columnIndex += 1) {
      const characterCost = first[rowIndex - 1] === second[columnIndex - 1] ? 0 : 1
      currentRow[columnIndex] = Math.min(
        currentRow[columnIndex - 1] + 1,
        previousRow[columnIndex] + 1,
        previousRow[columnIndex - 1] + characterCost,
      )
    }

    previousRow = currentRow
  }

  return previousRow[second.length]
}

function matchesProductName(productName: string, searchText: string): boolean {
  const normalizedName = productName.trim().toLowerCase()
  const normalizedSearch = searchText.trim().toLowerCase()

  if (normalizedSearch === '' || normalizedName.includes(normalizedSearch)) {
    return true
  }

  const maximumDistance = normalizedSearch.length >= 7 ? 2 : (normalizedSearch.length >= 4 ? 1 : 0)
  if (maximumDistance === 0) {
    return false
  }

  return [normalizedName, ...normalizedName.split(/\s+/)].some(
    (namePart) => getEditDistance(namePart, normalizedSearch) <= maximumDistance,
  )
}

function isCartItem(value: unknown): value is CartItem {
  if (typeof value !== 'object' || value === null) return false

  const item = value as Record<string, unknown>

  return (
    typeof item.offerId === 'number'
    && Number.isInteger(item.offerId)
    && typeof item.productId === 'number'
    && Number.isInteger(item.productId)
    && typeof item.productName === 'string'
    && typeof item.sellerName === 'string'
    && typeof item.region === 'string'
    && typeof item.price === 'number'
    && Number.isFinite(item.price)
  )
}

function isApiBestSeller(value: unknown): value is ApiBestSeller {
  if (typeof value !== 'object' || value === null) return false

  const product = value as Record<string, unknown>
  return (
    typeof product.id === 'number'
    && Number.isInteger(product.id)
    && typeof product.name === 'string'
    && (typeof product.platform === 'string' || product.platform === null)
    && (typeof product.region === 'string' || product.region === null)
    && typeof product.price === 'number'
    && Number.isFinite(product.price)
    && typeof product.sold_units === 'number'
    && Number.isInteger(product.sold_units)
    && product.sold_units >= 0
  )
}

function isApiBestSellerList(value: unknown): value is ApiBestSeller[] {
  return Array.isArray(value) && value.every(isApiBestSeller)
}

function isApiDeal(value: unknown): value is ApiDeal {
  if (typeof value !== 'object' || value === null) return false

  const deal = value as Record<string, unknown>
  return (
    typeof deal.id === 'number'
    && Number.isInteger(deal.id)
    && typeof deal.name === 'string'
    && (typeof deal.platform === 'string' || deal.platform === null)
    && (typeof deal.region === 'string' || deal.region === null)
    && typeof deal.product_price === 'number'
    && Number.isFinite(deal.product_price)
    && typeof deal.offer_price === 'number'
    && Number.isFinite(deal.offer_price)
    && typeof deal.seller_name === 'string'
  )
}

function isApiDealList(value: unknown): value is ApiDeal[] {
  return Array.isArray(value) && value.every(isApiDeal)
}

function isApiBanner(value: unknown): value is ApiBanner {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return false

  const banner = value as Record<string, unknown>
  return (
    typeof banner.id === 'number'
    && Number.isInteger(banner.id)
    && typeof banner.title === 'string'
    && typeof banner.subtitle === 'string'
    && typeof banner.button_text === 'string'
    && typeof banner.button_target === 'string'
    && banner.active === true
  )
}

function loadCartFromStorage(): CartItem[] {
  try {
    const savedCart = window.localStorage.getItem(cartStorageKey)
    if (!savedCart) return []

    const parsedCart: unknown = JSON.parse(savedCart)
    return Array.isArray(parsedCart) ? parsedCart.filter(isCartItem) : []
  } catch {
    return []
  }
}

function isCheckoutResponse(value: unknown): value is CheckoutResponse {
  if (typeof value !== 'object' || value === null) return false

  const response = value as Record<string, unknown>

  if (
    typeof response.order_id !== 'number'
    || !Number.isInteger(response.order_id)
    || typeof response.total !== 'number'
    || !Number.isFinite(response.total)
    || response.status !== 'simulated_paid'
    || !Array.isArray(response.items)
    || response.items.length === 0
  ) {
    return false
  }

  return response.items.every((item) => {
    if (typeof item !== 'object' || item === null) return false

    const purchasedItem = item as Record<string, unknown>
    return (
      typeof purchasedItem.product_name === 'string'
      && typeof purchasedItem.seller_name === 'string'
      && typeof purchasedItem.region === 'string'
      && typeof purchasedItem.price === 'number'
      && Number.isFinite(purchasedItem.price)
      && typeof purchasedItem.digital_key === 'string'
    )
  })
}

function getApiErrorMessage(value: unknown): string | null {
  if (typeof value !== 'object' || value === null) return null

  const message = (value as Record<string, unknown>).error
  return typeof message === 'string' ? message : null
}

function isAuthUser(value: unknown): value is AuthUser {
  if (typeof value !== 'object' || value === null) return false

  const user = value as Record<string, unknown>
  return (
    typeof user.id === 'number'
    && Number.isInteger(user.id)
    && typeof user.name === 'string'
    && typeof user.email === 'string'
  )
}

function isOrderItem(value: unknown): value is OrderItem {
  if (typeof value !== 'object' || value === null) return false

  const item = value as Record<string, unknown>
  return (
    typeof item.id === 'number'
    && Number.isInteger(item.id)
    && typeof item.offer_id === 'number'
    && Number.isInteger(item.offer_id)
    && typeof item.product_name === 'string'
    && typeof item.seller_name === 'string'
    && typeof item.region === 'string'
    && typeof item.price === 'number'
    && Number.isFinite(item.price)
  )
}

function isUserOrder(value: unknown): value is UserOrder {
  if (typeof value !== 'object' || value === null) return false

  const order = value as Record<string, unknown>
  return (
    typeof order.id === 'number'
    && Number.isInteger(order.id)
    && typeof order.total === 'number'
    && Number.isFinite(order.total)
    && typeof order.status === 'string'
    && typeof order.created_at === 'string'
    && Array.isArray(order.items)
    && order.items.every(isOrderItem)
  )
}

function formatOrderDate(value: string): string {
  const normalizedDate = value.includes('T') ? value : value.replace(' ', 'T')
  const date = new Date(normalizedDate)
  return Number.isNaN(date.getTime())
    ? value
    : new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' }).format(date)
}

function getCategoryFromPlatform(platform: string): string {
  const platformName = platform.toLowerCase()

  if (platformName.includes('playstation')) return 'PlayStation'
  if (platformName.includes('xbox')) return 'Xbox'
  if (platformName.includes('nintendo') || platformName.includes('switch')) return 'Nintendo'
  if (platformName.includes('pc') || platformName.includes('steam')) return 'PC'

  return 'Other'
}

function mapProductToGame(product: ApiProduct): Game {
  const platform = product.platform ?? 'Platform not specified'
  const initials = product.name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((word) => word[0])
    .join('')
    .toUpperCase()
  const artClass = artClasses[Math.max(0, product.id - 1) % artClasses.length]

  return {
    id: product.id,
    title: product.name,
    platform,
    description: product.description,
    region: product.region,
    category: getCategoryFromPlatform(platform),
    price: formatPrice(product.price),
    priceValue: product.price,
    initials,
    artClass,
  }
}

function mapBestSellerToGame(product: ApiBestSeller): Game {
  return mapProductToGame({
    id: product.id,
    name: product.name,
    description: null,
    platform: product.platform,
    region: product.region,
    price: product.price,
    created_at: null,
  })
}

function mapDealToCard(deal: ApiDeal): Deal {
  return {
    game: mapProductToGame({
      id: deal.id,
      name: deal.name,
      description: null,
      platform: deal.platform,
      region: deal.region,
      price: deal.product_price,
      created_at: null,
    }),
    productPrice: deal.product_price,
    offerPrice: deal.offer_price,
    sellerName: deal.seller_name,
  }
}

function ProductCard({ game, onSelect }: { game: Game; onSelect: (game: Game) => void }) {
  return (
    <article
      className="product-card"
      role="button"
      tabIndex={0}
      aria-label={`View details for ${game.title}`}
      onClick={() => onSelect(game)}
      onKeyDown={(event) => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault()
          onSelect(game)
        }
      }}
    >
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

function BestSellerCard({ item, onSelect }: { item: BestSeller; onSelect: (game: Game) => void }) {
  const { game, soldUnits } = item

  return (
    <article
      className="product-card best-seller-card"
      role="button"
      tabIndex={0}
      aria-label={`View details for ${game.title}, ${soldUnits} sold`}
      onClick={() => onSelect(game)}
      onKeyDown={(event) => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault()
          onSelect(game)
        }
      }}
    >
      <div className={`game-art ${game.artClass}`} aria-label={`${game.title} artwork`}>
        <span className="game-tag">BEST SELLER</span>
        <span className="art-initials" aria-hidden="true">{game.initials}</span>
        <span className="art-caption">DIGITAL EDITION</span>
      </div>
      <div className="best-seller-info">
        <div className="best-seller-copy">
          <h3>{game.title}</h3>
          <p>{game.platform}</p>
          <p>{game.region ?? 'Region not specified'}</p>
        </div>
        <div className="best-seller-stats">
          <strong>{game.price}</strong>
          <span>{soldUnits} sold</span>
        </div>
      </div>
    </article>
  )
}

function DealCard({ item, onSelect }: { item: Deal; onSelect: (game: Game) => void }) {
  const { game } = item

  return (
    <article
      className="product-card deal-card"
      role="button"
      tabIndex={0}
      aria-label={`View ${game.title} deal from ${item.sellerName}`}
      onClick={() => onSelect(game)}
      onKeyDown={(event) => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault()
          onSelect(game)
        }
      }}
    >
      <div className={`game-art ${game.artClass}`} aria-label={`${game.title} artwork`}>
        <span className="game-tag">DEAL</span>
        <span className="art-initials" aria-hidden="true">{game.initials}</span>
        <span className="art-caption">DIGITAL EDITION</span>
      </div>
      <div className="deal-info">
        <div className="deal-copy">
          <h3>{game.title}</h3>
          <p>{game.platform}</p>
          <p>{game.region ?? 'Region not specified'}</p>
          <p className="deal-seller">Seller: {item.sellerName}</p>
        </div>
        <div className="deal-prices">
          <del>{formatPrice(item.productPrice)}</del>
          <strong>{formatPrice(item.offerPrice)}</strong>
        </div>
      </div>
    </article>
  )
}

function ProductDetails({
  game,
  cartItems,
  onAddToCart,
  onBack,
}: {
  game: Game
  cartItems: CartItem[]
  onAddToCart: (item: CartItem) => void
  onBack: () => void
}) {
  const [offers, setOffers] = useState<ApiOffer[]>([])
  const [isLoadingOffers, setIsLoadingOffers] = useState(true)
  const [offersError, setOffersError] = useState<string | null>(null)

  useEffect(() => {
    let ignoreResult = false

    async function loadOffers() {
      try {
        const response = await fetch(`${productsApiUrl}/${game.id}/offers`)

        if (!response.ok) {
          throw new Error(`The offers API returned HTTP ${response.status}.`)
        }

        const offersFromApi: ApiOffer[] = await response.json()

        if (!ignoreResult) {
          setOffers(offersFromApi)
        }
      } catch (error) {
        if (!ignoreResult) {
          setOffersError(error instanceof Error ? error.message : 'Could not load offers.')
        }
      } finally {
        if (!ignoreResult) {
          setIsLoadingOffers(false)
        }
      }
    }

    void loadOffers()

    return () => {
      ignoreResult = true
    }
  }, [game.id])

  return (
    <section className="product-details" aria-labelledby="details-title">
      <button className="back-button" type="button" onClick={onBack}>
        <span aria-hidden="true">←</span> Back to games
      </button>

      <div className="details-panel">
        <div className={`game-art details-art ${game.artClass}`} aria-hidden="true">
          <span className="art-initials">{game.initials}</span>
          <span className="art-caption">DIGITAL EDITION</span>
        </div>

        <div className="details-copy">
          <p className="eyebrow details-eyebrow">PRODUCT DETAILS</p>
          <h1 id="details-title">{game.title}</h1>
          <p className="details-platform">{game.platform}</p>
          <p className="details-price">{game.price}</p>

          <dl className="details-facts">
            <div>
              <dt>Description</dt>
              <dd>{game.description?.trim() || 'Not provided'}</dd>
            </div>
            <div>
              <dt>Region</dt>
              <dd>{game.region?.trim() || 'Not provided'}</dd>
            </div>
          </dl>
        </div>
      </div>

      <section className="offers-section" aria-labelledby="offers-title">
        <div className="offers-heading">
          <div>
            <p className="eyebrow details-eyebrow">COMPARE SELLERS</p>
            <h2 id="offers-title">Seller offers<span className="heading-period">.</span></h2>
          </div>
          {!isLoadingOffers && !offersError && (
            <span className="results-count">{offers.length} OFFERS</span>
          )}
        </div>

        {isLoadingOffers ? (
          <p className="empty-message">Loading seller offers...</p>
        ) : offersError ? (
          <p className="empty-message" role="alert">
            Could not load seller offers: {offersError}
          </p>
        ) : offers.length === 0 ? (
          <p className="empty-message">There are no seller offers for this product yet.</p>
        ) : (
          <div className="offer-list">
            {offers.map((offer) => {
              const isAvailable = Number(offer.availability) === 1
              const isInCart = cartItems.some((item) => item.offerId === offer.id)

              return (
                <article className="offer-card" key={offer.id}>
                  <div className="offer-seller">
                    <h3>{offer.seller_name}</h3>
                    <p>Region: {offer.region}</p>
                  </div>
                  <div className="offer-purchase-info">
                    <strong className="offer-price">{formatPrice(offer.price)}</strong>
                    <span className={isAvailable ? 'offer-availability available' : 'offer-availability unavailable'}>
                      {isAvailable ? 'Available' : 'Unavailable'}
                    </span>
                    {isAvailable && (
                      <button
                        className="add-to-cart-button"
                        type="button"
                        disabled={isInCart}
                        onClick={() => onAddToCart({
                          offerId: offer.id,
                          productId: game.id,
                          productName: game.title,
                          sellerName: offer.seller_name,
                          region: offer.region,
                          price: offer.price,
                        })}
                      >
                        {isInCart ? 'In cart' : 'Add to cart'}
                      </button>
                    )}
                  </div>
                </article>
              )
            })}
          </div>
        )}
      </section>
    </section>
  )
}

function ShoppingCart({
  items,
  onRemove,
  onContinueShopping,
  onProceedToCheckout,
}: {
  items: CartItem[]
  onRemove: (offerId: number) => void
  onContinueShopping: () => void
  onProceedToCheckout: () => void
}) {
  const total = items.reduce((sum, item) => sum + item.price, 0)

  return (
    <section className="cart-page" aria-labelledby="cart-title">
      <div className="cart-heading">
        <div>
          <p className="eyebrow details-eyebrow">YOUR PICKS</p>
          <h1 id="cart-title">Shopping cart<span className="heading-period">.</span></h1>
        </div>
        <button className="back-button" type="button" onClick={onContinueShopping}>
          <span aria-hidden="true">←</span> Continue shopping
        </button>
      </div>

      <div className="cart-layout">
        {items.length === 0 ? (
          <p className="empty-message">Your cart is empty. Add an available seller offer to get started.</p>
        ) : (
          <div className="cart-items">
            {items.map((item) => (
              <article className="cart-item" key={item.offerId}>
                <div className="cart-item-details">
                  <h2>{item.productName}</h2>
                  <p>Seller: {item.sellerName}</p>
                  <p>Region: {item.region}</p>
                </div>
                <div className="cart-item-actions">
                  <strong className="cart-item-price">{formatPrice(item.price)}</strong>
                  <button
                    className="remove-cart-item"
                    type="button"
                    onClick={() => onRemove(item.offerId)}
                    aria-label={`Remove ${item.productName} from cart`}
                  >
                    Remove
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}

        <aside className="cart-summary" aria-label="Cart summary">
          <h2>Order summary</h2>
          <div className="cart-total-row">
            <span>Total</span>
            <strong>{formatPrice(total)}</strong>
          </div>
          <button
            className="proceed-checkout-button"
            type="button"
            disabled={items.length === 0}
            onClick={onProceedToCheckout}
          >
            Proceed to checkout
          </button>
        </aside>
      </div>
    </section>
  )
}

function CheckoutPage({
  items,
  onBackToCart,
  onPurchaseSuccess,
  onFinish,
  onUnauthorized,
}: {
  items: CartItem[]
  onBackToCart: () => void
  onPurchaseSuccess: () => void
  onFinish: () => void
  onUnauthorized: () => void
}) {
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [purchase, setPurchase] = useState<CheckoutResponse | null>(null)
  const estimatedTotal = items.reduce((sum, item) => sum + item.price, 0)

  async function completeDemoPurchase() {
    setIsSubmitting(true)
    setErrorMessage(null)

    try {
      const response = await fetch(checkoutApiUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        // The backend looks up trusted prices using these IDs. Never send cart prices.
        body: JSON.stringify({ offer_ids: items.map((item) => item.offerId) }),
      })

      if (response.status === 401) {
        onUnauthorized()
        return
      }

      let responseBody: unknown
      try {
        responseBody = await response.json()
      } catch {
        throw new Error('The checkout API returned a response that was not valid JSON.')
      }

      if (!response.ok) {
        throw new Error(
          getApiErrorMessage(responseBody)
          ?? `Checkout could not be completed (HTTP ${response.status}).`,
        )
      }

      if (!isCheckoutResponse(responseBody)) {
        throw new Error('The checkout API response is missing order or key information.')
      }

      // Keep returned keys in this component's memory only; cart storage has no key field.
      setPurchase(responseBody)
      onPurchaseSuccess()
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : 'Checkout failed. Please try again.')
    } finally {
      setIsSubmitting(false)
    }
  }

  if (purchase) {
    return (
      <section className="checkout-page" aria-labelledby="checkout-title">
        <p className="eyebrow details-eyebrow">DEMO PURCHASE COMPLETE</p>
        <h1 id="checkout-title">Your order is ready<span className="heading-period">.</span></h1>
        <p className="demo-payment-note" role="status">
          This was a simulated demo purchase. No real payment was taken.
        </p>
        <div className="checkout-success-summary">
          <p>Order number <strong>#{purchase.order_id}</strong></p>
          <p>Final total <strong>{formatPrice(purchase.total)}</strong></p>
        </div>
        <div className="checkout-purchased-items">
          {purchase.items.map((item, index) => (
            <article className="checkout-purchased-item" key={`${purchase.order_id}-${index}`}>
              <div>
                <h2>{item.product_name}</h2>
                <p>Seller: {item.seller_name} · Region: {item.region}</p>
              </div>
              <div className="digital-key-block">
                <span>Digital key (demo)</span>
                <code>{item.digital_key}</code>
              </div>
            </article>
          ))}
        </div>
        <button className="proceed-checkout-button" type="button" onClick={onFinish}>
          Back to games
        </button>
      </section>
    )
  }

  return (
    <section className="checkout-page" aria-labelledby="checkout-title">
      <div className="cart-heading">
        <div>
          <p className="eyebrow details-eyebrow">DEMO CHECKOUT</p>
          <h1 id="checkout-title">Review your order<span className="heading-period">.</span></h1>
        </div>
        <button className="back-button" type="button" onClick={onBackToCart} disabled={isSubmitting}>
          <span aria-hidden="true">←</span> Back to cart
        </button>
      </div>

      <div className="checkout-layout">
        <div className="checkout-items">
          {items.map((item) => (
            <article className="cart-item" key={item.offerId}>
              <div className="cart-item-details">
                <h2>{item.productName}</h2>
                <p>Seller: {item.sellerName}</p>
                <p>Region: {item.region}</p>
              </div>
              <strong className="cart-item-price">{formatPrice(item.price)}</strong>
            </article>
          ))}
        </div>

        <aside className="cart-summary" aria-label="Checkout summary">
          <h2>Order summary</h2>
          <div className="cart-total-row">
            <span>Estimated total</span>
            <strong>{formatPrice(estimatedTotal)}</strong>
          </div>
          <p className="demo-payment-note">Demo only. This button does not charge real money.</p>
          {errorMessage && <p className="checkout-error" role="alert">{errorMessage}</p>}
          <button
            className="proceed-checkout-button"
            type="button"
            disabled={isSubmitting || items.length === 0}
            onClick={() => void completeDemoPurchase()}
          >
            {isSubmitting ? 'Processing demo purchase…' : 'Complete demo purchase'}
          </button>
          {isSubmitting && <p className="checkout-loading" role="status">Contacting the checkout API…</p>}
        </aside>
      </div>
    </section>
  )
}

function OrderHistoryPage({ onBackToGames, onUnauthorized }: {
  onBackToGames: () => void
  onUnauthorized: () => void
}) {
  const [orders, setOrders] = useState<UserOrder[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)

  useEffect(() => {
    let ignoreResult = false

    async function loadOrders() {
      try {
        const response = await fetch(ordersApiUrl, {
          method: 'GET',
          credentials: 'include',
          cache: 'no-store',
        })

        if (response.status === 401) {
          if (!ignoreResult) onUnauthorized()
          return
        }

        if (!response.ok) {
          let responseBody: unknown = null
          try {
            responseBody = await response.json()
          } catch {
            // Use the HTTP status below if the API did not return JSON.
          }
          throw new Error(
            getApiErrorMessage(responseBody)
            ?? `Order history could not be loaded (HTTP ${response.status}).`,
          )
        }

        const responseBody: unknown = await response.json()
        if (!Array.isArray(responseBody) || !responseBody.every(isUserOrder)) {
          throw new Error('The orders API returned data in an unexpected format.')
        }

        if (!ignoreResult) setOrders(responseBody)
      } catch (error) {
        if (!ignoreResult) {
          setErrorMessage(error instanceof Error ? error.message : 'Order history could not be loaded.')
        }
      } finally {
        if (!ignoreResult) setIsLoading(false)
      }
    }

    void loadOrders()
    return () => {
      ignoreResult = true
    }
  }, [onUnauthorized])

  return (
    <section className="orders-page" aria-labelledby="orders-title">
      <div className="cart-heading">
        <div>
          <p className="eyebrow details-eyebrow">YOUR ACCOUNT</p>
          <h1 id="orders-title">My orders<span className="heading-period">.</span></h1>
        </div>
        <button className="back-button" type="button" onClick={onBackToGames}>
          <span aria-hidden="true">←</span> Back to games
        </button>
      </div>

      {isLoading ? (
        <p className="empty-message" role="status">Loading your orders...</p>
      ) : errorMessage ? (
        <p className="empty-message" role="alert">{errorMessage}</p>
      ) : orders.length === 0 ? (
        <p className="empty-message">You have no orders yet.</p>
      ) : (
        <div className="order-history-list">
          {orders.map((order) => (
            <article className="order-history-card" key={order.id}>
              <header className="order-history-heading">
                <div>
                  <p className="eyebrow details-eyebrow">ORDER NUMBER</p>
                  <h2>#{order.id}</h2>
                  <p className="order-history-date">{formatOrderDate(order.created_at)}</p>
                </div>
                <div className="order-history-summary">
                  <span className="order-history-status">{order.status.replaceAll('_', ' ')}</span>
                  <strong>{formatPrice(order.total)}</strong>
                </div>
              </header>

              <div className="order-history-items">
                {order.items.map((item) => (
                  <div className="order-history-item" key={item.id}>
                    <div>
                      <h3>{item.product_name}</h3>
                      <p>Seller: {item.seller_name}</p>
                      <p>Region: {item.region}</p>
                    </div>
                    <strong>{formatPrice(item.price)}</strong>
                  </div>
                ))}
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  )
}

function AuthDialog({
  initialMode,
  onClose,
  onAuthenticated,
}: {
  initialMode: AuthMode
  onClose: () => void
  onAuthenticated: (user: AuthUser) => void
}) {
  const [mode, setMode] = useState<AuthMode>(initialMode)
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [successMessage, setSuccessMessage] = useState<string | null>(null)

  useEffect(() => {
    function closeOnEscape(event: KeyboardEvent) {
      if (event.key === 'Escape' && !isSubmitting) onClose()
    }

    window.addEventListener('keydown', closeOnEscape)
    return () => window.removeEventListener('keydown', closeOnEscape)
  }, [isSubmitting, onClose])

  function switchMode(nextMode: AuthMode) {
    setMode(nextMode)
    setErrorMessage(null)
    setSuccessMessage(null)
  }

  async function submitAuthentication(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setIsSubmitting(true)
    setErrorMessage(null)
    setSuccessMessage(null)

    const isRegistering = mode === 'register'
    const requestBody = isRegistering ? { name, email, password } : { email, password }

    try {
      const response = await fetch(`${authApiBaseUrl}/${isRegistering ? 'register' : 'login'}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify(requestBody),
      })

      let responseBody: unknown
      try {
        responseBody = await response.json()
      } catch {
        throw new Error('The authentication API returned a response that was not valid JSON.')
      }

      if (!response.ok) {
        throw new Error(
          getApiErrorMessage(responseBody)
          ?? `Authentication could not be completed (HTTP ${response.status}).`,
        )
      }

      if (!isAuthUser(responseBody)) {
        throw new Error('The authentication API returned incomplete user information.')
      }

      if (isRegistering) {
        setPassword('')
        setMode('login')
        setSuccessMessage('Your account was created. Sign in with your new account.')
      } else {
        onAuthenticated(responseBody)
      }
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : 'Authentication failed. Please try again.')
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <div className="auth-overlay">
      <section className="auth-dialog" role="dialog" aria-modal="true" aria-labelledby="auth-title">
        <button
          className="auth-close-button"
          type="button"
          onClick={onClose}
          disabled={isSubmitting}
          aria-label="Close authentication dialog"
        >
          ×
        </button>
        <p className="eyebrow details-eyebrow">GAMEMARKET ACCOUNT</p>
        <h2 id="auth-title">{mode === 'login' ? 'Sign in' : 'Create account'}<span className="heading-period">.</span></h2>

        <div className="auth-mode-switch" aria-label="Authentication options">
          <button
            className={mode === 'login' ? 'auth-mode-button active' : 'auth-mode-button'}
            type="button"
            onClick={() => switchMode('login')}
            aria-pressed={mode === 'login'}
          >
            Sign in
          </button>
          <button
            className={mode === 'register' ? 'auth-mode-button active' : 'auth-mode-button'}
            type="button"
            onClick={() => switchMode('register')}
            aria-pressed={mode === 'register'}
          >
            Register
          </button>
        </div>

        <form className="auth-form" onSubmit={(event) => void submitAuthentication(event)}>
          {mode === 'register' && (
            <label>
              Name
              <input
                type="text"
                autoComplete="name"
                value={name}
                onChange={(event) => setName(event.target.value)}
                required
              />
            </label>
          )}
          <label>
            Email
            <input
              type="email"
              autoComplete="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              required
            />
          </label>
          <label>
            Password
            <input
              type="password"
              autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              minLength={mode === 'register' ? 8 : undefined}
              required
            />
          </label>

          {errorMessage && <p className="auth-message auth-error" role="alert">{errorMessage}</p>}
          {successMessage && <p className="auth-message auth-success" role="status">{successMessage}</p>}

          <button className="auth-submit-button" type="submit" disabled={isSubmitting}>
            {isSubmitting
              ? (mode === 'login' ? 'Signing in…' : 'Creating account…')
              : (mode === 'login' ? 'Sign in' : 'Create account')}
          </button>
        </form>
      </section>
    </div>
  )
}

function App() {
  const [games, setGames] = useState<Game[]>([])
  const [bestSellers, setBestSellers] = useState<BestSeller[]>([])
  const [banner, setBanner] = useState<ApiBanner | null>(null)
  const [selectedGame, setSelectedGame] = useState<Game | null>(null)
  const [cartItems, setCartItems] = useState<CartItem[]>(loadCartFromStorage)
  const [currentView, setCurrentView] = useState<AppView>('home')
  const [authMode, setAuthMode] = useState<AuthMode | null>(null)
  const [authUser, setAuthUser] = useState<AuthUser | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [isBestSellersLoading, setIsBestSellersLoading] = useState(true)
  const [bestSellersError, setBestSellersError] = useState<string | null>(null)
  const [isBannerLoading, setIsBannerLoading] = useState(true)
  const [bannerError, setBannerError] = useState<string | null>(null)
  const [deals, setDeals] = useState<Deal[]>([])
  const [isDealsLoading, setIsDealsLoading] = useState(true)
  const [dealsError, setDealsError] = useState<string | null>(null)
  const [searchText, setSearchText] = useState('')
  const [selectedCategory, setSelectedCategory] = useState('All games')
  const [maxPrice, setMaxPrice] = useState<number | null>(null)
  const [selectedRegion, setSelectedRegion] = useState('All regions')
  const [sortOption, setSortOption] = useState<SortOption>('recommended')

  const redirectToSignIn = useCallback(() => {
    setAuthUser(null)
    setSelectedGame(null)
    setCurrentView('home')
    setAuthMode('login')
  }, [])

  useEffect(() => {
    window.localStorage.setItem(cartStorageKey, JSON.stringify(cartItems))
  }, [cartItems])

  useEffect(() => {
    let ignoreResult = false

    async function restoreLoginSession() {
      try {
        const response = await fetch(`${authApiBaseUrl}/me`, {
          method: 'GET',
          credentials: 'include',
          cache: 'no-store',
        })

        if (!response.ok) return

        const user: unknown = await response.json()
        if (!ignoreResult && isAuthUser(user)) {
          setAuthUser(user)
        }
      } catch {
        // If the API is unavailable or no session exists, keep showing Sign in.
      }
    }

    void restoreLoginSession()

    return () => {
      ignoreResult = true
    }
  }, [])

  useEffect(() => {
    let ignoreResult = false

    async function loadBanner() {
      try {
        const response = await fetch(bannerApiUrl)

        if (!response.ok) {
          throw new Error(`The homepage banner API returned HTTP ${response.status}.`)
        }

        const responseBody: unknown = await response.json()

        if (Array.isArray(responseBody) && responseBody.length === 0) {
          if (!ignoreResult) setBanner(null)
        } else if (isApiBanner(responseBody)) {
          if (!ignoreResult) setBanner(responseBody)
        } else {
          throw new Error('The homepage banner API returned data in an unexpected format.')
        }
      } catch (error) {
        if (!ignoreResult) {
          setBannerError(error instanceof Error ? error.message : 'Could not load the homepage banner.')
        }
      } finally {
        if (!ignoreResult) setIsBannerLoading(false)
      }
    }

    void loadBanner()

    return () => {
      ignoreResult = true
    }
  }, [])

  useEffect(() => {
    let ignoreResult = false

    async function loadBestSellers() {
      try {
        const response = await fetch(bestSellersApiUrl)

        if (!response.ok) {
          throw new Error(`The Best Sellers API returned HTTP ${response.status}.`)
        }

        const responseBody: unknown = await response.json()
        if (!isApiBestSellerList(responseBody)) {
          throw new Error('The Best Sellers API returned data in an unexpected format.')
        }

        if (!ignoreResult) {
          setBestSellers(responseBody.map((product) => ({
            game: mapBestSellerToGame(product),
            soldUnits: product.sold_units,
          })))
        }
      } catch (error) {
        if (!ignoreResult) {
          setBestSellersError(
            error instanceof Error ? error.message : 'Could not load best sellers.',
          )
        }
      } finally {
        if (!ignoreResult) {
          setIsBestSellersLoading(false)
        }
      }
    }

    void loadBestSellers()

    return () => {
      ignoreResult = true
    }
  }, [])

  useEffect(() => {
    let ignoreResult = false

    async function loadDeals() {
      try {
        const response = await fetch(dealsApiUrl)

        if (!response.ok) {
          throw new Error(`The Deals API returned HTTP ${response.status}.`)
        }

        const responseBody: unknown = await response.json()
        if (!isApiDealList(responseBody)) {
          throw new Error('The Deals API returned data in an unexpected format.')
        }

        if (!ignoreResult) {
          setDeals(responseBody.map(mapDealToCard))
        }
      } catch (error) {
        if (!ignoreResult) {
          setDealsError(error instanceof Error ? error.message : 'Could not load deals.')
        }
      } finally {
        if (!ignoreResult) {
          setIsDealsLoading(false)
        }
      }
    }

    void loadDeals()

    return () => {
      ignoreResult = true
    }
  }, [])

  useEffect(() => {
    let ignoreResult = false

    async function loadProducts() {
      setIsLoading(true)
      setLoadError(null)

      try {
        const searchTerm = searchText.trim()
        const requestUrl = searchTerm === ''
          ? productsApiUrl
          : `${productsApiUrl}?search=${encodeURIComponent(searchTerm)}`
        const response = await fetch(requestUrl)

        if (!response.ok) {
          throw new Error(`The products API returned HTTP ${response.status}.`)
        }

        const products: ApiProduct[] = await response.json()
        const gamesFromApi = products.map(mapProductToGame)

        if (!ignoreResult) {
          setGames(gamesFromApi)
        }
      } catch (error) {
        if (!ignoreResult) {
          setLoadError(error instanceof Error ? error.message : 'Could not load products.')
        }
      } finally {
        if (!ignoreResult) {
          setIsLoading(false)
        }
      }
    }

    void loadProducts()

    return () => {
      ignoreResult = true
    }
  }, [searchText])

  const visibleGames = games.filter((game) => {
    const matchesSearch = matchesProductName(game.title, searchText)
    const matchesCategory = selectedCategory === 'All games' || game.category === selectedCategory
    const matchesPrice = maxPrice === null || game.priceValue <= maxPrice
    const matchesRegion = selectedRegion === 'All regions' || game.region === selectedRegion
    return matchesSearch && matchesCategory && matchesPrice && matchesRegion
  })

  // The filtered array is new, so sorting it does not change the original API data.
  if (sortOption === 'price-low-high') {
    visibleGames.sort((first, second) => first.priceValue - second.priceValue)
  } else if (sortOption === 'price-high-low') {
    visibleGames.sort((first, second) => second.priceValue - first.priceValue)
  } else if (sortOption === 'name-a-z') {
    visibleGames.sort((first, second) => first.title.localeCompare(second.title))
  } else if (sortOption === 'name-z-a') {
    visibleGames.sort((first, second) => second.title.localeCompare(first.title))
  }

  const visibleDeals = deals.filter((deal) => {
    const matchesSearch = matchesProductName(deal.game.title, searchText)
    const matchesCategory = selectedCategory === 'All games' || deal.game.category === selectedCategory
    const matchesPrice = maxPrice === null || deal.offerPrice <= maxPrice
    const matchesRegion = selectedRegion === 'All regions' || deal.game.region === selectedRegion
    return matchesSearch && matchesCategory && matchesPrice && matchesRegion
  })

  // Deals are sorted by the seller's offer price, which is the price customers pay.
  if (sortOption === 'price-low-high') {
    visibleDeals.sort((first, second) => first.offerPrice - second.offerPrice)
  } else if (sortOption === 'price-high-low') {
    visibleDeals.sort((first, second) => second.offerPrice - first.offerPrice)
  } else if (sortOption === 'name-a-z') {
    visibleDeals.sort((first, second) => first.game.title.localeCompare(second.game.title))
  } else if (sortOption === 'name-z-a') {
    visibleDeals.sort((first, second) => second.game.title.localeCompare(first.game.title))
  }

  function addToCart(item: CartItem) {
    setCartItems((currentItems) => {
      const alreadyAdded = currentItems.some((cartItem) => cartItem.offerId === item.offerId)
      return alreadyAdded ? currentItems : [...currentItems, item]
    })
  }

  function removeFromCart(offerId: number) {
    setCartItems((currentItems) => currentItems.filter((item) => item.offerId !== offerId))
  }

  function submitSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setSelectedGame(null)
    setCurrentView('home')

    // Wait for the Store view to render before scrolling to its product list.
    window.setTimeout(() => {
      document.getElementById('games')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    }, 0)
  }

  const bannerTitleWords = banner?.title.trim().split(/\s+/).filter(Boolean) ?? []
  const bannerTitleSplitAt = Math.ceil(bannerTitleWords.length / 2)
  const bannerTitleLead = bannerTitleWords.slice(0, bannerTitleSplitAt).join(' ')
  const bannerTitleHighlight = bannerTitleWords.slice(bannerTitleSplitAt).join(' ')

  return (
    <div className="app-shell">
      <header className="site-header">
        <div className="header-main">
          <a className="store-name" href="#home" aria-label="GameMarket home">
            <span className="store-mark" aria-hidden="true">G</span>
            Game<span>Market</span>
          </a>
          <form className="search-box" role="search" onSubmit={submitSearch}>
            <span className="search-icon" aria-hidden="true">⌕</span>
            <input
              type="search"
              placeholder="Search games, editions, platforms..."
              value={searchText}
              onChange={(event) => setSearchText(event.target.value)}
              aria-label="Search games"
            />
            <button className="search-submit" type="submit" aria-label="Show search results">Search</button>
          </form>
          <button className="account-button" type="button" onClick={() => setAuthMode('login')}>
            {authUser?.name ?? 'Sign in'}
          </button>
          <button
            className="cart-nav-button"
            type="button"
            onClick={() => setCurrentView('cart')}
            aria-label={`Open shopping cart with ${cartItems.length} items`}
          >
            Cart <span>{cartItems.length}</span>
          </button>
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
          {authUser && (
            <button
              className={currentView === 'orders' ? 'category-link active' : 'category-link'}
              type="button"
              onClick={() => {
                setSelectedGame(null)
                setCurrentView('orders')
              }}
              aria-current={currentView === 'orders' ? 'page' : undefined}
            >
              My orders
            </button>
          )}
          <span className="nav-note">Find your next adventure <span aria-hidden="true">↗</span></span>
        </nav>
      </header>

      <main id="home" className="main-content">
        {currentView === 'orders' ? (
          <OrderHistoryPage
            onBackToGames={() => setCurrentView('home')}
            onUnauthorized={redirectToSignIn}
          />
        ) : currentView === 'checkout' ? (
          <CheckoutPage
            items={cartItems}
            onBackToCart={() => setCurrentView('cart')}
            onPurchaseSuccess={() => setCartItems([])}
            onUnauthorized={() => {
              setAuthUser(null)
              setCurrentView('cart')
              setAuthMode('login')
            }}
            onFinish={() => {
              setSelectedGame(null)
              setCurrentView('home')
            }}
          />
        ) : currentView === 'cart' ? (
          <ShoppingCart
            items={cartItems}
            onRemove={removeFromCart}
            onContinueShopping={() => setCurrentView(selectedGame ? 'details' : 'home')}
            onProceedToCheckout={() => {
              if (!authUser) {
                setAuthMode('login')
                return
              }

              setCurrentView('checkout')
            }}
          />
        ) : currentView === 'details' && selectedGame ? (
          <ProductDetails
            game={selectedGame}
            cartItems={cartItems}
            onAddToCart={addToCart}
            onBack={() => {
              setSelectedGame(null)
              setCurrentView('home')
            }}
          />
        ) : (
          <>
            <section className="welcome-banner" aria-labelledby="welcome-title">
              <div className="welcome-copy">
                {isBannerLoading ? (
                  <p className="welcome-state" role="status">Loading homepage banner...</p>
                ) : bannerError ? (
                  <p className="welcome-state" role="alert">
                    Could not load the homepage banner: {bannerError}
                  </p>
                ) : banner ? (
                  <>
                    <p className="eyebrow"><span className="live-dot" /> YOUR NEXT LEVEL STARTS HERE</p>
                    <h1 id="welcome-title">
                      {bannerTitleLead}
                      {bannerTitleHighlight && <><br /><span>{bannerTitleHighlight}</span></>}
                    </h1>
                    <p className="welcome-description">{banner.subtitle}</p>
                    <a className="browse-button" href={banner.button_target}>
                      {banner.button_text} <span aria-hidden="true">↓</span>
                    </a>
                  </>
                ) : (
                  <p className="welcome-state" role="status">No active homepage banner is available.</p>
                )}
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

            <section className="best-sellers-section" aria-labelledby="best-sellers-title">
              <div className="section-heading">
                <div>
                  <p className="eyebrow section-eyebrow">PLAYER FAVORITES</p>
                  <h2 id="best-sellers-title">Best Sellers<span className="heading-period">.</span></h2>
                </div>
                {!isBestSellersLoading && !bestSellersError && (
                  <span className="results-count">{bestSellers.length} GAMES</span>
                )}
              </div>

              {isBestSellersLoading ? (
                <p className="empty-message" role="status">Loading best sellers...</p>
              ) : bestSellersError ? (
                <p className="empty-message" role="alert">
                  Could not load Best Sellers: {bestSellersError} Check that the PHP API is running.
                </p>
              ) : bestSellers.length === 0 ? (
                <p className="empty-message">There are no best sellers yet.</p>
              ) : (
                <div className="best-seller-grid">
                  {bestSellers.map((item) => (
                    <BestSellerCard
                      key={item.game.id}
                      item={item}
                      onSelect={(game) => {
                        setSelectedGame(game)
                        setCurrentView('details')
                      }}
                    />
                  ))}
                </div>
              )}
            </section>

            <section className="deals-section" aria-labelledby="deals-title">
              <div className="section-heading">
                <div>
                  <p className="eyebrow section-eyebrow">LIMITED TIME PRICES</p>
                  <h2 id="deals-title">Deals<span className="heading-period">.</span></h2>
                </div>
                {!isDealsLoading && !dealsError && (
                  <span className="results-count">{visibleDeals.length} DEALS</span>
                )}
              </div>

              {isDealsLoading ? (
                <p className="empty-message" role="status">Loading deals...</p>
              ) : dealsError ? (
                <p className="empty-message" role="alert">
                  Could not load Deals: {dealsError} Check that the PHP API is running.
                </p>
              ) : deals.length === 0 ? (
                <p className="empty-message">There are no deals available right now.</p>
              ) : visibleDeals.length === 0 ? (
                <p className="empty-message">No deals match the selected search and filters.</p>
              ) : (
                <div className="deal-grid">
                  {visibleDeals.map((item) => (
                    <DealCard
                      key={`${item.game.id}-${item.sellerName}`}
                      item={item}
                      onSelect={(game) => {
                        setSelectedGame(game)
                        setCurrentView('details')
                      }}
                    />
                  ))}
                </div>
              )}
            </section>

            <section id="games" className="games-section" aria-labelledby="games-title">
              <div className="section-heading">
                <div>
                  <p className="eyebrow section-eyebrow">A WORLD OF GAMES</p>
                  <h2 id="games-title">Popular right now<span className="heading-period">.</span></h2>
                </div>
                <div className="games-controls">
                  <label className="sort-filter">
                    <span>Sort by</span>
                    <select
                      value={sortOption}
                      onChange={(event) => setSortOption(event.target.value as SortOption)}
                      aria-label="Sort games and deals"
                    >
                      <option value="recommended">Recommended</option>
                      <option value="price-low-high">Price: Low to High</option>
                      <option value="price-high-low">Price: High to Low</option>
                      <option value="name-a-z">Name: A to Z</option>
                      <option value="name-z-a">Name: Z to A</option>
                    </select>
                  </label>
                  <label className="region-filter">
                    <span>Region</span>
                    <select
                      value={selectedRegion}
                      onChange={(event) => setSelectedRegion(event.target.value)}
                      aria-label="Filter games by region"
                    >
                      <option value="All regions">All regions</option>
                      <option value="Global">Global</option>
                      <option value="Europe">Europe</option>
                    </select>
                  </label>
                  <label className="price-filter">
                    <span>Max price</span>
                    <select
                      value={maxPrice ?? 'all'}
                      onChange={(event) => {
                        const selectedPrice = event.target.value
                        setMaxPrice(selectedPrice === 'all' ? null : Number(selectedPrice))
                      }}
                      aria-label="Maximum product price"
                    >
                      <option value="all">All prices</option>
                      <option value="10">Up to €10</option>
                      <option value="20">Up to €20</option>
                      <option value="30">Up to €30</option>
                      <option value="50">Up to €50</option>
                      <option value="100">Up to €100</option>
                    </select>
                  </label>
                  <span className="results-count">
                    {isLoading ? 'LOADING...' : `${visibleGames.length} GAMES`}
                  </span>
                </div>
              </div>

              {isLoading ? (
                <p className="empty-message">Loading games...</p>
              ) : loadError ? (
                <p className="empty-message" role="alert">
                  Could not load games: {loadError} Check that the PHP API is running.
                </p>
              ) : visibleGames.length > 0 ? (
                <div className="product-grid">
                  {visibleGames.map((game) => (
                    <ProductCard
                      key={game.id}
                      game={game}
                      onSelect={(selected) => {
                        setSelectedGame(selected)
                        setCurrentView('details')
                      }}
                    />
                  ))}
                </div>
              ) : (
                <p className="empty-message">No games found. Try another title or category.</p>
              )}
            </section>
          </>
        )}
      </main>

      <footer className="site-footer">
        <span>GAMEMARKET <span className="footer-separator">/</span> GOOD GAMES, GOOD TIMES.</span>
        <span>DEMO STORE <span className="footer-dot">●</span></span>
      </footer>

      {authMode && (
        <AuthDialog
          initialMode={authMode}
          onClose={() => setAuthMode(null)}
          onAuthenticated={(user) => {
            setAuthUser(user)
            setAuthMode(null)
          }}
        />
      )}
    </div>
  )
}

export default App
