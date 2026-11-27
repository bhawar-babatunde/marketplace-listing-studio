"use client";

import React, { useEffect } from "react";
import { AlertTriangle, RefreshCw } from "lucide-react";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("Global Application Error:", error);
  }, [error]);

  return (
    <html lang="en">
      <body className="bg-[#F8F9FA] text-[#111827] flex min-h-screen flex-col items-center justify-center p-6 text-center font-sans">
        <div className="max-w-md w-full bg-white rounded-3xl p-8 border border-[#E5E7EB] shadow-xl text-center space-y-4">
          <div className="w-12 h-12 rounded-2xl bg-[#FEF2F2] text-[#EF4444] border border-[#FCA5A5]/40 flex items-center justify-center mx-auto shadow-xs">
            <AlertTriangle className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-[#111827]">Application Critical Error</h1>
            <p className="mt-2 text-xs text-[#6B7280] leading-relaxed">
              {error.message || "An unexpected error interrupted the application lifecycle."}
            </p>
          </div>
          <button
            onClick={() => reset()}
            className="inline-flex items-center gap-2 rounded-xl bg-[#D65A31] px-5 py-2.5 text-xs font-semibold text-white shadow-xs hover:bg-[#BF4F2A] transition-colors"
          >
            <RefreshCw className="w-4 h-4" />
            <span>Reload Application</span>
          </button>
        </div>
      </body>
    </html>
  );
}
