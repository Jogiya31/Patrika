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

const DEFAULT_PORTAL_SIDEBAR_WIDTH = 220;

export default function PortalLayout() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [sidebarWidth, setSidebarWidth] = useState(() => {
    try {
      const saved = Number(localStorage.getItem('patrika_portal_sidebar_width'));
      if (Number.isFinite(saved) && saved >= 176 && saved <= 340) return saved;
    } catch {
      // ignore storage access errors
    }
    return DEFAULT_PORTAL_SIDEBAR_WIDTH;
  });
  const [isResizing, setIsResizing] = useState(false);
  const navigate = useNavigate();

  const startSidebarResize = (e) => {
    e.preventDefault();
    const startX = e.clientX;
    const startWidth = sidebarWidth;
    setIsResizing(true);

    const onMove = (mv) => {
      const next = Math.max(176, Math.min(340, Math.round(startWidth + (mv.clientX - startX))));
      setSidebarWidth(next);
    };

    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      setIsResizing(false);
      setSidebarWidth((latest) => {
        try {
          localStorage.setItem('patrika_portal_sidebar_width', String(latest));
        } catch {
          // ignore
        }
        return latest;
      });
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  return (
    <div className="min-h-screen flex bg-[#F8FAFC] text-slate-900 no-print">
      {/* Desktop Sidebar */}
      <aside
        className="hidden lg:flex lg:flex-col lg:shrink-0 bg-white border-r border-slate-200 sticky top-0 h-screen overflow-hidden"
        style={{ width: `${sidebarWidth}px` }}
      >
        <div className="px-4 py-3.5 border-b border-slate-200">
          <button
            type="button"
            onClick={() => navigate('/')}
            className="text-left bg-transparent border-0 p-0 focus:outline-none w-full"
          >
            <div className="font-display text-base font-bold tracking-tight text-[#5B3B8C] truncate">
              Patrika Studio
            </div>
            <div className="text-[11px] text-slate-500 mt-0.5 truncate">
              Bilingual Correspondence Portal
            </div>
          </button>
        </div>

        <nav className="flex-1 px-2.5 py-3 space-y-0.5 overflow-y-auto" aria-label="Portal Navigation">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) => `portal-nav-link ${isActive ? 'active' : ''}`}
              >
                <Icon size={15} strokeWidth={1.85} className="shrink-0" />
                <span className="truncate">{item.label}</span>
              </NavLink>
            );
          })}
        </nav>

        <div className="p-3 border-t border-slate-200">
          <button
            type="button"
            onClick={() => navigate('/create')}
            className="w-full btn btn-sm d-flex align-items-center justify-content-center gap-1.5 text-white fw-semibold py-1.5 text-xs"
            style={{ backgroundColor: '#5B3B8C', borderRadius: '0.45rem' }}
          >
            <Plus size={14} />
            <span className="truncate">New Document</span>
          </button>
        </div>
      </aside>

      <div
        role="separator"
        aria-orientation="vertical"
        title="Drag to resize sidebar · Double-click to reset"
        onPointerDown={startSidebarResize}
        onDoubleClick={() => {
          setSidebarWidth(DEFAULT_PORTAL_SIDEBAR_WIDTH);
          try {
            localStorage.setItem('patrika_portal_sidebar_width', String(DEFAULT_PORTAL_SIDEBAR_WIDTH));
          } catch {
            // ignore
          }
        }}
        className={`hidden lg:block sidebar-resizer ${isResizing ? 'dragging' : ''}`}
      />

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
