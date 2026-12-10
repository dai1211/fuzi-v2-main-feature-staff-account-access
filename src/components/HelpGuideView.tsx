import React from 'react';
import {
  ArrowRight,
  Bot,
  Camera,
  FileSearch,
  FileText,
  HelpCircle,
  Monitor,
  Search,
  Settings,
  Tablet,
  UploadCloud,
} from 'lucide-react';

interface HelpGuideViewProps {
  canManage: boolean;
  onOpenDocuments: () => void;
  onOpenUpload: () => void;
  onOpenChat: () => void;
}

export const HelpGuideView: React.FC<HelpGuideViewProps> = ({
  canManage,
  onOpenDocuments,
  onOpenUpload,
  onOpenChat,
}) => (
  <div className="space-y-6">
    <header className="rounded-2xl bg-gradient-to-br from-indigo-600 via-violet-600 to-cyan-600 p-6 text-white shadow-sm sm:p-8">
      <div className="flex items-center gap-2 text-sm font-medium text-indigo-100">
        <HelpCircle className="h-4 w-4" />
        はじめての方はこちら
      </div>
      <h1 className="mt-2 text-2xl font-bold tracking-tight sm:text-3xl">紙対応の使い方</h1>
      <p className="mt-2 max-w-3xl text-sm leading-relaxed text-indigo-50">
        書類を探す、内容を確認する、AIに質問する手順をまとめました。左のメニューから必要な操作へ進めます。
      </p>
      <div className="mt-5 flex flex-wrap gap-2">
        <button
          type="button"
          onClick={onOpenDocuments}
          className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-white px-4 text-sm font-semibold text-indigo-700 hover:bg-indigo-50"
        >
          <FileText className="h-4 w-4" />
          書類ポータルを開く
          <ArrowRight className="h-4 w-4" />
        </button>
        {canManage && (
          <button
            type="button"
            onClick={onOpenUpload}
            className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-white/50 bg-white/10 px-4 text-sm font-semibold text-white hover:bg-white/20"
          >
            <UploadCloud className="h-4 w-4" />
            書類を取り込む
          </button>
        )}
        <button
          type="button"
          onClick={onOpenChat}
          className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-white/50 bg-white/10 px-4 text-sm font-semibold text-white hover:bg-white/20"
        >
          <Bot className="h-4 w-4" />
          AIに質問する
        </button>
      </div>
    </header>

    <section className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6">
      <div className="mb-4 flex items-center gap-2">
        <FileSearch className="h-5 w-5 text-indigo-600" />
        <h2 className="text-base font-bold text-slate-900">書類を探して読む</h2>
      </div>
      <ol className="grid gap-3 md:grid-cols-2">
        {[
          ['1', '書類ポータルを開く', '左メニューの「書類ポータル」を選びます。保管中の書類がカードまたは一覧表で表示されます。'],
          ['2', '書類を絞り込む', 'カテゴリを選ぶか、検索欄にタイトル・受領元・タグ・期限・担当部署を入力します。重要度や秘匿度でも絞り込めます。'],
          ['3', '内容を確認する', '書類カードのタイトルまたは「詳細・比較」を押します。要約、根拠、原本、版の履歴などを確認できます。'],
          ['4', '音声で入力する', '検索欄の「音声入力」を押して話します。利用にはマイクの許可と、ブラウザーの音声認識対応が必要です。'],
        ].map(([number, title, description]) => (
          <li key={number} className="flex gap-3 rounded-lg bg-slate-50 p-4">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-indigo-100 text-sm font-bold text-indigo-700">
              {number}
            </span>
            <div>
              <h3 className="text-sm font-semibold text-slate-900">{title}</h3>
              <p className="mt-1 text-xs leading-relaxed text-slate-600">{description}</p>
            </div>
          </li>
        ))}
      </ol>
    </section>

    <section className="grid gap-5 lg:grid-cols-2">
      <article className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6">
        <div className="mb-3 flex items-center gap-2">
          <UploadCloud className="h-5 w-5 text-emerald-600" />
          <h2 className="text-base font-bold text-slate-900">書類を取り込む</h2>
          {!canManage && (
            <span className="rounded-full bg-slate-100 px-2 py-1 text-[11px] font-medium text-slate-600">
              管理者のみ
            </span>
          )}
        </div>
        {canManage ? (
          <ol className="list-inside list-decimal space-y-2 text-xs leading-relaxed text-slate-600">
            <li>「新規書類取込」または「書類取込・OCR」を開きます。</li>
            <li>「ファイル取り込み・手動入力」か「カメラ撮影」を選び、ファイルを選択するか撮影します。</li>
            <li>本文の読取とAI解析が終わったら、書類名・分類・重要度・秘匿度・期限などを確認します。</li>
            <li>内容を確認して「校内書庫へ保存」を押します。登録後は書類ポータルに表示されます。</li>
          </ol>
        ) : (
          <p className="text-xs leading-relaxed text-slate-600">
            書類の登録は管理者が行います。登録が必要な場合は、書類の担当管理者にご依頼ください。
          </p>
        )}
        <div className="mt-4 flex items-start gap-2 rounded-lg bg-amber-50 p-3 text-xs leading-relaxed text-amber-900">
          <Camera className="mt-0.5 h-4 w-4 shrink-0" />
          <p>カメラを使う場合は、ブラウザーのカメラ利用を許可してください。読取結果や個人情報のマスキング状態を確認してから保存してください。</p>
        </div>
      </article>

      <article className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6">
        <div className="mb-3 flex items-center gap-2">
          <Bot className="h-5 w-5 text-violet-600" />
          <h2 className="text-base font-bold text-slate-900">AIアシスタントに質問する</h2>
        </div>
        <ol className="list-inside list-decimal space-y-2 text-xs leading-relaxed text-slate-600">
          <li>ヘッダーの「AIアシスタント」か、書類カードの「AIで質問」を押します。</li>
          <li>対象書類を選べる場合は質問したい書類を選び、入力欄に質問を入力して送信します。</li>
          <li>回答に書類名や根拠箇所が表示されたら、元の書類も開いて内容を確認してください。</li>
        </ol>
        <p className="mt-4 rounded-lg bg-violet-50 p-3 text-xs leading-relaxed text-violet-900">
          AIの回答は確認の補助として使い、期限・規定・重要な判断は必ず原本や担当者に確認してください。
        </p>
      </article>
    </section>

    <section className="grid gap-5 lg:grid-cols-2">
      <article className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6">
        <div className="mb-3 flex items-center gap-2">
          <Monitor className="h-5 w-5 text-sky-600" />
          <h2 className="text-base font-bold text-slate-900">パソコン／タブレットを切り替える</h2>
        </div>
        <p className="text-xs leading-relaxed text-slate-600">
          サイドバー下部の「画面レイアウト」から「パソコンで使う」または「タブレットで使う」を選びます。選択はこのブラウザーに保存され、次回も維持されます。
        </p>
        <div className="mt-4 grid grid-cols-2 gap-3 text-xs">
          <div className="rounded-lg bg-slate-50 p-3">
            <div className="mb-1 flex items-center gap-1.5 font-semibold text-slate-800">
              <Monitor className="h-4 w-4" /> パソコン
            </div>
            <p className="leading-relaxed text-slate-600">サイドバーを常に表示し、広い一覧で操作します。</p>
          </div>
          <div className="rounded-lg bg-slate-50 p-3">
            <div className="mb-1 flex items-center gap-1.5 font-semibold text-slate-800">
              <Tablet className="h-4 w-4" /> タブレット
            </div>
            <p className="leading-relaxed text-slate-600">メニューを開閉し、タッチ操作向けの画面で使います。</p>
          </div>
        </div>
      </article>

      <article className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6">
        <div className="mb-3 flex items-center gap-2">
          <Settings className="h-5 w-5 text-slate-600" />
          <h2 className="text-base font-bold text-slate-900">削除・設定について</h2>
        </div>
        <ul className="space-y-2 text-xs leading-relaxed text-slate-600">
          <li><strong className="text-slate-800">削除：</strong>書類カードの削除操作で書類を非表示にします。管理者は設定で「削除」コーナーを表示し、復元または完全削除できます。</li>
          <li><strong className="text-slate-800">サーバー診断・バックアップ：</strong>管理者はサイドバーの「設定・サーバー診断」から状態確認やバックアップ操作を、「操作ログ」からログインや書類操作の履歴確認・CSV出力を行えます。</li>
          <li><strong className="text-slate-800">エラー時：</strong>書類が読み込めない、AI処理ができない場合は、管理者に設定・サーバー診断の状態確認を依頼してください。</li>
        </ul>
      </article>
    </section>

    <footer className="flex items-start gap-2 rounded-xl border border-indigo-100 bg-indigo-50 p-4 text-xs leading-relaxed text-indigo-900">
      <Search className="mt-0.5 h-4 w-4 shrink-0" />
      <p>見つからない書類がある場合は、カテゴリや絞り込み条件を解除して再度検索してください。検索結果に表示される書類は、ログイン中のアカウントに許可された範囲に限られます。</p>
    </footer>
  </div>
);
