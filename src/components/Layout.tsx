import { useEffect, useState } from 'react';
import { Link, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { BarChart3, Bot, LayoutGrid, LogOut, Menu, Users, Warehouse, X } from 'lucide-react';
import { useAuth } from '@/lib/auth';
import { cn } from '@/lib/utils';

export function Layout() {
  const { user, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    setMobileOpen(false);
  }, [location.pathname]);

  if (!user) return null;

  const links = [
    { to: '/', label: 'Warehouse Map', icon: LayoutGrid, show: true },
    { to: '/shuttle', label: 'Shuttle', icon: Bot, show: true },
    { to: '/dashboard', label: 'Dashboard', icon: BarChart3, show: user.role === 'auditor' || user.role === 'admin' },
    { to: '/users', label: 'Users', icon: Users, show: user.role === 'admin' },
  ].filter((l) => l.show);

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  const sidebarBody = (
    <div className="flex h-full flex-col bg-slate-950 text-slate-300">
      <div className="flex h-14 items-center justify-between border-b border-slate-800 px-4">
        <Link to="/" className="flex items-center gap-2.5 font-semibold tracking-tight text-white">
          <div className="flex h-8 w-8 items-center justify-center rounded-md bg-blue-600 text-white">
            <Warehouse className="h-4 w-4" />
          </div>
          <span className="text-sm font-bold">WMS</span>
        </Link>
        <button
          type="button"
          aria-label="Close navigation"
          onClick={() => setMobileOpen(false)}
          className="rounded-md p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white md:hidden"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <nav className="flex-1 space-y-0.5 p-3" aria-label="Main navigation">
        {links.map((l) => {
          const Icon = l.icon;
          const active = location.pathname === l.to;
          return (
            <Link
              key={l.to}
              to={l.to}
              className={cn(
                'flex items-center gap-2.5 rounded-md px-3 py-2 text-sm font-medium transition-colors',
                active
                  ? 'bg-slate-800 text-white'
                  : 'text-slate-400 hover:bg-slate-800/60 hover:text-slate-200'
              )}
            >
              <Icon className={cn('h-4 w-4 shrink-0', active ? 'text-blue-400' : 'text-slate-500')} />
              <span>{l.label}</span>
            </Link>
          );
        })}
      </nav>

      <div className="border-t border-slate-800 p-3 space-y-2">
        <div className="flex items-center justify-between gap-2 rounded-md bg-slate-800/60 px-3 py-2">
          <div className="min-w-0">
            <p className="truncate text-sm font-medium text-white">{user.username}</p>
            <p className="text-[11px] uppercase tracking-wider text-slate-500">{user.role}</p>
          </div>
        </div>
        <button
          type="button"
          onClick={handleLogout}
          className="flex w-full items-center justify-center gap-2 rounded-md border border-slate-700 bg-slate-800/80 px-3 py-2 text-sm font-medium text-slate-300 transition-colors hover:bg-slate-700 hover:text-white cursor-pointer"
        >
          <LogOut className="h-4 w-4" />
          Logout
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex flex-col md:flex-row bg-slate-50">
      {/* Desktop persistent sidebar */}
      <aside className="hidden md:flex md:w-56 md:shrink-0 md:flex-col md:sticky md:top-0 md:h-screen border-r border-slate-800">
        {sidebarBody}
      </aside>

      {/* Mobile top bar */}
      <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-slate-800 bg-slate-950 px-4 text-white md:hidden">
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            aria-label="Open navigation"
            onClick={() => setMobileOpen(true)}
            className="rounded-md p-1.5 text-slate-300 hover:bg-slate-800 hover:text-white"
          >
            <Menu className="h-5 w-5" />
          </button>
          <Link to="/" className="flex items-center gap-2 font-semibold text-sm">
            <Warehouse className="h-4 w-4 text-blue-400" />
            <span>WMS</span>
          </Link>
        </div>
        <span className="rounded bg-slate-800 px-2 py-0.5 text-xs font-medium text-slate-400">
          {user.username}
        </span>
      </header>

      {/* Mobile slide-over drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-40 flex md:hidden">
          <div
            className="fixed inset-0 bg-black/50"
            onClick={() => setMobileOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative z-50 w-64 max-w-[80vw] h-full shadow-xl">
            {sidebarBody}
          </aside>
        </div>
      )}

      <main className="min-w-0 flex-1 p-3 sm:p-6">
        <div className="mx-auto w-full max-w-6xl">
          <Outlet />
        </div>
      </main>
    </div>
  );
}
