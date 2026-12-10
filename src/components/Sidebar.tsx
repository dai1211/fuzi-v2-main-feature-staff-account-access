import React from 'react';
import {
  FileText,
  UploadCloud,
  BookOpen,
  CircleHelp,
  Server,
  Bot,
  X,
  Trash2,
  Settings,
  Monitor,
  Tablet,
  ClipboardList,
} from 'lucide-react';
import { DeviceLayout } from '../types';

export type NavTab = 'documents' | 'upload' | 'trash' | 'contest' | 'guide' | 'audit';

interface SidebarProps {
  deviceLayout: DeviceLayout;
  setDeviceLayout: (layout: DeviceLayout) => void;
  currentTab: NavTab;
  setCurrentTab: (tab: NavTab) => void;
  onOpenDiagnostics: () => void;
  onOpenChat: () => void;
  isStandaloneMode: boolean;
  isMobileOpen: boolean;
  onCloseMobile: () => void;
  showTrashCorner: boolean;
  deletedCount: number;
  canManage: boolean;
}

export const Sidebar: React.FC<SidebarProps> = ({
  deviceLayout,
  setDeviceLayout,
  currentTab,
  setCurrentTab,
  onOpenDiagnostics,
  onOpenChat,
  isStandaloneMode,
  isMobileOpen,
  onCloseMobile,
  showTrashCorner,
  deletedCount,
  canManage,
}) => {
  const primaryNav: { id: NavTab; label: string; icon: React.ReactNode }[] = [
    {
      id: 'documents',
      label: '書類ポータル',
      icon: <FileText className="w-4 h-4 shrink-0" />,
    },
    {
      id: 'upload',
      label: '書類取込・OCR',
      icon: <UploadCloud className="w-4 h-4 shrink-0" />,
    },
  ];

  const toolNav: { id: NavTab; label: string; icon: React.ReactNode }[] = [
    {
      id: 'guide',
      label: '使い方',
      icon: <CircleHelp className="w-4 h-4 shrink-0" />,
    },
    {
      id: 'contest',
      label: 'システム仕様・設計書',
      icon: <BookOpen className="w-4 h-4 shrink-0" />,
    },
    {
      id: 'audit',
      label: '操作ログ',
      icon: <ClipboardList className="w-4 h-4 shrink-0" />,
    },
  ];

  const handleSelectTab = (tab: NavTab) => {
    setCurrentTab(tab);
    onCloseMobile();
  };

  const sidebarContent = (
    <div className="flex flex-col h-full bg-white border-r border-slate-200 w-64 select-none">
      {/* Brand Header */}
      <div className="h-14 px-4 border-b border-slate-200 flex items-center justify-between shrink-0">
        <button
          type="button"
          onClick={() => handleSelectTab('documents')}
          className="flex items-center gap-2.5 text-left min-w-0"
        >
          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-violet-500 via-indigo-500 to-cyan-500 flex items-center justify-center text-white shrink-0 shadow-md">
            <FileText className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <div className="text-sm font-bold text-slate-900 tracking-tight truncate">
              紙対応
            </div>
            <div className="text-[11px] text-slate-500 truncate">
              学校書類管理ポータル
            </div>
          </div>
        </button>

        <button
          type="button"
          onClick={onCloseMobile}
          aria-label="メニューを閉じる"
          className={`min-h-11 min-w-11 inline-flex items-center justify-center p-2 text-slate-400 hover:text-slate-700 rounded-md ${
            deviceLayout === 'tablet' ? '' : 'hidden'
          }`}
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Navigation Sections */}
      <div className="flex-1 overflow-y-auto px-3 py-4 space-y-6">
        {/* Group 1: Main Operations */}
        <div>
          <div className="px-3 mb-2 text-[11px] font-semibold text-slate-400 tracking-wide">
            書類業務
          </div>
          <nav className="space-y-1" aria-label="メインナビゲーション">
            {primaryNav.filter((item) => canManage || item.id !== 'upload').map((item) => {
              const active = currentTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleSelectTab(item.id)}
                  aria-current={active ? 'page' : undefined}
                  className={`w-full min-h-11 flex items-center gap-2.5 px-3 py-2 rounded-lg text-[13px] transition-colors whitespace-nowrap ${
                    active
                      ? 'bg-indigo-50 text-indigo-700 font-semibold'
                      : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50 font-medium'
                  }`}
                >
                  <span className={active ? 'text-indigo-600' : 'text-slate-400'}>
                    {item.icon}
                  </span>
                  <span className="truncate">{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        {/* Group 2: Security & Documentation */}
        <div>
          <div className="px-3 mb-2 text-[11px] font-semibold text-slate-400 tracking-wide">
            使い方・システム情報
          </div>
          <nav className="space-y-1" aria-label="検証および仕様ナビゲーション">
            {toolNav.filter((item) => canManage || item.id !== 'audit').map((item) => {
              const active = currentTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleSelectTab(item.id)}
                  aria-current={active ? 'page' : undefined}
                  className={`w-full min-h-11 flex items-center gap-2.5 px-3 py-2 rounded-lg text-[13px] transition-colors whitespace-nowrap ${
                    active
                      ? 'bg-indigo-50 text-indigo-700 font-semibold'
                      : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50 font-medium'
                  }`}
                >
                  <span className={active ? 'text-indigo-600' : 'text-slate-400'}>
                    {item.icon}
                  </span>
                  <span className="truncate">{item.label}</span>
                </button>
              );
            })}

            <button
              type="button"
              onClick={() => {
                onOpenChat();
                onCloseMobile();
              }}
              className="w-full min-h-11 flex items-center gap-2.5 px-3 py-2 rounded-lg text-[13px] text-slate-600 hover:text-slate-900 hover:bg-slate-50 font-medium transition-colors whitespace-nowrap"
            >
              <Bot className="w-4 h-4 text-slate-400 shrink-0" />
              <span className="truncate">AI対話アシスタント</span>
            </button>

            {canManage && showTrashCorner && (
              <button
                type="button"
                onClick={() => handleSelectTab('trash')}
                aria-current={currentTab === 'trash' ? 'page' : undefined}
                className={`w-full min-h-11 flex items-center justify-between gap-2.5 px-3 py-2 rounded-lg text-[13px] transition-colors whitespace-nowrap ${
                  currentTab === 'trash'
                    ? 'bg-rose-50 text-rose-700 font-semibold'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50 font-medium'
                }`}
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  <Trash2
                    className={`w-4 h-4 shrink-0 ${
                      currentTab === 'trash' ? 'text-rose-600' : 'text-slate-400'
                    }`}
                  />
                  <span className="truncate">削除</span>
                </span>
                <span className="font-mono tabular-nums text-[11px] text-slate-500">
                  {deletedCount}
                </span>
              </button>
            )}
          </nav>
        </div>
      </div>

      <div className="p-3 border-t border-slate-200 bg-slate-50/70 shrink-0 space-y-3">
        <div>
          <div className="px-1 mb-1.5 text-[11px] font-semibold text-slate-500">
            画面レイアウト
          </div>
          <div className="grid grid-cols-2 gap-1.5" role="group" aria-label="画面レイアウト">
            <button
              type="button"
              aria-pressed={deviceLayout === 'pc'}
              onClick={() => setDeviceLayout('pc')}
              className={`min-h-11 flex items-center justify-center gap-1.5 px-2 py-2 rounded-lg border text-[11px] font-medium transition-colors ${
                deviceLayout === 'pc'
                  ? 'border-indigo-300 bg-indigo-50 text-indigo-800'
                  : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-100'
              }`}
            >
              <Monitor className="w-3.5 h-3.5 shrink-0" />
              <span>パソコンで使う</span>
            </button>
            <button
              type="button"
              aria-pressed={deviceLayout === 'tablet'}
              onClick={() => setDeviceLayout('tablet')}
              className={`min-h-11 flex items-center justify-center gap-1.5 px-2 py-2 rounded-lg border text-[11px] font-medium transition-colors ${
                deviceLayout === 'tablet'
                  ? 'border-indigo-300 bg-indigo-50 text-indigo-800'
                  : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-100'
              }`}
            >
              <Tablet className="w-3.5 h-3.5 shrink-0" />
              <span>タブレットで使う</span>
            </button>
          </div>
        </div>

        {canManage && (
          <button
            type="button"
            onClick={() => {
              onOpenDiagnostics();
              onCloseMobile();
            }}
            className="w-full flex items-center justify-between px-3 py-2 text-xs bg-white border border-slate-200 hover:border-slate-300 hover:bg-slate-50 rounded-lg transition-colors"
          >
            <span className="flex items-center gap-2 text-slate-700 font-medium truncate">
              <Settings className="w-3.5 h-3.5 text-slate-500 shrink-0" />
              <span className="truncate">
                {isStandaloneMode ? '設定（オフライン）' : '設定・サーバー診断'}
              </span>
            </span>
            <span className="text-[11px] font-medium text-emerald-700 shrink-0">
              稼働中
            </span>
          </button>
        )}
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop Permanent Sidebar */}
      <aside className={`${deviceLayout === 'pc' ? 'block' : 'hidden'} shrink-0 sticky top-0 h-screen`}>
        {sidebarContent}
      </aside>

      {/* Mobile Drawer Sidebar */}
      {deviceLayout === 'tablet' && isMobileOpen && (
        <div className="fixed inset-0 z-50 flex">
          <div
            className="fixed inset-0 bg-slate-900/40 backdrop-blur-[2px]"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <div className="relative z-10 h-full">{sidebarContent}</div>
        </div>
      )}
    </>
  );
};
