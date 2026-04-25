import { useRef, useState, useEffect } from 'react';

export default function SignaturePad({ onSave, existingSignature, mode = 'canvas' }) {
  const canvasRef = useRef(null);
  const [isDrawing, setIsDrawing] = useState(false);
  const [textSig, setTextSig] = useState('');
  const [currentMode, setCurrentMode] = useState(mode); // 'canvas' | 'text'
  const [hasSig, setHasSig] = useState(false);

  // If existing signature, show it
  useEffect(() => {
    if (existingSignature && canvasRef.current && currentMode === 'canvas') {
      const canvas = canvasRef.current;
      const ctx = canvas.getContext('2d');
      const img = new Image();
      img.onload = () => ctx.drawImage(img, 0, 0);
      img.src = existingSignature;
      setHasSig(true);
    }
  }, [existingSignature, currentMode]);

  const getPos = (e, canvas) => {
    const rect = canvas.getBoundingClientRect();
    if (e.touches) {
      return {
        x: e.touches[0].clientX - rect.left,
        y: e.touches[0].clientY - rect.top
      };
    }
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  };

  const startDraw = e => {
    e.preventDefault();
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    const pos = getPos(e, canvas);
    ctx.beginPath();
    ctx.moveTo(pos.x, pos.y);
    ctx.strokeStyle = '#1e40af';
    ctx.lineWidth = 2;
    ctx.lineCap = 'round';
    setIsDrawing(true);
    setHasSig(true);
  };

  const draw = e => {
    if (!isDrawing) return;
    e.preventDefault();
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    const pos = getPos(e, canvas);
    ctx.lineTo(pos.x, pos.y);
    ctx.stroke();
  };

  const stopDraw = () => setIsDrawing(false);

  const clearCanvas = () => {
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    setHasSig(false);
  };

  const saveSignature = () => {
    if (currentMode === 'canvas') {
      if (!hasSig && !existingSignature) {
        alert('Please draw your signature first.');
        return;
      }
      const dataUrl = canvasRef.current.toDataURL('image/png');
      onSave(dataUrl);
    } else {
      if (!textSig.trim()) {
        alert('Please enter your name as signature.');
        return;
      }
      // Render text signature to canvas
      const canvas = document.createElement('canvas');
      canvas.width = 400;
      canvas.height = 100;
      const ctx = canvas.getContext('2d');
      ctx.fillStyle = '#fff';
      ctx.fillRect(0, 0, 400, 100);
      ctx.font = 'italic 40px Georgia, serif';
      ctx.fillStyle = '#1e40af';
      ctx.textBaseline = 'middle';
      ctx.fillText(textSig, 20, 50);
      onSave(canvas.toDataURL('image/png'));
    }
  };

  return (
    <div className="space-y-3">
      <div className="flex gap-2">
        <button
          type="button"
          onClick={() => setCurrentMode('canvas')}
          className={`text-xs px-3 py-1 rounded-full border transition-colors ${currentMode === 'canvas' ? 'bg-blue-600 text-white border-blue-600' : 'border-gray-300 text-gray-600 hover:border-blue-400'}`}
        >
          Draw Signature
        </button>
        <button
          type="button"
          onClick={() => setCurrentMode('text')}
          className={`text-xs px-3 py-1 rounded-full border transition-colors ${currentMode === 'text' ? 'bg-blue-600 text-white border-blue-600' : 'border-gray-300 text-gray-600 hover:border-blue-400'}`}
        >
          Type Name
        </button>
      </div>

      {currentMode === 'canvas' ? (
        <div>
          <canvas
            ref={canvasRef}
            width={400}
            height={120}
            className="border-2 border-dashed border-gray-300 rounded-lg bg-gray-50 cursor-crosshair touch-none w-full"
            style={{ maxWidth: '400px' }}
            onMouseDown={startDraw}
            onMouseMove={draw}
            onMouseUp={stopDraw}
            onMouseLeave={stopDraw}
            onTouchStart={startDraw}
            onTouchMove={draw}
            onTouchEnd={stopDraw}
          />
          <p className="text-xs text-gray-400 mt-1">Draw your signature above</p>
          <div className="flex gap-2 mt-2">
            <button type="button" onClick={clearCanvas} className="btn-secondary text-xs py-1 px-3">
              Clear
            </button>
            <button type="button" onClick={saveSignature} className="btn-primary text-xs py-1 px-3">
              Save Signature
            </button>
          </div>
        </div>
      ) : (
        <div>
          <input
            type="text"
            className="input font-serif italic text-xl text-blue-800"
            placeholder="Type your full name"
            value={textSig}
            onChange={e => setTextSig(e.target.value)}
          />
          <button type="button" onClick={saveSignature} className="btn-primary text-xs py-1 px-3 mt-2">
            Save Signature
          </button>
        </div>
      )}

      {existingSignature && (
        <div className="mt-2">
          <p className="text-xs text-gray-400 mb-1">Saved signature:</p>
          <img src={existingSignature} alt="Your signature" className="h-12 border border-gray-200 rounded p-1 bg-white" />
        </div>
      )}
    </div>
  );
}
