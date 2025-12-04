import React, { useState, useRef } from 'react';
import { 
  SendHorizontal, 
  Mic, 
  Image as ImageIcon, 
  X,
  Sparkles,
  ChevronDown
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';

interface InputDockProps {
  onSubmit: (text: string, imageBase64?: string) => void;
}

const MODELS = [
  { id: 'v2-pro', name: 'Engine 2 Pro', color: 'text-white' },
  { id: 'v2026-beta', name: 'Engine 2026 Beta', color: 'text-purple-400' }
];

export const InputDock: React.FC<InputDockProps> = ({ onSubmit }) => {
  const [inputValue, setInputValue] = useState('');
  const [isFocused, setIsFocused] = useState(false);
  const [selectedModel, setSelectedModel] = useState(MODELS[0]);
  const [showModelMenu, setShowModelMenu] = useState(false);
  
  // Image Upload State
  const [selectedImage, setSelectedImage] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  
  // Mic State
  const [isListening, setIsListening] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  // Gradient Spotlight Ref
  const gradientRef = useRef<HTMLDivElement>(null);

  const handleSubmit = () => {
    if (inputValue.trim() || selectedImage) {
      onSubmit(inputValue, selectedImage || undefined);
      setInputValue('');
      setSelectedImage(null);
      setIsFocused(false);
      inputRef.current?.blur();
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSubmit();
    }
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        setSelectedImage(reader.result as string);
      };
      reader.readAsDataURL(file);
    }
  };

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (gradientRef.current) {
      const rect = e.currentTarget.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;
      gradientRef.current.style.background = `radial-gradient(400px circle at ${x}px ${y}px, rgba(168, 85, 247, 0.15), transparent 40%)`;
    }
  };

  const toggleMic = () => {
    if (isListening) {
      setIsListening(false);
      return;
    }

    // Simple browser speech recognition support check
    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    
    if (SpeechRecognition) {
      setIsListening(true);
      const recognition = new SpeechRecognition();
      recognition.lang = 'pt-BR'; // Defaulting to Portuguese based on prompt
      recognition.interimResults = false;
      recognition.maxAlternatives = 1;

      recognition.onresult = (event: any) => {
        const transcript = event.results[0][0].transcript;
        setInputValue((prev) => prev + (prev ? ' ' : '') + transcript);
        setIsListening(false);
        inputRef.current?.focus();
      };

      recognition.onerror = () => {
        setIsListening(false);
        alert('Erro no reconhecimento de voz.');
      };

      recognition.onend = () => {
        setIsListening(false);
      };

      recognition.start();
    } else {
      alert("Seu navegador não suporta reconhecimento de voz.");
    }
  };

  return (
    <motion.div
      initial={{ y: 50, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      className="relative z-50 flex flex-col items-center"
    >
      {/* Image Preview - Floats ABOVE the dock */}
      <AnimatePresence>
        {selectedImage && (
          <motion.div
            initial={{ opacity: 0, scale: 0.8, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: -10 }}
            exit={{ opacity: 0, scale: 0.8, y: 10 }}
            className="mb-2 relative"
          >
            <div className="p-1 bg-black/60 backdrop-blur-xl border border-white/20 rounded-xl shadow-2xl">
               <img src={selectedImage} alt="Preview" className="h-24 w-auto rounded-lg object-cover" />
               <button 
                onClick={() => { setSelectedImage(null); if (fileInputRef.current) fileInputRef.current.value = ''; }}
                className="absolute -top-2 -right-2 bg-red-500 text-white rounded-full p-1 hover:bg-red-600 transition-colors shadow-lg"
               >
                 <X size={12} />
               </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Main Dock */}
      <motion.div 
        layout
        onMouseMove={handleMouseMove}
        className={`
          relative group
          flex items-center gap-3 p-2.5
          bg-[#0a0a0a]/80 backdrop-blur-xl 
          border border-white/10 
          rounded-[1.5rem] shadow-2xl shadow-purple-900/10
          transition-all duration-500 ease-[cubic-bezier(0.25,1,0.5,1)]
          ${isFocused ? 'w-[90vw] md:w-[750px] ring-1 ring-white/20' : 'w-[85vw] md:w-[600px] hover:ring-1 hover:ring-white/10'}
        `}
      >
        {/* Interactive Gradient Background */}
        <div 
          ref={gradientRef}
          className="absolute inset-0 rounded-[1.5rem] opacity-0 group-hover:opacity-100 transition-opacity duration-500 pointer-events-none"
          style={{ background: 'radial-gradient(400px circle at 50% 50%, rgba(168, 85, 247, 0.15), transparent 40%)' }}
        />

        {/* Left: Image Upload ONLY */}
        <div className="pl-1 z-10">
          <input 
            type="file" 
            ref={fileInputRef} 
            onChange={handleFileSelect} 
            accept="image/*" 
            className="hidden" 
          />
          <button 
            onClick={() => fileInputRef.current?.click()}
            className={`p-3 rounded-full transition-all duration-300 ${selectedImage ? 'bg-purple-500/20 text-purple-300' : 'text-white/50 hover:bg-white/10 hover:text-white'}`}
            title="Adicionar foto"
          >
            <ImageIcon size={20} />
          </button>
        </div>

        {/* Separator */}
        <div className="w-px h-6 bg-white/10 z-10" />

        {/* Center: Input */}
        <div className="flex-1 relative z-10">
          <input
            ref={inputRef}
            type="text"
            value={inputValue}
            onChange={(e) => setInputValue(e.target.value)}
            onFocus={() => setIsFocused(true)}
            onBlur={() => setIsFocused(false)}
            onKeyDown={handleKeyDown}
            placeholder={isListening ? "Ouvindo..." : `Ask ${selectedModel.name}...`}
            className="w-full bg-transparent text-white placeholder-white/30 text-base px-2 py-2 outline-none border-none ring-0 font-light text-center"
          />
        </div>

        {/* Right: Actions */}
        <div className="flex items-center gap-2 pr-1 z-10">
          
          {/* Model Selector */}
          <div className="relative hidden md:block">
            <button 
              onClick={() => setShowModelMenu(!showModelMenu)}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-full hover:bg-white/5 transition-colors text-xs font-medium text-white/40 hover:text-white/80"
            >
              {selectedModel.name}
              <ChevronDown size={12} />
            </button>
             <AnimatePresence>
              {showModelMenu && (
                <motion.div
                  initial={{ opacity: 0, y: 10, scale: 0.95 }}
                  animate={{ opacity: 1, y: -8, scale: 1 }}
                  exit={{ opacity: 0, y: 10, scale: 0.95 }}
                  className="absolute bottom-full right-0 mb-2 w-44 bg-[#0F0F0F] border border-white/10 rounded-xl shadow-2xl overflow-hidden z-50 p-1"
                >
                  {MODELS.map((model) => (
                    <button
                      key={model.id}
                      onClick={() => { setSelectedModel(model); setShowModelMenu(false); }}
                      className={`w-full text-left px-3 py-2.5 text-xs rounded-lg flex items-center gap-2 transition-colors ${selectedModel.id === model.id ? 'bg-white/10 text-white' : 'text-white/50 hover:bg-white/5 hover:text-white'}`}
                    >
                      {model.id === 'v2026-beta' && <Sparkles size={10} className="text-purple-400" />}
                      <span className={model.color}>{model.name}</span>
                    </button>
                  ))}
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* Mic / Send Toggle */}
          <AnimatePresence mode="wait">
            {inputValue.length > 0 || selectedImage ? (
               <motion.button
                 key="submit"
                 initial={{ scale: 0, opacity: 0 }}
                 animate={{ scale: 1, opacity: 1 }}
                 exit={{ scale: 0, opacity: 0 }}
                 onClick={() => handleSubmit()}
                 className="p-3 bg-white text-black rounded-full hover:scale-110 active:scale-95 transition-transform shadow-[0_0_15px_rgba(255,255,255,0.2)]"
               >
                 <SendHorizontal size={18} fill="currentColor" />
               </motion.button>
            ) : (
              <motion.button 
                key="mic"
                onClick={toggleMic}
                initial={{ scale: 0, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                exit={{ scale: 0, opacity: 0 }}
                className={`p-3 rounded-full transition-all ${isListening ? 'bg-red-500/20 text-red-400 animate-pulse' : 'text-white/50 hover:bg-white/10 hover:text-white'}`}
              >
                <Mic size={20} />
              </motion.button>
            )}
          </AnimatePresence>
        </div>
      </motion.div>
    </motion.div>
  );
};