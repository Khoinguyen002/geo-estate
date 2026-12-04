'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Home, MapPin, PlusCircle, Compass, Menu, X, Bookmark } from 'lucide-react';
import { useBodyScrollLock } from '@/hooks/useBodyScrollLock';
import { useSavedListings } from '@/hooks/useSavedListings';

export default function Navbar() {
  const pathname = usePathname();
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const { savedCount, isLoaded } = useSavedListings();

  const isActive = (href: string) => {
    if (href === '/') {
      return pathname === '/';
    }
    return pathname?.startsWith(href);
  };

  // Close mobile drawer on route change
  useEffect(() => {
    setIsMobileMenuOpen(false);
  }, [pathname]);

  // Lock body scroll safely with stack-aware hook
  useBodyScrollLock(isMobileMenuOpen);

  // Close drawer on ESC key
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isMobileMenuOpen) {
        setIsMobileMenuOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isMobileMenuOpen]);

  return (
    <>
      <header className="fixed top-0 left-0 right-0 z-50 bg-white/90 backdrop-blur-md border-b border-slate-200/80 shadow-2xs">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <Link href="/" className="flex items-center gap-2 font-black text-xl text-slate-900 tracking-tight">
            <Compass className="w-7 h-7 text-primary shrink-0" />
            <span className="truncate">GEO-ESTATE</span>
            <span className="text-[10px] uppercase tracking-widest bg-primary/10 text-primary border border-primary/20 px-2.5 py-0.5 rounded-full font-bold ml-1 shrink-0">
              TP.HCM
            </span>
          </Link>

          {/* Desktop Nav Links (Hidden on < 768px) - Apple HIG Segmented/Capsule Style */}
          <nav className="hidden md:flex items-center gap-2 sm:gap-3 text-sm font-medium">
            <Link
              href="/"
              className={`flex items-center gap-1.5 px-4 py-2 rounded-full transition-all text-sm ${
                isActive('/')
                  ? 'bg-primary/10 text-primary font-semibold shadow-2xs'
                  : 'text-slate-600 hover:text-primary hover:bg-slate-100/80 font-medium'
              }`}
            >
              <Home className={`w-4 h-4 ${isActive('/') ? 'text-primary' : 'text-slate-400'}`} />
              <span>Khám phá</span>
            </Link>

            <Link
              href="/map"
              className={`flex items-center gap-1.5 px-4 py-2 rounded-full transition-all text-sm ${
                isActive('/map')
                  ? 'bg-primary/10 text-primary font-semibold shadow-2xs'
                  : 'text-slate-600 hover:text-primary hover:bg-slate-100/80 font-medium'
              }`}
            >
              <MapPin className={`w-4 h-4 ${isActive('/map') ? 'text-primary' : 'text-slate-400'}`} />
              <span>Bản đồ nhà đất</span>
            </Link>

            <Link
              href="/saved"
              className={`flex items-center gap-1.5 px-4 py-2 rounded-full transition-all text-sm relative ${
                isActive('/saved')
                  ? 'bg-primary/10 text-primary font-semibold shadow-2xs'
                  : 'text-slate-600 hover:text-primary hover:bg-slate-100/80 font-medium'
              }`}
            >
              <Bookmark className={`w-4 h-4 ${isActive('/saved') ? 'text-primary fill-primary/20' : 'text-slate-400'}`} />
              <span>Tin đã lưu</span>
              {isLoaded && savedCount > 0 && (
                <span className="inline-flex items-center justify-center bg-[#007AFF] text-white text-[10px] font-extrabold min-w-[18px] h-[18px] px-1 rounded-full shadow-2xs animate-in zoom-in duration-200">
                  {savedCount}
                </span>
              )}
            </Link>

            <a
              href={process.env.NEXT_PUBLIC_ADMIN_URL || 'http://localhost:3001'}
              className="flex items-center gap-2 px-5 py-2 rounded-full transition-all bg-primary hover:bg-primary-hover active:bg-primary-active active:scale-[0.98] text-white font-semibold shadow-xs text-xs sm:text-sm"
            >
              <PlusCircle className="w-4 h-4 text-white/80" />
              <span>Cổng Đăng Tin & Admin</span>
            </a>
          </nav>

          {/* Mobile Hamburger Button (< 768px) */}
          <button
            type="button"
            onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
            aria-label="Mở menu điều hướng"
            aria-expanded={isMobileMenuOpen}
            aria-controls="mobile-navigation-drawer"
            className="md:hidden p-2 rounded-full text-slate-700 hover:text-primary hover:bg-slate-100 transition-colors focus:outline-none focus:ring-2 focus:ring-primary"
          >
            {isMobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
          </button>
        </div>
      </header>

      {/* Mobile Navigation Drawer (Rendered outside <header> to avoid CSS containing block trap from backdrop-blur) */}
      <div
        id="mobile-navigation-drawer"
        role="dialog"
        aria-modal="true"
        aria-label="Menu điều hướng di động"
        className={`fixed inset-0 z-50 md:hidden overflow-hidden transition-all duration-300 ${
          isMobileMenuOpen ? 'visible pointer-events-auto' : 'invisible pointer-events-none'
        }`}
        aria-hidden={!isMobileMenuOpen}
      >
        {/* Backdrop */}
        <div
          className={`fixed inset-0 bg-slate-900/50 backdrop-blur-xs transition-opacity duration-300 touch-none overscroll-none ${
            isMobileMenuOpen ? 'opacity-100' : 'opacity-0'
          }`}
          onTouchMove={(e) => e.preventDefault()}
          onClick={() => setIsMobileMenuOpen(false)}
        />

        {/* Slide-out Drawer Panel */}
        <div
          onClick={(e) => e.stopPropagation()}
          className={`fixed top-0 right-0 bottom-0 w-full max-w-xs bg-white shadow-2xl flex flex-col z-10 transition-transform duration-300 ease-in-out overscroll-contain ${
            isMobileMenuOpen ? 'translate-x-0' : 'translate-x-full'
          }`}
        >
          {/* Drawer Header */}
          <div className="h-16 px-4 border-b border-slate-200 flex items-center justify-between">
            <Link
              href="/"
              onClick={() => setIsMobileMenuOpen(false)}
              className="flex items-center gap-2 font-black text-lg text-slate-900 tracking-tight"
            >
              <Compass className="w-6 h-6 text-primary shrink-0" />
              <span>GEO-ESTATE</span>
            </Link>
            <button
              type="button"
              onClick={() => setIsMobileMenuOpen(false)}
              aria-label="Đóng menu điều hướng"
              className="p-2 rounded-full text-slate-500 hover:text-slate-800 hover:bg-slate-100 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Drawer Navigation Links */}
          <div className="flex-1 p-4 space-y-2 overflow-y-auto">
            <Link
              href="/"
              onClick={() => setIsMobileMenuOpen(false)}
              className={`flex items-center gap-3 px-4 py-3 rounded-full font-semibold transition-all text-sm ${
                isActive('/')
                  ? 'bg-primary/10 text-primary shadow-2xs font-bold'
                  : 'text-slate-700 hover:bg-slate-100 hover:text-primary'
              }`}
            >
              <Home className={`w-5 h-5 ${isActive('/') ? 'text-primary' : 'text-slate-400'}`} />
              <span>Khám phá</span>
            </Link>

            <Link
              href="/map"
              onClick={() => setIsMobileMenuOpen(false)}
              className={`flex items-center gap-3 px-4 py-3 rounded-full font-semibold transition-all text-sm ${
                isActive('/map')
                  ? 'bg-primary/10 text-primary shadow-2xs font-bold'
                  : 'text-slate-700 hover:bg-slate-100 hover:text-primary'
              }`}
            >
              <MapPin className={`w-5 h-5 ${isActive('/map') ? 'text-primary' : 'text-slate-400'}`} />
              <span>Bản đồ nhà đất</span>
            </Link>

            <Link
              href="/saved"
              onClick={() => setIsMobileMenuOpen(false)}
              className={`flex items-center justify-between px-4 py-3 rounded-full font-semibold transition-all text-sm ${
                isActive('/saved')
                  ? 'bg-primary/10 text-primary shadow-2xs font-bold'
                  : 'text-slate-700 hover:bg-slate-100 hover:text-primary'
              }`}
            >
              <div className="flex items-center gap-3">
                <Bookmark className={`w-5 h-5 ${isActive('/saved') ? 'text-primary fill-primary/20' : 'text-slate-400'}`} />
                <span>Tin đã lưu</span>
              </div>
              {isLoaded && savedCount > 0 && (
                <span className="inline-flex items-center justify-center bg-[#007AFF] text-white text-xs font-extrabold min-w-[20px] h-[20px] px-1.5 rounded-full shadow-2xs">
                  {savedCount}
                </span>
              )}
            </Link>
          </div>

          {/* Drawer Footer CTA */}
          <div className="p-4 border-t border-slate-200 bg-slate-50">
            <a
              href={process.env.NEXT_PUBLIC_ADMIN_URL || 'http://localhost:3001'}
              className="w-full flex items-center justify-center gap-2 px-5 py-3 rounded-full bg-primary hover:bg-primary-hover active:bg-primary-active text-white font-semibold shadow-sm transition-all text-sm active:scale-[0.98]"
            >
              <PlusCircle className="w-4 h-4 text-white/80" />
              <span>Cổng Đăng Tin & Admin</span>
            </a>
          </div>
        </div>
      </div>
    </>
  );
}
