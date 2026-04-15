/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useRef, useState } from 'react';
import * as fabric from 'fabric';
import { 
  Pencil, 
  Eraser, 
  PaintBucket, 
  Trash2, 
  Download, 
  Sparkles, 
  RotateCcw,
  Info,
  ChevronRight,
  Loader2,
  CheckCircle2,
  Palette as PaletteIcon
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import confetti from 'canvas-confetti';
import { GoogleGenAI } from "@google/genai";
import { cn } from './lib/utils';

// Constants
const COLORS = [
  '#FF0000', '#FF7F00', '#FFFF00', '#00FF00', '#0000FF', '#4B0082', '#9400D3', // Rainbow
  '#FFC0CB', '#FF1493', '#000000', '#FFFFFF', '#808080', '#A52A2A', '#008080',
  '#FFD700', '#ADFF2F', '#00CED1', '#1E90FF', '#FF6347', '#DA70D6', '#EEE8AA',
  '#98FB98', '#AFEEEE', '#DB7093'
];

const AI_STYLES = [
  { id: 'cartoon', label: 'Hoạt hình', icon: '🎨', prompt: 'cute cartoon style, high quality, vibrant colors, simple shapes' },
  { id: 'princess', label: 'Công chúa', icon: '👑', prompt: 'magical princess style, glitter, pastel colors, fairy tale aesthetic' },
  { id: 'superhero', label: 'Siêu anh hùng', icon: '🦸', prompt: 'cool superhero style, bold lines, comic book aesthetic, action-packed' },
  { id: 'animals', label: 'Động vật', icon: '🐶', prompt: 'cute fluffy animals style, soft textures, adorable features' },
  { id: 'fairytale', label: 'Cổ tích', icon: '🧚', prompt: 'enchanted fairy tale world, magical forest, glowing elements' },
];

const STEPS = [
  { icon: '🖍️', label: 'Vẽ' },
  { icon: '🤖', label: 'Chọn AI' },
  { icon: '✏️', label: 'Mô tả' },
  { icon: '🌈', label: 'Sáng tạo' },
];

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const fabricCanvas = useRef<fabric.Canvas | null>(null);
  const [tool, setTool] = useState<'pencil' | 'eraser' | 'bucket'>('pencil');
  const [color, setColor] = useState('#FF0000');
  const [brushSize, setBrushSize] = useState(10);
  const [selectedStyle, setSelectedStyle] = useState(AI_STYLES[0].id);
  const [description, setDescription] = useState('');
  const [isGenerating, setIsGenerating] = useState(false);
  const [aiResult, setAiResult] = useState<string | null>(null);
  const [showGuide, setShowGuide] = useState(true);

  // Initialize Canvas
  useEffect(() => {
    if (!canvasRef.current) return;

    const container = canvasRef.current.parentElement;
    if (!container) return;

    const canvas = new fabric.Canvas(canvasRef.current, {
      isDrawingMode: true,
      width: container.clientWidth,
      height: container.clientHeight,
      backgroundColor: '#ffffff',
    });

    fabricCanvas.current = canvas;

    // Set initial brush
    updateBrush(canvas, tool, color, brushSize);

    // Handle Resize
    const resizeObserver = new ResizeObserver((entries) => {
      if (!entries[0] || !fabricCanvas.current) return;
      const { width, height } = entries[0].contentRect;
      fabricCanvas.current.setDimensions({ width, height });
      fabricCanvas.current.renderAll();
    });

    resizeObserver.observe(container);

    return () => {
      canvas.dispose();
      resizeObserver.disconnect();
    };
  }, []);

  // Update brush settings when tool, color, or size changes
  useEffect(() => {
    if (fabricCanvas.current) {
      updateBrush(fabricCanvas.current, tool, color, brushSize);
    }
  }, [tool, color, brushSize]);

  const updateBrush = (canvas: fabric.Canvas, currentTool: string, currentColor: string, currentSize: number) => {
    if (currentTool === 'eraser') {
      canvas.isDrawingMode = true;
      canvas.freeDrawingBrush = new fabric.PencilBrush(canvas);
      canvas.freeDrawingBrush.width = currentSize * 2;
      canvas.freeDrawingBrush.color = '#ffffff';
    } else if (currentTool === 'pencil') {
      canvas.isDrawingMode = true;
      canvas.freeDrawingBrush = new fabric.PencilBrush(canvas);
      canvas.freeDrawingBrush.width = currentSize;
      canvas.freeDrawingBrush.color = currentColor;
    } else if (currentTool === 'bucket') {
      canvas.isDrawingMode = false;
      // We'll handle the click on canvas for bucket fill in a separate listener
    }
  };

  // Handle bucket fill
  useEffect(() => {
    const canvas = fabricCanvas.current;
    if (!canvas) return;

    const handleMouseDown = () => {
      if (tool === 'bucket') {
        canvas.backgroundColor = color;
        canvas.renderAll();
        // Add a little pop effect
        confetti({
          particleCount: 40,
          spread: 50,
          origin: { y: 0.8 },
          colors: [color]
        });
      }
    };

    canvas.on('mouse:down', handleMouseDown);
    return () => {
      canvas.off('mouse:down', handleMouseDown);
    };
  }, [tool, color]);

  const handleClear = () => {
    if (fabricCanvas.current) {
      fabricCanvas.current.clear();
      fabricCanvas.current.backgroundColor = '#ffffff';
      fabricCanvas.current.renderAll();
      setAiResult(null);
    }
  };

  const handleDownload = () => {
    if (fabricCanvas.current) {
      const dataURL = fabricCanvas.current.toDataURL({
        format: 'png',
        quality: 1,
      });
      const link = document.createElement('a');
      link.download = 'tranh-cua-be.png';
      link.href = dataURL;
      link.click();
    }
  };

  const handleGenerateAI = async () => {
    if (!fabricCanvas.current) return;

    setIsGenerating(true);
    try {
      const canvasData = fabricCanvas.current.toDataURL({ format: 'png' }).split(',')[1];
      const style = AI_STYLES.find(s => s.id === selectedStyle);
      
      const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
      const prompt = `Bạn là một họa sĩ phép thuật dành cho trẻ em. 
      Dựa trên nét vẽ phác thảo này và mô tả: "${description || 'một bức tranh đẹp'}", 
      hãy tạo ra một bức tranh hoàn chỉnh theo phong cách: ${style?.label}. 
      Yêu cầu: ${style?.prompt}. 
      Bức tranh phải thật dễ thương, màu sắc tươi sáng, phù hợp cho trẻ mầm non.`;

      const response = await ai.models.generateContent({
        model: 'gemini-2.5-flash-image',
        contents: {
          parts: [
            { inlineData: { data: canvasData, mimeType: 'image/png' } },
            { text: prompt }
          ]
        }
      });

      let resultImage = null;
      for (const part of response.candidates[0].content.parts) {
        if (part.inlineData) {
          resultImage = `data:image/png;base64,${part.inlineData.data}`;
          break;
        }
      }

      if (resultImage) {
        setAiResult(resultImage);
        confetti({
          particleCount: 150,
          spread: 70,
          origin: { y: 0.6 },
          colors: ['#FFD1DC', '#B2E2F2', '#FFF9C4', '#C1E1C1']
        });
      }
    } catch (error) {
      console.error("AI Generation failed:", error);
      alert("Ôi, phép thuật gặp chút trục trặc rồi. Bé thử lại nhé!");
    } finally {
      setIsGenerating(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col p-4 md:p-6 gap-6 max-w-[1600px] mx-auto">
      {/* Header */}
      <header className="flex items-center justify-between bg-white/80 backdrop-blur-md p-4 rounded-3xl shadow-sm border-4 border-pastel-pink/50">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 bg-pastel-pink rounded-2xl flex items-center justify-center shadow-inner">
            <Sparkles className="text-white w-8 h-8" />
          </div>
          <h1 className="text-3xl font-bold text-slate-700 tracking-tight">
            BÚT VẼ <span className="text-pastel-pink">THẦN KÌ</span>
          </h1>
        </div>

        {/* Instructions */}
        <div className="hidden lg:flex items-center gap-6 bg-pastel-blue/20 px-6 py-2 rounded-2xl border-2 border-pastel-blue/30">
          {STEPS.map((step, i) => (
            <div key={i} className="flex items-center gap-2">
              <span className="text-2xl">{step.icon}</span>
              <span className="text-sm font-semibold text-slate-600">{step.label}</span>
              {i < STEPS.length - 1 && <ChevronRight className="w-4 h-4 text-slate-400" />}
            </div>
          ))}
        </div>

        <div className="flex items-center gap-3">
          <button 
            onClick={() => setShowGuide(!showGuide)}
            className="p-3 bg-pastel-yellow rounded-2xl hover:scale-105 transition-transform shadow-sm"
          >
            <Info className="w-6 h-6 text-slate-700" />
          </button>
          <button 
            onClick={handleClear}
            className="p-3 bg-pastel-pink rounded-2xl hover:scale-105 transition-transform shadow-sm flex items-center gap-2 font-bold text-white"
          >
            <RotateCcw className="w-6 h-6" />
            <span className="hidden sm:inline">LÀM MỚI</span>
          </button>
        </div>
      </header>

      <main className="flex-1 flex flex-col lg:flex-row gap-6 overflow-hidden">
        {/* Left Toolbar */}
        <aside className="flex flex-row lg:flex-col gap-4 bg-white/80 backdrop-blur-md p-4 rounded-3xl shadow-sm border-4 border-pastel-blue/50 overflow-x-auto lg:overflow-x-visible">
          <div className="flex flex-row lg:flex-col gap-3">
            <ToolButton 
              active={tool === 'pencil'} 
              onClick={() => setTool('pencil')}
              color="bg-pastel-blue"
              icon={<Pencil className="w-8 h-8" />}
              label="Bút vẽ"
            />
            <ToolButton 
              active={tool === 'eraser'} 
              onClick={() => setTool('eraser')}
              color="bg-pastel-pink"
              icon={<Eraser className="w-8 h-8" />}
              label="Tẩy"
            />
            <ToolButton 
              active={tool === 'bucket'} 
              onClick={() => setTool('bucket')}
              color="bg-pastel-green"
              icon={<PaintBucket className="w-8 h-8" />}
              label="Đổ màu"
            />
          </div>

          <div className="w-px lg:w-full h-full lg:h-px bg-slate-200 my-2" />

          {/* Palette */}
          <div className="grid grid-cols-4 lg:grid-cols-3 gap-2 min-w-[150px]">
            {COLORS.map((c) => (
              <button
                key={c}
                onClick={() => {
                  setColor(c);
                  setTool('pencil');
                }}
                className={cn(
                  "w-8 h-8 rounded-lg shadow-sm transition-all hover:scale-110",
                  color === c && tool === 'pencil' ? "ring-4 ring-slate-400 scale-110" : "ring-1 ring-slate-200"
                )}
                style={{ backgroundColor: c }}
              />
            ))}
          </div>

          <div className="hidden lg:block mt-auto">
             <label className="text-xs font-bold text-slate-500 uppercase mb-2 block">Cỡ bút</label>
             <input 
              type="range" 
              min="2" 
              max="50" 
              value={brushSize} 
              onChange={(e) => setBrushSize(parseInt(e.target.value))}
              className="w-full accent-pastel-blue"
             />
          </div>
        </aside>

        {/* Center Canvas */}
        <section className="flex-1 flex flex-col gap-4 relative">
          <div className="flex-1 bg-white rounded-[40px] shadow-2xl border-[12px] border-white relative overflow-hidden group">
            <canvas ref={canvasRef} id="main-canvas" />
            
            {/* AI Result Overlay */}
            <AnimatePresence>
              {aiResult && (
                <motion.div 
                  initial={{ opacity: 0, scale: 0.9 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.9 }}
                  className="absolute inset-0 z-10 bg-white"
                >
                  <img 
                    src={aiResult} 
                    alt="AI Result" 
                    className="w-full h-full object-contain"
                    referrerPolicy="no-referrer"
                  />
                  <div className="absolute bottom-6 left-1/2 -translate-x-1/2 flex gap-4">
                    <button 
                      onClick={() => setAiResult(null)}
                      className="px-6 py-3 bg-white rounded-full shadow-xl font-bold text-slate-700 hover:bg-slate-50 flex items-center gap-2"
                    >
                      <RotateCcw className="w-5 h-5" />
                      VẼ TIẾP
                    </button>
                    <button 
                      onClick={handleDownload}
                      className="px-6 py-3 bg-pastel-green rounded-full shadow-xl font-bold text-white hover:scale-105 transition-transform flex items-center gap-2"
                    >
                      <Download className="w-5 h-5" />
                      LƯU LẠI
                    </button>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            {/* Loading Overlay */}
            <AnimatePresence>
              {isGenerating && (
                <motion.div 
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  className="absolute inset-0 z-20 bg-white/90 backdrop-blur-sm flex flex-col items-center justify-center gap-6"
                >
                  <div className="relative">
                    <motion.div 
                      animate={{ rotate: 360 }}
                      transition={{ duration: 2, repeat: Infinity, ease: "linear" }}
                      className="w-24 h-24 border-8 border-pastel-pink border-t-transparent rounded-full"
                    />
                    <Sparkles className="absolute inset-0 m-auto w-10 h-10 text-pastel-pink animate-pulse" />
                  </div>
                  <div className="text-center">
                    <h3 className="text-2xl font-bold text-slate-700 mb-2">Đang dùng phép thuật...</h3>
                    <p className="text-slate-500 font-medium">Chờ một xíu nhé bé ơi, tranh sắp xong rồi!</p>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* Bottom Actions */}
          <div className="flex items-center justify-center gap-4">
            <button 
              onClick={handleClear}
              className="p-4 bg-white rounded-3xl shadow-md hover:bg-slate-50 text-slate-500 transition-colors"
              title="Xóa tranh"
            >
              <Trash2 className="w-8 h-8" />
            </button>
            <button 
              onClick={handleGenerateAI}
              disabled={isGenerating}
              className={cn(
                "flex-1 max-w-md py-5 rounded-[32px] shadow-xl text-2xl font-black tracking-wider flex items-center justify-center gap-4 transition-all active:scale-95",
                isGenerating ? "bg-slate-200 text-slate-400" : "bg-gradient-to-r from-pastel-pink to-pastel-purple text-white hover:shadow-pastel-pink/40"
              )}
            >
              <Sparkles className="w-10 h-10" />
              VẼ PHÉP THUẬT (AI)
            </button>
            <button 
              onClick={handleDownload}
              className="p-4 bg-white rounded-3xl shadow-md hover:bg-slate-50 text-slate-500 transition-colors"
              title="Lưu ảnh"
            >
              <Download className="w-8 h-8" />
            </button>
          </div>
        </section>

        {/* Right AI Panel */}
        <aside className="w-full lg:w-80 flex flex-col gap-6 bg-white/80 backdrop-blur-md p-6 rounded-3xl shadow-sm border-4 border-pastel-purple/50">
          <div>
            <h2 className="text-xl font-bold text-slate-700 flex items-center gap-2 mb-4">
              <Sparkles className="text-pastel-purple w-6 h-6" />
              CHỌN PHONG CÁCH
            </h2>
            <div className="grid grid-cols-1 gap-3">
              {AI_STYLES.map((style) => (
                <button
                  key={style.id}
                  onClick={() => setSelectedStyle(style.id)}
                  className={cn(
                    "flex items-center gap-4 p-4 rounded-2xl border-2 transition-all text-left",
                    selectedStyle === style.id 
                      ? "bg-pastel-purple/20 border-pastel-purple shadow-inner" 
                      : "bg-white border-slate-100 hover:border-pastel-purple/30"
                  )}
                >
                  <span className="text-3xl">{style.icon}</span>
                  <span className="font-bold text-slate-700">{style.label}</span>
                  {selectedStyle === style.id && <CheckCircle2 className="ml-auto w-5 h-5 text-pastel-purple" />}
                </button>
              ))}
            </div>
          </div>

          <div className="flex-1 flex flex-col">
            <h2 className="text-xl font-bold text-slate-700 flex items-center gap-2 mb-4">
              <Pencil className="text-pastel-purple w-6 h-6" />
              BÉ MUỐN VẼ GÌ?
            </h2>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Ví dụ: Một chú mèo đang bay, Ngôi nhà kẹo ngọt..."
              className="flex-1 w-full p-4 rounded-2xl bg-white border-2 border-slate-100 focus:border-pastel-purple focus:ring-0 resize-none font-medium text-slate-700 placeholder:text-slate-300"
            />
          </div>
        </aside>
      </main>

      {/* Guide Modal */}
      <AnimatePresence>
        {showGuide && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-sm flex items-center justify-center p-4"
          >
            <motion.div 
              initial={{ scale: 0.9, y: 20 }}
              animate={{ scale: 1, y: 0 }}
              className="bg-white rounded-[40px] p-8 max-w-2xl w-full shadow-2xl border-[12px] border-pastel-yellow"
            >
              <h2 className="text-4xl font-black text-center text-slate-700 mb-8">
                HƯỚNG DẪN <span className="text-pastel-pink">PHÉP THUẬT</span>
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 mb-10">
                <GuideStep 
                  num="1" 
                  icon="🖍️" 
                  title="Vẽ tranh" 
                  desc="Bé hãy dùng bút màu vẽ những nét đơn giản lên bảng trắng nhé!" 
                  color="bg-pastel-blue"
                />
                <GuideStep 
                  num="2" 
                  icon="🤖" 
                  title="Chọn phong cách" 
                  desc="Bé muốn tranh giống hoạt hình hay công chúa nào?" 
                  color="bg-pastel-purple"
                />
                <GuideStep 
                  num="3" 
                  icon="✏️" 
                  title="Kể cho AI nghe" 
                  desc="Viết một chút về bức tranh bé đang vẽ nhé." 
                  color="bg-pastel-green"
                />
                <GuideStep 
                  num="4" 
                  icon="🌈" 
                  title="Biến hóa!" 
                  desc="Nhấn nút VẼ PHÉP THUẬT và xem điều kỳ diệu xảy ra!" 
                  color="bg-pastel-pink"
                />
              </div>
              <button 
                onClick={() => setShowGuide(false)}
                className="w-full py-5 bg-pastel-yellow rounded-3xl text-2xl font-black text-slate-700 shadow-lg hover:scale-[1.02] transition-transform"
              >
                BẮT ĐẦU VẼ THÔI! 🚀
              </button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <footer className="text-center text-slate-400 text-sm font-medium">
        © 2024 Bút Vẽ Thần Kì - Sáng tạo cùng AI cho bé yêu
      </footer>
    </div>
  );
}

function ToolButton({ active, onClick, color, icon, label }: { active: boolean, onClick: () => void, color: string, icon: React.ReactNode, label: string }) {
  return (
    <button
      onClick={onClick}
      className={cn(
        "flex flex-col items-center gap-1 p-3 rounded-2xl transition-all group",
        active ? cn(color, "shadow-inner scale-105") : "bg-white hover:bg-slate-50"
      )}
    >
      <div className={cn(
        "p-2 rounded-xl transition-colors",
        active ? "text-white" : "text-slate-400 group-hover:text-slate-600"
      )}>
        {icon}
      </div>
      <span className={cn(
        "text-[10px] font-bold uppercase tracking-wider",
        active ? "text-white" : "text-slate-400"
      )}>
        {label}
      </span>
    </button>
  );
}

function GuideStep({ num, icon, title, desc, color }: { num: string, icon: string, title: string, desc: string, color: string }) {
  return (
    <div className="flex gap-4 items-start">
      <div className={cn("w-12 h-12 shrink-0 rounded-2xl flex items-center justify-center text-2xl font-black text-white shadow-md", color)}>
        {num}
      </div>
      <div>
        <h4 className="text-xl font-bold text-slate-700 flex items-center gap-2">
          <span>{icon}</span> {title}
        </h4>
        <p className="text-slate-500 font-medium leading-tight">{desc}</p>
      </div>
    </div>
  );
}

