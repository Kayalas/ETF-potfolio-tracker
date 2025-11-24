export enum UserRole {
  USER = 'user',
  ADMIN = 'admin'
}

export interface User {
  id: string;
  name: string;
  email: string;
  role: UserRole;
}

export interface Position {
  id: string;
  ticker: string;
  name?: string; // Often fetched from API
  quantity: number;
  buyPrice: number;
  currency: string;
  buyDate: string;
  manualSector?: string;
  manualRegion?: string;
}

export interface Portfolio {
  id: string;
  userId: string;
  name: string;
  baseCurrency: string;
  positions: Position[];
  createdAt: string;
}

export interface MarketData {
  ticker: string;
  price: number;
  currency: string;
  changePercent: number;
  previousClose?: number; // Added for precise calc
  sector: string;
  region: string;
  name: string;
}

export interface PortfolioStats {
  totalValue: number;
  totalCost: number;
  unrealizedPL: number;
  unrealizedPLPercent: number;
  todaysChange?: number; // New
  todaysChangePercent?: number; // New
  allocations: {
    sector: { name: string; value: number }[];
    region: { name: string; value: number }[];
  };
  dailyHistory: { date: string; value: number }[];
}

export interface PositionRow extends Position {
  currentPrice: number;
  marketValue: number;
  costBasis: number;
  unrealizedPL: number;
  unrealizedPLPercent: number;
  allocationPercent: number;
  sector: string;
  region: string;
}