
import React, { useState } from 'react';
import { InputDock } from './components/InputDock';
import { Background } from './components/Background';
import { Sparkles, Loader2, Play, Video as VideoIcon, Download } from 'lucide-react';
import { GoogleGenAI } from "@google/genai";

// Define local interface to avoid global Window conflicts
interface AIStudio {
  hasSelectedApiKey: () => Promise<boolean>;
  openSelectKey: () => Promise<void>;
}

type ContentType = 'image' | 'video' | 'text';

interface ContentItem {
  type: ContentType;
  url?: string;
  text?: string;
  source: 'user' | 'ai';
}

export default function App() {
  const [currentContent, setCurrentContent] = useState<ContentItem | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [loadingStep, setLoadingStep] = useState('');

  // --- ACTIONS ---

  const handleDownload = async (url: string, filename: string) => {
    try {
      const response = await fetch(url);
      const blob = await response.blob();
      const blobUrl = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = blobUrl;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.URL.revokeObjectURL(blobUrl);
    } catch (e) {
      console.error("Download failed", e);
    }
  };

  const generateVideoFromImage = async (imageUrl: string, prompt: string = "Cinematic slow motion shot") => {
    setIsLoading(true);
    setLoadingStep('Conectando ao Engine de Vídeo (Veo)...');

    try {
      // 1. Check API Key for Veo
      const aiStudio = (window as unknown as { aistudio?: AIStudio }).aistudio;
      if (aiStudio && !await aiStudio.hasSelectedApiKey()) {
        setLoadingStep('Aguardando autorização...');
        await aiStudio.openSelectKey();
      }

      // 2. Prepare Image
      const base64Data = imageUrl.split(',')[1];
      const mimeType = imageUrl.substring(imageUrl.indexOf(':') + 1, imageUrl.indexOf(';'));

      const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });

      setLoadingStep('Renderizando vídeo (isso pode levar um minuto)...');
      
      let operation = await ai.models.generateVideos({
        model: 'veo-3.1-fast-generate-preview',
        image: {
          imageBytes: base64Data,
          mimeType: mimeType,
        },
        prompt: prompt,
        config: {
          numberOfVideos: 1,
          resolution: '720p',
          aspectRatio: '16:9'
        }
      });

      // Poll for completion
      while (!operation.done) {
        await new Promise(resolve => setTimeout(resolve, 5000));
        operation = await ai.operations.getVideosOperation({operation: operation});
      }

      const videoUri = operation.response?.generatedVideos?.[0]?.video?.uri;
      if (videoUri) {
        setLoadingStep('Finalizando download...');
        const response = await fetch(`${videoUri}&key=${process.env.API_KEY}`);
        const blob = await response.blob();
        const videoUrl = URL.createObjectURL(blob);
        setCurrentContent({ type: 'video', url: videoUrl, source: 'ai' });
      } else {
        throw new Error("Falha na geração do vídeo.");
      }

    } catch (error) {
      console.error(error);
      alert("Erro ao gerar vídeo. Tente novamente.");
    } finally {
      setIsLoading(false);
      setLoadingStep('');
    }
  };

  const handleSubmit = async (text: string, imageBase64?: string) => {
    setIsLoading(true);
    
    // Initialize Client
    const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
    const lowerText = text.toLowerCase();

    try {
      // SCENARIO 1: User uploaded an image
      if (imageBase64) {
        // Display user image initially
        setCurrentContent({ type: 'image', url: imageBase64, source: 'user', text: text });
        
        // Check if it is a video request
        if (lowerText.includes('video') || lowerText.includes('vídeo') || lowerText.includes('animate')) {
           await generateVideoFromImage(imageBase64, text);
           return;
        }

        // Check if it is a modification request
        if (text.trim().length > 0) {
            setLoadingStep('Modificando imagem (Nano Banana)...');
            const base64Data = imageBase64.split(',')[1];
            const mimeType = imageBase64.substring(imageBase64.indexOf(':') + 1, imageBase64.indexOf(';'));
            
            // Using 'nano banana' (gemini-2.5-flash-image) for image modification
            const response = await ai.models.generateContent({
              model: 'gemini-2.5-flash-image',
              contents: {
                parts: [
                  {
                    inlineData: {
                      mimeType: mimeType,
                      data: base64Data
                    }
                  },
                  {
                    text: text // instructions to modify
                  }
                ]
              }
            });

            // Check if result contains an image
            let foundImage = false;
            if (response.candidates?.[0]?.content?.parts) {
              for (const part of response.candidates[0].content.parts) {
                if (part.inlineData) {
                  const url = `data:${part.inlineData.mimeType};base64,${part.inlineData.data}`;
                  setCurrentContent({ type: 'image', url: url, source: 'ai' });
                  foundImage = true;
                  break;
                }
              }
            }
            // If no image, maybe it's a text response describing the image
            if (!foundImage && response.text) {
               setCurrentContent({ type: 'text', text: response.text, source: 'ai' });
            }
        }
        return;
      }

      // SCENARIO 2: Text Only -> Generate Image or Text
      if (lowerText.includes('imagem') || lowerText.includes('foto') || lowerText.includes('picture') || lowerText.includes('draw') || lowerText.includes('create') || lowerText.includes('generate') || lowerText.includes('faça uma')) {
        setLoadingStep('Criando imagem...');
        const response = await ai.models.generateContent({
          model: 'gemini-2.5-flash-image',
          contents: text,
        });

        let foundImage = false;
        if (response.candidates?.[0]?.content?.parts) {
          for (const part of response.candidates[0].content.parts) {
            if (part.inlineData) {
              const url = `data:${part.inlineData.mimeType};base64,${part.inlineData.data}`;
              setCurrentContent({ type: 'image', url: url, source: 'ai' });
              foundImage = true;
              break;
            }
          }
        }
        if (!foundImage) setCurrentContent({ type: 'text', text: response.text, source: 'ai' });

      } else {
        // Text chat
        setLoadingStep('Processando...');
        const response = await ai.models.generateContent({
          model: 'gemini-2.5-flash',
          contents: text,
        });
        setCurrentContent({ type: 'text', text: response.text, source: 'ai' });
      }

    } catch (e) {
      console.error(e);
      setCurrentContent({ type: 'text', text: "Ocorreu um erro. Tente novamente.", source: 'ai' });
    } finally {
      setIsLoading(false);
      setLoadingStep('');
    }
  };

  return (
    <main className="relative w-full h-screen flex flex-col items-center justify-center overflow-hidden bg-black text-white selection:bg-purple-500/30">
      <Background />

      {/* Main Display Area */}
      <div className="z-10 w-full max-w-4xl px-6 flex flex-col items-center justify-center h-full pb-32 transition-all">
        
        {/* Idle State */}
        {!currentContent && !isLoading && (
          <div className="text-center space-y-6 animate-fade-in-up">
             <div className="inline-flex items-center justify-center p-4 rounded-full bg-white/5 border border-white/10 backdrop-blur-xl mb-4 shadow-2xl">
                <Sparkles className="w-8 h-8 text-purple-400 animate-pulse" />
             </div>
             <h1 className="text-5xl md:text-7xl font-bold tracking-tighter bg-gradient-to-br from-white via-white/80 to-white/20 bg-clip-text text-transparent">
               Engine 2026 em Breve
             </h1>
             <p className="text-white/40 text-lg font-light max-w-md mx-auto">
               Carregue uma foto para começar ou peça para criar algo novo.
             </p>
          </div>
        )}

        {/* Loading State - Modern Glass */}
        {isLoading && (
          <div className="absolute inset-0 z-50 flex flex-col items-center justify-center bg-black/60 backdrop-blur-md animate-in fade-in duration-500">
            <div className="relative">
              <div className="absolute inset-0 bg-purple-500 blur-3xl opacity-20 animate-pulse"></div>
              <div className="bg-black/80 border border-white/10 p-8 rounded-[2rem] flex flex-col items-center gap-6 shadow-2xl">
                <Loader2 className="w-12 h-12 text-white animate-spin" />
                <div className="flex flex-col items-center gap-1">
                  <span className="text-lg font-medium tracking-wide">Gerando...</span>
                  <span className="text-sm text-white/50 font-mono">{loadingStep}</span>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Content Display */}
        {currentContent && !isLoading && (
          <div className="relative w-full max-w-2xl animate-scale-in">
            
            {/* Image Viewer */}
            {currentContent.type === 'image' && currentContent.url && (
              <div className="relative group rounded-[2.5rem] overflow-hidden border border-white/10 shadow-[0_0_50px_rgba(255,255,255,0.05)] bg-[#050505]">
                <img 
                  src={currentContent.url} 
                  alt="Result" 
                  className="w-full h-auto max-h-[60vh] object-cover"
                />
                
                {/* Download Button */}
                <button
                  onClick={() => handleDownload(currentContent.url!, 'generated-image.png')}
                  className="absolute top-6 right-6 p-3 bg-black/40 hover:bg-black/60 backdrop-blur-md border border-white/10 rounded-full text-white transition-all hover:scale-105 active:scale-95 z-20"
                  title="Download Image"
                >
                  <Download size={18} />
                </button>

                {/* --- CONTEXTUAL VIDEO BUTTON --- */}
                {/* Clean, monochrome, positioned inside */}
                <div className="absolute bottom-6 right-6 flex gap-3 z-20">
                   <button 
                      onClick={() => generateVideoFromImage(currentContent.url!, "Animate this image cinematically")}
                      className="flex items-center gap-2 px-5 py-2.5 bg-black/40 hover:bg-black/60 backdrop-blur-md border border-white/20 rounded-full transition-all duration-300 group-hover:shadow-[0_0_20px_rgba(255,255,255,0.1)] hover:scale-105 active:scale-95"
                   >
                      <VideoIcon className="w-4 h-4 text-white" />
                      <span className="font-medium text-white text-xs tracking-wide">GERAR VÍDEO</span>
                   </button>
                </div>

                <div className="absolute top-6 left-6 px-3 py-1 bg-black/50 backdrop-blur-md rounded-full text-xs font-mono text-white/60 border border-white/5 z-20">
                  {currentContent.source === 'user' ? 'UPLOAD' : 'GENERATED'}
                </div>
              </div>
            )}

            {/* Video Viewer */}
            {currentContent.type === 'video' && currentContent.url && (
              <div className="relative rounded-[2.5rem] overflow-hidden border border-white/10 shadow-2xl bg-black group">
                <video 
                  src={currentContent.url} 
                  controls 
                  autoPlay 
                  loop
                  className="w-full h-auto max-h-[60vh]"
                />
                {/* Download Button for Video */}
                <button
                  onClick={() => handleDownload(currentContent.url!, 'generated-video.mp4')}
                  className="absolute top-6 right-6 p-3 bg-black/40 hover:bg-black/60 backdrop-blur-md border border-white/10 rounded-full text-white transition-all hover:scale-105 active:scale-95 opacity-0 group-hover:opacity-100 z-20"
                  title="Download Video"
                >
                  <Download size={18} />
                </button>
              </div>
            )}

            {/* Text Result */}
            {currentContent.type === 'text' && (
              <div className="bg-[#0A0A0A] border border-white/10 p-8 rounded-[2rem] shadow-2xl">
                 <p className="text-white/90 text-lg leading-relaxed whitespace-pre-wrap">
                   {currentContent.text}
                 </p>
              </div>
            )}
          </div>
        )}

      </div>

      {/* Dock Area */}
      <div className="fixed bottom-8 z-40 w-full flex justify-center px-4">
        <InputDock onSubmit={handleSubmit} />
      </div>
    </main>
  );
}
