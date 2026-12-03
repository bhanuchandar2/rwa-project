'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { useAuth, getRoleDashboardUrl } from '../../context/AuthContext';

const AVAILABLE_ROLES = [
  {
    id: 'investor',
    title: 'Investor',
    description: 'Explore offerings, track portfolio holdings, and receive rental distributions.',
    badge: 'badge-blue',
  },
  {
    id: 'asset_manager',
    title: 'Asset Manager / Issuer',
    description: 'Onboard real estate, create token offerings, and manage cap table servicing.',
    badge: 'badge-green',
  },
  {
    id: 'compliance_officer',
    title: 'Compliance Officer',
    description: 'Review KYC submissions, enforce investor limits, and handle transfer disputes.',
    badge: 'badge-amber',
  },
  {
    id: 'legal_officer',
    title: 'Legal Officer',
    description: 'Draft & verify SPV deeds, review subscription agreements, and sign covenants.',
    badge: 'badge-cyan',
  },
  {
    id: 'auditor',
    title: 'Auditor',
    description: 'Read-only explorer, cryptographic document hash verifier, and audit trails.',
    badge: 'badge-blue',
  },
  {
    id: 'admin',
    title: 'Platform Administrator',
    description: 'Configure system settings, monitor service health, and manage user roles.',
    badge: 'badge-purple',
  },
];

export default function RegisterPage() {
  const router = useRouter();
  const { register, isAuthenticated, user } = useAuth();

  const [formData, setFormData] = useState({
    fullName: '',
    email: '',
    password: '',
    confirmPassword: '',
    phone: '',
    role: 'investor',
  });

  const [formError, setFormError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  // If already authenticated, offer quick navigation
  if (isAuthenticated && user) {
    const targetUrl = getRoleDashboardUrl(user.role);
    return (
      <div className="container" style={{ maxWidth: '480px', marginTop: '4rem' }}>
        <div className="card" style={{ textAlign: 'center', padding: '2.5rem' }}>
          <div style={{ fontSize: '2.5rem', marginBottom: '1rem' }}>👋</div>
          <h2 style={{ marginBottom: '0.5rem' }}>Already Registered & Logged In</h2>
          <p style={{ color: 'var(--text-muted)', marginBottom: '1.5rem', fontSize: '0.9rem' }}>
            You are signed in as <strong>{user.fullName}</strong> ({user.role}).
          </p>
          <div style={{ display: 'flex', gap: '0.75rem', justifyContent: 'center' }}>
            <button
              onClick={() => router.push(targetUrl)}
              className="btn btn-primary"
            >
              Go to Your Dashboard
            </button>
            <Link href="/" className="btn btn-outline">
              Home
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handleRoleSelect = (roleId) => {
    setFormData((prev) => ({ ...prev, role: roleId }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setFormError('');

    // Input Validation
    if (!formData.fullName.trim()) {
      setFormError('Please enter your full name.');
      return;
    }
    if (!formData.email.trim() || !formData.email.includes('@')) {
      setFormError('Please enter a valid email address.');
      return;
    }
    if (formData.password.length < 8) {
      setFormError('Password must be at least 8 characters long.');
      return;
    }
    if (formData.password !== formData.confirmPassword) {
      setFormError('Passwords do not match.');
      return;
    }

    setIsSubmitting(true);
    try {
      const payload = {
        fullName: formData.fullName.trim(),
        email: formData.email.trim().toLowerCase(),
        password: formData.password,
        phone: formData.phone.trim(),
        role: formData.role,
      };

      const result = await register(payload);
      if (result.success && result.user) {
        const dest = getRoleDashboardUrl(result.user.role);
        router.push(dest);
      } else {
        setFormError(result.error || 'Registration failed.');
      }
    } catch (err) {
      setFormError(err.message || 'An unexpected error occurred during registration.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="container" style={{ maxWidth: '640px', paddingTop: '2.5rem', paddingBottom: '3.5rem' }}>
      <div className="card" style={{ padding: '2.5rem 2rem' }}>
        {/* Header */}
        <div style={{ textAlign: 'center', marginBottom: '2rem' }}>
          <div
            style={{
              width: '44px',
              height: '44px',
              borderRadius: '10px',
              background: 'linear-gradient(135deg, #38bdf8 0%, #6366f1 100%)',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontWeight: 'bold',
              color: '#fff',
              fontSize: '1.25rem',
              marginBottom: '0.75rem',
            }}
          >
            R
          </div>
          <h1 style={{ fontSize: '1.65rem', fontWeight: 700, letterSpacing: '-0.02em' }}>
            Create Your Account
          </h1>
          <p style={{ color: 'var(--text-muted)', fontSize: '0.875rem', marginTop: '0.35rem' }}>
            Join the compliant Real-World Asset Tokenization ecosystem
          </p>
        </div>

        {/* Error Alert */}
        {formError && (
          <div className="alert alert-error">
            <span>⚠️</span>
            <div>{formError}</div>
          </div>
        )}

        <form onSubmit={handleSubmit}>
          {/* Personal Information */}
          <div className="form-group">
            <label className="form-label" htmlFor="fullName">
              Full Legal Name *
            </label>
            <input
              id="fullName"
              name="fullName"
              type="text"
              className="form-input"
              placeholder="e.g. Alice Chen"
              value={formData.fullName}
              onChange={handleChange}
              required
            />
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
            <div className="form-group">
              <label className="form-label" htmlFor="email">
                Email Address *
              </label>
              <input
                id="email"
                name="email"
                type="email"
                className="form-input"
                placeholder="alice@example.com"
                value={formData.email}
                onChange={handleChange}
                required
              />
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="phone">
                Phone Number (Optional)
              </label>
              <input
                id="phone"
                name="phone"
                type="tel"
                className="form-input"
                placeholder="+1 555-0199"
                value={formData.phone}
                onChange={handleChange}
              />
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
            <div className="form-group">
              <label className="form-label" htmlFor="password">
                Password * (min. 8 characters)
              </label>
              <input
                id="password"
                name="password"
                type="password"
                className="form-input"
                placeholder="••••••••••••"
                value={formData.password}
                onChange={handleChange}
                required
                minLength={8}
              />
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="confirmPassword">
                Confirm Password *
              </label>
              <input
                id="confirmPassword"
                name="confirmPassword"
                type="password"
                className="form-input"
                placeholder="••••••••••••"
                value={formData.confirmPassword}
                onChange={handleChange}
                required
              />
            </div>
          </div>

          {/* Role Selection */}
          <div style={{ marginTop: '0.5rem', marginBottom: '1.5rem' }}>
            <label className="form-label" style={{ display: 'block', marginBottom: '0.6rem' }}>
              Select Your Platform Role * (PRD Section 6)
            </label>
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))',
                gap: '0.75rem',
              }}
            >
              {AVAILABLE_ROLES.map((role) => {
                const isSelected = formData.role === role.id;
                return (
                  <div
                    key={role.id}
                    onClick={() => handleRoleSelect(role.id)}
                    style={{
                      border: isSelected
                        ? '2px solid var(--accent-blue)'
                        : '1px solid var(--border-color)',
                      background: isSelected ? 'rgba(56, 189, 248, 0.08)' : 'rgba(15, 23, 42, 0.4)',
                      borderRadius: '8px',
                      padding: '0.85rem',
                      cursor: 'pointer',
                      transition: 'all 0.15s ease',
                    }}
                  >
                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        marginBottom: '0.35rem',
                      }}
                    >
                      <strong style={{ fontSize: '0.9rem' }}>{role.title}</strong>
                      <span className={`badge ${role.badge}`}>{role.id}</span>
                    </div>
                    <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)', lineHeight: 1.4 }}>
                      {role.description}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>

          <button
            type="submit"
            className="btn btn-primary"
            disabled={isSubmitting}
            style={{ width: '100%', padding: '0.75rem', fontSize: '1rem' }}
          >
            {isSubmitting ? 'Creating Account...' : 'Complete Registration'}
          </button>
        </form>

        {/* Footer Link */}
        <div
          style={{
            marginTop: '1.75rem',
            paddingTop: '1.25rem',
            borderTop: '1px solid var(--border-color)',
            textAlign: 'center',
            fontSize: '0.875rem',
            color: 'var(--text-muted)',
          }}
        >
          Already have an account?{' '}
          <Link href="/login" style={{ color: 'var(--accent-blue)', fontWeight: 600 }}>
            Sign in
          </Link>
        </div>
      </div>
    </div>
  );
}
