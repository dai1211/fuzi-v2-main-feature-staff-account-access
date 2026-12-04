import React from 'react';
import { Menu, UploadCloud, Bot, LogOut } from 'lucide-react';
import { NavTab } from './Sidebar';

interface TopHeaderProps {
  currentTab: NavTab;
  onOpenMobileMenu: () => void;
  onOpenUpload: () => void;
  onToggleChat: () => void;
  isChatOpen: boolean;
  isStandaloneMode: boolean;
  canManage: boolean;
  username: string;
  onLogout: () => void;
}

const PAGE_LABELS: Record<NavTab, string> = {
  documents: '書類ポータル',
  search: 'AIナレッジ検索',
  upload: '書類取込・カメラOCR',
  trash: '削除（非表示書類管理）',
  contest: 'システム仕様・設計書',
};

export const TopHeader: React.FC<TopHeaderProps> = ({
  currentTab,
  onOpenMobileMenu,
  onOpenUpload,
  onToggleChat,
  isChatOpen,
  isStandaloneMode,
  canManage,
  username,
  onLogout,
}) => {
  return (
    <header className="sticky top-0 z-30 h-14 bg-white/95 backdrop-blur-xs border-b border-slate-200 shrink-0">
      <div className="h-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-6">
        {/* Left: Mobile Menu + Breadcrumb */}
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onOpenMobileMenu}
            aria-label="メニューを開く"
            className="lg:hidden p-2 -ml-2 text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition-colors"
          >
            <Menu className="w-5 h-5" />
          </button>

          <div className="flex items-center gap-2 text-sm min-w-0 whitespace-nowrap">
            <span className="hidden sm:inline text-slate-400 font-medium">
              {isStandaloneMode ? 'オフライン環境' : '校内閉域LAN'}
            </span>
            <span className="hidden sm:inline text-slate-300" aria-hidden="true">
              /
            </span>
            <span className="font-semibold text-slate-900 truncate">
              {PAGE_LABELS[currentTab]}
            </span>
          </div>
        </div>

        {/* Right: Primary Workspace Actions */}
        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={onToggleChat}
            className={`inline-flex items-center gap-1.5 h-11 px-4 text-sm font-semibold rounded-xl border shadow-sm transition-all whitespace-nowrap shrink-0 ${
              isChatOpen
                ? 'bg-gradient-to-r from-violet-600 to-indigo-600 text-white border-violet-600'
                : 'bg-gradient-to-r from-violet-50 to-indigo-50 text-violet-700 border-violet-200 hover:border-violet-400 hover:from-violet-100 hover:to-indigo-100'
            }`}
          >
            <Bot className="w-4 h-4 text-indigo-600" />
            <span>AIアシスタント</span>
          </button>

          {canManage && (
            <button
              type="button"
              onClick={onOpenUpload}
              className="inline-flex items-center gap-2 h-12 px-5 text-sm font-bold text-white bg-gradient-to-r from-emerald-500 via-teal-500 to-cyan-500 hover:from-emerald-600 hover:via-teal-600 hover:to-cyan-600 rounded-xl shadow-lg shadow-cyan-500/25 ring-2 ring-cyan-100 transition-all whitespace-nowrap shrink-0"
            >
              <UploadCloud className="w-4 h-4" />
              <span>新規書類取込</span>
            </button>
          )}
          <span className="hidden md:inline max-w-32 truncate text-xs text-slate-500">{username}</span>
          <button
            type="button"
            onClick={onLogout}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-600 hover:bg-slate-50"
          >
            <LogOut className="h-4 w-4" />
            <span className="hidden sm:inline">ログアウト</span>
          </button>
        </div>
      </div>
    </header>
  );
};
