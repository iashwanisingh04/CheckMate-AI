import { NavLink, useLocation } from 'react-router-dom';
import { Brain, History, Database, Activity, Zap } from 'lucide-react';
import { motion } from 'framer-motion';
import clsx from 'clsx';

const navItems = [
  { to: '/',              label: 'Analyze',       icon: Brain,    exact: true },
  { to: '/history',       label: 'History',        icon: History,  exact: false },
  { to: '/knowledge-base',label: 'Knowledge Base', icon: Database, exact: false },
  { to: '/health',        label: 'System',         icon: Activity, exact: false },
];

export default function Navbar() {
  const location = useLocation();

  return (
    <header className="fixed top-0 inset-x-0 z-50 glass border-b border-white/[0.06]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 flex items-center h-16 gap-8">

        {/* Logo */}
        <NavLink to="/" className="flex items-center gap-2.5 shrink-0">
          <div className="relative flex items-center justify-center w-8 h-8 rounded-lg bg-primary-600/20 border border-primary-500/30">
            <Zap size={16} className="text-primary-400" />
            <div className="absolute inset-0 rounded-lg animate-pulse-glow opacity-50" />
          </div>
          <span className="font-bold text-white tracking-tight">
            Hallucin<span className="gradient-text">Check</span>
          </span>
        </NavLink>

        {/* Nav links */}
        <nav className="flex items-center gap-1 flex-1">
          {navItems.map(({ to, label, icon: Icon, exact }) => {
            const active = exact
              ? location.pathname === to
              : location.pathname.startsWith(to);
            return (
              <NavLink
                key={to}
                to={to}
                className={clsx(
                  'relative flex items-center gap-2 px-3.5 py-2 rounded-lg text-sm font-medium transition-colors',
                  active
                    ? 'text-white'
                    : 'text-gray-400 hover:text-gray-200 hover:bg-white/5'
                )}
              >
                {active && (
                  <motion.div
                    layoutId="nav-active"
                    className="absolute inset-0 rounded-lg bg-primary-600/20 border border-primary-500/30"
                    transition={{ type: 'spring', stiffness: 400, damping: 30 }}
                  />
                )}
                <Icon size={15} className="relative" />
                <span className="relative hidden sm:inline">{label}</span>
              </NavLink>
            );
          })}
        </nav>

        {/* Status pill */}
        <div className="hidden md:flex items-center gap-2 px-3 py-1.5 rounded-full bg-emerald-500/10 border border-emerald-500/20">
          <div className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
          <span className="text-xs font-medium text-emerald-400">API Online</span>
        </div>
      </div>
    </header>
  );
}
