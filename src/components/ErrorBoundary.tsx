import React from 'react';
import { AlertTriangle, Home, RefreshCw, RotateCcw } from 'lucide-react';
import { STORAGE_KEYS } from '../lib/constants';
import { isValidSiteLang, pickLang, type SiteLang } from '../lib/i18n';

interface ErrorBoundaryState {
  hasError: boolean;
  refCode: string;
}

function createErrorRefCode(): string {
  try {
    const buf = new Uint8Array(3);
    crypto.getRandomValues(buf);
    return `ERR-${Array.from(buf, (b) => b.toString(16).padStart(2, '0')).join('').toUpperCase()}`;
  } catch {
    return `ERR-${Math.floor(100000 + Math.random() * 900000)}`;
  }
}

function getStoredLang(): SiteLang {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.siteLang);
    return isValidSiteLang(raw) ? raw : 'th';
  } catch {
    return 'th';
  }
}

/**
 * Prevents uncaught React render errors from leaving the user on a blank dark screen.
 */
export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  public state: ErrorBoundaryState = {
    hasError: false,
    refCode: '',
  };

  public static getDerivedStateFromError(): ErrorBoundaryState {
    return {
      hasError: true,
      refCode: createErrorRefCode(),
    };
  }

  public componentDidCatch(error: Error, info: React.ErrorInfo): void {
    if (import.meta.env.DEV) {
      console.error('[BGT ErrorBoundary]', error, info.componentStack);
    }
  }

  private handleReset = (): void => {
    this.setState({ hasError: false, refCode: '' });
  };

  private handleGoHome = (): void => {
    try {
      window.location.hash = '#/';
    } catch {
      // ignore
    }
    this.setState({ hasError: false, refCode: '' });
  };

  private handleReload = (): void => {
    try {
      window.location.reload();
    } catch {
      this.handleReset();
    }
  };

  public render(): React.ReactNode {
    if (!this.state.hasError) {
      return this.props.children;
    }

    const lang = getStoredLang();
    const t = (th: string, en: string, ja: string, ko?: string, zh?: string) => pickLang(lang, { th, en, ja, ko, zh });

    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-[#0B1120] text-slate-900 dark:text-slate-100 px-4 py-10">
        <div className="w-full max-w-md rounded-2xl border border-rose-500/35 bg-white dark:bg-slate-900 p-6 shadow-2xl space-y-4 text-center">
          <div className="mx-auto w-12 h-12 rounded-2xl bg-rose-500/15 text-rose-500 flex items-center justify-center">
            <AlertTriangle className="w-6 h-6" />
          </div>
          <div className="space-y-1.5">
            <h1 className="text-lg font-extrabold">
              {t(
                'ขออภัย หน้านี้เกิดข้อผิดพลาดชั่วคราว',
                'Sorry, this page encountered an error',
                '申し訳ありません、このページで一時的なエラーが発生しました',
                '죄송합니다. 이 페이지에서 일시적인 오류가 발생했습니다',
                '抱歉，此页面暂时遇到错误'
              )}
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {t(
                'ระบบหยุดแสดงผลส่วนที่มีปัญหาไว้เพื่อไม่ให้หน้าจอดำ ข้อมูลที่บันทึกไว้ยังคงอยู่ครับ',
                'Rendering was paused to prevent a blank screen. Your saved data is safe.',
                '真っ暗な画面を防ぐため表示を一時停止しました。保存済みのデータは安全です。',
                '빈 화면을 방지하기 위해 표시를 일시 중단했습니다. 저장된 데이터는 안전합니다.',
                '为防止白屏已暂停渲染出错部分，您保存的数据依然安全。'
              )}
            </p>
          </div>
          {this.state.refCode && (
            <div className="rounded-xl bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 px-3 py-2 text-[11px] font-medium text-slate-600 dark:text-slate-300">
              {t('รหัสอ้างอิง', 'Reference code', '参照コード', '참조 코드', '参考编号')}:{' '}
              <span className="font-mono font-semibold text-rose-600 dark:text-rose-300">
                {this.state.refCode}
              </span>
            </div>
          )}
          <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
            <button
              type="button"
              onClick={this.handleReset}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-xs font-bold cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>{t('ลองใหม่อีกครั้ง', 'Try Again', 'もう一度試す', '다시 시도', '重试')}</span>
            </button>
            <button
              type="button"
              onClick={this.handleGoHome}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-bold cursor-pointer"
            >
              <Home className="w-3.5 h-3.5" />
              <span>{t('กลับหน้าหลัก', 'Go Home', 'ホームへ戻る', '홈으로 이동', '返回首页')}</span>
            </button>
            <button
              type="button"
              onClick={this.handleReload}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-bold cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>{t('โหลดหน้าใหม่', 'Reload Page', '再読み込み', '페이지 새로고침', '刷新页面')}</span>
            </button>
          </div>
        </div>
      </div>
    );
  }
}
