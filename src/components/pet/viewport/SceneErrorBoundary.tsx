import React from "react";
import { RpgResetIcon } from "../../ui/JuroRpgIcons";

interface SceneErrorBoundaryProps {
  children: React.ReactNode;
  onRecover?: () => void;
}

interface SceneErrorBoundaryState {
  hasError: boolean;
  retryKey: number;
  autoRetryUsed: boolean;
  errorDetail: string | null;
}

/**
 * Error boundary isolating the WebGL 3D Canvas so a renderer or Three.js error
 * auto-recovers once into a lighter tier before showing a friendly 2D fallback
 * with a concise diagnostic detail for rapid root-cause identification.
 */
export class SceneErrorBoundary extends React.Component<
  SceneErrorBoundaryProps,
  SceneErrorBoundaryState
> {
  private autoRetryTimer: ReturnType<typeof setTimeout> | null = null;
  private healthyResetTimer: ReturnType<typeof setTimeout> | null = null;

  constructor(props: SceneErrorBoundaryProps) {
    super(props);
    this.state = {
      hasError: false,
      retryKey: 0,
      autoRetryUsed: false,
      errorDetail: null,
    };
  }

  static getDerivedStateFromError(error: unknown): Partial<SceneErrorBoundaryState> {
    const rawMsg =
      error instanceof Error
        ? error.message
        : typeof error === "string"
        ? error
        : "Kesalahan render 3D";
    return {
      hasError: true,
      errorDetail: rawMsg.slice(0, 140),
    };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo): void {
    console.error("Kesalahan tampilan 3D Juro Living:", error, info.componentStack);
    if (this.healthyResetTimer) {
      clearTimeout(this.healthyResetTimer);
      this.healthyResetTimer = null;
    }
    if (!this.state.autoRetryUsed) {
      this.props.onRecover?.();
      this.autoRetryTimer = setTimeout(() => {
        this.setState((prev) => ({
          hasError: false,
          retryKey: prev.retryKey + 1,
          autoRetryUsed: true,
          errorDetail: null,
        }));
        // If scene stays healthy for 6s after auto-recovery, re-arm auto-recovery
        this.healthyResetTimer = setTimeout(() => {
          this.setState({ autoRetryUsed: false });
        }, 6000);
      }, 280);
    }
  }

  componentWillUnmount(): void {
    if (this.autoRetryTimer) {
      clearTimeout(this.autoRetryTimer);
      this.autoRetryTimer = null;
    }
    if (this.healthyResetTimer) {
      clearTimeout(this.healthyResetTimer);
      this.healthyResetTimer = null;
    }
  }

  private handleRetry = () => {
    this.props.onRecover?.();
    this.setState((prev) => ({
      hasError: false,
      retryKey: prev.retryKey + 1,
      autoRetryUsed: true,
      errorDetail: null,
    }));
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="w-full h-full flex items-center justify-center p-4 sm:p-6 bg-[#F5F0E4] dark:bg-[#09090B]">
          <div className="w-full max-w-sm rounded-[11px] bg-[#FDFBF7] dark:bg-[#121216] border border-[#3B2314]/70 dark:border-[#232328] shadow-[0_2.5px_0_rgba(36,20,9,0.4)] dark:shadow-[0_3px_0_#000000] p-5 text-center space-y-3.5">
            <div className="w-14 h-14 mx-auto rounded-[8px] bg-[#EFE9DC] dark:bg-[#09090B] border border-[#3B2314]/50 dark:border-[#232328] flex items-center justify-center">
              <svg width="36" height="36" viewBox="0 0 16 16" shapeRendering="crispEdges">
                <rect x="4" y="4" width="8" height="8" fill="#F97316" />
                <rect x="3" y="6" width="10" height="5" fill="#F97316" />
                <rect x="5" y="3" width="6" height="1" fill="#F97316" />
                <rect x="5" y="5" width="2" height="2" fill="#FDBA74" />
                <rect x="5" y="8" width="2" height="2" fill="#171717" />
                <rect x="9" y="8" width="2" height="2" fill="#171717" />
                <rect x="5" y="8" width="1" height="1" fill="#FFFFFF" />
                <rect x="9" y="8" width="1" height="1" fill="#FFFFFF" />
              </svg>
            </div>
            <div className="space-y-1.5">
              <h2 className="text-sm sm:text-base font-bold text-[#2D1A0E] dark:text-white">
                Tampilan 3D Mengalami Gangguan
              </h2>
              <p className="text-xs text-[#6B4F37] dark:text-neutral-400 leading-relaxed">
                Sistem grafis WebGL sedang memuat ulang konteks. Data Juro tetap aman dan Anda dapat mencoba kembali.
              </p>
              {this.state.errorDetail && (
                <p className="font-mono-hud text-[10px] text-[#8C7055] dark:text-neutral-500 bg-[#EFE4CE]/70 dark:bg-[#1C1917] rounded-[6px] px-2.5 py-1 break-words">
                  {this.state.errorDetail}
                </p>
              )}
            </div>
            <button
              type="button"
              onClick={this.handleRetry}
              className="console-btn-bevel w-full flex items-center justify-center gap-2 py-2 px-4 rounded-[8px] border border-[#3B2314]/80 bg-juro-orange text-white shadow-[0_1.5px_0_rgba(36,20,9,0.45)] text-xs font-bold uppercase tracking-wide hover:bg-orange-600 cursor-pointer transition-all"
            >
              <RpgResetIcon size={14} />
              Muat Ulang Tampilan 3D
            </button>
          </div>
        </div>
      );
    }

    return <React.Fragment key={this.state.retryKey}>{this.props.children}</React.Fragment>;
  }
}
