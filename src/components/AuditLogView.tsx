import React, { useMemo, useState } from 'react';
import { AlertTriangle, Download, RefreshCw, Search } from 'lucide-react';
import { AuditLogEntry } from '../types';

interface AuditLogViewProps {
  logs: AuditLogEntry[];
  isLoading: boolean;
  error: string | null;
  storageError: string | null;
  onRefresh: () => void;
}

function formatDateTime(timestamp: string): string {
  const date = new Date(timestamp);
  return Number.isNaN(date.getTime())
    ? timestamp
    : date.toLocaleString('ja-JP', { dateStyle: 'medium', timeStyle: 'medium' });
}

function escapeCsv(value: string): string {
  return `"${value.replace(/"/g, '""')}"`;
}

export const AuditLogView: React.FC<AuditLogViewProps> = ({
  logs,
  isLoading,
  error,
  storageError,
  onRefresh,
}) => {
  const [query, setQuery] = useState('');
  const [actionFilter, setActionFilter] = useState('all');
  const actions = useMemo(
    () => [...new Set(logs.map((log) => log.action))].sort((a, b) => a.localeCompare(b, 'ja')),
    [logs]
  );
  const filteredLogs = useMemo(() => {
    const normalizedQuery = query.trim().toLocaleLowerCase();
    return logs.filter((log) => {
      if (actionFilter !== 'all' && log.action !== actionFilter) return false;
      if (!normalizedQuery) return true;
      return [log.actor, log.action, log.targetId || '', log.timestamp]
        .some((value) => value.toLocaleLowerCase().includes(normalizedQuery));
    });
  }, [actionFilter, logs, query]);

  const handleExport = () => {
    const rows = [
      ['日時', '利用者', '操作', '対象書類ID'],
      ...filteredLogs.map((log) => [
        log.timestamp,
        log.actor,
        log.action,
        log.targetId || '',
      ]),
    ];
    const csv = `\uFEFF${rows.map((row) => row.map(escapeCsv).join(',')).join('\r\n')}`;
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `operation-logs-${new Date().toISOString().slice(0, 10)}.csv`;
    anchor.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  return (
    <section className="space-y-5">
      <header className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-xl font-bold text-slate-900">操作ログ</h1>
          <p className="mt-1 text-sm text-slate-500">
            ログインと書類・バックアップの操作履歴を確認できます。本文や個人情報は記録しません。
          </p>
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={onRefresh}
            disabled={isLoading}
            className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
          >
            <RefreshCw className={`h-4 w-4 ${isLoading ? 'animate-spin' : ''}`} />
            更新
          </button>
          <button
            type="button"
            onClick={handleExport}
            disabled={filteredLogs.length === 0}
            className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-indigo-600 px-3 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
          >
            <Download className="h-4 w-4" />
            CSV出力
          </button>
        </div>
      </header>

      {error && (
        <div role="alert" className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800">
          ログの読み込みに失敗しました: {error}
        </div>
      )}
      {storageError && (
        <div role="alert" className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>ログファイルに問題があります。新しい操作ログを保存できていない可能性があります: {storageError}</span>
        </div>
      )}

      <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-3 sm:flex-row">
        <label className="relative min-w-0 flex-1">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="利用者・操作・書類IDで検索"
            className="min-h-11 w-full rounded-lg border border-slate-200 pl-9 pr-3 text-sm outline-none focus:border-indigo-400 focus:ring-2 focus:ring-indigo-100"
          />
        </label>
        <label className="flex min-h-11 items-center gap-2 text-sm text-slate-600">
          <span className="shrink-0">操作</span>
          <select
            value={actionFilter}
            onChange={(event) => setActionFilter(event.target.value)}
            className="min-h-11 min-w-40 rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-700"
          >
            <option value="all">すべて</option>
            {actions.map((action) => <option key={action} value={action}>{action}</option>)}
          </select>
        </label>
      </div>

      <div className="flex items-center justify-between text-xs text-slate-500">
        <span>{filteredLogs.length}件表示 / 保存中 {logs.length}件（最大5,000件）</span>
        <span>保存先: サーバーの .school_local_backups/audit-log.json</span>
      </div>

      <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
        <table className="w-full min-w-[640px] text-left text-sm">
          <thead className="bg-slate-50 text-xs font-semibold text-slate-600">
            <tr>
              <th scope="col" className="px-4 py-3">日時</th>
              <th scope="col" className="px-4 py-3">利用者</th>
              <th scope="col" className="px-4 py-3">操作</th>
              <th scope="col" className="px-4 py-3">対象書類ID</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {filteredLogs.map((log) => (
              <tr key={log.id} className="text-slate-700">
                <td className="whitespace-nowrap px-4 py-3 text-xs tabular-nums">{formatDateTime(log.timestamp)}</td>
                <td className="px-4 py-3">{log.actor}</td>
                <td className="px-4 py-3">{log.action}</td>
                <td className="px-4 py-3 font-mono text-xs">{log.targetId || '—'}</td>
              </tr>
            ))}
            {!isLoading && filteredLogs.length === 0 && (
              <tr>
                <td colSpan={4} className="px-4 py-10 text-center text-sm text-slate-500">
                  {logs.length === 0 ? '操作ログはまだありません。' : '条件に一致するログがありません。'}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
};
