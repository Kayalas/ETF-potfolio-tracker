import React, { useState, useEffect } from 'react';
import Login from './components/Login';
import Layout from './components/Layout';
import Dashboard from './components/Dashboard';
import PortfolioManager from './components/PortfolioManager';
import AdminPanel from './components/AdminPanel';
import { MockBackend } from './services/mockBackend';
import { User, UserRole } from './types';

function App() {
  const [user, setUser] = useState<User | null>(null);
  const [currentView, setCurrentView] = useState<'dashboard' | 'portfolios' | 'admin'>('dashboard');

  useEffect(() => {
    const existing = MockBackend.getCurrentUser();
    if (existing) setUser(existing);
  }, []);

  const handleLogin = (u: User) => {
    setUser(u);
    setCurrentView('dashboard');
  };

  const handleLogout = () => {
    MockBackend.logout();
    setUser(null);
  };

  if (!user) {
    return <Login onLogin={handleLogin} />;
  }

  return (
    <Layout user={user} onLogout={handleLogout} currentView={currentView} onChangeView={setCurrentView}>
      {currentView === 'dashboard' && <Dashboard userId={user.id} />}
      {currentView === 'portfolios' && <PortfolioManager userId={user.id} />}
      {currentView === 'admin' && user.role === UserRole.ADMIN && <AdminPanel />}
      {currentView === 'admin' && user.role !== UserRole.ADMIN && (
        <div className="text-red-500 bg-red-50 p-4 rounded-lg">Access Denied</div>
      )}
    </Layout>
  );
}

export default App;