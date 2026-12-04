import React, { useState, useEffect } from 'react';
import {
  Check, X, Eye, AlertCircle, AlertTriangle, RefreshCw, Layers, CheckCircle2, XCircle,
  Clock, ExternalLink, MapPin, BedDouble, Bath, Maximize2, Compass,
  ShieldCheck, Phone, Mail, User, FileText, Sparkles, PlusCircle,
  ArrowRight, Building2, LogOut, UserCheck, Shield, ChevronLeft, ChevronRight,
  Pencil, Trash2, EyeOff, Save, Upload, Star, Image as ImageIcon, Menu, Activity
} from 'lucide-react';
import { formatPropertyType, formatLegalStatus, formatDirection, formatRoomTag, formatListingStatus } from './lib/formatters';
import LoginScreen from './components/LoginScreen';
import AiListingStudio from './components/AiListingStudio';
import { AiBenchmarkDashboard } from './components/AiBenchmarkDashboard';
import LocationPickerComponent from './components/LocationPickerComponent';
import ListingDetailMapComponent from './components/ListingDetailMapComponent';
import Button from './components/Button';
import { API_URL, AI_API_URL, resolveImageUrl } from './config';

export default function AdminDashboardPage() {
  // Authentication & RBAC state
  const [currentUser, setCurrentUser] = useState<any | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [authChecked, setAuthChecked] = useState(false);

  // Main portal view: LISTINGS vs CREATE (AI Studio) vs AI_OBSERVABILITY (Benchmark)
  const [mainTab, setMainTab] = useState<'LISTINGS' | 'CREATE' | 'AI_OBSERVABILITY'>('LISTINGS');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Listings state
  const [activeTab, setActiveTab] = useState<'PENDING' | 'PUBLISHED' | 'REJECTED' | 'HIDDEN' | 'ALL'>('PENDING');
  const [listings, setListings] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [actionLoading, setActionLoading] = useState<string | null>(null);

  // Pagination state
  const [page, setPage] = useState<number>(1);
  const [pageSize] = useState<number>(10);
  const [totalPages, setTotalPages] = useState<number>(1);
  const [totalItems, setTotalItems] = useState<number>(0);

  // Appraisal Preview modal state
  const [previewItem, setPreviewItem] = useState<any | null>(null);

  // Reject modal state
  const [rejectingItem, setRejectingItem] = useState<any | null>(null);
  const [rejectReason, setRejectReason] = useState('');

  // Edit modal state
  const [editingItem, setEditingItem] = useState<any | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editPrice, setEditPrice] = useState<number | ''>('');
  const [editArea, setEditArea] = useState<number | ''>('');
  const [editBedrooms, setEditBedrooms] = useState<number | ''>('');
  const [editBathrooms, setEditBathrooms] = useState<number | ''>('');
  const [editPropertyType, setEditPropertyType] = useState('APARTMENT');
  const [editLegalStatus, setEditLegalStatus] = useState('SO_HONG');
  const [editDirection, setEditDirection] = useState('DONG_NAM');
  const [editAddress, setEditAddress] = useState('');
  const [editLatitude, setEditLatitude] = useState<number>(10.7769);
  const [editLongitude, setEditLongitude] = useState<number>(106.7009);
  const [editDescription, setEditDescription] = useState('');
  const [editImages, setEditImages] = useState<any[]>([]);
  const [isUploadingEditPhoto, setIsUploadingEditPhoto] = useState(false);
  const [isEditSubmitting, setIsEditSubmitting] = useState(false);

  const handleLogout = () => {
    localStorage.removeItem('geo_portal_token');
    localStorage.removeItem('geo_portal_user');
    setCurrentUser(null);
    setToken(null);
  };

  // 1. Initial auth restoration & validation
  useEffect(() => {
    const savedToken = localStorage.getItem('geo_portal_token');
    const savedUser = localStorage.getItem('geo_portal_user');

    if (savedToken && savedUser) {
      try {
        const parsed = JSON.parse(savedUser);
        setCurrentUser(parsed);
        setToken(savedToken);
        setActiveTab(parsed.role === 'ADMIN' ? 'PENDING' : 'ALL');

        // Actively verify token validity against /api/auth/me
        fetch(`${API_URL}/api/auth/me`, {
          headers: { Authorization: `Bearer ${savedToken}` },
        })
          .then((res) => {
            if (res.status === 401) {
              console.warn('[Auth Restoration] Stored token expired or invalid, logging out.');
              handleLogout();
            } else if (res.ok) {
              return res.json();
            }
          })
          .then((data) => {
            if (data?.user) {
              setCurrentUser(data.user);
              localStorage.setItem('geo_portal_user', JSON.stringify(data.user));
            }
          })
          .catch(() => {});
      } catch (e) {
        handleLogout();
      }
    }
    setAuthChecked(true);
  }, []);

  // 2. Fetch listings when activeTab, currentUser or token changes
  useEffect(() => {
    if (currentUser && token && mainTab === 'LISTINGS') {
      loadListings(1);
    }
  }, [activeTab, currentUser, token, mainTab]);

  const loadListings = async (targetPage?: number) => {
    if (!token || !currentUser) return;
    const queryPage = typeof targetPage === 'number' ? targetPage : page;
    setLoading(true);
    try {
      let url = `${API_URL}/api/listings?limit=${pageSize}&page=${queryPage}`;

      if (currentUser.role === 'SELLER') {
        url += `&sellerId=${currentUser.id}`;
        if (activeTab !== 'ALL') {
          url += `&status=${activeTab}`;
        } else {
          url += `&status=ALL`;
        }
      } else {
        if (activeTab !== 'ALL') {
          url += `&status=${activeTab}`;
        } else {
          url += `&status=ALL`;
        }
      }

      const res = await fetch(url, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
        cache: 'no-store',
      });

      if (res.status === 401) {
        console.warn('[loadListings] 401 Unauthorized - Token expired or invalid');
        handleLogout();
        alert('Phiên đăng nhập của bạn đã hết hạn. Vui lòng đăng nhập lại!');
        return;
      }

      if (res.status === 403) {
        const errJson = await res.json().catch(() => ({}));
        console.warn('[loadListings] 403 Forbidden:', errJson);
        alert(errJson.error || 'Bạn không có quyền xem danh sách tin đăng ở trạng thái này.');
        setListings([]);
        setTotalItems(0);
        return;
      }

      const data = await res.json();
      if (data && data.data) {
        setListings(data.data);
        if (data.pagination) {
          setTotalItems(data.pagination.total);
          setTotalPages(data.pagination.totalPages || 1);
          setPage(data.pagination.page || queryPage);
        }
      } else {
        setListings([]);
        setTotalItems(0);
        setTotalPages(1);
      }
    } catch (err) {
      console.error(err);
      setListings([]);
      setTotalItems(0);
      setTotalPages(1);
    } finally {
      setLoading(false);
    }
  };

  const handlePageChange = (newPage: number) => {
    if (newPage >= 1 && newPage <= totalPages && newPage !== page) {
      loadListings(newPage);
    }
  };

  const getPageNumbers = () => {
    const pages: (number | string)[] = [];
    if (totalPages <= 7) {
      for (let i = 1; i <= totalPages; i++) pages.push(i);
    } else {
      pages.push(1);
      if (page > 3) pages.push('...');
      const start = Math.max(2, page - 1);
      const end = Math.min(totalPages - 1, page + 1);
      for (let i = start; i <= end; i++) {
        pages.push(i);
      }
      if (page < totalPages - 2) pages.push('...');
      pages.push(totalPages);
    }
    return pages;
  };

  // ADMIN Action: Approve Listing
  const handleApprove = async (id: string) => {
    if (currentUser?.role !== 'ADMIN') {
      alert('Chỉ Quản trị viên (ADMIN) mới có quyền phê duyệt tin đăng.');
      return;
    }

    if (!confirm('Bạn có chắc chắn muốn PHÊ DUYỆT tin đăng này để xuất bản ra công chúng?')) return;
    setActionLoading(id);
    try {
      const res = await fetch(`${API_URL}/api/listings/${id}/status`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ status: 'PUBLISHED' }),
      });
      if (res.ok) {
        alert('Phê duyệt tin thành công! Tin đã hiển thị công khai trên Web Client.');
        loadListings(page);
        if (previewItem?.id === id) setPreviewItem(null);
      } else {
        const d = await res.json();
        alert(d.error || 'Có lỗi xảy ra khi phê duyệt.');
      }
    } catch (err) {
      console.error(err);
    } finally {
      setActionLoading(null);
    }
  };

  // ADMIN Action: Reject Listing
  const handleRejectSubmit = async () => {
    if (!rejectingItem) return;
    if (currentUser?.role !== 'ADMIN') {
      alert('Chỉ Quản trị viên (ADMIN) mới có quyền từ chối tin đăng.');
      return;
    }

    setActionLoading(rejectingItem.id);
    try {
      const res = await fetch(`${API_URL}/api/listings/${rejectingItem.id}/status`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          status: 'REJECTED',
          rejectionReason: rejectReason || 'Tin đăng không đáp ứng tiêu chuẩn kiểm duyệt của sàn.',
        }),
      });
      if (res.ok) {
        alert('Đã từ chối duyệt tin đăng và gửi lý do đến người bán.');
        setRejectingItem(null);
        setRejectReason('');
        loadListings(page);
        if (previewItem?.id === rejectingItem.id) setPreviewItem(null);
      } else {
        const d = await res.json();
        alert(d.error || 'Có lỗi xảy ra khi từ chối tin.');
      }
    } catch (err) {
      console.error(err);
    } finally {
      setActionLoading(null);
    }
  };

  // Action: Unpublish / Hide Listing (Admin or Seller owner)
  const handleUnpublish = async (id: string) => {
    if (!confirm('Bạn có chắc chắn muốn TẠM ẨN tin đăng này khỏi sàn công khai?')) return;
    setActionLoading(id);
    try {
      const res = await fetch(`${API_URL}/api/listings/${id}/status`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ status: 'HIDDEN' }),
      });
      if (res.ok) {
        alert('Đã ẩn tin đăng khỏi Web Client thành công.');
        loadListings(page);
        if (previewItem?.id === id) setPreviewItem(null);
      } else {
        const d = await res.json();
        alert(d.error || 'Có lỗi xảy ra khi ẩn tin.');
      }
    } catch (err) {
      console.error(err);
    } finally {
      setActionLoading(null);
    }
  };

  // Action: Republish / Resubmit Listing
  const handleRepublish = async (id: string) => {
    const nextStatus = isAdmin ? 'PUBLISHED' : 'PENDING';
    const msg = isAdmin
      ? 'Bạn có muốn XUẤT BẢN LẠI tin này lên Web Client không?'
      : 'Bạn có muốn GỬI DUYỆT LẠI tin đăng này tới Quản trị viên không?';

    if (!confirm(msg)) return;
    setActionLoading(id);
    try {
      const res = await fetch(`${API_URL}/api/listings/${id}/status`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ status: nextStatus }),
      });
      if (res.ok) {
        alert(isAdmin ? 'Đã xuất bản lại tin đăng lên sàn!' : 'Đã gửi yêu cầu duyệt lại tới Admin!');
        loadListings(page);
        if (previewItem?.id === id) setPreviewItem(null);
      } else {
        const d = await res.json();
        alert(d.error || 'Có lỗi xảy ra khi cập nhật trạng thái.');
      }
    } catch (err) {
      console.error(err);
    } finally {
      setActionLoading(null);
    }
  };

  // Action: Delete Listing
  const handleDelete = async (id: string, itemTitle?: string) => {
    if (!confirm(`Bạn có chắc chắn muốn XÓA VĨNH VIỄN tin đăng "${itemTitle || 'này'}" không?\nHành động này không thể hoàn tác!`)) return;
    setActionLoading(id);
    try {
      const res = await fetch(`${API_URL}/api/listings/${id}`, {
        method: 'DELETE',
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });
      if (res.ok) {
        alert('Đã xóa tin đăng thành công.');
        loadListings(page);
        if (previewItem?.id === id) setPreviewItem(null);
      } else {
        const d = await res.json();
        alert(d.error || 'Có lỗi xảy ra khi xóa tin.');
      }
    } catch (err) {
      console.error(err);
    } finally {
      setActionLoading(null);
    }
  };

  // Open Edit Modal
  const handleOpenEdit = (item: any) => {
    setEditingItem(item);
    setEditTitle(item.title || '');
    setEditPrice(item.price ? Number(item.price) : '');
    setEditArea(item.area ? Number(item.area) : '');
    setEditBedrooms(item.bedrooms ? Number(item.bedrooms) : '');
    setEditBathrooms(item.bathrooms ? Number(item.bathrooms) : '');
    setEditPropertyType(item.propertyType || 'APARTMENT');
    setEditLegalStatus(item.legalStatus || 'SO_HONG');
    setEditDirection(item.direction || 'DONG_NAM');
    setEditAddress(item.address || '');
    setEditLatitude(item.latitude ? Number(item.latitude) : 10.7769);
    setEditLongitude(item.longitude ? Number(item.longitude) : 106.7009);
    setEditDescription(item.description || '');

    const formattedImgs = (item.images || []).map((img: any) => ({
      url: img.url,
      roomTag: img.roomTag || 'OTHER',
      blurScore: img.blurScore || null,
      isBlurry: Boolean(img.isBlurry),
      isThumbnail: Boolean(img.isThumbnail),
      is_real_estate: img.roomTag !== 'SPAM_OR_AD',
      rejection_risk: img.roomTag === 'SPAM_OR_AD' ? 'HIGH' : (img.isBlurry ? 'MEDIUM' : 'LOW'),
      rejection_reason: img.roomTag === 'SPAM_OR_AD' ? 'Ảnh bị gắn nhãn không hợp lệ' : (img.isBlurry ? 'Ảnh có độ nét thấp' : null),
    }));

    setEditImages(formattedImgs);
  };

  // Set single thumbnail in Edit Modal
  const handleSetEditThumbnail = (targetIdx: number) => {
    setEditImages((prev) =>
      prev.map((img, idx) => ({
        ...img,
        isThumbnail: idx === targetIdx,
      }))
    );
  };

  // Remove photo in Edit Modal
  const handleRemoveEditPhoto = (targetIdx: number) => {
    setEditImages((prev) => {
      const removedImg = prev[targetIdx];
      const filtered = prev.filter((_, idx) => idx !== targetIdx);
      if (removedImg?.isThumbnail && filtered.length > 0) {
        const validIdx = filtered.findIndex((img) => img.rejection_risk !== 'HIGH' && img.roomTag !== 'SPAM_OR_AD');
        if (validIdx !== -1) {
          filtered[validIdx].isThumbnail = true;
        } else if (filtered[0]) {
          filtered[0].isThumbnail = true;
        }
      }
      return filtered;
    });
  };

  // Change room tag in Edit Modal
  const handleEditRoomTagChange = (targetIdx: number, newTag: string) => {
    setEditImages((prev) =>
      prev.map((img, idx) => {
        if (idx !== targetIdx) return img;
        const isSpam = newTag === 'SPAM_OR_AD';
        return {
          ...img,
          roomTag: newTag,
          is_real_estate: !isSpam,
          rejection_risk: isSpam ? 'HIGH' : (img.isBlurry ? 'MEDIUM' : 'LOW'),
          rejection_reason: isSpam ? 'Ảnh bị gắn nhãn không hợp lệ' : (img.isBlurry ? 'Ảnh có độ nét thấp' : null),
          isThumbnail: isSpam ? false : img.isThumbnail,
        };
      })
    );
  };

  // Add new photos in Edit Modal
  const handleAddEditPhoto = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!e.target.files || e.target.files.length === 0) return;
    const incomingFiles = Array.from(e.target.files);
    e.target.value = '';
    setIsUploadingEditPhoto(true);

    try {
      for (const file of incomingFiles) {
        const formData = new FormData();
        formData.append('file', file);
        const upRes = await fetch(`${API_URL}/api/upload`, {
          method: 'POST',
          headers: { Authorization: `Bearer ${token}` },
          body: formData,
        });
        const upData = await upRes.json();
        if (upData && upData.url) {
          let roomTag = 'OTHER';
          let blurScore = 100;
          let isBlurry = false;
          let is_real_estate = true;
          let rejection_risk = 'LOW';
          let rejection_reason: string | null = null;

          try {
            const cvForm = new FormData();
            cvForm.append('files', file);
            const cvRes = await fetch(`${AI_API_URL}/api/v1/cv/inspect`, {
              method: 'POST',
              body: cvForm,
            });
            const cvData = await cvRes.json();
            if (cvData && cvData.images && cvData.images.length > 0) {
              const info = cvData.images[0];
              roomTag = info.room_tag || 'OTHER';
              blurScore = info.blur_score || 100;
              isBlurry = Boolean(info.is_blurry);
              is_real_estate = info.is_real_estate ?? (roomTag !== 'SPAM_OR_AD');
              rejection_risk = info.rejection_risk || (roomTag === 'SPAM_OR_AD' ? 'HIGH' : 'LOW');
              rejection_reason = info.rejection_reason || null;
            }
          } catch (cvErr) {
            console.error('CV inspect error on add photo:', cvErr);
          }

          const isViolation = rejection_risk === 'HIGH' || !is_real_estate || roomTag === 'SPAM_OR_AD';

          setEditImages((prev) => {
            const hasThumb = prev.some((p) => p.isThumbnail);
            const shouldBeThumb = !hasThumb && !isViolation;
            return [
              ...prev,
              {
                url: upData.url,
                roomTag,
                blurScore,
                isBlurry,
                is_real_estate,
                rejection_risk,
                rejection_reason,
                isThumbnail: shouldBeThumb,
              },
            ];
          });
        }
      }
    } catch (uploadErr) {
      console.error('Error uploading photo in edit modal:', uploadErr);
      alert('Có lỗi xảy ra khi tải ảnh lên.');
    } finally {
      setIsUploadingEditPhoto(false);
    }
  };

  // SAVE EDIT SUBMIT
  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingItem) return;
    if (!editTitle || !editPrice || !editArea || !editAddress) {
      alert('Vui lòng điền đầy đủ tiêu đề, giá, diện tích và địa chỉ.');
      return;
    }

    const hasViolations = editImages.some(
      (p) => p.rejection_risk === 'HIGH' || p.is_real_estate === false || p.roomTag === 'SPAM_OR_AD'
    );
    if (hasViolations) {
      const confirmSave = window.confirm(
        '⚠️ CẢNH BÁO KIỂM DUYỆT:\n\nBộ sưu tập ảnh của bạn đang chứa hình ảnh bị AI đánh giá là KHÔNG HỢP LỆ (ảnh rác, banner quảng cáo hoặc vi phạm tiêu chuẩn BĐS).\n\nTin đăng có nguy cơ rất cao bị Quản trị viên TỪ CHỐI khi thẩm định.\n\nBạn có chắc chắn muốn lưu các hình ảnh này không?'
      );
      if (!confirmSave) return;
    }

    setIsEditSubmitting(true);
    try {
      const payload = {
        title: editTitle,
        description: editDescription || editTitle,
        price: Number(editPrice),
        area: Number(editArea),
        bedrooms: editBedrooms !== '' ? Number(editBedrooms) : 1,
        bathrooms: editBathrooms !== '' ? Number(editBathrooms) : 1,
        propertyType: editPropertyType,
        legalStatus: editLegalStatus,
        direction: editDirection || null,
        address: editAddress,
        latitude: Number(editLatitude),
        longitude: Number(editLongitude),
        images: editImages,
      };

      const res = await fetch(`${API_URL}/api/listings/${editingItem.id}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(payload),
      });

      const data = await res.json();
      if (res.ok) {
        if (data.statusRevertedToPending) {
          alert('Cập nhật tin thành công! Do bạn đã thay đổi nội dung tin đã xuất bản, tin được chuyển về trạng thái Chờ duyệt (PENDING) để Quản trị viên thẩm định lại.');
        } else {
          alert('Cập nhật tin đăng thành công!');
        }
        setEditingItem(null);
        loadListings(page);
      } else {
        alert(data.error || 'Có lỗi xảy ra khi cập nhật tin đăng.');
      }
    } catch (err: any) {
      alert(err.message || 'Lỗi kết nối máy chủ');
    } finally {
      setIsEditSubmitting(false);
    }
  };

  // 1. Initial auth check in progress
  if (!authChecked) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-[#F5F5F7] text-slate-900 select-none">
        <div className="flex flex-col items-center gap-4">
          <div className="relative">
            <div className="w-14 h-14 rounded-2xl bg-[#007AFF] flex items-center justify-center shadow-lg shadow-blue-500/25">
              <Building2 className="w-7 h-7 text-white" />
            </div>
            <div className="absolute -inset-1.5 rounded-2xl border-2 border-[#007AFF]/20 border-t-[#007AFF] animate-spin" />
          </div>
          <div className="text-center space-y-1">
            <div className="text-xs font-black tracking-widest text-slate-800 uppercase">
              GEO-ESTATE PORTAL
            </div>
            <div className="text-[11px] text-slate-500 flex items-center justify-center gap-1.5 font-medium">
              <RefreshCw className="w-3 h-3 animate-spin text-[#007AFF]" />
              <span>Đang kiểm tra phiên đăng nhập...</span>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // 2. Auth checked and user is not logged in: show Login Screen
  if (!currentUser || !token) {
    return (
      <LoginScreen
        onLoginSuccess={(user, userToken) => {
          setCurrentUser(user);
          setToken(userToken);
          setActiveTab(user.role === 'ADMIN' ? 'PENDING' : 'ALL');
          setMainTab('LISTINGS');
        }}
      />
    );
  }

  const isSeller = currentUser.role === 'SELLER';
  const isAdmin = currentUser.role === 'ADMIN';

  return (
    <div className="min-h-screen md:h-screen md:overflow-hidden flex flex-col md:flex-row bg-[#F5F5F7] font-sans text-slate-900 w-full">
      {/* MOBILE TOPBAR (< 768px) - Apple Clean Style */}
      <div className="md:hidden sticky top-0 z-30 bg-white/90 backdrop-blur-md border-b border-slate-200/80 px-4 py-3 flex items-center justify-between shadow-2xs w-full">
        <div className="flex items-center gap-2.5">
          <div className="p-2 bg-[#007AFF] rounded-xl text-white shadow-2xs">
            <Building2 className="w-5 h-5" />
          </div>
          <div>
            <div className="font-black text-slate-900 text-sm tracking-tight flex items-center gap-1.5">
              <span>GEO-ESTATE</span>
              <span className="text-[9px] text-[#007AFF] bg-blue-50 border border-blue-200 px-2 py-0.5 rounded-full font-bold uppercase tracking-wider">
                Portal
              </span>
            </div>
            <div className="text-[10px] text-slate-500 font-medium truncate max-w-[170px]">
              {isAdmin ? 'Quản Trị Viên' : 'Môi Giới BĐS'} • {currentUser.fullName}
            </div>
          </div>
        </div>

        <button
          type="button"
          aria-label="Mở menu quản trị"
          onClick={() => setMobileMenuOpen(true)}
          className="p-2 text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-full transition-colors cursor-pointer"
        >
          <Menu className="w-5 h-5" />
        </button>
      </div>

      {/* MOBILE MENU DRAWER (< 768px) */}
      {mobileMenuOpen && (
        <div className="md:hidden fixed inset-0 z-40 flex">
          {/* Backdrop */}
          <div
            className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs transition-opacity"
            onClick={() => setMobileMenuOpen(false)}
          />

          {/* Drawer Content */}
          <aside className="relative z-50 w-72 max-w-[80vw] h-full bg-white text-slate-800 flex flex-col justify-between shadow-2xl p-4 overflow-y-auto border-r border-slate-200">
            <div className="space-y-4">
              {/* Drawer Header */}
              <div className="flex items-center justify-between pb-3 border-b border-slate-200">
                <div className="flex items-center gap-2.5">
                  <div className="p-2 bg-[#007AFF] rounded-xl text-white shadow-2xs">
                    <Building2 className="w-5 h-5" />
                  </div>
                  <div>
                    <div className="font-black text-slate-900 text-sm">GEO-ESTATE</div>
                    <div className="text-[10px] text-slate-500">Menu Quản Trị</div>
                  </div>
                </div>
                <button
                  type="button"
                  aria-label="Đóng menu"
                  onClick={() => setMobileMenuOpen(false)}
                  className="p-1.5 text-slate-400 hover:text-slate-800 hover:bg-slate-100 rounded-full cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Role Badge */}
              <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200 space-y-1">
                <div className={`inline-flex px-2.5 py-0.5 rounded-full text-[10px] font-black items-center gap-1 ${
                  isAdmin
                    ? 'bg-purple-100 text-purple-700 border border-purple-200'
                    : 'bg-blue-100 text-[#007AFF] border border-blue-200'
                }`}>
                  {isAdmin ? <Shield className="w-3 h-3" /> : <UserCheck className="w-3 h-3" />}
                  <span>{isAdmin ? 'ADMIN (Quản trị)' : 'SELLER (Môi giới)'}</span>
                </div>
                <div className="text-xs font-bold text-slate-900 truncate">{currentUser.fullName}</div>
                <div className="text-[10px] text-slate-500 truncate font-mono">{currentUser.email}</div>
              </div>

              {/* Nav Items */}
              <div className="space-y-1.5">
                <div className="px-2 text-[10px] uppercase font-bold text-slate-400 tracking-wider">
                  Điều Hướng
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setMainTab('LISTINGS');
                    setMobileMenuOpen(false);
                  }}
                  className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-full text-xs font-semibold transition-all cursor-pointer ${
                    mainTab === 'LISTINGS'
                      ? 'bg-[#007AFF] text-white shadow-xs'
                      : 'text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <Layers className="w-4 h-4 shrink-0" />
                    <span className="whitespace-nowrap">Quản Lý Tin Đăng</span>
                  </div>
                  <span className={`text-[10px] px-2 py-0.5 rounded-full font-bold shrink-0 ${
                    mainTab === 'LISTINGS' ? 'bg-white/20 text-white' : 'bg-slate-200 text-slate-700'
                  }`}>
                    {totalItems}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setMainTab('CREATE');
                    setMobileMenuOpen(false);
                  }}
                  className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-full text-xs font-semibold transition-all cursor-pointer ${
                    mainTab === 'CREATE'
                      ? 'bg-[#007AFF] text-white shadow-xs'
                      : 'text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <Sparkles className={`w-4 h-4 shrink-0 ${mainTab === 'CREATE' ? 'text-white' : 'text-[#007AFF]'}`} />
                    <span className="whitespace-nowrap">AI Studio</span>
                  </div>
                  <span className={`text-[9px] px-2 py-0.5 rounded-full font-bold uppercase shrink-0 ${
                    mainTab === 'CREATE'
                      ? 'bg-white/20 text-white'
                      : 'bg-blue-100 text-[#007AFF] border border-blue-200'
                  }`}>
                    AI
                  </span>
                </button>

                {isAdmin && (
                  <button
                    type="button"
                    onClick={() => {
                      setMainTab('AI_OBSERVABILITY');
                      setMobileMenuOpen(false);
                    }}
                    className={`w-full flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-full text-xs font-semibold transition-all cursor-pointer ${
                      mainTab === 'AI_OBSERVABILITY'
                        ? 'bg-[#007AFF] text-white shadow-xs'
                        : 'text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <Activity className={`w-4 h-4 shrink-0 ${mainTab === 'AI_OBSERVABILITY' ? 'text-white' : 'text-[#007AFF]'}`} />
                      <span className="truncate">Giám Sát AI</span>
                    </div>
                    <span className={`text-[9px] px-2 py-0.5 rounded-full font-bold uppercase shrink-0 ${
                      mainTab === 'AI_OBSERVABILITY'
                        ? 'bg-white/20 text-white'
                        : 'bg-emerald-100 text-[#34C759] border border-emerald-200'
                    }`}>
                      MLOps
                    </span>
                  </button>
                )}

                <div className="pt-2 px-2 text-[10px] uppercase font-bold text-slate-400 tracking-wider">
                  Trực Tiếp
                </div>

                <a
                  href={process.env.NEXT_PUBLIC_CLIENT_URL || 'http://localhost:3000'}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full flex items-center gap-2.5 px-3.5 py-2.5 rounded-full text-xs text-slate-700 hover:bg-slate-100 transition-all"
                >
                  <ExternalLink className="w-4 h-4 text-slate-400" />
                  <span>Xem Sàn Khách Hàng</span>
                </a>
              </div>
            </div>

            {/* Logout */}
            <div className="pt-4 border-t border-slate-200 flex items-center justify-between">
              <span className="text-xs text-slate-500">Đăng xuất tài khoản</span>
              <button
                type="button"
                onClick={handleLogout}
                className="p-2 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-full transition-colors cursor-pointer"
                title="Đăng xuất"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* SIDEBAR NAVIGATION - DESKTOP (HIDDEN ON MOBILE) */}
      <aside className="hidden md:flex flex-col w-72 bg-white text-slate-800 justify-between shrink-0 shadow-2xs border-r border-slate-200/80 md:h-full select-none z-20">
        <div className="flex flex-col h-full md:overflow-y-auto">
          {/* Brand */}
          <div className="p-6 border-b border-slate-200/80 flex items-center gap-3">
            <div className="p-2.5 bg-[#007AFF] rounded-2xl text-white shadow-md shadow-blue-500/20">
              <Building2 className="w-6 h-6" />
            </div>
            <div>
              <div className="font-black text-slate-900 text-base tracking-tight flex items-center gap-1.5">
                <span>GEO-ESTATE</span>
                <span className="text-[10px] text-[#007AFF] bg-blue-50 border border-blue-200/80 px-2 py-0.5 rounded-full font-bold uppercase tracking-wider">
                  Portal
                </span>
              </div>
              <div className="text-[11px] text-slate-500 font-medium">Cổng Quản Trị & Đối Tác TP.HCM</div>
            </div>
          </div>

          {/* Account Role Badge & Status */}
          <div className="p-4 m-4 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-2 shadow-2xs">
            <div className="flex items-center">
              <div className={`px-2.5 py-0.5 rounded-full text-[11px] font-black flex items-center gap-1.5 shadow-2xs ${
                isAdmin
                  ? 'bg-purple-100 text-purple-700 border border-purple-200'
                  : 'bg-blue-100 text-[#007AFF] border border-blue-200'
              }`}>
                {isAdmin ? <Shield className="w-3 h-3" /> : <UserCheck className="w-3 h-3" />}
                <span>{isAdmin ? 'ADMIN (Quản trị)' : 'SELLER (Môi giới)'}</span>
              </div>
            </div>
            <div className="pt-0.5">
              <div className="text-xs font-bold text-slate-900 truncate">{currentUser.fullName}</div>
              <div className="text-[11px] text-slate-500 truncate font-mono">{currentUser.email}</div>
            </div>
          </div>

          {/* Nav Items */}
          <div className="px-4 space-y-1.5 text-sm font-medium flex-1">
            <div className="px-3 py-1 text-[10px] uppercase font-bold text-slate-400 tracking-wider">
              Nghiệp Vụ Chính
            </div>

            <button
              type="button"
              onClick={() => setMainTab('LISTINGS')}
              className={`w-full flex items-center justify-between px-4 py-2.5 rounded-full text-xs sm:text-sm font-semibold transition-all cursor-pointer ${
                mainTab === 'LISTINGS'
                  ? 'bg-[#007AFF] text-white shadow-sm shadow-blue-500/25'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
              }`}
            >
              <div className="flex items-center gap-3 min-w-0">
                <Layers className="w-4 h-4 shrink-0" />
                <span className="whitespace-nowrap">Quản Lý Tin Đăng</span>
              </div>
              <span className={`text-[11px] px-2.5 py-0.5 rounded-full font-bold shrink-0 ${
                mainTab === 'LISTINGS' ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-600'
              }`}>
                {totalItems}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setMainTab('CREATE')}
              className={`w-full flex items-center justify-between px-4 py-2.5 rounded-full text-xs sm:text-sm font-semibold transition-all cursor-pointer ${
                mainTab === 'CREATE'
                  ? 'bg-[#007AFF] text-white shadow-sm shadow-blue-500/25'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
              }`}
            >
              <div className="flex items-center gap-3 min-w-0">
                <Sparkles className={`w-4 h-4 shrink-0 ${mainTab === 'CREATE' ? 'text-white' : 'text-[#007AFF]'}`} />
                <span className="whitespace-nowrap">AI Studio</span>
              </div>
              <span className={`text-[10px] px-2 py-0.5 rounded-full font-bold uppercase tracking-wider transition-colors shrink-0 ${
                mainTab === 'CREATE'
                  ? 'bg-white/20 text-white'
                  : 'bg-blue-100 text-[#007AFF] border border-blue-200'
              }`}>
                AI
              </span>
            </button>

            {isAdmin && (
              <button
                type="button"
                onClick={() => setMainTab('AI_OBSERVABILITY')}
                className={`w-full flex items-center justify-between gap-2 px-4 py-2.5 rounded-full text-xs sm:text-sm font-semibold transition-all cursor-pointer ${
                  mainTab === 'AI_OBSERVABILITY'
                    ? 'bg-[#007AFF] text-white shadow-sm shadow-blue-500/25'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <Activity className={`w-4 h-4 shrink-0 ${mainTab === 'AI_OBSERVABILITY' ? 'text-white' : 'text-[#007AFF]'}`} />
                  <span className="truncate">Giám Sát AI</span>
                </div>
                <span className={`text-[10px] px-2.5 py-0.5 rounded-full font-bold uppercase tracking-wider shrink-0 ${
                  mainTab === 'AI_OBSERVABILITY'
                    ? 'bg-white/20 text-white'
                    : 'bg-emerald-100 text-[#34C759] border border-emerald-200'
                }`}>
                  MLOps
                </span>
              </button>
            )}

            <div className="pt-4 px-3 py-1 text-[10px] uppercase font-bold text-slate-400 tracking-wider">
              Hệ Thống & Khách Hàng
            </div>

            <a
              href={process.env.NEXT_PUBLIC_CLIENT_URL || 'http://localhost:3000'}
              target="_blank"
              rel="noopener noreferrer"
              className="w-full flex items-center justify-between px-4 py-2.5 rounded-full text-slate-600 hover:bg-slate-100 hover:text-slate-900 transition-all group"
            >
              <div className="flex items-center gap-3">
                <ExternalLink className="w-4 h-4 text-slate-400 group-hover:text-[#007AFF]" />
                <span>Xem Sàn Khách Hàng</span>
              </div>
            </a>
          </div>

          {/* Footer Profile & Logout */}
          <div className="p-4 border-t border-slate-200/80 bg-slate-50/80 flex items-center justify-between mt-auto">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-9 h-9 rounded-xl bg-blue-100 text-[#007AFF] flex items-center justify-center font-bold text-sm shrink-0 border border-blue-200">
                {isAdmin ? 'AD' : 'SE'}
              </div>
              <div className="min-w-0">
                <div className="font-bold text-slate-900 text-xs truncate" title={currentUser.fullName}>
                  {currentUser.fullName}
                </div>
                <div className="text-slate-500 text-[11px] truncate font-mono" title={currentUser.email}>
                  {currentUser.email}
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={handleLogout}
              className="p-2 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-full transition-colors shrink-0 cursor-pointer"
              title="Đăng xuất"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </aside>

      {/* RIGHT MAIN WORKSPACE */}
      <div className="flex-1 min-w-0 md:h-full md:overflow-y-auto min-h-screen md:min-h-0 bg-[#F5F5F7] w-full pb-24 md:pb-8">
        <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-10 py-4 sm:py-8 space-y-5 sm:space-y-6 w-full min-w-0">
        {/* VIEW 1: AI OBSERVABILITY & BENCHMARK DASHBOARD */}
        {mainTab === 'AI_OBSERVABILITY' ? (
          <AiBenchmarkDashboard />
        ) : mainTab === 'CREATE' ? (
          <AiListingStudio
            user={currentUser}
            token={token}
            onSuccess={() => {
              setMainTab('LISTINGS');
              setActiveTab(isSeller ? 'ALL' : 'PENDING');
              loadListings(1);
            }}
            onCancel={() => setMainTab('LISTINGS')}
          />
        ) : (
          /* VIEW 2: LISTINGS MANAGEMENT (RBAC FILTERED) */
          <div className="space-y-5 sm:space-y-6">
            {/* Header & Role Info Banner */}
            <header data-testid="admin-header" className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4 bg-white border border-slate-200/80 p-4 sm:p-6 rounded-3xl shadow-2xs">
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <h1 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight">
                    {isAdmin ? 'Quản Lý & Kiểm Duyệt Sàn BĐS' : 'Bảng Quản Lý Tin Đăng Của Bạn'}
                  </h1>
                  <span className="px-2.5 py-0.5 rounded-full text-xs font-black bg-blue-50 border border-blue-200 text-[#007AFF]">
                    {totalItems} tin
                  </span>
                </div>
                <p className="text-slate-500 text-xs mt-1 leading-relaxed">
                  {isAdmin
                    ? 'Thẩm định chất lượng hình ảnh Computer Vision, rà soát pháp lý và phê duyệt tin trước khi xuất bản ra Web Client.'
                    : 'Theo dõi tình trạng kiểm duyệt, xem phản hồi từ Admin và quản lý tất cả các bất động sản do bạn phụ trách.'}
                </p>
              </div>

              <div className="flex items-center gap-2 self-start sm:self-auto shrink-0">
                <Button
                  variant="primary"
                  size="md"
                  rounded="full"
                  onClick={() => setMainTab('CREATE')}
                  icon={<Sparkles className="w-3.5 h-3.5" />}
                >
                  Đăng tin AI Studio
                </Button>

                <Button
                  variant="secondary"
                  size="icon"
                  rounded="full"
                  onClick={() => loadListings(page)}
                  disabled={loading}
                  aria-label="Làm mới"
                  title="Làm mới"
                  icon={<RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />}
                />
              </div>
            </header>

            {/* SELLER MODE NOTICE BANNER */}
            {isSeller && (
              <div className="p-3.5 sm:p-4 bg-blue-50 border border-blue-200/80 rounded-2xl flex items-center justify-between text-xs text-blue-900">
                <div className="flex items-center gap-2.5">
                  <UserCheck className="w-5 h-5 text-[#007AFF] shrink-0" />
                  <div>
                    <span className="font-bold text-slate-900">Không gian Môi Giới:</span> Bạn đang xem các tin thuộc quyền sở hữu của <span className="font-bold text-[#007AFF]">{currentUser.email}</span>.
                  </div>
                </div>
                <span className="text-[10px] sm:text-[11px] bg-blue-100 text-[#007AFF] px-2.5 py-1 rounded-full border border-blue-200 font-bold shrink-0 ml-2">
                  Trần Môi Giới
                </span>
              </div>
            )}

            {/* Status Filter Tabs - Smooth horizontal scroll on mobile */}
            <div className="flex p-1.5 bg-slate-200/60 border border-slate-200 rounded-full shadow-inner w-full overflow-x-auto no-scrollbar gap-1.5">
              {[
                { key: 'PENDING', label: 'Chờ duyệt', fullLabel: 'Chờ phê duyệt (Pending)', icon: Clock, color: 'text-amber-500' },
                { key: 'PUBLISHED', label: 'Đã duyệt', fullLabel: 'Đã xuất bản (Published)', icon: CheckCircle2, color: 'text-emerald-500' },
                { key: 'HIDDEN', label: 'Đã ẩn', fullLabel: 'Đã ẩn (Hidden)', icon: EyeOff, color: 'text-slate-500' },
                { key: 'REJECTED', label: 'Từ chối', fullLabel: 'Đã từ chối (Rejected)', icon: XCircle, color: 'text-red-500' },
                { key: 'ALL', label: 'Tất cả', fullLabel: 'Tất cả tin sàn', icon: Layers, color: 'text-[#007AFF]' },
              ].map((tab) => {
                const Icon = tab.icon;
                const isActive = activeTab === tab.key;
                return (
                  <Button
                    key={tab.key}
                    variant={isActive ? 'primary' : 'ghost'}
                    size="sm"
                    rounded="full"
                    onClick={() => setActiveTab(tab.key as any)}
                    className={`shrink-0 ${!isActive ? 'text-slate-600 hover:text-slate-900 hover:bg-white/60' : ''}`}
                    icon={<Icon className={`w-3.5 h-3.5 sm:w-4 sm:h-4 ${isActive ? 'text-white' : tab.color}`} />}
                  >
                    <span className="sm:hidden">{tab.label}</span>
                    <span className="hidden sm:inline">{tab.fullLabel}</span>
                  </Button>
                );
              })}
            </div>

            {/* Listings Container */}
            <div className="space-y-4">
              {loading ? (
                <div className="text-center py-20 text-xs text-slate-500 bg-white border border-slate-200/80 rounded-3xl shadow-2xs">
                  <RefreshCw className="w-6 h-6 animate-spin text-[#007AFF] mx-auto mb-2" />
                  <span>Đang tải danh sách tin đăng...</span>
                </div>
              ) : listings.length === 0 ? (
                <div className="text-center py-16 px-4 text-xs text-slate-500 space-y-3 bg-white border border-slate-200/80 rounded-3xl shadow-2xs">
                  <Layers className="w-10 h-10 text-slate-400 mx-auto" />
                  <p className="text-sm font-semibold text-slate-800">Không có tin đăng nào ở trạng thái <span className="text-[#007AFF] font-bold">{activeTab}</span>.</p>
                  <Button
                    variant="blue-subtle"
                    size="md"
                    rounded="full"
                    onClick={() => setMainTab('CREATE')}
                    icon={<Sparkles className="w-3.5 h-3.5" />}
                  >
                    Tạo tin đăng mới ngay với AI Studio
                  </Button>
                </div>
              ) : (
                <>
                  {/* MOBILE VIEW: VERTICAL LUXURY CARDS (< 768px) */}
                  <div className="block md:hidden space-y-3.5">
                    {listings.map((item) => {
                      const thumbImg = item.images?.find((img: any) => img.isThumbnail && img.roomTag !== 'SPAM_OR_AD') || item.images?.[0];
                      const hasViolation = item.images?.some((img: any) => img.roomTag === 'SPAM_OR_AD' || img.isBlurry);

                      return (
                        <div
                          key={item.id}
                          className="bg-white border border-slate-200/80 rounded-3xl overflow-hidden shadow-[0_4px_20px_rgba(0,0,0,0.04)] hover:shadow-[0_10px_30px_rgba(0,0,0,0.08)] transition-all space-y-0"
                        >
                          {/* Top Media Banner */}
                          <div className="relative h-44 w-full bg-slate-100 overflow-hidden">
                            {thumbImg ? (
                              <img
                                src={resolveImageUrl(thumbImg.url)}
                                alt={item.title}
                                className="w-full h-full object-cover"
                              />
                            ) : (
                              <div className="w-full h-full flex items-center justify-center text-slate-400 bg-slate-100">
                                <Building2 className="w-10 h-10" />
                              </div>
                            )}

                            {/* Floating Top Left Price Pill */}
                            <div className="absolute top-2.5 left-2.5 bg-white/95 backdrop-blur-md border border-slate-200/80 px-3 py-1 rounded-full text-xs font-black text-[#007AFF] shadow-xs">
                              {(Number(item.price) / 1e9).toFixed(2)} Tỷ VNĐ
                            </div>

                            {/* Floating Top Right Status Pill */}
                            <div className="absolute top-2.5 right-2.5">
                              <span
                                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-extrabold uppercase backdrop-blur-md shadow-xs border ${
                                  item.status === 'PUBLISHED'
                                    ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                                    : item.status === 'PENDING'
                                    ? 'bg-amber-50 border-amber-200 text-amber-700'
                                    : item.status === 'HIDDEN'
                                    ? 'bg-slate-100 border-slate-200 text-slate-600'
                                    : 'bg-red-50 border-red-200 text-red-700'
                                }`}
                              >
                                {formatListingStatus(item.status)}
                              </span>
                            </div>

                            {/* Floating Bottom Warning or Photo Counter */}
                            <div className="absolute bottom-2.5 inset-x-2.5 flex items-center justify-between pointer-events-none">
                              {hasViolation ? (
                                <span className="bg-red-600 text-white text-[9px] font-bold px-2 py-0.5 rounded-full shadow flex items-center gap-1">
                                  <AlertTriangle className="w-3 h-3" /> Cảnh báo AI
                                </span>
                              ) : <span />}

                              <span className="bg-black/60 backdrop-blur-sm text-white text-[10px] font-bold px-2 py-0.5 rounded-full flex items-center gap-1">
                                <ImageIcon className="w-3 h-3" /> {item.images?.length || 0}
                              </span>
                            </div>
                          </div>

                          {/* Card Content */}
                          <div className="p-4 space-y-3">
                            <div>
                              <h3 className="font-bold text-slate-900 text-sm leading-snug line-clamp-2">{item.title}</h3>
                              <p className="text-[11px] text-slate-500 line-clamp-1 mt-1 flex items-center gap-1">
                                <MapPin className="w-3 h-3 text-[#007AFF] shrink-0" />
                                <span>{item.address}</span>
                              </p>
                            </div>

                            {/* Specs Chips Row */}
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span className="px-2.5 py-0.5 rounded-lg bg-slate-100 border border-slate-200/60 text-[11px] font-bold text-slate-700">
                                {item.area} m²
                              </span>
                              <span className="px-2.5 py-0.5 rounded-lg bg-slate-100 border border-slate-200/60 text-[11px] font-semibold text-slate-600">
                                {item.bedrooms} PN • {item.bathrooms} WC
                              </span>
                              <span className="px-2.5 py-0.5 rounded-lg bg-blue-50 border border-blue-200/60 text-[11px] font-semibold text-[#007AFF]">
                                {formatPropertyType(item.propertyType)}
                              </span>
                              <span className="px-2.5 py-0.5 rounded-lg bg-emerald-50 border border-emerald-200/60 text-[11px] font-semibold text-emerald-700">
                                {formatLegalStatus(item.legalStatus)}
                              </span>
                            </div>

                            {/* Rejection Reason Alert if any */}
                            {item.rejectionReason && (
                              <div className="p-2.5 bg-red-50 border border-red-200 rounded-xl text-[11px] text-red-700 font-medium">
                                <span className="font-bold text-red-800">Lý do từ chối:</span> {item.rejectionReason}
                              </div>
                            )}

                            {/* Seller Info for Admin */}
                            {isAdmin && (
                              <div className="text-[10px] text-slate-500 bg-slate-50 border border-slate-200/80 px-2.5 py-1.5 rounded-xl flex items-center justify-between">
                                <span>Môi giới: <b className="text-slate-900">{item.sellerName || 'Môi giới'}</b></span>
                                <span>SĐT: <b className="text-slate-900 font-mono">{item.sellerPhone || '0901234567'}</b></span>
                              </div>
                            )}

                            {/* Action Buttons */}
                            <div className="grid grid-cols-2 gap-2 pt-1 border-t border-slate-100">
                              <Button
                                variant="secondary"
                                size="sm"
                                rounded="full"
                                onClick={() => setPreviewItem(item)}
                                icon={<Eye className="w-3.5 h-3.5 text-slate-600" />}
                              >
                                {isAdmin && item.status === 'PENDING' ? 'Thẩm định' : 'Chi tiết'}
                              </Button>

                              {(isAdmin || (isSeller && item.sellerId === currentUser?.id)) && (
                                <Button
                                  variant="blue-subtle"
                                  size="sm"
                                  rounded="full"
                                  onClick={() => handleOpenEdit(item)}
                                  icon={<Pencil className="w-3.5 h-3.5" />}
                                >
                                  Sửa tin
                                </Button>
                              )}

                              {isAdmin && item.status === 'PENDING' && (
                                <>
                                  <Button
                                    variant="primary"
                                    size="sm"
                                    rounded="full"
                                    onClick={() => handleApprove(item.id)}
                                    disabled={actionLoading === item.id}
                                    icon={<Check className="w-3.5 h-3.5" />}
                                  >
                                    Duyệt
                                  </Button>
                                  <Button
                                    variant="danger-subtle"
                                    size="sm"
                                    rounded="full"
                                    onClick={() => {
                                      setRejectingItem(item);
                                      setRejectReason('');
                                    }}
                                    disabled={actionLoading === item.id}
                                    icon={<X className="w-3.5 h-3.5" />}
                                  >
                                    Từ chối
                                  </Button>
                                </>
                              )}

                              {item.status === 'PUBLISHED' && (isAdmin || (isSeller && item.sellerId === currentUser?.id)) && (
                                <Button
                                  variant="warning-subtle"
                                  size="sm"
                                  rounded="full"
                                  onClick={() => handleUnpublish(item.id)}
                                  disabled={actionLoading === item.id}
                                  icon={<EyeOff className="w-3.5 h-3.5" />}
                                >
                                  Gỡ tin (Ẩn)
                                </Button>
                              )}

                              {item.status === 'HIDDEN' && (isAdmin || (isSeller && item.sellerId === currentUser?.id)) && (
                                <Button
                                  variant="success-subtle"
                                  size="sm"
                                  rounded="full"
                                  onClick={() => handleRepublish(item.id)}
                                  disabled={actionLoading === item.id}
                                  icon={<CheckCircle2 className="w-3.5 h-3.5" />}
                                >
                                  {isAdmin ? 'Mở lại' : 'Gửi duyệt'}
                                </Button>
                              )}

                              {(isAdmin || (isSeller && item.sellerId === currentUser?.id)) && (
                                <Button
                                  variant="danger-subtle"
                                  size="sm"
                                  rounded="full"
                                  onClick={() => handleDelete(item.id, item.title)}
                                  disabled={actionLoading === item.id}
                                  icon={<Trash2 className="w-3.5 h-3.5" />}
                                  className="col-span-2"
                                >
                                  Xóa tin này
                                </Button>
                              )}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {/* DESKTOP VIEW: FULL TABLE (>= 768px) */}
                  <div className="hidden md:block bg-white rounded-3xl border border-slate-200/80 overflow-hidden shadow-2xs">
                    <table className="w-full text-left text-xs text-slate-800">
                    <thead className="bg-slate-50 border-b border-slate-200/80 text-slate-500 font-bold uppercase tracking-wider text-[11px]">
                      <tr>
                        <th className="p-4">Bất động sản</th>
                        <th className="p-4">{isAdmin ? 'Người bán (Seller)' : 'Thông tin pháp lý'}</th>
                        <th className="p-4">Mức giá</th>
                        <th className="p-4">Thông số</th>
                        <th className="p-4">Trạng thái</th>
                        <th className="p-4 text-right">
                          {isAdmin ? 'Thao tác Quản trị' : 'Thao tác'}
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {listings.map((item) => (
                        <tr key={item.id} className="hover:bg-slate-50/80 transition-colors">
                          <td className="p-4 max-w-xs">
                            <div className="font-bold text-slate-900 line-clamp-1">{item.title}</div>
                            <div className="text-[11px] text-slate-500 line-clamp-1 mt-0.5">{item.address}</div>
                            {item.rejectionReason && (
                              <div className="text-[11px] text-red-700 bg-red-50 border border-red-200 p-2 rounded-xl mt-1.5 font-medium">
                                <span className="font-bold text-red-800">Lý do từ chối:</span> {item.rejectionReason}
                              </div>
                            )}
                          </td>
                          <td className="p-4">
                            {isAdmin ? (
                              <>
                                <div className="font-semibold text-slate-900">{item.sellerName || 'Môi giới'}</div>
                                <div className="text-[10px] text-slate-500 font-mono">{item.sellerPhone || '0901234567'}</div>
                              </>
                            ) : (
                              <>
                                <div className="font-semibold text-emerald-700">{formatLegalStatus(item.legalStatus)}</div>
                                <div className="text-[10px] text-slate-500">Hướng: {formatDirection(item.direction)}</div>
                              </>
                            )}
                          </td>
                          <td className="p-4">
                            <div className="font-extrabold text-[#007AFF]">
                              {(Number(item.price) / 1e9).toFixed(2)} Tỷ
                            </div>
                            <div className="text-[10px] text-slate-500">{formatPropertyType(item.propertyType)}</div>
                          </td>
                          <td className="p-4 text-slate-700">
                            <div className="font-bold">{item.area} m²</div>
                            <div className="text-[10px] text-slate-500">{item.bedrooms} PN • {item.bathrooms} WC</div>
                          </td>
                          <td className="p-4">
                            <span
                              className={`inline-block px-2.5 py-1 rounded-full text-[10px] font-bold border ${
                                item.status === 'PUBLISHED'
                                  ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                                  : item.status === 'PENDING'
                                  ? 'bg-amber-50 border-amber-200 text-amber-700'
                                  : item.status === 'HIDDEN'
                                  ? 'bg-slate-100 border-slate-200 text-slate-600'
                                  : 'bg-red-50 border-red-200 text-red-700'
                              }`}
                            >
                              {formatListingStatus(item.status)}
                            </span>
                          </td>
                          <td className="p-4 text-right space-x-1.5 whitespace-nowrap">
                            <Button
                              variant="secondary"
                              size="xs"
                              onClick={() => setPreviewItem(item)}
                              icon={<Eye className="w-3.5 h-3.5 text-slate-600" />}
                              title="Xem chi tiết hồ sơ"
                            >
                              {isAdmin && item.status === 'PENDING' ? 'Thẩm định' : 'Chi tiết'}
                            </Button>

                            {(isAdmin || (isSeller && item.sellerId === currentUser?.id)) && (
                              <Button
                                variant="blue-subtle"
                                size="xs"
                                onClick={() => handleOpenEdit(item)}
                                icon={<Pencil className="w-3.5 h-3.5" />}
                                title="Chỉnh sửa thông tin tin đăng"
                              >
                                Sửa
                              </Button>
                            )}

                            {isAdmin && item.status === 'PENDING' && (
                              <>
                                <Button
                                  variant="primary"
                                  size="xs"
                                  onClick={() => handleApprove(item.id)}
                                  loading={actionLoading === item.id}
                                  icon={<Check className="w-3.5 h-3.5" />}
                                  title="Phê duyệt xuất bản"
                                >
                                  Duyệt
                                </Button>
                                <Button
                                  variant="danger-subtle"
                                  size="xs"
                                  onClick={() => {
                                    setRejectingItem(item);
                                    setRejectReason('');
                                  }}
                                  disabled={actionLoading === item.id}
                                  icon={<X className="w-3.5 h-3.5" />}
                                  title="Từ chối duyệt tin"
                                >
                                  Từ chối
                                </Button>
                              </>
                            )}

                            {item.status === 'PUBLISHED' && (isAdmin || (isSeller && item.sellerId === currentUser?.id)) && (
                              <Button
                                variant="warning-subtle"
                                size="xs"
                                onClick={() => handleUnpublish(item.id)}
                                loading={actionLoading === item.id}
                                icon={<EyeOff className="w-3.5 h-3.5" />}
                                title="Gỡ tin khỏi sàn công khai (Ẩn tin)"
                              >
                                Gỡ tin
                              </Button>
                            )}

                            {item.status === 'HIDDEN' && (isAdmin || (isSeller && item.sellerId === currentUser?.id)) && (
                              <Button
                                variant="success-subtle"
                                size="xs"
                                onClick={() => handleRepublish(item.id)}
                                loading={actionLoading === item.id}
                                icon={<CheckCircle2 className="w-3.5 h-3.5" />}
                                title={isAdmin ? 'Xuất bản lại lên sàn' : 'Gửi yêu cầu duyệt lại'}
                              >
                                {isAdmin ? 'Mở lại' : 'Gửi duyệt'}
                              </Button>
                            )}

                            {(isAdmin || (isSeller && item.sellerId === currentUser?.id)) && (
                              <Button
                                variant="danger-subtle"
                                size="xs"
                                onClick={() => handleDelete(item.id, item.title)}
                                loading={actionLoading === item.id}
                                icon={<Trash2 className="w-3.5 h-3.5" />}
                                title="Xóa vĩnh viễn tin đăng"
                              >
                                Xóa
                              </Button>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                </>
              )}

              {/* Pagination Controls */}
              {totalItems > 0 && (
                <div className="px-4 py-3 bg-white border border-slate-200/80 rounded-2xl flex flex-col sm:flex-row items-center justify-between gap-3 shadow-2xs">
                  <div className="text-xs text-slate-500">
                    Hiển thị <span className="font-bold text-slate-900">{(page - 1) * pageSize + 1}</span> -{' '}
                    <span className="font-bold text-slate-900">{Math.min(page * pageSize, totalItems)}</span> trên{' '}
                    <span className="font-bold text-[#007AFF]">{totalItems}</span> tin đăng
                  </div>

                  <div className="flex items-center gap-1.5 flex-wrap justify-center">
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => handlePageChange(page - 1)}
                      disabled={page <= 1 || loading}
                      icon={<ChevronLeft className="w-4 h-4" />}
                    >
                      <span className="hidden sm:inline">Trước</span>
                    </Button>

                    <div className="flex items-center gap-1 flex-wrap justify-center">
                      {getPageNumbers().map((p, idx) => {
                        if (p === '...') {
                          return (
                            <span key={`ellipsis-${idx}`} className="px-2 py-1 text-slate-400 text-xs">
                              ...
                            </span>
                          );
                        }
                        const isCurrent = p === page;
                        return (
                          <Button
                            key={`page-${p}`}
                            variant={isCurrent ? 'pagination-active' : 'pagination-inactive'}
                            size="icon"
                            onClick={() => handlePageChange(p as number)}
                            disabled={loading}
                          >
                            {p}
                          </Button>
                        );
                      })}
                    </div>

                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => handlePageChange(page + 1)}
                      disabled={page >= totalPages || loading}
                      icon={<ChevronRight className="w-4 h-4" />}
                      iconPosition="right"
                    >
                      <span className="hidden sm:inline">Sau</span>
                    </Button>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
        </div>
      </div>

      {/* STICKY BOTTOM NAVIGATION BAR - MOBILE ONLY (< 768px) - Apple Crisp Style */}
      <nav className="md:hidden fixed bottom-0 inset-x-0 bg-white/95 backdrop-blur-xl border-t border-slate-200/80 z-30 px-2 py-1.5 flex items-center justify-around shadow-lg">
        <button
          type="button"
          onClick={() => setMainTab('LISTINGS')}
          className={`flex flex-col items-center justify-center py-1 px-3 rounded-2xl transition-all cursor-pointer ${
            mainTab === 'LISTINGS'
              ? 'text-[#007AFF] font-bold'
              : 'text-slate-500 hover:text-slate-900 font-medium'
          }`}
        >
          <div className="relative">
            <Layers className="w-5 h-5" />
            {totalItems > 0 && (
              <span className="absolute -top-1 -right-2 bg-[#007AFF] text-white text-[9px] font-black rounded-full px-1 min-w-[14px] text-center leading-tight">
                {totalItems}
              </span>
            )}
          </div>
          <span className="text-[10px] mt-0.5">Quản lý tin</span>
        </button>

        <button
          type="button"
          onClick={() => setMainTab('CREATE')}
          className={`flex flex-col items-center justify-center py-1 px-3 rounded-2xl transition-all cursor-pointer ${
            mainTab === 'CREATE'
              ? 'text-[#007AFF] font-bold'
              : 'text-slate-500 hover:text-slate-900 font-medium'
          }`}
        >
          <div className="relative">
            <Sparkles className="w-5 h-5 text-[#007AFF]" />
            <span className="absolute -top-1 -right-1.5 flex h-2 w-2">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-blue-400 opacity-75"></span>
              <span className="relative inline-flex rounded-full h-2 w-2 bg-[#007AFF]"></span>
            </span>
          </div>
          <span className="text-[10px] mt-0.5">AI Studio</span>
        </button>

        {isAdmin && (
          <button
            type="button"
            onClick={() => setMainTab('AI_OBSERVABILITY')}
            className={`flex flex-col items-center justify-center py-1 px-3 rounded-2xl transition-all cursor-pointer ${
              mainTab === 'AI_OBSERVABILITY'
                ? 'text-[#007AFF] font-bold'
                : 'text-slate-500 hover:text-slate-900 font-medium'
            }`}
          >
            <div className="relative">
              <Activity className="w-5 h-5 text-[#34C759]" />
            </div>
            <span className="text-[10px] mt-0.5">MLOps</span>
          </button>
        )}

        <a
          href={process.env.NEXT_PUBLIC_CLIENT_URL || 'http://localhost:3000'}
          target="_blank"
          rel="noopener noreferrer"
          className="flex flex-col items-center justify-center py-1 px-3 rounded-2xl text-slate-500 hover:text-slate-900 font-medium transition-all"
        >
          <ExternalLink className="w-5 h-5" />
          <span className="text-[10px] mt-0.5">Sàn Khách</span>
        </a>

        <button
          type="button"
          onClick={() => setMobileMenuOpen(true)}
          className="flex flex-col items-center justify-center py-1 px-3 rounded-2xl text-slate-500 hover:text-slate-900 font-medium transition-all cursor-pointer"
        >
          <div className="w-5 h-5 rounded-full bg-blue-50 border border-blue-200 text-[10px] font-bold text-[#007AFF] flex items-center justify-center">
            {isAdmin ? 'AD' : 'SE'}
          </div>
          <span className="text-[10px] mt-0.5">Hồ sơ</span>
        </button>
      </nav>

      {/* APPRAISAL PREVIEW MODAL (macOS Sheet Window) */}
      {previewItem && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs z-50 flex items-center justify-center p-2 sm:p-4">
          <div className="bg-white w-full max-w-2xl rounded-3xl shadow-2xl overflow-hidden max-h-[92vh] flex flex-col border border-slate-200 text-slate-900">
            <div className="px-4 sm:px-5 py-3.5 border-b border-slate-200 flex items-center justify-between bg-slate-50/80 text-slate-900 shrink-0 sticky top-0 z-10">
              <div className="flex items-center gap-2 sm:gap-3 min-w-0">
                <span className="font-black text-sm tracking-tight truncate text-slate-900">
                  {isAdmin ? 'Hồ Sơ Thẩm Định Tin Đăng' : 'Chi Tiết Bất Động Sản'}
                </span>
                <span
                  className={`text-[10px] px-2 py-0.5 rounded-full font-black uppercase tracking-wider shrink-0 ${
                    previewItem.status === 'PUBLISHED'
                      ? 'bg-emerald-100 text-emerald-800 border border-emerald-200'
                      : previewItem.status === 'PENDING'
                      ? 'bg-amber-100 text-amber-800 border border-amber-200'
                      : 'bg-red-100 text-red-800 border border-red-200'
                  }`}
                >
                  {previewItem.status}
                </span>
              </div>
              <button onClick={() => setPreviewItem(null)} className="p-1.5 rounded-full text-slate-400 hover:text-slate-800 hover:bg-slate-200 transition-colors cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-4 sm:p-6 overflow-y-auto space-y-4 sm:space-y-5 flex-1 text-xs">
              {/* Header Info */}
              <div>
                <h2 className="text-base sm:text-lg font-extrabold text-slate-900 leading-snug">{previewItem.title}</h2>
                <p className="text-slate-500 flex items-center gap-1 mt-1 text-xs">
                  <MapPin className="w-3.5 h-3.5 text-[#007AFF] shrink-0" />
                  <span>{previewItem.address}</span>
                </p>
                <div className="mt-2 text-lg sm:text-xl font-black text-[#007AFF]">
                  {(Number(previewItem.price) / 1e9).toFixed(2)} Tỷ VNĐ • ~
                  {(Number(previewItem.price) / Number(previewItem.area) / 1e6).toFixed(1)} triệu/m²
                </div>
              </div>

              {/* Photos Gallery */}
              {previewItem.images && previewItem.images.length > 0 && (
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <h3 className="font-bold text-slate-900 text-xs">Bộ sưu tập hình ảnh ({previewItem.images.length})</h3>
                  </div>

                  {/* AI Photo Audit Warning Banner */}
                  {previewItem.images.some((img: any) => img.roomTag === 'SPAM_OR_AD' || img.isBlurry) && (
                    <div className="p-3 bg-red-50 border border-red-200 rounded-2xl flex items-start justify-between gap-2.5 text-red-800">
                      <div className="flex items-start gap-2">
                        <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                        <div>
                          <div className="font-black text-xs text-red-700">CẢNH BÁO AI THẨM ĐỊNH CHẤT LƯỢNG ẢNH:</div>
                          <p className="text-[11px] text-red-600 mt-0.5 leading-relaxed">
                            {previewItem.images.some((img: any) => img.roomTag === 'SPAM_OR_AD')
                              ? 'Phát hiện hình ảnh rác / quảng cáo không thuộc bất động sản thực tế. Khuyến nghị TỪ CHỐI (REJECT) tin đăng!'
                              : 'Phát hiện hình ảnh bị mờ nét, không đạt tiêu chuẩn kiểm định của sàn.'}
                          </p>
                        </div>
                      </div>
                      {isAdmin && previewItem.status === 'PENDING' && (
                        <Button
                          variant="danger"
                          size="xs"
                          onClick={() => {
                            setRejectingItem(previewItem);
                            setRejectReason(
                              previewItem.images.some((img: any) => img.roomTag === 'SPAM_OR_AD')
                                ? 'Hình ảnh bài đăng vi phạm tiêu chuẩn: Chứa banner quảng cáo / ảnh rác không phải bất động sản thực tế.'
                                : 'Hình ảnh bài đăng không đạt chuẩn: Ảnh bị mờ không rõ chi tiết căn nhà.'
                            );
                          }}
                        >
                          Điền lý do từ chối
                        </Button>
                      )}
                    </div>
                  )}

                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                    {(() => {
                      const primaryThumbnailIdx = previewItem.images.findIndex(
                        (img: any) => Boolean(img.isThumbnail) && img.roomTag !== 'SPAM_OR_AD'
                      );
                      return previewItem.images.map((img: any, idx: number) => {
                        const isViolation = img.roomTag === 'SPAM_OR_AD';
                        const isThumbnailBadge = idx === primaryThumbnailIdx;
                        return (
                          <div key={idx} className={`relative rounded-2xl overflow-hidden border-2 bg-slate-100 ${isViolation ? 'border-red-500 ring-2 ring-red-400/30' : 'border-slate-200'}`}>
                            <img src={resolveImageUrl(img.url)} alt="img" className="w-full h-28 sm:h-32 object-cover" />
                            <div className={`absolute top-1 right-1 text-white text-[9px] px-1.5 py-0.5 rounded-md font-bold ${
                              isViolation ? 'bg-red-600 animate-pulse' : 'bg-black/75'
                            }`}>
                              {formatRoomTag(img.roomTag)}
                            </div>
                            {isThumbnailBadge && !isViolation && (
                              <div className="absolute top-1 left-1 bg-[#007AFF] text-white text-[9px] px-1.5 py-0.5 rounded-md font-bold">
                                Ảnh Bìa
                              </div>
                            )}
                            {isViolation && (
                              <div className="absolute top-1 left-1 bg-red-600 text-white text-[9px] px-1.5 py-0.5 rounded-md font-bold">
                                ⚠️ Vi Phạm
                              </div>
                            )}
                            {img.isBlurry && (
                              <div className="absolute bottom-1 left-1 bg-amber-500 text-white text-[9px] px-1.5 py-0.5 rounded-md font-bold">
                                ⚠️ Mờ ({Math.round(img.blurScore || 0)}đ)
                              </div>
                            )}
                          </div>
                        );
                      });
                    })()}
                  </div>
                </div>
              )}

              {/* Specs Grid */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 bg-slate-50 border border-slate-200 p-3.5 rounded-2xl">
                <div>
                  <span className="text-slate-500 block text-[11px]">Diện tích:</span>
                  <span className="font-bold text-slate-900 text-xs">{previewItem.area} m²</span>
                </div>
                <div>
                  <span className="text-slate-500 block text-[11px]">Phòng ngủ / WC:</span>
                  <span className="font-bold text-slate-900 text-xs">{previewItem.bedrooms} PN • {previewItem.bathrooms} WC</span>
                </div>
                <div>
                  <span className="text-slate-500 block text-[11px]">Hướng nhà:</span>
                  <span className="font-bold text-slate-900 text-xs">{formatDirection(previewItem.direction)}</span>
                </div>
                <div>
                  <span className="text-slate-500 block text-[11px]">Pháp lý:</span>
                  <span className="font-bold text-emerald-700 text-xs">{formatLegalStatus(previewItem.legalStatus)}</span>
                </div>
              </div>

              {/* Spatial Map & Nearby POIs */}
              {previewItem.latitude && previewItem.longitude && (
                <ListingDetailMapComponent
                  latitude={Number(previewItem.latitude)}
                  longitude={Number(previewItem.longitude)}
                  title={previewItem.title}
                  price={Number(previewItem.price)}
                  area={Number(previewItem.area)}
                  address={previewItem.address}
                  listingId={previewItem.id}
                  token={token}
                />
              )}

              {/* Description */}
              <div>
                <h3 className="font-bold text-slate-900 mb-1.5 text-xs">Mô tả bài đăng:</h3>
                <p className="text-slate-700 whitespace-pre-wrap leading-relaxed bg-slate-50 p-3.5 rounded-2xl border border-slate-200 text-xs">
                  {previewItem.description}
                </p>
              </div>
            </div>

            {/* Modal Actions - Sticky Footer */}
            <div className="sticky bottom-0 z-10 bg-slate-50 border-t border-slate-200 px-4 py-3 shrink-0 space-y-2">
              {isAdmin && previewItem.status === 'PENDING' && (
                <div className="grid grid-cols-2 gap-2">
                  <Button
                    variant="danger-subtle"
                    size="md"
                    onClick={() => {
                      setRejectingItem(previewItem);
                      setRejectReason('');
                    }}
                    icon={<X className="w-4 h-4" />}
                    className="w-full"
                  >
                    Từ chối
                  </Button>
                  <Button
                    variant="primary"
                    size="md"
                    onClick={() => handleApprove(previewItem.id)}
                    icon={<Check className="w-4 h-4" />}
                    className="w-full"
                  >
                    Phê duyệt
                  </Button>
                </div>
              )}

              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div className="flex items-center gap-1.5">
                  {(isAdmin || (isSeller && previewItem.sellerId === currentUser?.id)) && (
                    <Button
                      variant="danger-subtle"
                      size="sm"
                      onClick={() => handleDelete(previewItem.id, previewItem.title)}
                      loading={actionLoading === previewItem.id}
                      icon={<Trash2 className="w-3.5 h-3.5" />}
                    >
                      Xóa
                    </Button>
                  )}

                  {previewItem.status === 'PUBLISHED' && (isAdmin || (isSeller && previewItem.sellerId === currentUser?.id)) && (
                    <Button
                      variant="warning-subtle"
                      size="sm"
                      onClick={() => handleUnpublish(previewItem.id)}
                      loading={actionLoading === previewItem.id}
                      icon={<EyeOff className="w-3.5 h-3.5" />}
                    >
                      Gỡ tin
                    </Button>
                  )}
                </div>

                <div className="flex items-center gap-2 ml-auto">
                  {(isAdmin || (isSeller && previewItem.sellerId === currentUser?.id)) && (
                    <Button
                      variant="blue-subtle"
                      size="sm"
                      onClick={() => handleOpenEdit(previewItem)}
                      icon={<Pencil className="w-3.5 h-3.5" />}
                    >
                      Sửa
                    </Button>
                  )}

                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => setPreviewItem(null)}
                  >
                    Đóng
                  </Button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* REJECT MODAL */}
      {rejectingItem && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs z-50 flex items-center justify-center p-3 sm:p-4">
          <div className="bg-white w-full max-w-lg rounded-3xl shadow-2xl overflow-hidden flex flex-col border border-slate-200 text-slate-900">
            <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between bg-slate-50 text-slate-900 shrink-0">
              <div className="flex items-center gap-2 text-red-600 font-extrabold text-sm tracking-tight">
                <AlertCircle className="w-4 h-4 text-red-600" />
                <span>Từ chối phê duyệt tin đăng</span>
              </div>
              <button onClick={() => setRejectingItem(null)} className="p-1.5 rounded-full text-slate-400 hover:text-slate-800 hover:bg-slate-100 transition-colors cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-4 sm:p-6 overflow-y-auto space-y-3.5 flex-1 text-xs">
              <p className="text-slate-600 font-medium">
                Chọn nhanh hoặc nhập lý do từ chối cụ thể để gửi thông báo đến người bán:
              </p>

              {/* Quick preset chips */}
              <div className="flex flex-wrap gap-1.5">
                {[
                  'Ảnh mờ không đạt chuẩn',
                  'Ảnh chứa banner quảng cáo / rác',
                  'Địa chỉ hoặc vị trí bản đồ sai lệch',
                  'Mức giá không hợp lý so với thị trường',
                  'Pháp lý chưa rõ ràng',
                ].map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setRejectReason(preset)}
                    className="px-3 py-1 rounded-full bg-slate-100 hover:bg-slate-200 border border-slate-200 text-slate-700 hover:text-slate-900 text-[11px] font-medium transition-all cursor-pointer"
                  >
                    + {preset}
                  </button>
                ))}
              </div>

              <textarea
                rows={4}
                value={rejectReason}
                onChange={(e) => setRejectReason(e.target.value)}
                placeholder="Nhập lý do chi tiết..."
                className="w-full p-3.5 bg-slate-50 border border-slate-200 rounded-2xl text-xs text-slate-900 placeholder-slate-400 focus:bg-white focus:ring-2 focus:ring-red-400 focus:outline-none leading-relaxed transition-all"
              />
            </div>
            <div className="p-4 bg-slate-50 border-t border-slate-200 shrink-0 flex flex-col-reverse sm:flex-row sm:justify-end gap-2">
              <Button
                variant="secondary"
                size="md"
                onClick={() => setRejectingItem(null)}
                className="w-full sm:w-auto"
              >
                Hủy bỏ
              </Button>
              <Button
                variant="danger"
                size="md"
                onClick={handleRejectSubmit}
                loading={actionLoading === rejectingItem.id}
                loadingText="Đang gửi..."
                className="w-full sm:w-auto"
              >
                Xác nhận từ chối
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* EDIT MODAL */}
      {editingItem && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs z-50 flex items-center justify-center p-2 sm:p-4">
          <div className="bg-white w-full max-w-3xl rounded-3xl shadow-2xl overflow-hidden max-h-[92vh] flex flex-col border border-slate-200 text-slate-900">
            <div className="px-4 sm:px-5 py-3.5 border-b border-slate-200 flex items-center justify-between bg-slate-50 text-slate-900 shrink-0">
              <div className="flex items-center gap-2">
                <Pencil className="w-4 h-4 text-[#007AFF]" />
                <span className="font-extrabold text-sm tracking-tight text-slate-900">Chỉnh Sửa Tin Đăng</span>
              </div>
              <button onClick={() => setEditingItem(null)} className="p-1.5 rounded-full text-slate-400 hover:text-slate-800 hover:bg-slate-100 transition-colors cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveEdit} className="flex flex-col flex-1 min-h-0 overflow-hidden">
              <div className="p-4 sm:p-6 overflow-y-auto space-y-4 flex-1 text-xs">
              {isSeller && editingItem.status === 'PUBLISHED' && (
                <div className="p-3 bg-amber-50 border border-amber-200 rounded-2xl text-amber-800 flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 text-amber-600 shrink-0" />
                  <span>
                    <strong>Lưu ý:</strong> Tin đăng này đang xuất bản. Khi bạn sửa nội dung, tin sẽ chuyển về trạng thái <strong>Chờ duyệt (PENDING)</strong> để Quản trị viên thẩm định lại.
                  </span>
                </div>
              )}

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Tiêu đề tin đăng *</label>
                <input
                  type="text"
                  required
                  value={editTitle}
                  onChange={(e) => setEditTitle(e.target.value)}
                  className="w-full p-3 bg-slate-50 border border-slate-200 rounded-xl text-xs sm:text-sm text-slate-900 focus:bg-white focus:ring-2 focus:ring-[#007AFF] focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Loại hình BĐS</label>
                  <select
                    value={editPropertyType}
                    onChange={(e) => setEditPropertyType(e.target.value)}
                    className="w-full p-3 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-900 focus:bg-white focus:outline-none"
                  >
                    <option value="APARTMENT">Chung cư / Căn hộ</option>
                    <option value="HOUSE">Nhà phố / Nhà riêng</option>
                    <option value="VILLA">Biệt thự (Villa)</option>
                    <option value="LAND">Đất nền</option>
                    <option value="OFFICE">Văn phòng</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Giá bán (VNĐ) *</label>
                  <input
                    type="number"
                    required
                    value={editPrice}
                    onChange={(e) => setEditPrice(e.target.value === '' ? '' : Number(e.target.value))}
                    className="w-full p-3 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-900 focus:bg-white focus:outline-none"
                  />
                  {editPrice ? (
                    <span className="text-[10px] text-[#007AFF] font-semibold mt-1 block">
                      ~ {(Number(editPrice) / 1e9).toFixed(2)} Tỷ VNĐ
                    </span>
                  ) : null}
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Diện tích (m²) *</label>
                  <input
                    type="number"
                    step="0.1"
                    required
                    value={editArea}
                    onChange={(e) => setEditArea(e.target.value === '' ? '' : Number(e.target.value))}
                    className="w-full p-3 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-900 focus:bg-white focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Phòng ngủ</label>
                  <input
                    type="number"
                    value={editBedrooms}
                    onChange={(e) => setEditBedrooms(e.target.value === '' ? '' : Number(e.target.value))}
                    className="w-full p-3 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-900 focus:bg-white focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Phòng tắm (WC)</label>
                  <input
                    type="number"
                    value={editBathrooms}
                    onChange={(e) => setEditBathrooms(e.target.value === '' ? '' : Number(e.target.value))}
                    className="w-full p-3 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-900 focus:bg-white focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Hướng nhà</label>
                  <select
                    value={editDirection}
                    onChange={(e) => setEditDirection(e.target.value)}
                    className="w-full p-3 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-900 focus:bg-white focus:outline-none"
                  >
                    <option value="DONG_NAM">Đông Nam</option>
                    <option value="DONG_BAC">Đông Bắc</option>
                    <option value="TAY_NAM">Tây Nam</option>
                    <option value="TAY_BAC">Tây Bắc</option>
                    <option value="DONG">Chính Đông</option>
                    <option value="TAY">Chính Tây</option>
                    <option value="NAM">Chính Nam</option>
                    <option value="BAC">Chính Bắc</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Pháp lý</label>
                  <select
                    value={editLegalStatus}
                    onChange={(e) => setEditLegalStatus(e.target.value)}
                    className="w-full p-3 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-900 focus:bg-white focus:outline-none"
                  >
                    <option value="SO_HONG">Sổ hồng riêng</option>
                    <option value="SO_DO">Sổ đỏ chính chủ</option>
                    <option value="HOP_DONG_MUA_BAN">Hợp đồng mua bán</option>
                    <option value="DANG_CHO_SO">Đang chờ cấp sổ</option>
                    <option value="KHAC">Khác</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Địa chỉ BĐS *</label>
                <input
                  type="text"
                  required
                  value={editAddress}
                  onChange={(e) => setEditAddress(e.target.value)}
                  className="w-full p-3 bg-slate-50 border border-slate-200 rounded-xl text-xs sm:text-sm text-slate-900 focus:bg-white focus:ring-2 focus:ring-[#007AFF] focus:outline-none"
                />
              </div>

              {/* Image Gallery Management in Edit Modal */}
              <div className="space-y-2.5 pt-2 border-t border-slate-200">
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <label className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
                    <ImageIcon className="w-4 h-4 text-[#007AFF]" />
                    <span>Bộ sưu tập hình ảnh ({editImages.length} ảnh)</span>
                  </label>
                  <label className="cursor-pointer inline-flex items-center gap-1 text-[11px] font-bold text-[#007AFF] hover:text-blue-800 bg-blue-50 hover:bg-blue-100 border border-blue-200 px-3 py-1 rounded-xl transition-colors">
                    <Upload className="w-3.5 h-3.5" />
                    <span>{isUploadingEditPhoto ? 'Đang thẩm định AI...' : '+ Thêm ảnh từ máy'}</span>
                    <input
                      type="file"
                      multiple
                      accept="image/*"
                      disabled={isUploadingEditPhoto}
                      onChange={handleAddEditPhoto}
                      className="hidden"
                    />
                  </label>
                </div>

                {/* Violation Alert Banner if album contains spam/ads */}
                {editImages.some((p) => p.rejection_risk === 'HIGH' || p.is_real_estate === false || p.roomTag === 'SPAM_OR_AD') && (
                  <div className="p-2.5 bg-red-50 border border-red-200 rounded-xl text-xs text-red-800 flex items-start gap-2">
                    <AlertTriangle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                    <div>
                      <p className="font-bold">Cảnh báo: Phát hiện hình ảnh vi phạm tiêu chuẩn!</p>
                      <p className="text-[11px] text-red-600 leading-relaxed">
                        AI nhận diện có ảnh quảng cáo hoặc không phải BĐS thực tế. Ảnh này có thể khiến tin bị Quản trị viên từ chối.
                      </p>
                    </div>
                  </div>
                )}

                {editImages.length === 0 ? (
                  <div className="p-4 border border-dashed border-slate-200 rounded-2xl text-center text-slate-400 text-xs">
                    Chưa có hình ảnh nào cho tin đăng này. Hãy bấm "+ Thêm ảnh từ máy" để tải lên.
                  </div>
                ) : (
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                    {editImages.map((img, idx) => {
                      const isViolation = img.rejection_risk === 'HIGH' || img.is_real_estate === false || img.roomTag === 'SPAM_OR_AD';
                      return (
                        <div
                          key={idx}
                          className={`relative rounded-2xl overflow-hidden border-2 flex flex-col justify-between bg-slate-50 transition-all ${
                            isViolation
                              ? 'border-red-500 bg-red-50 ring-2 ring-red-400/40'
                              : img.isThumbnail
                              ? 'border-[#007AFF] ring-2 ring-[#007AFF]/30'
                              : img.isBlurry
                              ? 'border-amber-400 bg-amber-50'
                              : 'border-slate-200 hover:border-slate-300'
                          }`}
                        >
                          <div className="relative h-24 w-full bg-slate-100 overflow-hidden">
                            <img
                              src={resolveImageUrl(img.url)}
                              alt={`Photo ${idx + 1}`}
                              className="w-full h-full object-cover"
                            />
                            {isViolation ? (
                              <span className="absolute top-1 left-1 bg-red-600 text-white text-[9px] font-black px-1.5 py-0.5 rounded-md flex items-center gap-0.5 animate-pulse z-10">
                                <AlertTriangle className="w-2.5 h-2.5" /> Không hợp lệ
                              </span>
                            ) : img.isThumbnail ? (
                              <span className="absolute top-1 left-1 bg-[#007AFF] text-white text-[9px] font-black px-1.5 py-0.5 rounded-md flex items-center gap-0.5 z-10">
                                <Star className="w-2.5 h-2.5 fill-current" /> Ảnh Bìa
                              </span>
                            ) : null}

                            <button
                              type="button"
                              onClick={() => handleRemoveEditPhoto(idx)}
                              className="absolute top-1 right-1 bg-black/60 hover:bg-red-600 text-white rounded-full p-1 transition-colors z-10 cursor-pointer"
                              title="Xóa ảnh này"
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          </div>

                          <div className="p-2 space-y-1.5 text-[10px]">
                            <select
                              value={img.roomTag || 'OTHER'}
                              onChange={(e) => handleEditRoomTagChange(idx, e.target.value)}
                              className={`text-[10px] font-bold rounded-lg px-1.5 py-0.5 border focus:outline-none w-full ${
                                isViolation
                                  ? 'bg-red-100 border-red-300 text-red-800'
                                  : 'border-slate-200 bg-white text-slate-800'
                              }`}
                            >
                              <option value="FACADE">Mặt tiền</option>
                              <option value="LIVING_ROOM">Phòng khách</option>
                              <option value="BEDROOM">Phòng ngủ</option>
                              <option value="KITCHEN">Phòng bếp</option>
                              <option value="BATHROOM">Phòng tắm / WC</option>
                              <option value="BALCONY">Ban công</option>
                              <option value="OTHER">Khu vực khác</option>
                              <option value="SPAM_OR_AD">Ảnh không hợp lệ</option>
                            </select>

                            <div className="flex items-center justify-between pt-0.5">
                              <span className={img.isBlurry ? 'text-amber-600 font-bold' : 'text-slate-400'}>
                                {img.blurScore ? `Độ nét: ${Math.round(img.blurScore)}đ` : ''}
                              </span>
                              {!img.isThumbnail && !isViolation && (
                                <button
                                  type="button"
                                  onClick={() => handleSetEditThumbnail(idx)}
                                  className="text-[#007AFF] hover:text-blue-800 font-bold cursor-pointer"
                                >
                                  Làm bìa
                                </button>
                              )}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Interactive map pin picker */}
              <div className="bg-slate-50 border border-slate-200 p-3 sm:p-4 rounded-2xl">
                <LocationPickerComponent
                  latitude={editLatitude}
                  longitude={editLongitude}
                  onChange={(lat, lon) => {
                    setEditLatitude(lat);
                    setEditLongitude(lon);
                  }}
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Mô tả bài đăng</label>
                <textarea
                  rows={5}
                  value={editDescription}
                  onChange={(e) => setEditDescription(e.target.value)}
                  className="w-full p-3 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-900 leading-relaxed focus:bg-white focus:ring-2 focus:ring-[#007AFF] focus:outline-none"
                />
              </div>

              </div>

              {/* Sticky Footer */}
              <div className="p-4 bg-slate-50 border-t border-slate-200 shrink-0 flex justify-end gap-2 sticky bottom-0 z-10">
                <Button
                  variant="secondary"
                  size="md"
                  onClick={() => setEditingItem(null)}
                >
                  Hủy bỏ
                </Button>
                <Button
                  variant="primary"
                  size="md"
                  type="submit"
                  loading={isEditSubmitting}
                  loadingText="Đang lưu..."
                  icon={<Save className="w-4 h-4" />}
                >
                  Lưu thay đổi
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

    </div>
  );
}
