import React, { useState, useEffect } from 'react';
import { Plus, Trash2, FolderOpen } from 'lucide-react';
import { Portfolio } from '../types';
import { MockBackend } from '../services/mockBackend';
import { Modal } from './ui/Modal';

const PortfolioManager: React.FC<{ userId: string }> = ({ userId }) => {
  const [portfolios, setPortfolios] = useState<Portfolio[]>([]);
  const [loading, setLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [newName, setNewName] = useState('');
  const [currency, setCurrency] = useState('EUR');

  useEffect(() => {
    loadPortfolios();
  }, [userId]);

  const loadPortfolios = async () => {
    setLoading(true);
    const list = await MockBackend.getUserPortfolios(userId);
    setPortfolios(list);
    setLoading(false);
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    await MockBackend.createPortfolio(userId, newName, currency);
    setIsModalOpen(false);
    setNewName('');
    loadPortfolios();
  };

  const handleDelete = async (id: string) => {
    if (confirm("Delete this portfolio and all its positions?")) {
      await MockBackend.deletePortfolio(id);
      loadPortfolios();
    }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6">
       <div className="flex justify-between items-center">
        <div>
          <h2 className="text-2xl font-bold text-slate-900">Your Portfolios</h2>
          <p className="text-sm text-slate-500">Manage your collections of assets</p>
        </div>
        <button 
          onClick={() => setIsModalOpen(true)}
          className="bg-brand-600 hover:bg-brand-700 text-white px-4 py-2 rounded-lg flex items-center gap-2 text-sm font-medium"
        >
          <Plus size={18} /> New Portfolio
        </button>
      </div>

      {loading ? (
        <div className="text-center py-12 text-slate-400">Loading...</div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {portfolios.map(p => (
            <div key={p.id} className="bg-white border border-slate-200 rounded-xl p-6 hover:shadow-md transition-shadow">
              <div className="flex justify-between items-start mb-4">
                <div className="p-3 bg-brand-50 text-brand-600 rounded-lg">
                  <FolderOpen size={24} />
                </div>
                <button onClick={() => handleDelete(p.id)} className="text-slate-300 hover:text-red-500">
                  <Trash2 size={18} />
                </button>
              </div>
              <h3 className="font-bold text-lg text-slate-900">{p.name}</h3>
              <div className="flex justify-between items-end mt-4">
                <div>
                   <p className="text-sm text-slate-500">Base Currency</p>
                   <p className="font-medium text-slate-700">{p.baseCurrency}</p>
                </div>
                <div>
                   <p className="text-sm text-slate-500 text-right">Positions</p>
                   <p className="font-medium text-slate-700 text-right">{p.positions.length}</p>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      <Modal isOpen={isModalOpen} onClose={() => setIsModalOpen(false)} title="Create Portfolio">
        <form onSubmit={handleCreate} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Portfolio Name</label>
            <input 
              type="text" value={newName} onChange={e => setNewName(e.target.value)}
              className="w-full border border-slate-200 rounded-lg p-2 focus:ring-2 focus:ring-brand-500 outline-none"
              placeholder="e.g. Retirement Fund" required
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Currency</label>
            <select 
              value={currency} onChange={e => setCurrency(e.target.value)}
              className="w-full border border-slate-200 rounded-lg p-2 focus:ring-2 focus:ring-brand-500 outline-none"
            >
              <option value="EUR">EUR</option>
              <option value="USD">USD</option>
              <option value="GBP">GBP</option>
            </select>
          </div>
          <button type="submit" className="w-full bg-brand-600 text-white rounded-lg py-2 font-medium hover:bg-brand-700 mt-2">
            Create
          </button>
        </form>
      </Modal>
    </div>
  );
};

export default PortfolioManager;