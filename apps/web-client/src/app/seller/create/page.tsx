'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, Sparkles, ShieldCheck, UserCheck, CheckCircle2 } from 'lucide-react';

export default function SellerRedirectPage() {
  const [countdown, setCountdown] = useState(3);
  const adminUrl = process.env.NEXT_PUBLIC_ADMIN_URL || 'http://localhost:3001';

  useEffect(() => {
    const timer = setInterval(() => {
      setCountdown((prev) => {
        if (prev <= 1) {
          clearInterval(timer);
          window.location.href = adminUrl;
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(timer);
  }, [adminUrl]);

  return (
    <div className="min-h-[80vh] flex items-center justify-center px-4 py-12">
      <div className="max-w-xl w-full bg-white rounded-3xl border border-slate-200 shadow-xl p-8 sm:p-10 text-center relative overflow-hidden">
        {/* Glow backdrop */}
        <div className="absolute -top-24 -right-24 w-48 h-48 bg-[#007AFF]/20 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute -bottom-24 -left-24 w-48 h-48 bg-purple-400/20 rounded-full blur-3xl pointer-events-none" />

        <div className="w-16 h-16 bg-blue-50 text-[#007AFF] rounded-2xl flex items-center justify-center mx-auto mb-6 shadow-inner">
          <Sparkles className="w-8 h-8 animate-pulse" />
        </div>

        <h1 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight mb-3">
          Không Gian Đăng Tin Đã Chuyển Sang Cổng Quản Trị & Môi Giới
        </h1>
        <p className="text-sm sm:text-base text-slate-600 mb-8 leading-relaxed">
          Tính năng đăng tin bằng AI (Multimodal AI Studio) và quản trị tin đăng hiện được tập trung tại portal độc lập trên cổng <span className="font-mono font-bold text-slate-800 bg-slate-100 px-2 py-0.5 rounded">port 3001</span> với phân quyền chuyên nghiệp giữa <strong className="text-purple-700">Admin</strong> và <strong className="text-[#007AFF]">Seller</strong>.
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-8 text-left">
          <div className="p-4 rounded-2xl bg-purple-50/70 border border-purple-200/80">
            <div className="flex items-center gap-2 text-xs font-black uppercase tracking-wider text-purple-700 mb-1">
              <ShieldCheck className="w-4 h-4 text-purple-600" />
              Tài Khoản Admin
            </div>
            <p className="text-xs text-purple-900 leading-snug">
              Kiểm duyệt tin đăng (Approve/Reject), thẩm định giá AI, theo dõi toàn bộ sàn.
            </p>
          </div>

          <div className="p-4 rounded-2xl bg-blue-50/70 border border-blue-200/80">
            <div className="flex items-center gap-2 text-xs font-black uppercase tracking-wider text-[#007AFF] mb-1">
              <UserCheck className="w-4 h-4 text-[#007AFF]" />
              Tài Khoản Môi Giới (Seller)
            </div>
            <p className="text-xs text-blue-950 leading-snug">
              Tạo tin qua Multimodal AI Studio, xem danh sách tin riêng, nhận phản hồi duyệt.
            </p>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
          <a
            href={adminUrl}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3.5 bg-[#007AFF] hover:bg-[#0071E3] text-white font-bold rounded-xl shadow-md shadow-[#007AFF]/20 transition-all hover:scale-[1.02] active:scale-[0.98]"
          >
            <span>Mở Cổng Quản Trị & Môi Giới</span>
            <ArrowRight className="w-4 h-4" />
          </a>

          <Link
            href="/"
            className="w-full sm:w-auto inline-flex items-center justify-center px-5 py-3.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold rounded-xl transition-colors text-sm"
          >
            Về Trang Chủ
          </Link>
        </div>

        <p className="text-xs text-slate-400 mt-6 flex items-center justify-center gap-1.5">
          <CheckCircle2 className="w-3.5 h-3.5 text-[#34C759]" />
          Tự động chuyển hướng sau {countdown} giây...
        </p>
      </div>
    </div>
  );
}
