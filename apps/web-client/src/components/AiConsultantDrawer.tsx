'use client';

import React, { useState, useRef, useEffect } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import {
  Bot, X, Send, Sparkles, Home, Scale, ExternalLink, RotateCcw,
  User, CheckCircle2, AlertCircle, Search, BarChart3, Wrench, Layers, Loader2,
  Building2, MapPin, ArrowUpRight, Bed, Bath, Maximize2, ChevronDown, ChevronUp
} from 'lucide-react';
import { askAiConsultant, askAiConsultantStream } from '../lib/api';
import { useBodyScrollLock } from '../hooks/useBodyScrollLock';

export interface ExecutedTool {
  name: string;
  label: string;
  args?: any;
  summary?: string;
}

interface Message {
  role: 'user' | 'assistant';
  content: string;
  executed_tools?: ExecutedTool[];
}

export default function AiConsultantDrawer() {
  const [isOpen, setIsOpen] = useState(false);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [isSuggestedCollapsed, setIsSuggestedCollapsed] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const [progressPercent, setProgressPercent] = useState<number>(15);
  const [agentStatus, setAgentStatus] = useState<{
    step: number;
    text: string;
    iconType: 'sparkles' | 'search' | 'scale' | 'chart' | 'layers' | 'bot';
  }>({
    step: 1,
    text: 'Đang kết nối & phân tích yêu cầu...',
    iconType: 'sparkles'
  });

  const [messages, setMessages] = useState<Message[]>([
    {
      role: 'assistant',
      content: '👋 **Xin chào!** Tôi là Trợ lý AI Khám phá Bất Động Sản TP.HCM.\n\nTôi có thể giúp bạn:\n* 💰 **Tìm nhà theo ngân sách & khu vực** (VD: *"Có 4 tỷ nên mua nhà khu vực nào?"*)\n* 🏥 **Phân tích tiện ích ngoại khu** (gần trường học, bệnh viện, chợ, Metro)\n* 🎯 **Lọc theo tiêu chí chi tiết** (số phòng ngủ, diện tích, chung cư hoặc nhà riêng)\n\nBạn đang tìm kiếm bất động sản tại khu vực hoặc tầm tài chính nào?'
    }
  ]);
  const [suggestedListings, setSuggestedListings] = useState<any[]>([]);

  useEffect(() => {
    if (isOpen) {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, loading, isOpen]);

  // Lock body scroll safely with stack-aware hook
  useBodyScrollLock(isOpen);

  // Close drawer on ESC key
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen) {
        setIsOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen]);

  // Open drawer via custom event from anywhere in the app
  useEffect(() => {
    const handleOpenAi = (e: any) => {
      setIsOpen(true);
      if (e.detail?.message) {
        setInput(e.detail.message);
      }
    };
    window.addEventListener('open-ai-consultant', handleOpenAi);
    return () => window.removeEventListener('open-ai-consultant', handleOpenAi);
  }, []);

  const renderStatusIcon = (type: string) => {
    switch (type) {
      case 'search':
        return <Search className="w-3.5 h-3.5 text-primary animate-pulse" />;
      case 'scale':
        return <Scale className="w-3.5 h-3.5 text-amber-500 animate-pulse" />;
      case 'chart':
        return <BarChart3 className="w-3.5 h-3.5 text-emerald-500 animate-pulse" />;
      case 'layers':
        return <Layers className="w-3.5 h-3.5 text-blue-500 animate-pulse" />;
      case 'bot':
        return <Bot className="w-3.5 h-3.5 text-primary animate-pulse" />;
      case 'sparkles':
      default:
        return <Sparkles className="w-3.5 h-3.5 text-primary animate-pulse" />;
    }
  };

  const handleSend = async (textToSend?: string) => {
    const query = textToSend || input;
    if (!query.trim() || loading) return;

    const newMsgs: Message[] = [...messages, { role: 'user', content: query }];
    setMessages(newMsgs);
    setInput('');
    setLoading(true);
    setProgressPercent(15);

    // Initial status
    setAgentStatus({
      step: 1,
      text: 'Đang phân tích câu hỏi & lập kế hoạch...',
      iconType: 'sparkles'
    });

    let active = true;
    const lowerQ = query.toLowerCase();
    let step2DefaultText = 'Đang tìm kiếm căn hộ & dự án phù hợp...';
    let step2DefaultIcon: 'search' | 'scale' | 'chart' = 'search';

    if (lowerQ.includes('so sánh') || lowerQ.includes('khác nhau') || lowerQ.includes('hơn')) {
      step2DefaultText = 'Đang đối chiếu thông số các bất động sản...';
      step2DefaultIcon = 'scale';
    } else if (lowerQ.includes('thống kê') || lowerQ.includes('trung bình') || lowerQ.includes('giá m2') || lowerQ.includes('thị trường')) {
      step2DefaultText = 'Đang tra cứu dữ liệu giá & biến động thị trường...';
      step2DefaultIcon = 'chart';
    }

    // Continuous smooth ticker running every 100ms
    const progressTicker = setInterval(() => {
      if (!active) return;
      setProgressPercent((prev) => {
        if (prev < 38) return Math.min(38, prev + 1.2);
        if (prev < 68) return Math.min(68, prev + 0.9);
        if (prev < 90) return Math.min(90, prev + 0.5);
        return prev;
      });
    }, 100);

    // Active stage milestone triggers
    const timer1 = setTimeout(() => {
      if (active) {
        setAgentStatus((prev) => (prev.step < 2 ? {
          step: 2,
          text: step2DefaultText,
          iconType: step2DefaultIcon
        } : prev));
        setProgressPercent((prev) => Math.max(prev, 42));
      }
    }, 900);

    const timer2 = setTimeout(() => {
      if (active) {
        setAgentStatus((prev) => (prev.step < 3 ? {
          step: 3,
          text: 'Đang tổng hợp dữ liệu & chuẩn bị câu trả lời...',
          iconType: 'layers'
        } : prev));
        setProgressPercent((prev) => Math.max(prev, 72));
      }
    }, 2200);

    const clearTimers = () => {
      active = false;
      clearInterval(progressTicker);
      clearTimeout(timer1);
      clearTimeout(timer2);
    };

    try {
      const data = await askAiConsultantStream(newMsgs, undefined, (progress) => {
        if (!active) return;
        const targetStep = Math.max(progress.step, 1);
        setAgentStatus({
          step: targetStep,
          text: progress.text,
          iconType: progress.iconType,
        });
        if (targetStep === 2) setProgressPercent((prev) => Math.max(prev, 45));
        if (targetStep === 3) setProgressPercent((prev) => Math.max(prev, 75));
        if (targetStep === 4) setProgressPercent(100);
      });

      if (data && data.reply) {
        clearTimers();
        setProgressPercent(100);
        setAgentStatus({
          step: 4,
          text: 'Đã hoàn tất câu trả lời tư vấn!',
          iconType: 'bot',
        });
        await new Promise((r) => setTimeout(r, 450));

        setMessages([
          ...newMsgs,
          {
            role: 'assistant',
            content: data.reply,
            executed_tools: data.executed_tools || []
          }
        ]);
        if (data.suggested_listings && data.suggested_listings.length > 0) {
          setSuggestedListings(data.suggested_listings);
          setIsSuggestedCollapsed(false);
        }
      }
    } catch (err: any) {
      clearTimers();
      // Automatic fallback to standard request if SSE stream drops
      try {
        const data = await askAiConsultant(newMsgs);
        if (data && data.reply) {
          setProgressPercent(100);
          setAgentStatus({
            step: 4,
            text: 'Đã hoàn tất câu trả lời tư vấn!',
            iconType: 'bot',
          });
          await new Promise((r) => setTimeout(r, 350));

          setMessages([
            ...newMsgs,
            {
              role: 'assistant',
              content: data.reply,
              executed_tools: data.executed_tools || []
            }
          ]);
          if (data.suggested_listings && data.suggested_listings.length > 0) {
            setSuggestedListings(data.suggested_listings);
            setIsSuggestedCollapsed(false);
          }
          return;
        }
      } catch (fallbackErr) {}

      setMessages([
        ...newMsgs,
        { role: 'assistant', content: '⚠️ **Không thể kết nối máy chủ AI.** Vui lòng thử lại sau giây lát.' }
      ]);
    } finally {
      clearTimers();
      setLoading(false);
    }
  };

  const handleResetChat = () => {
    setMessages([
      {
        role: 'assistant',
        content: 'Cuộc trò chuyện đã được làm mới. Tôi sẵn sàng hỗ trợ bạn tìm kiếm hoặc so sánh BĐS tại TP.HCM!'
      }
    ]);
    setSuggestedListings([]);
  };

  return (
    <>
      {/* Floating Trigger Button - Apple HIG Capsule */}
      <button
        type="button"
        onClick={() => setIsOpen(true)}
        aria-label="Hỏi AI Tư Vấn BĐS"
        className="fixed bottom-6 right-6 z-40 flex items-center gap-2.5 px-5 py-3.5 rounded-full bg-primary hover:bg-primary-hover active:bg-primary-active text-white font-semibold shadow-lg shadow-primary/25 border border-white/20 active:scale-95 transition-all duration-200 group"
      >
        <div className="relative">
          <Sparkles className="w-5 h-5 text-white/95 group-hover:scale-110 group-hover:rotate-12 transition-transform" />
          <span className="absolute -top-1 -right-1 w-2 h-2 bg-white rounded-full animate-ping" />
          <span className="absolute -top-1 -right-1 w-2 h-2 bg-emerald-400 rounded-full" />
        </div>
        <span className="text-xs sm:text-sm tracking-tight font-semibold">Tư vấn cùng AI</span>
      </button>

      {/* Drawer Overlay & Panel with Slide in/out animation */}
      <div
        id="ai-consultant-drawer"
        role="dialog"
        aria-modal="true"
        aria-label="AI Real Estate Consultant"
        aria-hidden={!isOpen}
        onClick={() => setIsOpen(false)}
        onTouchMove={(e) => e.preventDefault()}
        className={`fixed inset-0 z-[150] flex justify-end bg-slate-900/50 backdrop-blur-xs transition-all duration-300 ease-in-out cursor-pointer touch-none overscroll-none ${
          isOpen ? 'opacity-100 pointer-events-auto visible' : 'opacity-0 pointer-events-none invisible'
        }`}
      >
        <div
          onClick={(e) => e.stopPropagation()}
          className={`w-full sm:max-w-xl h-full bg-slate-50 shadow-2xl flex flex-col border-0 cursor-default transform transition-transform duration-300 ease-in-out overscroll-contain ${
            isOpen ? 'translate-x-0' : 'translate-x-full'
          }`}
        >
            {/* Header */}
            <div className="p-4 border-b border-slate-800/80 bg-slate-900/95 backdrop-blur-md text-white flex items-center justify-between shadow-sm shrink-0">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-primary to-sky-500 flex items-center justify-center text-white shadow-lg shadow-primary/25 shrink-0">
                  <Sparkles className="w-5 h-5 text-white" />
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <h3 className="font-bold text-sm sm:text-base tracking-tight text-white truncate">AI Real Estate Consultant</h3>
                    <span className="text-[10px] bg-primary/25 text-sky-300 border border-primary/40 px-2 py-0.5 rounded-full font-bold uppercase tracking-wider shrink-0">
                      TP.HCM
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-400 truncate flex items-center gap-1.5 mt-0.5">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse inline-block" />
                    Dữ liệu nhà đất thực tế TP.HCM • Trợ lý AI
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1 shrink-0">
                <button
                  onClick={handleResetChat}
                  title="Làm mới đoạn chat"
                  aria-label="Làm mới đoạn chat"
                  className="p-2 rounded-xl hover:bg-white/10 text-slate-400 hover:text-white transition-colors"
                >
                  <RotateCcw className="w-4 h-4" />
                </button>
                <button
                  onClick={() => setIsOpen(false)}
                  aria-label="Đóng trợ lý AI"
                  title="Đóng trợ lý AI"
                  className="p-2 rounded-xl hover:bg-white/10 text-slate-400 hover:text-white transition-colors"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>


            {/* Messages Scroll Area */}
            <div className="flex-1 overflow-y-auto p-2.5 sm:p-4 space-y-3.5 sm:space-y-4">
              {messages.map((m, idx) => (
                <div
                  key={idx}
                  className={`flex gap-2 sm:gap-3 ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}
                >
                  {/* Assistant Avatar */}
                  {m.role === 'assistant' && (
                    <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg sm:rounded-xl bg-gradient-to-tr from-primary to-sky-500 text-white flex items-center justify-center shrink-0 shadow-xs mt-0.5">
                      <Sparkles className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-white" />
                    </div>
                  )}

                  {/* Message Bubble */}
                  <div
                    className={`text-xs leading-relaxed transition-all min-w-0 ${
                      m.role === 'user'
                        ? 'max-w-[90%] sm:max-w-[82%] bg-primary text-white rounded-2xl rounded-tr-none px-3.5 py-2.5 sm:px-4 sm:py-3 shadow-sm font-medium'
                        : 'flex-1 max-w-full sm:max-w-[90%] bg-white text-slate-800 rounded-2xl rounded-tl-none p-3 sm:p-4.5 shadow-2xs border border-slate-200/80 space-y-2'
                    }`}
                  >
                    {m.role === 'user' ? (
                      <div className="whitespace-pre-wrap break-words">{m.content}</div>
                    ) : (
                      <>
                        {m.executed_tools && m.executed_tools.length > 0 && (
                          <div className="pb-2.5 mb-2 border-b border-slate-100 flex flex-wrap gap-1.5 items-center">
                            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1 w-full sm:w-auto">
                              <Sparkles className="w-3 h-3 text-primary shrink-0" /> Dữ liệu đã đối chiếu:
                            </span>
                            {m.executed_tools.map((tool, idx) => (
                              <span
                                key={idx}
                                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-50 border border-slate-200/80 text-[11px] text-slate-700 font-medium shadow-2xs max-w-full"
                                title={tool.summary || tool.label}
                              >
                                {tool.name === 'search_listings' && <Search className="w-3 h-3 text-primary shrink-0" />}
                                {tool.name === 'get_market_statistics' && <BarChart3 className="w-3 h-3 text-emerald-600 shrink-0" />}
                                {tool.name === 'compare_listings' && <Scale className="w-3 h-3 text-amber-600 shrink-0" />}
                                {tool.name === 'get_listing_details' && <Home className="w-3 h-3 text-blue-600 shrink-0" />}
                                <span className="font-semibold text-slate-800 whitespace-nowrap">{tool.label}</span>
                                {tool.summary && <span className="text-slate-400 text-[10px] hidden md:inline truncate max-w-[200px]">• {tool.summary}</span>}
                              </span>
                            ))}
                          </div>
                        )}
                        {/* Rich Markdown Renderer */}
                        <ReactMarkdown
                        remarkPlugins={[remarkGfm]}
                        components={{
                          table: ({ children }) => (
                            <div className="overflow-x-auto my-2 rounded-xl border border-slate-200/80 bg-white shadow-2xs w-full">
                              <table className="w-full min-w-full divide-y divide-slate-200 text-[11px] text-left">
                                {children}
                              </table>
                            </div>
                          ),
                          thead: ({ children }) => (
                            <thead className="bg-slate-100/90 text-slate-700 font-bold uppercase tracking-wider text-[10px] border-b border-slate-200">
                              {children}
                            </thead>
                          ),
                          tbody: ({ children }) => (
                            <tbody className="divide-y divide-slate-100 bg-white text-slate-700">
                              {children}
                            </tbody>
                          ),
                          tr: ({ children }) => (
                            <tr className="hover:bg-primary/[0.04] transition-colors">
                              {children}
                            </tr>
                          ),
                          th: ({ children }) => (
                            <th className="px-2.5 sm:px-3.5 py-2 text-slate-800 font-bold whitespace-nowrap text-[10px] sm:text-[11px]">
                              {children}
                            </th>
                          ),
                          td: ({ children }) => (
                            <td className="px-2.5 sm:px-3.5 py-2 text-slate-600 leading-snug align-middle text-[11px]">
                              {children}
                            </td>
                          ),
                          h1: ({ children }) => (
                            <h1 className="text-base font-extrabold text-slate-900 border-b border-slate-100 pb-1.5 mb-2 mt-2.5 text-primary flex items-center gap-2">
                              {children}
                            </h1>
                          ),
                          h2: ({ children }) => (
                            <h2 className="text-sm font-bold text-slate-900 border-b border-slate-100 pb-1 mb-2 mt-2.5">
                              {children}
                            </h2>
                          ),
                          h3: ({ children }) => (
                            <h3 className="text-xs sm:text-sm font-bold text-slate-900 mt-2.5 mb-1.5 flex items-center gap-1.5 text-primary">
                              <Building2 className="w-3.5 h-3.5 text-primary shrink-0" />
                              <span>{children}</span>
                            </h3>
                          ),
                          h4: ({ children }) => (
                            <h4 className="text-xs font-bold text-slate-800 mt-2 mb-1 flex items-center gap-1.5">
                              <span className="w-1.5 h-1.5 rounded-full bg-primary inline-block" />
                              <span>{children}</span>
                            </h4>
                          ),
                          p: ({ children }) => (
                            <p className="my-1.5 leading-relaxed text-slate-700 text-xs sm:text-[13px] break-words">{children}</p>
                          ),
                          strong: ({ children }) => (
                            <strong className="font-bold text-slate-900">{children}</strong>
                          ),
                          ul: ({ children }) => (
                            <ul className="space-y-1 my-1.5 pl-2.5 sm:pl-3 border-l-2 border-primary/20 bg-slate-50/50 p-2 sm:p-2.5 rounded-r-xl">
                              {children}
                            </ul>
                          ),
                          ol: ({ children }) => (
                            <ol className="space-y-1 my-1.5 pl-4 list-decimal text-slate-700 text-xs">{children}</ol>
                          ),
                          li: ({ children }) => {
                            const textContent = React.Children.toArray(children)
                              .map((child: any) => (typeof child === 'string' ? child : child?.props?.children || ''))
                              .join(' ');
                            const isPoiLine = textContent.includes('Tiện ích') || /cách \d+m/i.test(textContent);

                            if (isPoiLine) {
                              return (
                                <li className="leading-relaxed text-xs my-1 p-1.5 px-2 bg-blue-50/80 border border-blue-200/60 rounded-xl flex items-center gap-1.5 text-blue-950 font-medium shadow-2xs">
                                  <span className="text-[#007AFF] font-bold shrink-0">🏪</span>
                                  <span className="flex-1 break-words">{children}</span>
                                </li>
                              );
                            }

                            return (
                              <li className="leading-relaxed text-slate-700 text-xs flex items-start gap-1.5">
                                <span className="text-primary font-bold mt-0.5">•</span>
                                <span className="flex-1 break-words">{children}</span>
                              </li>
                            );
                          },
                          blockquote: ({ children }) => (
                            <blockquote className="my-2 p-2.5 sm:p-3 bg-primary/[0.04] border-l-3 border-primary rounded-r-xl text-slate-800 font-medium not-italic text-xs shadow-2xs break-words">
                              {children}
                            </blockquote>
                          ),
                          hr: () => <hr className="my-2.5 border-slate-100" />,
                          a: ({ href, children }) => {
                            const isListingLink = href?.includes('/listings/');
                            if (isListingLink) {
                              return (
                                <a
                                  href={href}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 my-1 rounded-lg bg-primary hover:bg-primary-hover active:scale-95 text-white font-semibold text-xs shadow-xs hover:shadow transition-all group/btn"
                                >
                                  <span>{children}</span>
                                  <ArrowUpRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-transform" />
                                </a>
                              );
                            }
                            return (
                              <a
                                href={href}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 font-semibold text-primary hover:underline my-0.5 break-words"
                              >
                                <span>{children}</span>
                                <ExternalLink className="w-3 h-3 text-primary shrink-0" />
                              </a>
                            );
                          },
                        }}
                      >
                        {m.content}
                      </ReactMarkdown>
                      </>
                    )}
                  </div>

                  {/* User Avatar */}
                  {m.role === 'user' && (
                    <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg sm:rounded-xl bg-slate-800 text-white flex items-center justify-center shrink-0 shadow-xs mt-0.5">
                      <User className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                    </div>
                  )}
                </div>
              ))}

              {/* Agent Thinking & Dynamic Tool Calling Indicator */}
              {loading && (
                <div className="flex gap-2 sm:gap-3 justify-start items-start animate-fade-in">
                  <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg sm:rounded-xl bg-gradient-to-tr from-primary to-sky-500 text-white flex items-center justify-center shrink-0 shadow-xs mt-0.5">
                    <Sparkles className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-white animate-pulse" />
                  </div>
                  <div className="flex-1 min-w-0 bg-white border border-slate-200/90 rounded-2xl rounded-tl-none p-3 sm:p-4 shadow-xs space-y-2.5 sm:space-y-3">
                    {/* Header with real-time percentage */}
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5">
                        <span className="relative flex h-2.5 w-2.5">
                          <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-primary opacity-75"></span>
                          <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-primary"></span>
                        </span>
                        <span className="text-[11px] font-bold uppercase tracking-wider text-slate-700">Trợ lý AI đang tư duy</span>
                      </div>
                      <span className="text-[11px] font-extrabold text-primary bg-primary/10 px-2.5 py-0.5 rounded-full border border-primary/20">
                        {Math.round(progressPercent)}% • Bước {agentStatus.step}/4
                      </span>
                    </div>

                    {/* Smooth Continuous Progress Bar */}
                    <div className="w-full bg-slate-100 rounded-full h-2 overflow-hidden">
                      <div
                        className="bg-gradient-to-r from-primary via-indigo-500 to-sky-500 h-full rounded-full transition-all duration-200 ease-out"
                        style={{ width: `${Math.min(100, Math.max(8, progressPercent))}%` }}
                      />
                    </div>

                    {/* 4-Step Checklist Timeline */}
                    <div className="grid grid-cols-1 gap-1.5 pt-0.5">
                      {[
                        { s: 1, name: 'Phân tích câu hỏi & lập kế hoạch' },
                        { s: 2, name: 'Tra cứu & đối chiếu dữ liệu BĐS' },
                        { s: 3, name: 'Tổng hợp số liệu & phân tích chuyên sâu' },
                        { s: 4, name: 'Hoàn thiện câu trả lời tư vấn' },
                      ].map((stepItem) => {
                        const isDone = agentStatus.step > stepItem.s || progressPercent >= 100;
                        const isCurrent = agentStatus.step === stepItem.s && progressPercent < 100;
                        return (
                          <div
                            key={stepItem.s}
                            className={`flex items-center gap-2 text-[11px] py-1 px-2 rounded-lg transition-all ${
                              isCurrent
                                ? 'bg-primary/5 text-primary font-semibold border border-primary/20 shadow-2xs'
                                : isDone
                                ? 'text-emerald-700 font-medium'
                                : 'text-slate-400 opacity-60'
                            }`}
                          >
                            {isDone ? (
                              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                            ) : isCurrent ? (
                              <Loader2 className="w-3.5 h-3.5 text-primary animate-spin shrink-0" />
                            ) : (
                              <div className="w-3.5 h-3.5 rounded-full border border-slate-300 shrink-0 flex items-center justify-center text-[9px] text-slate-400">
                                {stepItem.s}
                              </div>
                            )}
                            <span className="truncate">{stepItem.name}</span>
                          </div>
                        );
                      })}
                    </div>

                    {/* Live Dynamic Action Text */}
                    <div className="flex items-center gap-2 text-xs font-medium text-slate-700 bg-slate-50 border border-slate-100 rounded-xl px-2.5 sm:px-3 py-2 transition-all duration-300">
                      {renderStatusIcon(agentStatus.iconType)}
                      <span className="leading-snug text-[11px] transition-all duration-300 break-words line-clamp-2">{agentStatus.text}</span>
                    </div>
                  </div>
                </div>
              )}
              <div ref={messagesEndRef} />
            </div>

            {/* Suggested Listings Bottom Cards - Modern PropTech Carousel */}
            {suggestedListings.length > 0 && (
              <div className="p-2.5 sm:p-3 bg-white border-t border-slate-200/80 shrink-0 shadow-xs transition-all">
                <div className="text-xs font-bold text-slate-800 flex items-center justify-between">
                  <span className="flex items-center gap-1.5 text-slate-900 font-bold">
                    <Sparkles className="w-3.5 h-3.5 text-primary" />
                    <span>Căn nhà đề xuất phù hợp:</span>
                    <span className="text-[10px] bg-primary/10 text-primary px-1.5 py-0.2 rounded-full font-bold">
                      {suggestedListings.length}
                    </span>
                  </span>
                  <button
                    type="button"
                    onClick={() => setIsSuggestedCollapsed(!isSuggestedCollapsed)}
                    className="flex items-center gap-1 text-[11px] font-semibold text-slate-600 hover:text-primary px-2.5 py-1 rounded-lg hover:bg-slate-100 transition-all active:scale-95 border border-slate-200/60"
                    title={isSuggestedCollapsed ? 'Mở rộng danh sách đề xuất' : 'Thu gọn danh sách đề xuất'}
                  >
                    <span>{isSuggestedCollapsed ? 'Mở rộng' : 'Thu gọn'}</span>
                    {isSuggestedCollapsed ? (
                      <ChevronUp className="w-3.5 h-3.5 text-primary" />
                    ) : (
                      <ChevronDown className="w-3.5 h-3.5 text-slate-500" />
                    )}
                  </button>
                </div>

                {!isSuggestedCollapsed && (
                  <div className="flex gap-2.5 overflow-x-auto pb-1 mt-2 scrollbar-none transition-all">
                    {suggestedListings.map((item) => (
                      <a
                        key={item.id}
                        href={`/listings/${item.id}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="w-[190px] sm:w-[210px] min-w-[190px] sm:min-w-[210px] bg-white hover:bg-slate-50 rounded-xl border border-slate-200/80 hover:border-primary/50 shadow-2xs hover:shadow-md transition-all duration-200 flex flex-col justify-between overflow-hidden group cursor-pointer"
                      >
                        {/* Thumbnail with Price Overlay */}
                        <div className="h-24 w-full relative overflow-hidden bg-slate-100">
                          {item.thumbnail_url ? (
                            <img
                              src={item.thumbnail_url}
                              alt={item.title}
                              className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                            />
                          ) : (
                            <div className="w-full h-full flex flex-col items-center justify-center bg-gradient-to-tr from-slate-800 via-slate-800 to-slate-700 text-white/80 group-hover:scale-105 transition-transform duration-300">
                              <Building2 className="w-7 h-7 text-white/40 mb-0.5" />
                              <span className="text-[9px] uppercase tracking-wider font-semibold text-white/60">
                                {item.property_type || 'Bất động sản'}
                              </span>
                            </div>
                          )}
                          <div className="absolute bottom-1.5 left-1.5 bg-slate-950/85 backdrop-blur-md text-white font-extrabold text-[11px] px-2 py-0.5 rounded-md border border-white/10 shadow-xs">
                            {(item.price / 1_000_000_000).toFixed(2)} Tỷ VNĐ
                          </div>
                        </div>

                        {/* Content Body */}
                        <div className="p-2.5 flex-1 flex flex-col justify-between">
                          <div>
                            <h4 className="font-bold text-slate-800 text-xs line-clamp-2 leading-snug group-hover:text-primary transition-colors">
                              {item.title}
                            </h4>
                            {item.address && (
                              <p className="text-slate-400 text-[10px] truncate mt-1 flex items-center gap-1">
                                <MapPin className="w-2.5 h-2.5 shrink-0 text-slate-400" />
                                <span className="truncate">{item.address}</span>
                              </p>
                            )}
                            {item.nearest_poi && (
                              <div className="mt-1.5 flex items-center gap-1 text-[10px] font-semibold text-[#007AFF] bg-blue-50/90 border border-blue-100 px-2 py-0.5 rounded-full w-fit max-w-full shadow-2xs">
                                <span className="shrink-0 text-[11px]">📍</span>
                                <span className="truncate">{item.nearest_poi}</span>
                              </div>
                            )}
                          </div>

                          <div className="text-slate-500 text-[10px] font-medium pt-2 mt-2 border-t border-slate-100 flex items-center justify-between">
                            <span className="flex items-center gap-1">
                              <span>{item.area}m²</span>
                              {item.bedrooms ? (
                                <>
                                  <span className="text-slate-300">•</span>
                                  <span>{item.bedrooms}PN</span>
                                </>
                              ) : null}
                            </span>
                            <div className="w-5 h-5 rounded-md bg-slate-100 group-hover:bg-primary group-hover:text-white text-slate-500 flex items-center justify-center transition-colors">
                              <ArrowUpRight className="w-3 h-3" />
                            </div>
                          </div>
                        </div>
                      </a>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* Input Footer with Safe-Area Inset Bottom */}
            <div className="p-2.5 sm:p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] bg-white/95 backdrop-blur-md border-t border-slate-200/80 shrink-0">
              <div className="relative flex items-center bg-slate-100/90 hover:bg-slate-100 focus-within:bg-white border border-slate-200 focus-within:border-primary/50 focus-within:ring-3 focus-within:ring-primary/10 rounded-2xl p-1 pl-3 sm:pl-3.5 transition-all shadow-2xs">
                <input
                  type="text"
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && handleSend()}
                  placeholder="Nhập câu hỏi tư vấn, ngân sách, hoặc yêu cầu so sánh..."
                  className="flex-1 bg-transparent border-none text-base sm:text-sm text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-0 min-w-0"
                />
                <button
                  onClick={() => handleSend()}
                  disabled={loading || !input.trim()}
                  className="px-3 sm:px-4 py-2 bg-primary hover:bg-primary-hover active:bg-primary-active text-white font-semibold rounded-xl text-xs transition-all shadow-xs hover:shadow disabled:opacity-40 disabled:cursor-not-allowed flex items-center gap-1.5 shrink-0 active:scale-95"
                >
                  <span className="hidden sm:inline">Gửi</span>
                  <Send className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>
        </div>
    </>
  );
}
