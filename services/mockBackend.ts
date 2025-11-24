import { User, Portfolio, Position, MarketData, UserRole } from '../types';

// --- CONFIG & METADATA DB ---

// Map common user input tickers to Yahoo Finance tickers
const TICKER_MAP: Record<string, string> = {
  'VWCE': 'VWCE.DE',
  'CSPX': 'CSPX.AS',
  'EIMI': 'EIMI.AS',
  'QQQ': 'QQQ',
  'SPY': 'SPY',
  'VUSA': 'VUSA.AS',
  'IWDA': 'IWDA.AS',
  'EMIM': 'EMIM.AS',
  'TSLA': 'TSLA',
  'AAPL': 'AAPL',
  'MSFT': 'MSFT',
  'NVDA': 'NVDA'
};

// Static metadata to enrich the API response (which often lacks Sector/Region)
const METADATA_DB: Record<string, Partial<MarketData>> = {
  'VWCE': { name: 'Vanguard FTSE All-World', sector: 'Diversified', region: 'Global' },
  'VWCE.DE': { name: 'Vanguard FTSE All-World', sector: 'Diversified', region: 'Global' },
  'CSPX': { name: 'iShares Core S&P 500', sector: 'General', region: 'North America' },
  'CSPX.AS': { name: 'iShares Core S&P 500', sector: 'General', region: 'North America' },
  'EIMI': { name: 'iShares Core MSCI EM', sector: 'General', region: 'Emerging Markets' },
  'EIMI.AS': { name: 'iShares Core MSCI EM', sector: 'General', region: 'Emerging Markets' },
  'QQQ': { name: 'Invesco QQQ Trust', sector: 'Technology', region: 'North America' },
  'TSLA': { name: 'Tesla Inc', sector: 'Consumer Cyclical', region: 'North America' },
  'AAPL': { name: 'Apple Inc', sector: 'Technology', region: 'North America' },
  'NVDA': { name: 'Nvidia Corp', sector: 'Technology', region: 'North America' },
  'MSFT': { name: 'Microsoft Corp', sector: 'Technology', region: 'North America' },
  'IWDA': { name: 'iShares Core MSCI World', sector: 'Diversified', region: 'Global' },
};

const SEED_USERS: User[] = [
  { id: 'u1', name: 'Demo User', email: 'demo@example.com', role: UserRole.USER },
  { id: 'u2', name: 'Admin User', email: 'admin@example.com', role: UserRole.ADMIN },
];

const SEED_PORTFOLIOS: Portfolio[] = [
  {
    id: 'p1',
    userId: 'u1',
    name: 'Long-term Retirement',
    baseCurrency: 'EUR',
    createdAt: new Date().toISOString(),
    positions: [
      { id: 'pos1', ticker: 'VWCE', quantity: 150, buyPrice: 98.50, currency: 'EUR', buyDate: '2023-01-15' },
      { id: 'pos2', ticker: 'QQQ', quantity: 25, buyPrice: 380.00, currency: 'USD', buyDate: '2023-06-20' },
      { id: 'pos3', ticker: 'NVDA', quantity: 10, buyPrice: 450.00, currency: 'USD', buyDate: '2023-08-10' },
    ]
  },
  {
    id: 'p2',
    userId: 'u1',
    name: 'Tech Play',
    baseCurrency: 'EUR',
    createdAt: new Date().toISOString(),
    positions: [
      { id: 'pos4', ticker: 'TSLA', quantity: 20, buyPrice: 180.00, currency: 'USD', buyDate: '2024-01-05' },
    ]
  }
];

// --- LOCAL STORAGE HELPERS ---

const load = <T,>(key: string, defaultValue: T): T => {
  const stored = localStorage.getItem(key);
  return stored ? JSON.parse(stored) : defaultValue;
};

const save = (key: string, data: any) => {
  localStorage.setItem(key, JSON.stringify(data));
};

// --- SERVICE CLASS ---

export class MockBackend {
  // Simulate network delay
  private static async delay(ms: number = 500) {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  // AUTH
  static async login(email: string, password: string): Promise<User> {
    await this.delay(800);
    if (email === 'demo@example.com' && password === 'password') return SEED_USERS[0];
    if (email === 'admin@example.com' && password === 'admin') return SEED_USERS[1];
    throw new Error('Invalid credentials. Try demo@example.com / password');
  }

  static getCurrentUser(): User | null {
    const u = localStorage.getItem('currentUser');
    return u ? JSON.parse(u) : null;
  }

  static logout() {
    localStorage.removeItem('currentUser');
  }

  // --- REAL-TIME MARKET DATA INTEGRATION ---

  /**
   * Fetches market data. 
   * Tries to hit Yahoo Finance via a CORS proxy.
   * If that fails, falls back to a simulated random-walk "Live" price.
   */
  static async getMarketData(tickers: string[]): Promise<Record<string, MarketData>> {
    // Deduplicate
    const uniqueTickers = Array.from(new Set(tickers));
    
    const promises = uniqueTickers.map(async (ticker) => {
      try {
        // 1. Resolve to Yahoo Ticker (e.g. VWCE -> VWCE.DE)
        const yahooTicker = TICKER_MAP[ticker] || ticker;
        
        // 2. Try Fetch
        const liveData = await this.fetchYahooFinance(yahooTicker);
        
        // 3. Merge with Metadata
        const meta = METADATA_DB[ticker] || METADATA_DB[yahooTicker] || {};
        
        return {
          ticker,
          data: {
            ...liveData,
            name: meta.name || liveData.name,
            sector: meta.sector || 'Unknown',
            region: meta.region || 'Unknown',
            ticker // Ensure original ticker is returned as key
          }
        };

      } catch (error) {
        // 4. Fallback to Simulation
        // console.warn(`API Error for ${ticker}:`, error); // constant logging is annoying
        return { ticker, data: this.generateSimulatedData(ticker) };
      }
    });

    const results = await Promise.all(promises);
    return results.reduce((acc, { ticker, data }) => {
      acc[ticker] = data;
      return acc;
    }, {} as Record<string, MarketData>);
  }

  private static async fetchYahooFinance(symbol: string): Promise<MarketData> {
    // Using a common public CORS proxy. In production, use your own backend proxy.
    const baseUrl = `https://query1.finance.yahoo.com/v8/finance/chart/${symbol}?interval=1d&range=1d`;
    const proxyUrl = `https://corsproxy.io/?` + encodeURIComponent(baseUrl);

    const res = await fetch(proxyUrl);
    if (!res.ok) throw new Error(`Fetch failed: ${res.statusText}`);
    
    const json = await res.json();
    const result = json.chart?.result?.[0];
    
    if (!result || !result.meta) throw new Error('Invalid API response structure');

    const meta = result.meta;
    const price = meta.regularMarketPrice;
    const prevClose = meta.chartPreviousClose || meta.previousClose;
    const changePercent = prevClose ? ((price - prevClose) / prevClose) * 100 : 0;

    return {
      ticker: symbol,
      price: price,
      currency: meta.currency,
      changePercent: changePercent,
      previousClose: prevClose,
      name: symbol, // Fallback name
      sector: 'Other', // Placeholder, overwritten by METADATA_DB
      region: 'Other'
    };
  }

  // Fallback for when API is down or rate-limited
  private static generateSimulatedData(ticker: string): MarketData {
    // Deterministic pseudo-random base price based on ticker string char codes
    const seed = ticker.split('').reduce((acc, char) => acc + char.charCodeAt(0), 0);
    const basePrice = (seed % 400) + 50; 
    
    // Add time-based jitter to simulate live updates
    const timeFactor = Date.now() / 10000;
    const jitter = Math.sin(timeFactor + seed) * (basePrice * 0.02); // 2% swing
    const currentPrice = basePrice + jitter;
    
    const prevClose = basePrice;
    const changePercent = ((currentPrice - prevClose) / prevClose) * 100;
    
    const meta = METADATA_DB[ticker] || {};

    return {
      ticker,
      price: Number(currentPrice.toFixed(2)),
      currency: ['QQQ', 'SPY', 'NVDA', 'TSLA', 'MSFT', 'AAPL'].includes(ticker) ? 'USD' : 'EUR',
      changePercent: Number(changePercent.toFixed(2)),
      previousClose: prevClose,
      name: meta.name || ticker,
      sector: meta.sector || 'Unknown',
      region: meta.region || 'Unknown'
    };
  }

  // PORTFOLIOS
  static async getUserPortfolios(userId: string): Promise<Portfolio[]> {
    await this.delay(300);
    const allPortfolios = load('portfolios', SEED_PORTFOLIOS);
    return allPortfolios.filter((p: Portfolio) => p.userId === userId);
  }

  static async createPortfolio(userId: string, name: string, currency: string): Promise<Portfolio> {
    await this.delay(400);
    const allPortfolios = load('portfolios', SEED_PORTFOLIOS);
    const newP: Portfolio = {
      id: Math.random().toString(36).substr(2, 9),
      userId,
      name,
      baseCurrency: currency,
      positions: [],
      createdAt: new Date().toISOString()
    };
    save('portfolios', [...allPortfolios, newP]);
    return newP;
  }

  static async deletePortfolio(portfolioId: string): Promise<void> {
    await this.delay(300);
    const allPortfolios = load('portfolios', SEED_PORTFOLIOS);
    save('portfolios', allPortfolios.filter((p: Portfolio) => p.id !== portfolioId));
  }

  // POSITIONS
  static async addPosition(portfolioId: string, position: Omit<Position, 'id'>): Promise<void> {
    await this.delay(400);
    const allPortfolios = load('portfolios', SEED_PORTFOLIOS);
    const pIndex = allPortfolios.findIndex((p: Portfolio) => p.id === portfolioId);
    
    if (pIndex === -1) throw new Error("Portfolio not found");

    const newPos: Position = {
      ...position,
      id: Math.random().toString(36).substr(2, 9)
    };

    allPortfolios[pIndex].positions.push(newPos);
    save('portfolios', allPortfolios);
  }

  static async deletePosition(portfolioId: string, positionId: string): Promise<void> {
    const allPortfolios = load('portfolios', SEED_PORTFOLIOS);
    const pIndex = allPortfolios.findIndex((p: Portfolio) => p.id === portfolioId);
    if (pIndex > -1) {
      allPortfolios[pIndex].positions = allPortfolios[pIndex].positions.filter((p: Position) => p.id !== positionId);
      save('portfolios', allPortfolios);
    }
  }

  // ADMIN
  static async getAllStats(): Promise<{userCount: number, portfolioCount: number, totalAUM: number}> {
    await this.delay(600);
    const allPortfolios = load('portfolios', SEED_PORTFOLIOS);
    return {
      userCount: SEED_USERS.length,
      portfolioCount: allPortfolios.length,
      totalAUM: 1250000 
    };
  }
}