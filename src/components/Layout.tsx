import { useState, type ReactNode } from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
  LayoutDashboard,
  Lock,
  KeyRound,
  PenTool,
  Hash,
  FolderLock,
  ShieldCheck,
  Award,
  Database,
  ScrollText,
  Menu,
  X,
  Shield,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { useTheme } from '@/hooks/useTheme';

interface NavItem {
  path: string;
  label: string;
  icon: ReactNode;
}

const navItems: NavItem[] = [
  { path: '/', label: 'Dashboard', icon: <LayoutDashboard size={18} /> },
  { path: '/encrypt', label: 'Encrypt', icon: <Lock size={18} /> },
  { path: '/rsa', label: 'RSA Keys', icon: <KeyRound size={18} /> },
  { path: '/sign', label: 'Sign', icon: <PenTool size={18} /> },
  { path: '/hash', label: 'Hash', icon: <Hash size={18} /> },
  { path: '/hybrid', label: 'Hybrid', icon: <FolderLock size={18} /> },
  { path: '/password', label: 'Password', icon: <ShieldCheck size={18} /> },
  { path: '/certificate', label: 'Certificate', icon: <Award size={18} /> },
  { path: '/keystore', label: 'KeyStore', icon: <Database size={18} /> },
  { path: '/audit', label: 'Audit', icon: <ScrollText size={18} /> },
];

interface LayoutProps {
  children: ReactNode;
  lockCountdown?: string;
  isLocked?: boolean;
}

export default function Layout({ children, lockCountdown, isLocked }: LayoutProps) {
  const [expanded, setExpanded] = useState(true);
  const [mobileOpen, setMobileOpen] = useState(false);
  const location = useLocation();
  const { isDark } = useTheme();

  const sidebarWidth = expanded ? 'w-56' : 'w-16';

  const renderNav = (isMobile = false) => (
    <nav className="flex flex-col gap-0.5 px-2 py-3">
      {navItems.map((item) => {
        const isActive = location.pathname === item.path;
        return (
          <Link
            key={item.path}
            to={item.path}
            onClick={() => isMobile && setMobileOpen(false)}
            className={cn(
              'flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-all duration-200',
              isActive
                ? 'bg-neon/10 text-neon shadow-[0_0_8px_rgba(0,255,136,0.1)]'
                : 'text-text-secondary hover:bg-surface-input/50 hover:text-text-primary',
              !expanded && !isMobile && 'justify-center px-0',
            )}
          >
            <span className={cn('shrink-0 transition-colors duration-200', isActive && 'text-neon')}>{item.icon}</span>
            {(expanded || isMobile) && <span>{item.label}</span>}
          </Link>
        );
      })}
    </nav>
  );

  return (
    <div className={cn('flex h-screen overflow-hidden bg-bg', isDark ? 'dark' : '')}>
      <aside
        className={cn(
          'hidden md:flex flex-col border-r border-border-custom bg-surface/50 backdrop-blur-sm transition-all duration-300 shrink-0',
          sidebarWidth,
        )}
      >
        <div className="flex h-14 items-center justify-between border-b border-border-custom px-4">
          {expanded && (
            <Link to="/" className="flex items-center gap-2">
              <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-neon/10">
                <Shield size={16} className="text-neon" />
              </div>
              <span className="text-base font-bold text-text-primary tracking-tight">CryptoVault</span>
            </Link>
          )}
          <button
            onClick={() => setExpanded(!expanded)}
            className="rounded-md p-1.5 text-text-secondary hover:text-text-primary hover:bg-surface-input/50 transition-colors"
          >
            {expanded ? <X size={16} /> : <Menu size={16} />}
          </button>
        </div>
        {renderNav()}
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-40 md:hidden">
          <div
            className="absolute inset-0 bg-black/60 backdrop-blur-sm"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="absolute left-0 top-0 bottom-0 w-56 bg-surface border-r border-border-custom flex flex-col">
            <div className="flex h-14 items-center justify-between border-b border-border-custom px-4">
              <Link to="/" className="flex items-center gap-2" onClick={() => setMobileOpen(false)}>
                <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-neon/10">
                  <Shield size={16} className="text-neon" />
                </div>
                <span className="text-base font-bold text-text-primary">CryptoVault</span>
              </Link>
              <button
                onClick={() => setMobileOpen(false)}
                className="rounded-md p-1.5 text-text-secondary hover:text-text-primary"
              >
                <X size={16} />
              </button>
            </div>
            {renderNav(true)}
          </aside>
        </div>
      )}

      <div className="flex flex-1 flex-col overflow-hidden">
        <header className="flex h-12 shrink-0 items-center justify-between border-b border-border-custom bg-surface/30 backdrop-blur-sm px-4 md:px-6">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setMobileOpen(true)}
              className="rounded-md p-1.5 text-text-secondary hover:text-text-primary md:hidden"
            >
              <Menu size={18} />
            </button>
            <div className="flex items-center gap-2">
              <div
                className={cn(
                  'h-1.5 w-1.5 rounded-full transition-colors',
                  isLocked
                    ? 'bg-danger'
                    : 'bg-neon shadow-[0_0_6px_rgba(0,255,136,0.5)]',
                )}
              />
              <span className="text-xs text-text-secondary">
                {isLocked ? 'Locked' : 'Secure'}
              </span>
            </div>
          </div>
          {lockCountdown && (
            <span className="text-xs font-mono text-text-secondary">
              Auto-lock: {lockCountdown}
            </span>
          )}
        </header>

        <main className="flex-1 overflow-y-auto p-4 md:p-6">
          {children}
        </main>
      </div>
    </div>
  );
}
