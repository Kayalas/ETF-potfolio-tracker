import React, { useEffect, useState, useMemo } from 'react';
import { 
  PieChart, Pie, Cell, Tooltip, ResponsiveContainer, 
  AreaChart, Area, XAxis, YAxis, CartesianGrid 
} from 'recharts';
import { 
  TrendingUp, TrendingDown, DollarSign, Wallet, 
  RefreshCw, Plus, Trash2, Clock
} from 'lucide-react';
import { Portfolio, PositionRow, MarketData, PortfolioStats } from '../types';
import { MockBackend } from '../services/mockBackend';
import { Modal } from './ui/Modal';

interface DashboardProps {
  userId: string;
}

const COLORS = ['#0ea5e9', '#22c55e', '#f59e0b', '#ef4444', '#8b5cf6', '#ec4899', '#6366f1'];

// Simple hardcoded FX rates for the demo to handle USD/EUR mixing
const FX_RATES: Record<string, number> = {
    'EUR': 1,
    'USD': 0.92, // 1 USD = 0.92 EUR
    'GBP': 1.17  // 1 GBP = 1.17 EUR
};

const Dashboard: React.FC<DashboardProps> = ({ userId }) => {
  const [loading, setLoading] = useState(true);
  const [portfolios, setPortfolios] = useState<Portfolio[]>([]);
  const [selectedPortfolioId, setSelectedPortfolioId] = useState<string>('');
  const [marketData, setMarketData] = useState<Record<string, MarketData>>({});
  const [positions, setPositions] = useState<PositionRow[]>([]);
  const [stats, setStats] = useState<PortfolioStats | null>(null);
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [lastUpdated, setLastUpdated] = useState<Date>(new Date());

  // Form state
  const [newTicker, setNewTicker] = useState('');
  const [newQty, setNewQty] = useState('');
  const [newPrice, setNewPrice] = useState('');
  const [newCurrency, setNewCurrency] = useState('EUR');

  // Initial Load
  useEffect(() => {
    fetchPortfolios();
  }, [userId]);

  // Periodic Market Data Refresh
  useEffect(() => {
    if (!selectedPortfolioId) return;
    
    const refreshData = async () => {
      const portfolio = portfolios.find(p => p.id === selectedPortfolioId);
      if (!portfolio) return;
      
      const tickers = Array.from(new Set(portfolio.positions.map(p => p.ticker)));
      const data = await MockBackend.getMarketData(tickers as string[]);
      setMarketData(data);
      setLastUpdated(new Date());
    };

    refreshData();
    const interval = setInterval(refreshData, 10000); // Poll every 10s
    return () => clearInterval(interval);
  }, [selectedPortfolioId, portfolios]);

  // Calculate Derived State (Positions Table & Stats)
  useEffect(() => {
    const portfolio = portfolios.find(p => p.id === selectedPortfolioId);
    if (!portfolio) return;

    const baseCurrency = portfolio.baseCurrency;
    
    // Helper to convert value to portfolio base currency
    const convert = (amount: number, fromCurr: string) => {
        const rate = (FX_RATES[fromCurr] || 1) / (FX_RATES[baseCurrency] || 1);
        return amount * rate;
    };

    // 1. Calculate Rows
    const rows: PositionRow[] = portfolio.positions.map(pos => {
      const mData = marketData[pos.ticker];
      
      // Use Live price if available, else Buy Price
      const rawPrice = mData?.price || pos.buyPrice;
      const priceCurrency = mData?.currency || pos.currency;

      // Convert Current Price to Base Currency for display consistency
      const currentPriceBase = convert(rawPrice, priceCurrency);
      
      const marketValue = pos.quantity * currentPriceBase;
      
      // Cost basis is stored in buy currency, convert to base
      const costBasis = pos.quantity * convert(pos.buyPrice, pos.currency);
      
      const unrealizedPL = marketValue - costBasis;
      const unrealizedPLPercent = costBasis > 0 ? (unrealizedPL / costBasis) * 100 : 0;

      return {
        ...pos,
        currentPrice: currentPriceBase,
        marketValue,
        costBasis,
        unrealizedPL,
        unrealizedPLPercent,
        allocationPercent: 0, // Fill later
        sector: mData?.sector || pos.manualSector || 'Other',
        region: mData?.region || pos.manualRegion || 'Other',
        name: mData?.name || pos.ticker
      };
    });

    const totalValue = rows.reduce((sum, r) => sum + r.marketValue, 0);
    const totalCost = rows.reduce((sum, r) => sum + r.costBasis, 0);

    // Calculate Today's Change
    let todaysChangeTotal = 0;
    rows.forEach(r => {
        const mData = marketData[r.ticker];
        if (mData && mData.previousClose) {
            const prevCloseBase = convert(mData.previousClose, mData.currency);
            const changePerShare = r.currentPrice - prevCloseBase;
            todaysChangeTotal += changePerShare * r.quantity;
        }
    });

    // Update allocation percent
    rows.forEach(r => r.allocationPercent = totalValue > 0 ? (r.marketValue / totalValue) * 100 : 0);
    setPositions(rows);

    // 2. Calculate Aggregates
    const sectorMap = new Map<string, number>();
    const regionMap = new Map<string, number>();

    rows.forEach(r => {
      sectorMap.set(r.sector, (sectorMap.get(r.sector) || 0) + r.marketValue);
      regionMap.set(r.region, (regionMap.get(r.region) || 0) + r.marketValue);
    });

    // Mock history generator
    const history = Array.from({ length: 30 }, (_, i) => ({
      date: new Date(Date.now() - (29 - i) * 86400000).toLocaleDateString(undefined, {month:'short', day:'numeric'}),
      value: totalValue * (0.9 + (Math.random() * 0.2)) 
    }));

    setStats({
      totalValue,
      totalCost,
      unrealizedPL: totalValue - totalCost,
      unrealizedPLPercent: totalCost > 0 ? ((totalValue - totalCost) / totalCost) * 100 : 0,
      todaysChange: todaysChangeTotal,
      todaysChangePercent: totalValue > 0 ? (todaysChangeTotal / (totalValue - todaysChangeTotal)) * 100 : 0,
      allocations: {
        sector: Array.from(sectorMap).map(([name, value]) => ({ name, value })),
        region: Array.from(regionMap).map(([name, value]) => ({ name, value })),
      },
      dailyHistory: history
    });

  }, [marketData, portfolios, selectedPortfolioId]);

  const fetchPortfolios = async () => {
    setLoading(true);
    try {
      const list = await MockBackend.getUserPortfolios(userId);
      setPortfolios(list);
      if (list.length > 0 && !selectedPortfolioId) {
        setSelectedPortfolioId(list[0].id);
      }
    } finally {
      setLoading(false);
    }
  };

  const handleAddPosition = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedPortfolioId) return;

    try {
      await MockBackend.addPosition(selectedPortfolioId, {
        ticker: newTicker.toUpperCase(),
        quantity: parseFloat(newQty),
        buyPrice: parseFloat(newPrice),
        currency: newCurrency,
        buyDate: new Date().toISOString().split('T')[0]
      });
      setIsAddModalOpen(false);
      setNewTicker(''); setNewQty(''); setNewPrice('');
      fetchPortfolios(); 
    } catch (err) {
      alert("Failed to add position");
    }
  };

  const handleDeletePosition = async (posId: string) => {
    if(!confirm("Are you sure?")) return;
    try {
      await MockBackend.deletePosition(selectedPortfolioId, posId);
      fetchPortfolios();
    } catch (err) { console.error(err); }
  };

  const selectedPortfolio = portfolios.find(p => p.id === selectedPortfolioId);
  const currencySymbol = selectedPortfolio?.baseCurrency === 'USD' ? '$' : '€';

  if (loading) return <div className="flex h-64 items-center justify-center"><div className="animate-spin rounded-full h-8 w-8 border-b-2 border-brand-500"></div></div>;

  if (portfolios.length === 0) {
     return (
        <div className="text-center py-20">
          <h2 className="text-2xl font-bold text-slate-700">No Portfolios Yet</h2>
          <p className="text-slate-500 mb-6">Create your first portfolio to get started.</p>
          <button className="bg-brand-600 text-white px-4 py-2 rounded-lg">Create Portfolio</button>
        </div>
     );
  }

  return (
    <div className="space-y-6">
      {/* Header & Selector */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h2 className="text-2xl font-bold text-slate-900">Dashboard</h2>
          <div className="flex items-center gap-2 text-sm text-slate-500">
             <Clock size={14} />
             <span>Data updated: {lastUpdated.toLocaleTimeString()}</span>
          </div>
        </div>
        <div className="flex items-center gap-3">
            <select 
                value={selectedPortfolioId} 
                onChange={(e) => setSelectedPortfolioId(e.target.value)}
                className="bg-white border border-slate-200 text-slate-700 text-sm rounded-lg focus:ring-brand-500 focus:border-brand-500 block p-2.5"
            >
                {portfolios.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
            <button 
                onClick={() => setIsAddModalOpen(true)}
                className="bg-brand-600 hover:bg-brand-700 text-white p-2.5 rounded-lg flex items-center gap-2 text-sm font-medium transition-colors"
            >
                <Plus size={18} /> Add Position
            </button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        {/* Total Value */}
        <div className="bg-white p-6 rounded-xl shadow-sm border border-slate-100 relative overflow-hidden group">
            <div className="absolute top-0 right-0 p-4 opacity-10 group-hover:opacity-20 transition-opacity">
                <Wallet size={48} className="text-brand-500" />
            </div>
            <div>
                <p className="text-sm font-medium text-slate-500">Total Value</p>
                <h3 className="text-2xl font-bold text-slate-900 mt-1">{currencySymbol}{stats?.totalValue.toLocaleString(undefined, {maximumFractionDigits: 0})}</h3>
            </div>
            <div className="mt-4 flex items-center text-xs text-slate-400">
                <span>{selectedPortfolio?.baseCurrency} Base</span>
            </div>
        </div>

        {/* Unrealized P/L */}
        <div className="bg-white p-6 rounded-xl shadow-sm border border-slate-100">
            <div className="flex justify-between items-start">
                <div>
                    <p className="text-sm font-medium text-slate-500">Unrealized P/L</p>
                    <div className="flex items-end gap-2 mt-1">
                        <h3 className={`text-2xl font-bold ${stats?.unrealizedPL && stats.unrealizedPL >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                            {stats?.unrealizedPL && stats.unrealizedPL >= 0 ? '+' : ''}{currencySymbol}{stats?.unrealizedPL.toLocaleString(undefined, {maximumFractionDigits: 0})}
                        </h3>
                    </div>
                </div>
                <div className={`p-2 rounded-lg ${stats?.unrealizedPL && stats.unrealizedPL >= 0 ? 'bg-green-50 text-green-600' : 'bg-red-50 text-red-600'}`}>
                    {stats?.unrealizedPL && stats.unrealizedPL >= 0 ? <TrendingUp size={20} /> : <TrendingDown size={20} />}
                </div>
            </div>
             <p className={`text-xs mt-2 font-medium ${stats?.unrealizedPLPercent && stats.unrealizedPLPercent >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                {stats?.unrealizedPLPercent.toFixed(2)}% All time
            </p>
        </div>

        {/* Today's Change */}
        <div className="bg-white p-6 rounded-xl shadow-sm border border-slate-100">
            <div className="flex justify-between items-start">
                <div>
                    <p className="text-sm font-medium text-slate-500">Today's Change</p>
                    <h3 className={`text-2xl font-bold mt-1 ${stats?.todaysChange && stats.todaysChange >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                        {stats?.todaysChange && stats.todaysChange >= 0 ? '+' : ''}{currencySymbol}{stats?.todaysChange?.toLocaleString(undefined, {maximumFractionDigits: 0})}
                    </h3>
                </div>
                <div className="p-2 bg-blue-50 text-blue-600 rounded-lg"><RefreshCw size={20} /></div>
            </div>
            <p className={`text-xs mt-2 font-medium ${stats?.todaysChangePercent && stats.todaysChangePercent >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                {stats?.todaysChangePercent?.toFixed(2)}% Today
            </p>
        </div>

        {/* Cost Basis */}
        <div className="bg-white p-6 rounded-xl shadow-sm border border-slate-100">
             <div>
                <p className="text-sm font-medium text-slate-500">Total Invested</p>
                <h3 className="text-2xl font-bold text-slate-900 mt-1">{currencySymbol}{stats?.totalCost.toLocaleString(undefined, {maximumFractionDigits: 0})}</h3>
            </div>
             <div className="mt-4 flex items-center gap-1 text-xs text-slate-400">
                <DollarSign size={12} />
                <span>Cost Basis</span>
            </div>
        </div>
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="bg-white p-6 rounded-xl shadow-sm border border-slate-100 lg:col-span-2">
            <h3 className="text-lg font-semibold text-slate-800 mb-4">Value History (Est.)</h3>
            <div className="h-[300px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={stats?.dailyHistory}>
                        <defs>
                            <linearGradient id="colorVal" x1="0" y1="0" x2="0" y2="1">
                                <stop offset="5%" stopColor="#0ea5e9" stopOpacity={0.1}/>
                                <stop offset="95%" stopColor="#0ea5e9" stopOpacity={0}/>
                            </linearGradient>
                        </defs>
                        <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                        <XAxis dataKey="date" tick={{fontSize: 12, fill: '#94a3b8'}} axisLine={false} tickLine={false} />
                        <YAxis tick={{fontSize: 12, fill: '#94a3b8'}} axisLine={false} tickLine={false} tickFormatter={(val) => `${currencySymbol}${val/1000}k`} />
                        <Tooltip 
                            contentStyle={{backgroundColor: '#fff', borderRadius: '8px', border: 'none', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)'}}
                            formatter={(value: number) => [`${currencySymbol}${value.toFixed(0)}`, 'Value']}
                        />
                        <Area type="monotone" dataKey="value" stroke="#0ea5e9" strokeWidth={2} fillOpacity={1} fill="url(#colorVal)" />
                    </AreaChart>
                </ResponsiveContainer>
            </div>
        </div>

        <div className="bg-white p-6 rounded-xl shadow-sm border border-slate-100">
            <h3 className="text-lg font-semibold text-slate-800 mb-4">Sector Allocation</h3>
            <div className="h-[300px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                        <Pie
                            data={stats?.allocations.sector}
                            innerRadius={60}
                            outerRadius={100}
                            paddingAngle={5}
                            dataKey="value"
                        >
                            {stats?.allocations.sector.map((entry, index) => (
                                <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                            ))}
                        </Pie>
                        <Tooltip formatter={(val: number) => `${currencySymbol}${val.toFixed(0)}`}/>
                    </PieChart>
                </ResponsiveContainer>
            </div>
            <div className="flex flex-wrap gap-2 justify-center mt-2 max-h-24 overflow-y-auto">
                {stats?.allocations.sector.map((entry, index) => (
                    <div key={index} className="flex items-center gap-1 text-xs text-slate-500">
                        <div className="w-2 h-2 rounded-full" style={{backgroundColor: COLORS[index % COLORS.length]}}></div>
                        {entry.name}
                    </div>
                ))}
            </div>
        </div>
      </div>

      {/* Positions Table */}
      <div className="bg-white rounded-xl shadow-sm border border-slate-100 overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-100 flex justify-between items-center">
            <h3 className="text-lg font-semibold text-slate-800">Holdings</h3>
            <span className="text-xs font-medium bg-slate-100 text-slate-600 px-2 py-1 rounded">{positions.length} Positions</span>
        </div>
        <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
                <thead className="text-xs text-slate-500 uppercase bg-slate-50 border-b border-slate-100">
                    <tr>
                        <th className="px-6 py-3">Ticker</th>
                        <th className="px-6 py-3 text-right">Price</th>
                        <th className="px-6 py-3 text-right">Shares</th>
                        <th className="px-6 py-3 text-right">Value</th>
                        <th className="px-6 py-3 text-right">Avg Cost</th>
                        <th className="px-6 py-3 text-right">P/L %</th>
                        <th className="px-6 py-3 text-right">Weight</th>
                        <th className="px-6 py-3 text-center">Action</th>
                    </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                    {positions.map((pos) => (
                        <tr key={pos.id} className="hover:bg-slate-50/50 transition-colors">
                            <td className="px-6 py-4 font-medium text-slate-900">
                                <div>{pos.ticker}</div>
                                <div className="text-xs text-slate-500 font-normal">{pos.name}</div>
                            </td>
                            <td className="px-6 py-4 text-right">{currencySymbol}{pos.currentPrice.toFixed(2)}</td>
                            <td className="px-6 py-4 text-right">{pos.quantity}</td>
                            <td className="px-6 py-4 text-right font-medium">{currencySymbol}{pos.marketValue.toLocaleString(undefined, {maximumFractionDigits: 0})}</td>
                            <td className="px-6 py-4 text-right text-slate-500">{currencySymbol}{(pos.costBasis/pos.quantity).toFixed(2)}</td>
                            <td className={`px-6 py-4 text-right font-medium ${pos.unrealizedPLPercent >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                                {pos.unrealizedPLPercent > 0 ? '+' : ''}{pos.unrealizedPLPercent.toFixed(2)}%
                            </td>
                            <td className="px-6 py-4 text-right text-slate-500">{pos.allocationPercent.toFixed(1)}%</td>
                            <td className="px-6 py-4 text-center">
                                <button onClick={() => handleDeletePosition(pos.id)} className="text-slate-400 hover:text-red-500 transition-colors">
                                    <Trash2 size={16} />
                                </button>
                            </td>
                        </tr>
                    ))}
                </tbody>
            </table>
        </div>
      </div>

      {/* Add Position Modal */}
      <Modal isOpen={isAddModalOpen} onClose={() => setIsAddModalOpen(false)} title="Add New Position">
        <form onSubmit={handleAddPosition} className="space-y-4">
            <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Ticker Symbol</label>
                <input 
                    type="text" 
                    value={newTicker} onChange={e => setNewTicker(e.target.value.toUpperCase())}
                    className="w-full border border-slate-200 rounded-lg p-2 focus:ring-2 focus:ring-brand-500 outline-none"
                    placeholder="e.g. VWCE" required
                />
            </div>
            <div className="grid grid-cols-2 gap-4">
                <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1">Quantity</label>
                    <input 
                        type="number" step="0.01"
                        value={newQty} onChange={e => setNewQty(e.target.value)}
                        className="w-full border border-slate-200 rounded-lg p-2 focus:ring-2 focus:ring-brand-500 outline-none"
                        placeholder="0.00" required
                    />
                </div>
                <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1">Buy Price</label>
                    <input 
                        type="number" step="0.01"
                        value={newPrice} onChange={e => setNewPrice(e.target.value)}
                        className="w-full border border-slate-200 rounded-lg p-2 focus:ring-2 focus:ring-brand-500 outline-none"
                        placeholder="0.00" required
                    />
                </div>
            </div>
            <div>
                 <label className="block text-sm font-medium text-slate-700 mb-1">Currency</label>
                 <select 
                    value={newCurrency} onChange={e => setNewCurrency(e.target.value)}
                    className="w-full border border-slate-200 rounded-lg p-2 focus:ring-2 focus:ring-brand-500 outline-none"
                >
                    <option value="EUR">EUR</option>
                    <option value="USD">USD</option>
                    <option value="GBP">GBP</option>
                </select>
            </div>
            <div className="pt-2">
                <button type="submit" className="w-full bg-brand-600 text-white rounded-lg py-2 font-medium hover:bg-brand-700 transition-colors">
                    Add to Portfolio
                </button>
            </div>
        </form>
      </Modal>

    </div>
  );
};

export default Dashboard;