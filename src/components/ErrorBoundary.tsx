import React from 'react';

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  state: State = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, message: error?.message || 'حدث خطأ غير متوقع.' };
  }

  componentDidCatch(error: Error) {
    console.error('UI ErrorBoundary:', error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#f6f7f9] flex items-center justify-center p-6 text-center">
          <div className="max-w-md w-full bg-white rounded-3xl p-8 border border-[#e7e9ee]">
            <h1 className="text-2xl font-bold text-[#111318] mb-3">حدث خلل بسيط في العرض</h1>
            <p className="text-sm text-[#5f6470] leading-7 mb-4">
              نعتذر عن هذا الإزعاج. يرجى إعادة تحميل الصفحة للمتابعة بأمان.
            </p>
            {this.state.message && (
              <p className="text-xs text-[#5f6470] bg-[#f6f7f9] border border-[#e7e9ee] rounded-xl p-3 mb-5 break-words" dir="ltr">
                {this.state.message}
              </p>
            )}
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-6 py-3 rounded-full bg-[#0a63e0] text-white font-medium text-sm hover:bg-[#0852ba] transition-colors cursor-pointer"
            >
              إعادة تحميل الصفحة
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
