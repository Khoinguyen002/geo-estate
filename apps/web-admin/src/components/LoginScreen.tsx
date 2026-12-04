'use client';

import React, { useState } from 'react';
import { ShieldCheck, UserCheck, Lock, Mail, ArrowRight, Sparkles, Building2 } from 'lucide-react';
import Button from './Button';
import { API_URL } from '../config';

interface LoginScreenProps {
  onLoginSuccess: (user: any, token: string) => void;
}

export default function LoginScreen({ onLoginSuccess }: LoginScreenProps) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [selectedRole, setSelectedRole] = useState<'ADMIN' | 'SELLER' | null>(null);
  const [errorMsg, setErrorMsg] = useState('');

  const handleLogin = async (loginEmail: string, loginPass: string, role?: 'ADMIN' | 'SELLER') => {
    setLoading(true);
    if (role) setSelectedRole(role);
    setErrorMsg('');
    try {
      const res = await fetch(`${API_URL}/api/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: loginEmail, password: loginPass }),
      });
      const data = await res.json();
      if (res.ok && data.token && data.user) {
        localStorage.setItem('geo_portal_token', data.token);
        localStorage.setItem('geo_portal_user', JSON.stringify(data.user));
        onLoginSuccess(data.user, data.token);
      } else {
        setErrorMsg(data.error || 'Đăng nhập không thành công.');
      }
    } catch (err: any) {
      setErrorMsg('Không thể kết nối đến máy chủ server-core.');
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!email || !password) {
      setErrorMsg('Vui lòng nhập đầy đủ email và mật khẩu.');
      return;
    }
    handleLogin(email, password);
  };

  return (
    <div className="min-h-screen bg-[#F5F5F7] flex flex-col justify-center py-8 sm:py-12 px-4 sm:px-6 lg:px-8 relative overflow-hidden text-slate-900">
      {/* Ambient background glow effects */}
      <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[600px] sm:w-[800px] h-[350px] bg-[#007AFF]/8 blur-[140px] rounded-full pointer-events-none" />
      <div className="absolute bottom-0 right-1/4 w-[400px] sm:w-[600px] h-[300px] bg-[#5856D6]/8 blur-[120px] rounded-full pointer-events-none" />

      {/* Brand & Header Section */}
      <div className="sm:mx-auto sm:w-full sm:max-w-md relative z-10 text-center space-y-3 px-2">
        <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-blue-50 border border-blue-200/80 text-[#007AFF] text-xs font-bold shadow-2xs">
          <Building2 className="w-3.5 h-3.5 text-[#007AFF]" />
          <span>Geo-Estate Management Portal</span>
        </div>
        <h1 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">
          Cổng Quản Trị & Đối Tác
        </h1>
        <p className="text-slate-500 text-xs sm:text-sm max-w-sm mx-auto leading-relaxed">
          Hệ thống kiểm duyệt, phân tích và đăng tin bất động sản thông minh TP.HCM hỗ trợ AI Multimodal.
        </p>
      </div>

      <div className="mt-6 sm:mt-8 sm:mx-auto sm:w-full sm:max-w-lg relative z-10 px-1 sm:px-4">
        <div className="bg-white/95 backdrop-blur-2xl border border-slate-200/80 p-5 sm:p-8 rounded-3xl shadow-[0_20px_50px_rgba(0,0,0,0.06)] space-y-5 sm:space-y-6">
          {errorMsg && (
            <div className="p-3.5 bg-red-50 border border-red-200 text-red-600 rounded-2xl text-xs font-semibold text-center animate-shake">
              {errorMsg}
            </div>
          )}

          {/* Quick 1-Click Fast Switch Buttons */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                Đăng Nhập Nhanh 1 Chạm (RBAC)
              </span>
              <span className="text-[10px] text-[#007AFF] font-semibold flex items-center gap-1">
                <Sparkles className="w-3 h-3" />
                Demo Sẵn
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 sm:gap-3">
              {/* ADMIN Option */}
              <button
                type="button"
                onClick={() => handleLogin('admin@geoestate.com', '123456', 'ADMIN')}
                disabled={loading}
                className="group relative p-3.5 sm:p-4 bg-purple-50/50 hover:bg-purple-50 active:scale-[0.98] border border-purple-200/80 hover:border-purple-400 rounded-2xl text-left transition-all overflow-hidden shadow-2xs cursor-pointer"
              >
                <div className="flex items-center justify-between mb-2">
                  <div className="w-9 h-9 rounded-xl bg-purple-100 text-purple-600 flex items-center justify-center group-hover:scale-105 transition-transform">
                    <ShieldCheck className="w-5 h-5" />
                  </div>
                  <span className="text-[10px] font-extrabold uppercase px-2.5 py-0.5 rounded-full bg-purple-100 text-purple-700 border border-purple-200">
                    ADMIN
                  </span>
                </div>
                <div className="font-bold text-slate-900 text-sm">Nguyễn Quản Trị</div>
                <div className="text-[11px] text-slate-500 truncate mt-0.5">admin@geoestate.com</div>
                <div className="text-[10px] text-purple-600 mt-2 flex items-center justify-between font-medium pt-1.5 border-t border-purple-100">
                  <span>Duyệt tin, toàn quyền</span>
                  <ArrowRight className="w-3 h-3 text-purple-600 group-hover:translate-x-0.5 transition-transform" />
                </div>
              </button>

              {/* SELLER Option */}
              <button
                type="button"
                onClick={() => handleLogin('seller@geoestate.com', '123456', 'SELLER')}
                disabled={loading}
                className="group relative p-3.5 sm:p-4 bg-blue-50/50 hover:bg-blue-50 active:scale-[0.98] border border-blue-200/80 hover:border-blue-400 rounded-2xl text-left transition-all overflow-hidden shadow-2xs cursor-pointer"
              >
                <div className="flex items-center justify-between mb-2">
                  <div className="w-9 h-9 rounded-xl bg-blue-100 text-[#007AFF] flex items-center justify-center group-hover:scale-105 transition-transform">
                    <UserCheck className="w-5 h-5" />
                  </div>
                  <span className="text-[10px] font-extrabold uppercase px-2.5 py-0.5 rounded-full bg-blue-100 text-[#007AFF] border border-blue-200">
                    SELLER
                  </span>
                </div>
                <div className="font-bold text-slate-900 text-sm">Trần Môi Giới</div>
                <div className="text-[11px] text-slate-500 truncate mt-0.5">seller@geoestate.com</div>
                <div className="text-[10px] text-[#007AFF] mt-2 flex items-center justify-between font-medium pt-1.5 border-t border-blue-100">
                  <span>Đăng tin AI Studio</span>
                  <ArrowRight className="w-3 h-3 text-[#007AFF] group-hover:translate-x-0.5 transition-transform" />
                </div>
              </button>
            </div>
          </div>

          <div className="relative flex py-1 items-center">
            <div className="flex-grow border-t border-slate-200"></div>
            <span className="flex-shrink mx-3 text-[11px] text-slate-400 font-medium">Hoặc đăng nhập thủ công</span>
            <div className="flex-grow border-t border-slate-200"></div>
          </div>

          {/* Manual Login Form */}
          <form onSubmit={handleSubmit} className="space-y-3.5">
            <div>
              <label className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 mb-1">
                <Mail className="w-3.5 h-3.5 text-[#007AFF]" />
                <span>Email tài khoản</span>
              </label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="admin@geoestate.com..."
                className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs sm:text-sm text-slate-900 placeholder-slate-400 focus:bg-white focus:outline-none focus:border-[#007AFF] focus:ring-2 focus:ring-[#007AFF]/20 transition-all"
              />
            </div>

            <div>
              <label className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 mb-1">
                <Lock className="w-3.5 h-3.5 text-[#007AFF]" />
                <span>Mật khẩu</span>
              </label>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Mật khẩu (mặc định: 123456)"
                className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs sm:text-sm text-slate-900 placeholder-slate-400 focus:bg-white focus:outline-none focus:border-[#007AFF] focus:ring-2 focus:ring-[#007AFF]/20 transition-all"
              />
            </div>

            <Button
              variant="primary"
              size="lg"
              type="submit"
              loading={loading}
              loadingText="Đang xác thực..."
              icon={<ArrowRight className="w-4 h-4" />}
              iconPosition="right"
              className="w-full mt-1"
            >
              Đăng Nhập Hệ Thống
            </Button>
          </form>

          <div className="pt-2 text-center text-[11px] text-slate-400 border-t border-slate-100">
            Cổng quản trị phân quyền RBAC • Geo-Estate TP.HCM
          </div>
        </div>
      </div>
    </div>
  );
}
