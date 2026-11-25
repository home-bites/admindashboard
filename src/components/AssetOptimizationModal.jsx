import React from 'react';
import { formatBytes } from '../utils/imageOptimizer';

export const AssetOptimizationModal = ({
  isOpen,
  onClose,
  onConfirmUpload,
  optimizationData,
  isUploading,
  uploadProgress,
}) => {
  if (!isOpen || !optimizationData) return null;

  const {
    originalFile,
    originalSize,
    optimizedSize,
    savingsPercent,
    originalDimensions,
    optimizedDimensions,
    format,
    policy,
    isCompliant,
    previewUrl,
    originalPreviewUrl,
  } = optimizationData;

  const isVideo = format === 'video/mp4';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 overflow-y-auto animate-fadeIn">
      <div className="relative w-full max-w-2xl rounded-2xl bg-white shadow-2xl border border-gray-100 overflow-hidden flex flex-col my-8">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-gray-100 px-6 py-4 bg-gradient-to-r from-[#073025] to-[#0B4D3B] text-white">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#B7D52D]/20 text-[#B7D52D] border border-[#B7D52D]/30">
              <span className="material-symbols-outlined text-2xl">auto_fix_high</span>
            </div>
            <div>
              <h3 className="text-lg font-bold">Theme Asset Optimization</h3>
              <p className="text-xs text-emerald-100/80">
                Target Policy: <span className="font-semibold text-white">{policy?.category || 'General Graphic'}</span>
              </p>
            </div>
          </div>
          {!isUploading && (
            <button
              onClick={onClose}
              className="rounded-lg p-1.5 text-gray-300 hover:bg-white/10 hover:text-white transition-colors"
            >
              <span className="material-symbols-outlined text-xl">close</span>
            </button>
          )}
        </div>

        {/* Content Body */}
        <div className="p-6 space-y-5">
          {/* Savings Highlight Banner */}
          <div className="flex items-center justify-between rounded-xl bg-emerald-50 border border-emerald-200/80 p-4">
            <div className="flex items-center gap-3">
              <span className="material-symbols-outlined text-emerald-600 text-3xl">verified</span>
              <div>
                <p className="text-sm font-semibold text-emerald-950">
                  {isVideo ? 'Video Asset Ready for Upload' : 'Intelligent Client-Side Compression Complete'}
                </p>
                <p className="text-xs text-emerald-700">
                  {isVideo
                    ? 'Video formats bypass raster image compression'
                    : `Reduced bandwidth footprint by ${savingsPercent}% without sacrificing visual fidelity`}
                </p>
              </div>
            </div>
            <div className="text-right">
              <span className="inline-block rounded-full bg-emerald-600 px-3 py-1 text-xs font-bold text-white shadow-sm">
                -{savingsPercent}%
              </span>
            </div>
          </div>

          {/* Side-by-Side Comparison */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {/* Original Card */}
            <div className="rounded-xl border border-gray-200 p-3 bg-gray-50/50 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-bold uppercase tracking-wider text-gray-500">Original File</span>
                  <span className="text-xs font-semibold text-red-600 bg-red-50 border border-red-200 px-2 py-0.5 rounded-full">
                    {formatBytes(originalSize)}
                  </span>
                </div>
                <div className="h-44 w-full rounded-lg bg-gray-200 overflow-hidden flex items-center justify-center border border-gray-200/80">
                  {isVideo ? (
                    <video src={originalPreviewUrl} className="h-full w-full object-contain" controls />
                  ) : (
                    <img src={originalPreviewUrl} alt="Original" className="h-full w-full object-contain" />
                  )}
                </div>
              </div>
              <div className="mt-3 pt-2 border-t border-gray-200/80 text-[11px] text-gray-600 space-y-1">
                <div className="flex justify-between">
                  <span>Dimensions:</span>
                  <span className="font-medium text-gray-800">
                    {originalDimensions?.width ? `${originalDimensions.width} × ${originalDimensions.height} px` : 'N/A'}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span>Type:</span>
                  <span className="font-medium text-gray-800">{originalFile?.type || 'image/jpeg'}</span>
                </div>
              </div>
            </div>

            {/* Optimized Card */}
            <div className="rounded-xl border-2 border-emerald-500/80 p-3 bg-emerald-50/20 flex flex-col justify-between shadow-sm">
              <div>
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-bold uppercase tracking-wider text-emerald-800">Optimized Asset</span>
                  <span className="text-xs font-semibold text-emerald-700 bg-emerald-100 border border-emerald-300 px-2 py-0.5 rounded-full">
                    {formatBytes(optimizedSize)}
                  </span>
                </div>
                <div className="h-44 w-full rounded-lg bg-gray-100 overflow-hidden flex items-center justify-center border border-emerald-200">
                  {isVideo ? (
                    <video src={previewUrl} className="h-full w-full object-contain" controls />
                  ) : (
                    <img src={previewUrl} alt="Optimized" className="h-full w-full object-contain" />
                  )}
                </div>
              </div>
              <div className="mt-3 pt-2 border-t border-emerald-200 text-[11px] text-gray-600 space-y-1">
                <div className="flex justify-between">
                  <span>Target Dimensions:</span>
                  <span className="font-medium text-emerald-900">
                    {optimizedDimensions?.width ? `${optimizedDimensions.width} × ${optimizedDimensions.height} px` : 'N/A'}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span>Output Format:</span>
                  <span className="font-medium text-emerald-900">{format || 'image/webp'}</span>
                </div>
              </div>
            </div>
          </div>

          {/* Compliance & Storage Rules Verification */}
          <div className="rounded-xl border border-gray-200 p-3.5 bg-gray-50 flex items-center justify-between text-xs">
            <div className="flex items-center gap-2">
              <span className={`material-symbols-outlined text-base ${isCompliant ? 'text-emerald-600' : 'text-amber-500'}`}>
                {isCompliant ? 'check_circle' : 'info'}
              </span>
              <span className="text-gray-700 font-medium">
                Storage Rules Ceiling: <strong className="text-gray-900">5 MB</strong> • Policy Target: <strong className="text-gray-900">{policy?.maxSizeKB} KB</strong>
              </span>
            </div>
            <span className={`px-2 py-0.5 rounded-md font-semibold ${isCompliant ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'}`}>
              {isCompliant ? 'Compliant' : 'Warning: High Resolution'}
            </span>
          </div>

          {/* Upload Progress Bar (when uploading) */}
          {isUploading && (
            <div className="space-y-1.5 pt-1">
              <div className="flex justify-between text-xs font-semibold text-gray-700">
                <span>Uploading to Firebase Storage...</span>
                <span>{uploadProgress}%</span>
              </div>
              <div className="h-2 w-full bg-gray-200 rounded-full overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-[#0B4D3B] to-[#B7D52D] transition-all duration-300 rounded-full"
                  style={{ width: `${uploadProgress}%` }}
                />
              </div>
            </div>
          )}
        </div>

        {/* Modal Actions */}
        <div className="flex items-center justify-end gap-3 border-t border-gray-100 px-6 py-4 bg-gray-50">
          <button
            type="button"
            disabled={isUploading}
            onClick={onClose}
            className="rounded-xl border border-gray-300 px-4 py-2.5 text-sm font-semibold text-gray-700 hover:bg-gray-100 disabled:opacity-50 transition-colors"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={isUploading}
            onClick={onConfirmUpload}
            className="flex items-center gap-2 rounded-xl bg-[#0B4D3B] px-5 py-2.5 text-sm font-semibold text-white shadow-md hover:bg-[#073025] disabled:opacity-50 transition-all"
          >
            {isUploading ? (
              <>
                <span className="material-symbols-outlined text-base animate-spin">progress_activity</span>
                <span>Uploading...</span>
              </>
            ) : (
              <>
                <span className="material-symbols-outlined text-base">cloud_upload</span>
                <span>Upload Optimized Asset ({formatBytes(optimizedSize)})</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};
