import React, { useEffect, useState } from 'react';
import { Users, Briefcase, DollarSign } from 'lucide-react';
import { MockBackend } from '../services/mockBackend';

const AdminPanel: React.FC = () => {
  const [stats, setStats] = useState({ userCount: 0, portfolioCount: 0, totalAUM: 0 });

  useEffect(() => {
    MockBackend.getAllStats().then(setStats);
  }, []);

  return (
    <div className="space-y-6">
      <h2 className="text-2xl font-bold text-slate-900">Admin Panel</h2>
      
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm flex items-center gap-4">
          <div className="p-3 bg-indigo-50 text-indigo-600 rounded-lg">
            <Users size={24} />
          </div>
          <div>
            <p className="text-sm text-slate-500">Total Users</p>
            <p className="text-2xl font-bold text-slate-900">{stats.userCount}</p>
          </div>
        </div>

        <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm flex items-center gap-4">
          <div className="p-3 bg-pink-50 text-pink-600 rounded-lg">
            <Briefcase size={24} />
          </div>
          <div>
            <p className="text-sm text-slate-500">Total Portfolios</p>
            <p className="text-2xl font-bold text-slate-900">{stats.portfolioCount}</p>
          </div>
        </div>

        <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm flex items-center gap-4">
          <div className="p-3 bg-emerald-50 text-emerald-600 rounded-lg">
            <DollarSign size={24} />
          </div>
          <div>
            <p className="text-sm text-slate-500">Total AUM (Mock)</p>
            <p className="text-2xl font-bold text-slate-900">€{(stats.totalAUM / 1000000).toFixed(2)}M</p>
          </div>
        </div>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 p-8 text-center text-slate-500">
        <p>User Management Table would go here in a production environment.</p>
      </div>
    </div>
  );
};

export default AdminPanel;