import React, { useState } from 'react';
import { X, Download, Trash2, Image as ImageIcon, Sparkles } from 'lucide-react';
import { SavedArtwork } from '../types/drawing';

interface GalleryModalProps {
  artworks: SavedArtwork[];
  onDeleteArtwork: (id: string) => void;
  onClearAllArtworks: () => void;
  onClose: () => void;
}

export const GalleryModal: React.FC<GalleryModalProps> = ({
  artworks,
  onDeleteArtwork,
  onClearAllArtworks,
  onClose,
}) => {
  const [selectedArtwork, setSelectedArtwork] = useState<SavedArtwork | null>(null);

  const handleDownload = (artwork: SavedArtwork) => {
    const a = document.createElement('a');
    a.href = artwork.dataUrl;
    a.download = `air_drawing_${artwork.timestamp.replace(/[: -]/g, '_')}.png`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  return (
    <div className="fixed inset-0 bg-neutral-950/80 backdrop-blur-md z-50 flex items-center justify-center p-4">
      <div className="bg-neutral-900 border border-neutral-700/80 rounded-2xl max-w-4xl w-full max-h-[85vh] flex flex-col shadow-2xl overflow-hidden animate-in zoom-in-95 duration-150 text-neutral-100">
        {/* Header */}
        <div className="px-6 py-4 border-b border-neutral-800 flex items-center justify-between bg-neutral-950/60">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-emerald-500/20 text-emerald-400 flex items-center justify-center">
              <ImageIcon className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-neutral-100">Artwork Gallery</h2>
              <p className="text-xs text-neutral-400">
                {artworks.length} saved {artworks.length === 1 ? 'drawing' : 'drawings'} from this session
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {artworks.length > 0 && (
              <button
                onClick={onClearAllArtworks}
                className="text-xs text-rose-400 hover:text-rose-300 px-3 py-1.5 rounded-lg border border-rose-900/60 hover:bg-rose-950/40"
              >
                Clear Gallery
              </button>
            )}
            <button
              onClick={onClose}
              className="p-1.5 rounded-lg text-neutral-400 hover:text-neutral-100 hover:bg-neutral-800"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Content */}
        <div className="p-6 overflow-y-auto flex-1">
          {artworks.length === 0 ? (
            <div className="text-center py-12">
              <div className="w-12 h-12 rounded-2xl bg-neutral-800 flex items-center justify-center mx-auto text-neutral-500 mb-3">
                <ImageIcon className="w-6 h-6" />
              </div>
              <h3 className="text-sm font-semibold text-neutral-300">No drawings saved yet</h3>
              <p className="text-xs text-neutral-500 max-w-sm mx-auto mt-1">
                Show a 👍 <strong>Thumb Up</strong> gesture to the camera, or click <strong>Save PNG</strong> on the toolbar to capture your creation.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
              {artworks.map((art) => (
                <div
                  key={art.id}
                  className="bg-neutral-950 border border-neutral-800 rounded-xl overflow-hidden group hover:border-neutral-600 transition-all flex flex-col justify-between"
                >
                  <div
                    className="relative aspect-video bg-neutral-900 cursor-pointer overflow-hidden"
                    onClick={() => setSelectedArtwork(art)}
                  >
                    <img
                      src={art.dataUrl}
                      alt="Air drawing"
                      className="w-full h-full object-contain group-hover:scale-105 transition-transform duration-200"
                    />
                    <div className="absolute inset-0 bg-neutral-950/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                      <span className="text-xs font-semibold px-2.5 py-1 bg-neutral-900/90 text-neutral-200 rounded-lg">
                        Preview Full
                      </span>
                    </div>
                  </div>

                  <div className="p-3 flex items-center justify-between border-t border-neutral-800/80 bg-neutral-950/90">
                    <span className="text-[11px] font-mono text-neutral-400">{art.timestamp}</span>
                    <div className="flex items-center gap-1.5">
                      <button
                        onClick={() => handleDownload(art)}
                        className="p-1.5 rounded-lg bg-neutral-800 hover:bg-neutral-700 text-neutral-200"
                        title="Download image"
                      >
                        <Download className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => onDeleteArtwork(art.id)}
                        className="p-1.5 rounded-lg text-rose-400 hover:bg-rose-950/50"
                        title="Delete"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Lightbox Modal */}
        {selectedArtwork && (
          <div
            className="fixed inset-0 bg-black/90 z-60 flex items-center justify-center p-4 cursor-pointer"
            onClick={() => setSelectedArtwork(null)}
          >
            <div
              className="relative max-w-4xl max-h-[85vh] bg-neutral-950 rounded-2xl border border-neutral-800 overflow-hidden p-2"
              onClick={(e) => e.stopPropagation()}
            >
              <img
                src={selectedArtwork.dataUrl}
                alt="Full artwork preview"
                className="max-w-full max-h-[75vh] object-contain rounded-xl"
              />
              <div className="p-3 flex items-center justify-between">
                <span className="text-xs font-mono text-neutral-400">
                  {selectedArtwork.timestamp}
                </span>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => handleDownload(selectedArtwork)}
                    className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg"
                  >
                    <Download className="w-4 h-4" />
                    <span>Download</span>
                  </button>
                  <button
                    onClick={() => setSelectedArtwork(null)}
                    className="px-3 py-1.5 text-xs rounded-lg bg-neutral-800 hover:bg-neutral-700 text-neutral-300"
                  >
                    Close
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
