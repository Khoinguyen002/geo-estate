import './globals.css';
import Navbar from '../components/Navbar';
import AiConsultantDrawer from '../components/AiConsultantDrawer';
import SessionGate from '../components/SessionGate';

export const metadata = {
  title: 'Geo-Estate | Nền tảng Bất Động Sản & Bản Đồ Thông Minh TP.HCM',
  description: 'Hệ thống tìm kiếm, định vị và tư vấn bất động sản thông minh TP.HCM',
};

export const viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 5,
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="vi">
      <body className="min-h-screen flex flex-col font-sans bg-[var(--color-canvas,#F5F5F7)] text-slate-800 overflow-x-clip w-full min-w-0">
        <SessionGate>
          <div className="min-h-screen flex flex-col w-full min-w-0">
            {/* Navigation Bar with Active Route Highlighting */}
            <Navbar />

            {/* Main Content */}
            <main className="flex-1 pt-16">
              {children}
            </main>

            {/* Global AI Consultant Drawer */}
            <AiConsultantDrawer />

            {/* Footer */}
            <footer className="border-t border-slate-200 bg-white py-8 text-center text-xs text-slate-500">
              <div className="max-w-7xl mx-auto px-4 flex flex-col md:flex-row items-center justify-between gap-4">
                <p>© 2026 Geo-Estate. Đồ án Hệ Thống Quản Lý & Khai Thác Bất Động Sản.</p>
                <div className="flex gap-2 items-center text-slate-400">
                  <span>Nền tảng tìm kiếm và định vị bất động sản thông minh TP.HCM</span>
                </div>
              </div>
            </footer>
          </div>
        </SessionGate>
      </body>
    </html>
  );
}
