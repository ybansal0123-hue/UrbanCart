import React, { useEffect, useRef, useState } from 'react';
import { ChevronDown, LogOut, Menu, PackageCheck, Shield, User, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';

export type AppRoute = 'home' | 'product' | 'checkout' | 'orders' | 'admin';

interface HeaderProps {
  activeRoute: AppRoute;
  onNavigate: (route: AppRoute, sectionId?: string) => void;
}

export function Header({ activeRoute, onNavigate }: HeaderProps) {
  const { user, isAdmin, signInWithGoogle, signOut } = useAuth();
  const { totalCount, openDrawer } = useCart();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const profileRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (profileRef.current && !profileRef.current.contains(e.target as Node)) {
        setProfileOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  const handleLink = (route: AppRoute, sectionId?: string) => {
    setMobileOpen(false);
    setProfileOpen(false);
    onNavigate(route, sectionId);
  };

  return (
    <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-sm border-b border-[#E5E5E0]">
      <div className="max-w-[1280px] mx-auto px-5 md:px-8 h-16 flex items-center justify-between gap-8">
        {/* Zone 1: Single-element brand wordmark */}
        <a
          href="#/"
          onClick={(e) => {
            e.preventDefault();
            handleLink('home');
          }}
          className="font-display text-xl font-bold tracking-tight text-[#0A0A0A] whitespace-nowrap shrink-0 cursor-pointer"
        >
          UrbanCart
        </a>

        {/* Zone 2: Clean customer navigation links (Admin hidden from non-admins) */}
        <nav
          aria-label="Primary navigation"
          className="hidden md:flex items-center gap-7 text-sm font-medium text-[#57534E]"
        >
          <a
            href="#/catalog"
            aria-current={activeRoute === 'home' || activeRoute === 'product' ? 'page' : undefined}
            onClick={(e) => {
              e.preventDefault();
              handleLink('home', 'catalog');
            }}
            className={`whitespace-nowrap shrink-0 transition-colors cursor-pointer hover:text-[#0A0A0A] hover:underline underline-offset-4 ${
              activeRoute === 'home' || activeRoute === 'product'
                ? 'text-[#0A0A0A]'
                : ''
            }`}
          >
            Shop
          </a>
          <a
            href="#/categories"
            onClick={(e) => {
              e.preventDefault();
              handleLink('home', 'categories');
            }}
            className="whitespace-nowrap shrink-0 transition-colors cursor-pointer hover:text-[#0A0A0A] hover:underline underline-offset-4"
          >
            Categories
          </a>
          <a
            href="#/orders"
            aria-current={activeRoute === 'orders' ? 'page' : undefined}
            onClick={(e) => {
              e.preventDefault();
              handleLink('orders');
            }}
            className={`whitespace-nowrap shrink-0 transition-colors cursor-pointer hover:text-[#0A0A0A] hover:underline underline-offset-4 ${
              activeRoute === 'orders' ? 'text-[#0A0A0A] underline' : ''
            }`}
          >
            Track Order
          </a>
          {isAdmin && (
            <a
              href="#/admin"
              aria-current={activeRoute === 'admin' ? 'page' : undefined}
              onClick={(e) => {
                e.preventDefault();
                handleLink('admin');
              }}
              className="whitespace-nowrap shrink-0 transition-colors cursor-pointer text-[#0A0A0A] hover:underline underline-offset-4"
            >
              Admin
            </a>
          )}
        </nav>

        {/* Zone 3: Customer Profile Menu + Bag */}
        <div className="flex items-center gap-3 shrink-0">
          <div className="relative" ref={profileRef}>
            {user ? (
              <button
                type="button"
                onClick={() => setProfileOpen((p) => !p)}
                aria-expanded={profileOpen}
                aria-haspopup="menu"
                className="inline-flex items-center gap-1.5 px-3 py-2 border border-[#E5E5E0] text-sm font-medium text-[#0A0A0A] hover:border-[#0A0A0A] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <User className="w-4 h-4 stroke-[1.75]" />
                <span className="hidden sm:inline max-w-[110px] truncate">
                  {user.displayName?.split(' ')[0] || 'Profile'}
                </span>
                <ChevronDown className="w-3.5 h-3.5 text-[#57534E]" />
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  void signInWithGoogle();
                }}
                className="inline-flex items-center gap-1.5 px-3 py-2 border border-[#E5E5E0] text-sm font-medium text-[#0A0A0A] hover:border-[#0A0A0A] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <User className="w-4 h-4 stroke-[1.75]" />
                <span className="hidden sm:inline">Sign In</span>
              </button>
            )}

            {profileOpen && user && (
              <div
                role="menu"
                className="absolute right-0 mt-2 w-60 bg-white border border-[#E5E5E0] shadow-lg py-1.5 z-50"
              >
                <div className="px-4 py-2.5 border-b border-[#EFEFEA]">
                  <p className="text-sm font-semibold text-[#0A0A0A] truncate">
                    {user.displayName || 'Customer'}
                  </p>
                  <p className="text-xs text-[#57534E] truncate">{user.email}</p>
                </div>
                <button
                  role="menuitem"
                  type="button"
                  onClick={() => handleLink('orders')}
                  className="w-full px-4 py-2.5 text-left text-sm text-[#0A0A0A] hover:bg-[#F7F7F5] flex items-center gap-2.5 cursor-pointer"
                >
                  <PackageCheck className="w-4 h-4 text-[#57534E]" />
                  <span>Track Order</span>
                </button>
                {isAdmin && (
                  <button
                    role="menuitem"
                    type="button"
                    onClick={() => handleLink('admin')}
                    className="w-full px-4 py-2.5 text-left text-sm text-[#0A0A0A] hover:bg-[#F7F7F5] flex items-center gap-2.5 cursor-pointer"
                  >
                    <Shield className="w-4 h-4 text-[#57534E]" />
                    <span>Admin Panel</span>
                  </button>
                )}
                <button
                  role="menuitem"
                  type="button"
                  onClick={async () => {
                    setProfileOpen(false);
                    await signOut();
                    if (activeRoute === 'admin') {
                      onNavigate('home');
                    }
                  }}
                  className="w-full px-4 py-2.5 text-left text-sm text-[#B91C1C] hover:bg-[#FEF2F2] flex items-center gap-2.5 border-t border-[#EFEFEA] mt-1 cursor-pointer"
                >
                  <LogOut className="w-4 h-4" />
                  <span>Sign Out</span>
                </button>
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={openDrawer}
            aria-label={`Open shopping bag (${totalCount} ${totalCount === 1 ? 'item' : 'items'})`}
            className="px-4 py-2 bg-[#0A0A0A] text-white text-sm font-medium hover:bg-neutral-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer tabular-nums"
          >
            Bag ({totalCount})
          </button>

          <button
            type="button"
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileOpen}
            onClick={() => setMobileOpen((prev) => !prev)}
            className="md:hidden p-2 text-[#0A0A0A] hover:bg-[#F7F7F5] transition-colors cursor-pointer"
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile navigation panel */}
      {mobileOpen && (
        <nav
          aria-label="Mobile navigation"
          className="md:hidden border-t border-[#E5E5E0] bg-white px-5 py-4 flex flex-col gap-3"
        >
          <a
            href="#/catalog"
            onClick={(e) => {
              e.preventDefault();
              handleLink('home', 'catalog');
            }}
            className="text-left py-2 text-sm font-medium text-[#0A0A0A] cursor-pointer"
          >
            Shop
          </a>
          <a
            href="#/categories"
            onClick={(e) => {
              e.preventDefault();
              handleLink('home', 'categories');
            }}
            className="text-left py-2 text-sm font-medium text-[#57534E] cursor-pointer"
          >
            Categories
          </a>
          <a
            href="#/orders"
            onClick={(e) => {
              e.preventDefault();
              handleLink('orders');
            }}
            className="text-left py-2 text-sm font-medium text-[#57534E] cursor-pointer"
          >
            Track Order
          </a>
          {isAdmin && (
            <a
              href="#/admin"
              onClick={(e) => {
                e.preventDefault();
                handleLink('admin');
              }}
              className="text-left py-2 text-sm font-medium text-[#0A0A0A] cursor-pointer"
            >
              Admin Panel
            </a>
          )}
        </nav>
      )}
    </header>
  );
}
