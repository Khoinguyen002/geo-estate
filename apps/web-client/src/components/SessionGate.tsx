'use client';

import React, { useState, useEffect } from 'react';
import { Lock, KeyRound, AlertCircle, ArrowRight, Eye, EyeOff, ShieldCheck } from 'lucide-react';

const STORAGE_KEY = 'TTTN_SESSION_AUTH';
const REQUIRED_PASS = 'TTTN_2026';

export default function SessionGate({ children }: { children: React.ReactNode }) {
  const [isUnlocked, setIsUnlocked] = useState<boolean | null>(null);
  const [inputPass, setInputPass] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [isShaking, setIsShaking] = useState(false);

  useEffect(() => {
    try {
      const auth = sessionStorage.getItem(STORAGE_KEY);
      if (auth === REQUIRED_PASS) {
        setIsUnlocked(true);
      } else {
        setIsUnlocked(false);
      }
    } catch {
      setIsUnlocked(false);
    }
  }, []);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = inputPass.trim();
    if (clean === REQUIRED_PASS || clean.toUpperCase() === REQUIRED_PASS) {
      try {
        sessionStorage.setItem(STORAGE_KEY, REQUIRED_PASS);
      } catch (err) {
        console.error('Session storage error:', err);
      }
      setErrorMsg('');
      setIsUnlocked(true);
      // Cleanly refresh page to mount server components and navbar in strict top-to-bottom order
      window.location.reload();
    } else {
      setErrorMsg('Mật khẩu không chính xác. Vui lòng thử lại!');
      setIsShaking(true);
      setTimeout(() => setIsShaking(false), 400);
    }
  };

  // While checking sessionStorage on first client render
  if (isUnlocked === null) {
    return (
      <div className="min-h-screen bg-[#F5F5F7] flex items-center justify-center">
        <div className="w-10 h-10 rounded-full border-3 border-[#007AFF] border-t-transparent animate-spin" />
      </div>
    );
  }

  if (isUnlocked) {
    return <>{children}</>;
  }

  return (
    <div className="min-h-screen relative overflow-hidden bg-[#F5F5F7] text-slate-900 flex items-center justify-center p-4 sm:p-6">
      {/* Subtle Apple Pastel Ambient Background Glows */}
      <div className="absolute top-1/4 -left-20 w-80 h-80 sm:w-96 sm:h-96 bg-blue-400/10 rounded-full blur-[100px] pointer-events-none" />
      <div className="absolute bottom-1/4 -right-20 w-80 h-80 sm:w-96 sm:h-96 bg-indigo-400/10 rounded-full blur-[100px] pointer-events-none" />

      {/* Security Gate Card */}
      <div
        className={`relative z-10 w-full max-w-md bg-white/90 backdrop-blur-2xl border border-slate-200/80 rounded-3xl p-6 sm:p-8 shadow-[0_20px_50px_rgba(0,0,0,0.06)] transition-all duration-300 ${
          isShaking ? 'animate-shake-auth border-red-400 ring-4 ring-red-400/20' : ''
        }`}
      >
        <div className="flex flex-col items-center text-center space-y-3 mb-6">
          <div className="relative">
            <div className="w-16 h-16 sm:w-18 sm:h-18 rounded-2xl bg-gradient-to-tr from-[#007AFF] to-blue-600 text-white flex items-center justify-center shadow-lg shadow-blue-500/25">
              <Lock className="w-8 h-8 sm:w-9 sm:h-9" />
            </div>
            <div className="absolute -bottom-1 -right-1 bg-emerald-500 rounded-full p-1 border-2 border-white shadow-xs">
              <ShieldCheck className="w-3.5 h-3.5 text-white" />
            </div>
          </div>

          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-blue-50 border border-blue-200/80 text-[#007AFF] text-[11px] font-bold uppercase tracking-wider">
            <span>Bảo Mật • Đồ Án TTTN 2026</span>
          </div>

          <h2 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight">
            Xác Thực Quyền Truy Cập
          </h2>
          <p className="text-xs text-slate-500 max-w-xs leading-relaxed">
            Hệ thống đang ở chế độ bảo vệ phiên làm việc. Vui lòng nhập mật khẩu để mở khóa.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <div
              className={`flex items-center bg-slate-50/80 border rounded-2xl px-3.5 py-3 transition-all ${
                errorMsg
                  ? 'border-red-500 ring-2 ring-red-500/20 bg-red-50/30'
                  : 'border-slate-200 focus-within:border-[#007AFF] focus-within:bg-white focus-within:ring-2 focus-within:ring-[#007AFF]/20'
              }`}
            >
              <KeyRound className="w-5 h-5 text-slate-400 shrink-0 mr-2.5" />
              <input
                type={showPass ? 'text' : 'password'}
                autoFocus
                value={inputPass}
                onChange={(e) => {
                  setInputPass(e.target.value);
                  if (errorMsg) setErrorMsg('');
                }}
                placeholder="Nhập mật khẩu..."
                className="bg-transparent flex-1 text-sm text-slate-900 placeholder-slate-400 focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setShowPass(!showPass)}
                className="text-slate-400 hover:text-slate-600 p-1.5 rounded-lg transition-colors cursor-pointer"
                title={showPass ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
              >
                {showPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>

            {errorMsg && (
              <div className="flex items-center gap-1.5 text-xs text-red-600 mt-2 px-1 font-medium">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{errorMsg}</span>
              </div>
            )}
          </div>

          <button
            type="submit"
            className="w-full py-3.5 px-4 bg-[#007AFF] hover:bg-[#0071E3] active:bg-[#0055D4] active:scale-[0.98] text-white font-bold rounded-2xl text-sm transition-all shadow-md shadow-blue-500/20 flex items-center justify-center gap-2 cursor-pointer"
          >
            <span>Mở Khóa Hệ Thống</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </form>

        <div className="mt-6 pt-4 border-t border-slate-100 text-center text-[11px] text-slate-400">
          Geo-Estate Security Gateway • Đồ án TTTN 2026
        </div>
      </div>
    </div>
  );
}
