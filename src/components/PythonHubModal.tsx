import React, { useState } from 'react';
import {
  X,
  FileCode,
  Download,
  Copy,
  Check,
  Terminal,
  FolderTree,
  Sparkles,
  ExternalLink,
} from 'lucide-react';
import {
  PYTHON_PROJECT_FILES,
  PythonFileMeta,
  downloadPythonProjectZip,
} from '../utils/pythonCodeExport';

interface PythonHubModalProps {
  onClose: () => void;
}

export const PythonHubModal: React.FC<PythonHubModalProps> = ({ onClose }) => {
  const [selectedFile, setSelectedFile] = useState<PythonFileMeta>(PYTHON_PROJECT_FILES[0]);
  const [copied, setCopied] = useState(false);
  const [isDownloading, setIsDownloading] = useState(false);

  const handleCopy = () => {
    navigator.clipboard.writeText(selectedFile.content);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleDownloadZip = async () => {
    try {
      setIsDownloading(true);
      await downloadPythonProjectZip();
    } finally {
      setIsDownloading(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-neutral-950/80 backdrop-blur-md z-50 flex items-center justify-center p-4">
      <div className="bg-neutral-900 border border-neutral-700/80 rounded-2xl max-w-5xl w-full h-[85vh] flex flex-col shadow-2xl overflow-hidden animate-in zoom-in-95 duration-150 text-neutral-100">
        {/* Header */}
        <div className="px-6 py-4 border-b border-neutral-800 flex items-center justify-between bg-neutral-950/60">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-indigo-500/20 text-indigo-400 flex items-center justify-center">
              <FileCode className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-base font-bold text-neutral-100">
                  Python Air Drawing Source Package
                </h2>
                <span className="text-[11px] font-mono uppercase bg-indigo-500/20 text-indigo-300 px-2 py-0.5 rounded border border-indigo-500/30">
                  OpenCV · MediaPipe · NumPy
                </span>
              </div>
              <p className="text-xs text-neutral-400">
                Full modular implementation ready for local execution on Windows, macOS, or Linux.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <button
              onClick={handleDownloadZip}
              disabled={isDownloading}
              className="flex items-center gap-2 px-3.5 py-1.5 text-xs font-semibold bg-emerald-600 hover:bg-emerald-500 active:scale-95 text-white rounded-xl transition-all shadow-md"
            >
              <Download className="w-4 h-4" />
              <span>{isDownloading ? 'Archiving...' : 'Download Project (.ZIP)'}</span>
            </button>
            <button
              onClick={onClose}
              className="p-1.5 rounded-lg text-neutral-400 hover:text-neutral-100 hover:bg-neutral-800"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Body Split: Sidebar + Code Viewer */}
        <div className="flex-1 flex overflow-hidden">
          {/* File Explorer Sidebar */}
          <div className="w-64 border-r border-neutral-800 bg-neutral-950/40 p-3 flex flex-col justify-between overflow-y-auto">
            <div>
              <div className="flex items-center gap-2 px-2 py-1 text-xs font-semibold text-neutral-400 uppercase tracking-wider mb-2">
                <FolderTree className="w-3.5 h-3.5" />
                <span>air_drawing/</span>
              </div>

              <div className="space-y-1">
                {PYTHON_PROJECT_FILES.map((file) => {
                  const isSelected = selectedFile.path === file.path;
                  return (
                    <button
                      key={file.path}
                      onClick={() => setSelectedFile(file)}
                      className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-left text-xs font-mono transition-colors ${
                        isSelected
                          ? 'bg-indigo-600/30 text-indigo-200 border border-indigo-500/50'
                          : 'text-neutral-400 hover:text-neutral-200 hover:bg-neutral-800/60'
                      }`}
                    >
                      <div className="flex items-center gap-2 truncate">
                        <FileCode className="w-3.5 h-3.5 shrink-0 text-indigo-400" />
                        <span className="truncate">{file.name}</span>
                      </div>
                      <span className="text-[10px] uppercase text-neutral-500 font-sans">
                        {file.category}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Quick terminal helper */}
            <div className="mt-4 p-3 bg-neutral-900 border border-neutral-800 rounded-xl text-[11px] text-neutral-400">
              <div className="flex items-center gap-1.5 font-semibold text-neutral-300 mb-1">
                <Terminal className="w-3.5 h-3.5 text-emerald-400" />
                <span>Windows Execution</span>
              </div>
              <p className="mb-2 text-neutral-400 text-[10px]">
                Double click <code className="text-emerald-300">run_windows.bat</code> or run:
              </p>
              <div className="bg-neutral-950 p-2 rounded font-mono text-[10px] text-neutral-300 select-all space-y-1">
                <div>pip install -r requirements.txt</div>
                <div>python main.py</div>
              </div>
            </div>
          </div>

          {/* Code Viewer */}
          <div className="flex-1 flex flex-col bg-neutral-950 overflow-hidden">
            {/* Code Header Bar */}
            <div className="px-4 py-2 border-b border-neutral-800 flex items-center justify-between bg-neutral-900/60">
              <div className="flex items-center gap-3">
                <span className="font-mono text-xs font-semibold text-indigo-300">
                  {selectedFile.path}
                </span>
                <span className="text-xs text-neutral-400 hidden sm:inline">
                  — {selectedFile.description}
                </span>
              </div>

              <div className="flex items-center gap-2">
                <button
                  onClick={handleCopy}
                  className="flex items-center gap-1.5 px-3 py-1 text-xs rounded-lg bg-neutral-800 hover:bg-neutral-700 text-neutral-200 border border-neutral-700 transition-colors"
                >
                  {copied ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-400" />
                      <span className="text-emerald-300">Copied</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      <span>Copy Code</span>
                    </>
                  )}
                </button>
              </div>
            </div>

            {/* Code Content */}
            <div className="flex-1 p-4 overflow-auto font-mono text-xs text-neutral-300 leading-relaxed bg-neutral-950 selection:bg-indigo-500/30">
              <pre className="whitespace-pre">{selectedFile.content}</pre>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
