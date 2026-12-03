'use client';

import Link from 'next/link';
import { useRouter, usePathname } from 'next/navigation';
import { useAuth, getRoleDisplayName, getRoleBadgeClass, getRoleDashboardUrl } from '../context/AuthContext';

// Role-specific navigation items mapped according to PRD specs
const ROLE_NAVIGATION = {
  investor: [
    { label: 'Overview', href: '/investor' },
    { label: 'Marketplace', href: '/investor/offerings' },
    { label: 'Portfolio', href: '/investor/holdings' },
    { label: 'Dividends', href: '/investor/distributions' },
    { label: 'Transfers', href: '/investor/transfers' },
  ],
  asset_manager: [
    { label: 'Overview', href: '/issuer' },
    { label: 'Onboard Asset', href: '/issuer/assets/new' },
    { label: 'Offerings & Cap Table', href: '/issuer/offerings' },
    { label: 'Distributions', href: '/issuer/distributions' },
  ],
  compliance_officer: [
    { label: 'Overview', href: '/compliance' },
    { label: 'KYC Queue', href: '/compliance#kyc' },
    { label: 'On-Chain Controls', href: '/compliance/blockchain' },
    { label: 'Rules & Limits', href: '/compliance#rules' },
    { label: 'Audit Alerts', href: '/compliance#alerts' },
  ],
  legal_officer: [
    { label: 'Overview', href: '/legal' },
    { label: 'Legal Recovery', href: '/compliance/blockchain' },
    { label: 'SPV Deeds', href: '/legal#spv' },
    { label: 'Document Vault', href: '/legal#documents' },
    { label: 'Review Queue', href: '/legal#reviews' },
  ],
  auditor: [
    { label: 'Overview', href: '/auditor' },
    { label: 'Audit Explorer', href: '/auditor#explorer' },
    { label: 'Hash Verifier', href: '/auditor#verifier' },
    { label: 'Evidence Vault', href: '/auditor#vault' },
  ],
  admin: [
    { label: 'Overview', href: '/admin' },
    { label: 'On-Chain Controls', href: '/compliance/blockchain' },
    { label: 'User Manager', href: '/admin#users' },
    { label: 'System Config', href: '/admin#system' },
    { label: 'Diagnostics', href: '/admin#health' },
  ],
};

export default function Navbar() {
  const router = useRouter();
  const pathname = usePathname();
  const { user, isAuthenticated, logout } = useAuth();

  const handleLogout = () => {
    logout();
    router.push('/login');
  };

  const navItems = user?.role ? ROLE_NAVIGATION[user.role] || [] : [];
  const badgeClass = user?.role ? getRoleBadgeClass(user.role) : 'badge-blue';

  return (
    <header
      style={{
        borderBottom: '1px solid var(--border-color)',
        background: 'rgba(18, 24, 38, 0.92)',
        backdropFilter: 'blur(10px)',
        position: 'sticky',
        top: 0,
        zIndex: 50,
      }}
    >
      <div
        className="container"
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          height: '70px',
        }}
      >
        {/* Brand / Logo */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '2rem' }}>
          <Link href="/" style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
            <div
              style={{
                width: '36px',
                height: '36px',
                borderRadius: '8px',
                background: 'linear-gradient(135deg, #38bdf8 0%, #6366f1 100%)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontWeight: 800,
                color: '#fff',
                fontSize: '1.1rem',
              }}
            >
              R
            </div>
            <div>
              <div style={{ fontWeight: 800, fontSize: '1.05rem', letterSpacing: '-0.02em', lineHeight: 1.1 }}>
                RWA Platform
              </div>
              <div style={{ color: 'var(--text-muted)', fontSize: '0.7rem' }}>
                Compliant Asset Infrastructure
              </div>
            </div>
          </Link>

          {/* Role-Specific Navigation Links (When Authenticated) */}
          {isAuthenticated && navItems.length > 0 && (
            <nav style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              {navItems.map((item) => {
                const isActive = pathname === item.href.split('#')[0];
                return (
                  <Link
                    key={item.label}
                    href={item.href}
                    style={{
                      padding: '0.4rem 0.8rem',
                      borderRadius: '6px',
                      fontSize: '0.85rem',
                      fontWeight: isActive ? 600 : 500,
                      color: isActive ? 'var(--accent-blue)' : 'var(--text-muted)',
                      background: isActive ? 'rgba(56, 189, 248, 0.1)' : 'transparent',
                      transition: 'all 0.15s',
                    }}
                  >
                    {item.label}
                  </Link>
                );
              })}
            </nav>
          )}
        </div>

        {/* User Status / Actions */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
          {isAuthenticated && user ? (
            <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
              {/* Role Badge and User info */}
              <div style={{ textAlign: 'right' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', justifyContent: 'flex-end' }}>
                  <span style={{ fontSize: '0.875rem', fontWeight: 600 }}>{user.fullName}</span>
                  <span className={`badge ${badgeClass}`}>
                    {getRoleDisplayName(user.role)}
                  </span>
                </div>
                <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                  {user.email}
                </div>
              </div>

              {/* Logout Button */}
              <button
                onClick={handleLogout}
                className="btn btn-secondary btn-sm"
                title="Sign out of current session"
              >
                Log Out
              </button>
            </div>
          ) : (
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
              <Link href="/login" className="btn btn-outline btn-sm">
                Sign In
              </Link>
              <Link href="/register" className="btn btn-primary btn-sm">
                Register
              </Link>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
