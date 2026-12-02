import { PhotoSharePanel } from '../components/PhotoSharePanel';
import React from 'react';
import { Printer, RotateCcw, RefreshCw, X } from 'lucide-react';
import { usePhotobox } from '../context/PhotoboxContext';
import { Header } from '../components/Header';
import { TWO_PHOTO_LAYOUT } from '../services/frameLayout';

export const PhotoPreviewScreen: React.FC = () => {
  const {
    session,
    isComposing,
    printPhoto,
    retakePhoto,
    removeTwoPhoto,
  } = usePhotobox();

  const previewSrc = session.composedPreviewUrl || session.capturedPhotoUrl;
  const twoPhoto = session.photoCount === 2;

  return (
    <div className="min-h-screen flex flex-col bg-white text-brand-dark">
      <Header />

      <main className="flex-1 px-4 sm:px-6 max-w-md mx-auto w-full py-4 flex flex-col items-center justify-between">
        {/* Title & Instruction */}
        <div className="text-center mb-3">
          <h1 className="text-2xl sm:text-3xl font-extrabold text-brand-dark tracking-tight mb-1">
            Fotomu Sudah Jadi!
          </h1>
          <p className="text-[17px] text-brand-muted">
            Sudah suka dengan hasilnya?
          </p>
        </div>

        {/* Receipt Container Preview */}
        <div className={`w-full ${twoPhoto ? 'max-w-[360px]' : 'max-w-[320px]'} flex flex-col items-center`}>
          <div className={`w-full bg-white overflow-hidden relative transition-all ${twoPhoto ? '' : 'rounded-2xl shadow-md border-2 border-brand-border p-3'}`}>
            {isComposing || !session.composedPrintBase64 ? (
              <div className="min-h-[260px] aspect-[3/4] w-full flex flex-col items-center justify-center gap-3 bg-brand-blue-light/50 rounded-xl">
                <RefreshCw className="w-10 h-10 text-brand-blue animate-spin" />
                <p className="text-base font-semibold text-brand-dark">Menyiapkan Foto</p>
              </div>
            ) : (
              <div className="w-full flex flex-col items-center">
                {/* Simulated thermal receipt paper border */}
                <div className={`w-full bg-[#FCFCFD] overflow-hidden relative flex items-center justify-center ${twoPhoto ? '' : 'rounded-lg border border-gray-200 shadow-inner'}`}>
                  {previewSrc && (
                    <img
                      src={previewSrc}
                      alt="Hasil Foto Photobox"
                      className={`w-full h-auto block mx-auto ${twoPhoto ? '' : 'max-h-[420px] object-contain'}`}
                    />
                  )}
                  {twoPhoto && session.composedPreviewUrl && TWO_PHOTO_LAYOUT.areas.map((area, index) => (
                    <button key={index} type="button" onClick={() => removeTwoPhoto(index as 0 | 1)}
                      aria-label={`Hapus foto ${index + 1} dan ambil ulang`}
                      style={{ top: `${(area.y + 12) / TWO_PHOTO_LAYOUT.height * 100}%`, right: `${(TWO_PHOTO_LAYOUT.width - area.x - area.width) / TWO_PHOTO_LAYOUT.width * 100}%` }}
                      className="absolute z-10 flex h-10 w-10 items-center justify-center rounded-full bg-black/75 text-white">
                      <X className="h-6 w-6" />
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>


        </div>

        {(session.shareId || session.shareError) && <PhotoSharePanel />}
        <div className="h-2" />
      </main>

      {/* Bottom Sticky Action Area with Two Distinct Buttons */}
      <footer className="w-full p-6 pb-8 bg-white border-t border-brand-border max-w-md mx-auto flex flex-col gap-3">
        {/* Primary Blue Action: CETAK FOTO */}
        <button
          onClick={printPhoto}
          disabled={isComposing || !session.composedPrintBase64 || (session.hasPrinted && session.printStatus === 'success')}
          className="w-full h-[64px] bg-brand-blue hover:bg-brand-blue-hover active:scale-[0.98] disabled:opacity-50 text-white font-semibold text-[20px] rounded-2xl flex items-center justify-center gap-3 transition-all duration-150 shadow-sm"
        >
          <Printer className="w-6 h-6 stroke-[2.2]" />
          <span>CETAK FOTO</span>
        </button>

        {/* Secondary White Button: FOTO LAGI */}
        <button
          onClick={retakePhoto}
          disabled={isComposing}
          className="w-full h-[60px] bg-white hover:bg-gray-50 active:bg-gray-100 text-brand-dark font-semibold text-[18px] rounded-2xl flex items-center justify-center gap-3 transition-colors border-2 border-brand-border shadow-sm"
        >
          <RotateCcw className="w-5 h-5 text-brand-muted" />
          <span>{twoPhoto ? 'ULANG DUA FOTO' : 'FOTO LAGI'}</span>
        </button>
      </footer>
    </div>
  );
};
