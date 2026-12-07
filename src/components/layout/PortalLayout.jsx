import React, { useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  FilePlus2,
  Files,
  LayoutGrid,
  BookmarkCheck,
  Image as ImageIcon,
  Settings,
  Menu,
  X,
  Plus,
} from 'lucide-react';

const NAV_ITEMS = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/create', label: 'Create New Document', icon: FilePlus2 },
  { to: '/documents', label: 'My Documents', icon: Files },
  { to: '/templates', label: 'Template Gallery', icon: LayoutGrid },
  { to: '/saved-templates', label: 'Saved Templates', icon: BookmarkCheck },
  { to: '/assets', label: 'Uploaded Assets', icon: ImageIcon },
  { to: '/settings', label: 'Settings', icon: Settings },
];

export default function PortalLayout() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const navigate = useNavigate();

  return (
    <div className="min-h-screen flex bg-[#F8FAFC] text-slate-900 no-print">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:shrink-0 bg-white border-r border-slate-200 sticky top-0 h-screen">
        <div className="px-5 py-4 border-b border-slate-200">
          <button
            type="button"
            onClick={() => navigate('/')}
            className="text-left bg-transparent border-0 p-0 focus:outline-none"
          >
            <div className="font-display text-lg font-bold tracking-tight text-[#5B3B8C]">
              Patrika Studio
            </div>
            <div className="text-xs text-slate-500 mt-0.5">
              Bilingual Correspondence Portal
            </div>
          </button>
        </div>

        <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto" aria-label="Portal Navigation">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) => `portal-nav-link ${isActive ? 'active' : ''}`}
              >
                <Icon size={17} strokeWidth={1.85} />
                <span>{item.label}</span>
              </NavLink>
            );
          })}
        </nav>

        <div className="p-4 border-t border-slate-200">
          <button
            type="button"
            onClick={() => navigate('/create')}
            className="w-full btn btn-sm d-flex align-items-center justify-content-center gap-2 text-white fw-semibold py-2"
            style={{ backgroundColor: '#5B3B8C', borderRadius: '0.5rem' }}
          >
            <Plus size={16} />
            <span>New Document</span>
          </button>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="fixed inset-0 bg-slate-900/40" onClick={() => setMobileOpen(false)} />
          <aside className="relative w-64 max-w-full bg-white h-full border-r border-slate-200 flex flex-col z-10">
            <div className="px-4 py-3.5 border-b border-slate-200 flex items-center justify-between">
              <span className="font-display font-bold text-[#5B3B8C]">Patrika Studio</span>
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                className="p-1.5 rounded text-slate-600 hover:bg-slate-100 border-0 bg-transparent"
                aria-label="Close navigation"
              >
                <X size={18} />
              </button>
            </div>
            <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    end={item.end}
                    onClick={() => setMobileOpen(false)}
                    className={({ isActive }) => `portal-nav-link ${isActive ? 'active' : ''}`}
                  >
                    <Icon size={17} />
                    <span>{item.label}</span>
                  </NavLink>
                );
              })}
            </nav>
          </aside>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="lg:hidden bg-white border-b border-slate-200 px-4 py-3 flex items-center justify-between sticky top-0 z-30">
          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            className="p-1.5 rounded border border-slate-200 bg-white text-slate-700"
            aria-label="Open menu"
          >
            <Menu size={18} />
          </button>
          <span className="font-display font-bold text-[#5B3B8C]">Patrika Studio</span>
          <button
            type="button"
            onClick={() => navigate('/create')}
            className="btn btn-sm text-white"
            style={{ backgroundColor: '#5B3B8C' }}
          >
            New
          </button>
        </header>

        <main className="flex-1 p-4 md:p-6 lg:p-8 max-w-345 w-full mx-auto">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
