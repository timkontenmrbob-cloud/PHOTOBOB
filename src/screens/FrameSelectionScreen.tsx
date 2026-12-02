import React from 'react';
import { Check, ArrowRight, ArrowLeft } from 'lucide-react';
import { usePhotobox } from '../context/PhotoboxContext';
import { Header } from '../components/Header';
import { getFramePhotoArea, TWO_PHOTO_FRAME_ID, TWO_PHOTO_LAYOUT } from '../services/frameLayout';

export const FrameSelectionScreen: React.FC = () => {
  const {
    frames,
    selectedFrame,
    session,
    selectFrame,
    selectPhotoCount,
    proceedToCamera,
    resetToWelcome,
  } = usePhotobox();

  return (
    <div className="min-h-screen flex flex-col bg-white text-brand-dark">
      <Header />

      <main className="flex-1 px-6 max-w-md mx-auto w-full py-6 flex flex-col">
        {/* Title & Instruction */}
        <div className="text-center mb-6">
          <h1 className="text-2xl sm:text-3xl font-extrabold text-brand-dark tracking-tight mb-2">
            Pilih Frame Fotomu
          </h1>
          <p className="text-[18px] text-brand-muted">
            Pilih 1 Frame yang Kamu Suka
          </p>
        </div>

        <div className="grid grid-cols-2 gap-3 mb-4" aria-label="Jumlah foto">
          {[1, 2].map(count => (
            <button key={count} type="button" onClick={() => selectPhotoCount(count as 1 | 2)}
              className={`rounded-xl py-3 font-semibold border-2 ${session.photoCount === count ? 'border-brand-blue bg-brand-blue-light/40 text-brand-blue' : 'border-brand-border text-brand-dark'}`}>
              {count} Foto
            </button>
          ))}
        </div>

        {/* 3 Selectable Frame Cards */}
        <div className="flex-1 flex flex-col gap-4 justify-center py-2">
          {frames.filter(frame => session.photoCount === 2 ? frame.id === TWO_PHOTO_FRAME_ID : frame.id !== TWO_PHOTO_FRAME_ID).map((frame) => {
            const isSelected = selectedFrame.id === frame.id;
            const previewUrl = frame.customDataUrl || frame.defaultUrl;
            const photoArea = getFramePhotoArea(frame.id);

            return (
              <button
                key={frame.id}
                onClick={() => selectFrame(frame.id)}
                className={`w-full p-3 rounded-2xl flex items-center gap-4 transition-all duration-150 text-left relative ${
                  isSelected
                    ? 'border-2 border-brand-blue bg-brand-blue-light/40 shadow-sm'
                    : 'border border-brand-border bg-white hover:border-gray-300'
                }`}
              >
                {/* Frame Thumbnail Preview */}
                <div className={`w-20 ${session.photoCount === 2 ? 'aspect-[9/20]' : 'aspect-[3/4]'} sm:w-24 rounded-xl border border-brand-border bg-slate-50 flex items-center justify-center p-1 overflow-hidden relative shrink-0`}>
                  <div className="w-full h-full bg-white rounded flex items-center justify-center relative overflow-hidden">
                    {(session.photoCount === 2 ? TWO_PHOTO_LAYOUT.areas : [photoArea]).map((area, index) => (
                      <span key={index} style={{ left: `${area.x / 1080 * 100}%`, top: `${area.y / (session.photoCount === 2 ? TWO_PHOTO_LAYOUT.height : 1440) * 100}%`, width: `${area.size / 1080 * 100}%` }} className="absolute aspect-square bg-slate-200/50" />
                    ))}
                    <img
                      src={previewUrl}
                      alt={frame.name}
                      className="absolute inset-0 w-full h-full object-contain pointer-events-none"
                    />
                  </div>
                </div>

                {/* Frame Details */}
                <div className="flex-1 min-w-0">
                  <h3 className="text-[19px] font-bold text-brand-dark">{frame.name}</h3>
                </div>

                {/* Selection Checkmark Indicator */}
                <div className="pr-2">
                  <div
                    className={`w-8 h-8 rounded-full flex items-center justify-center transition-colors ${
                      isSelected
                        ? 'bg-brand-blue text-white'
                        : 'border border-brand-border bg-white text-transparent'
                    }`}
                  >
                    <Check className="w-5 h-5 stroke-[2.5]" />
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </main>

      {/* Bottom Sticky Action Area */}
      <footer className="w-full p-6 pb-8 bg-white border-t border-brand-border max-w-md mx-auto flex flex-col gap-3">
        <button
          onClick={proceedToCamera}
          className="w-full h-[64px] bg-brand-blue hover:bg-brand-blue-hover active:scale-[0.98] text-white font-semibold text-[20px] rounded-2xl flex items-center justify-center gap-3 transition-all duration-150 shadow-sm"
        >
          <span>LANJUT FOTO</span>
          <ArrowRight className="w-6 h-6 stroke-[2.2]" />
        </button>

        <button
          onClick={resetToWelcome}
          className="w-full h-[52px] bg-white hover:bg-gray-50 active:bg-gray-100 text-brand-muted font-semibold text-[17px] rounded-xl flex items-center justify-center gap-2 transition-colors border border-transparent"
        >
          <ArrowLeft className="w-5 h-5" />
          <span>Kembali ke Awal</span>
        </button>
      </footer>
    </div>
  );
};
