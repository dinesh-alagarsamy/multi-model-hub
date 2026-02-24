import React, { useState, useRef, useEffect } from 'react';
import { HfInference } from '@huggingface/inference';
import ReactMarkdown from 'react-markdown';
import { 
  Send, 
  Image as ImageIcon, 
  Type, 
  Mic, 
  Video, 
  Sparkles,
  ChevronDown,
  Loader2,
  Paperclip,
  X,
  Plus
} from 'lucide-react';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

/** Utility for tailwind classes merging */
function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

// Modality types and models
type Modality = 'auto' | 'text' | 'image' | 'audio' | 'video' | 'code';

interface ModelConfig {
  id: string;
  name: string;
}

const MODALITY_CONFIG: Record<Modality, { label: string; icon: any; models: ModelConfig[] }> = {
  auto: {
    label: 'Auto Detect',
    icon: Sparkles,
    models: [
      { id: 'auto', name: 'Smart Routing' },
    ],
  },
  text: {
    label: 'Text',
    icon: Type,
    models: [
      { id: 'meta-llama/Llama-3.2-3B-Instruct', name: 'Llama 3.2 3B' },
      { id: 'mistralai/Mistral-7B-Instruct-v0.3', name: 'Mistral 7B v0.3' },
      { id: 'google/gemma-2-2b-it', name: 'Gemma 2 2B' },
    ],
  },
  image: {
    label: 'Image',
    icon: ImageIcon,
    models: [
      { id: 'black-forest-labs/FLUX.1-schnell', name: 'FLUX.1 Schnell' },
      { id: 'stabilityai/stable-diffusion-xl-base-1.0', name: 'SDXL Base 1.0' },
    ],
  },
  audio: {
    label: 'Music/Audio',
    icon: Mic,
    models: [
      { id: 'hexgrad/Kokoro-82M', name: 'Kokoro (Speech)' },
      { id: 'facebook/musicgen-small', name: 'MusicGen Small (Music)' },
    ],
  },
  video: {
    label: 'Video',
    icon: Video,
    models: [
      { id: 'damo-vilab/text-to-video-ms-1.5m', name: 'Text-to-Video MS' },
    ],
  },
  code: {
    label: 'Code',
    icon: Sparkles, 
    models: [
      { id: 'codellama/CodeLlama-7b-Instruct-hf', name: 'CodeLlama 7B' },
      { id: 'bigcode/starcoder2-7b', name: 'StarCoder 2 7B' },
    ],
  }
};

interface Attachment {
  file: File;
  preview: string;
  type: 'image' | 'audio' | 'video' | 'file';
}

interface Message {
  role: 'user' | 'assistant';
  type: Modality;
  content: string;
  attachment?: Attachment;
}

const hf = new HfInference(import.meta.env.VITE_HF_TOKEN || "DUMMY_TOKEN");

export default function MultiModalHubChat() {
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState('');
  const [modality, setModality] = useState<Modality>('auto');
  const [selectedModel, setSelectedModel] = useState<string>(MODALITY_CONFIG.auto.models[0].id);
  const [attachment, setAttachment] = useState<Attachment | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [showModalityMenu, setShowModalityMenu] = useState(false);
  const [showModelMenu, setShowModelMenu] = useState(false);
  
  const scrollRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Auto-scroll to bottom
  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, isLoading]);

  // Reset model when modality changes
  useEffect(() => {
    setSelectedModel(MODALITY_CONFIG[modality].models[0].id);
  }, [modality]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    let type: Attachment['type'] = 'file';
    if (file.type.startsWith('image/')) type = 'image';
    else if (file.type.startsWith('audio/')) type = 'audio';
    else if (file.type.startsWith('video/')) type = 'video';

    const reader = new FileReader();
    reader.onloadend = () => {
      setAttachment({
        file,
        preview: reader.result as string,
        type
      });
    };
    reader.readAsDataURL(file);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim() && !attachment) return;
    if (isLoading) return;

    let targetModality = modality;
    let targetModel = selectedModel;

    // Auto-detection logic
    if (modality === 'auto') {
      if (attachment) {
        if (attachment.type === 'image') targetModality = 'image';
        else if (attachment.type === 'audio') targetModality = 'audio';
        else if (attachment.type === 'video') targetModality = 'video';
      } else {
        const text = input.toLowerCase();
        if (text.includes('image') || text.includes('picture') || text.includes('draw')) {
          targetModality = 'image';
        } else if (text.includes('code') || text.includes('function') || text.includes('script')) {
          targetModality = 'code';
        } else if (text.includes('music') || text.includes('song') || text.includes('audio')) {
          targetModality = 'audio';
          targetModel = 'facebook/musicgen-small';
        } else {
          targetModality = 'text';
        }
      }
      
      // If we switched modality, pick the default model for it
      if (targetModel === 'auto') {
        targetModel = MODALITY_CONFIG[targetModality].models[0].id;
      }
    }

    const userMessage: Message = {
      role: 'user',
      type: targetModality,
      content: input,
      attachment: attachment || undefined
    };

    setMessages(prev => [...prev, userMessage]);
    const currentInput = input;
    const currentAttachment = attachment;
    
    setInput('');
    setAttachment(null);
    setIsLoading(true);

    try {
      let assistantContent = '';

      if (targetModality === 'text' || targetModality === 'code') {
        const response = await hf.chatCompletion({
          model: targetModel,
          messages: [
            { role: "user", content: currentInput }
          ],
          max_tokens: 1000,
        });
        assistantContent = response.choices[0].message.content || 'No response';
      } 
      else if (targetModality === 'image') {
        const response = await hf.textToImage({
          model: targetModel,
          inputs: currentInput || "A beautiful landscape",
        });
        assistantContent = URL.createObjectURL(response);
      } 
      else if (targetModality === 'audio') {
        const response = await hf.textToSpeech({
          model: targetModel,
          inputs: currentInput || "Hello world",
        });
        assistantContent = URL.createObjectURL(response);
      }
      else if (targetModality === 'video') {
         assistantContent = "Video processing for " + (currentAttachment ? "attached file" : "prompt") + " using " + targetModel + ". (Note: Video processing is in beta).";
      }

      setMessages(prev => [...prev, {
        role: 'assistant',
        type: targetModality,
        content: assistantContent
      }]);
    } catch (error) {
      console.error('Error generating response:', error);
      setMessages(prev => [...prev, {
        role: 'assistant',
        type: 'text',
        content: "Sorry, I encountered an error. Please check your HF Token or try again later."
      }]);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="flex h-screen bg-white text-[#1f1f1f] font-sans overflow-hidden">
      {/* Sidebar */}
      <aside className="hidden md:flex flex-col w-[280px] bg-[#f0f4f9] p-4 border-r border-transparent">
        <button className="flex items-center gap-3 px-4 py-3 rounded-full bg-[#dde3ea] hover:bg-[#d3d9e2] transition-colors mb-8 group">
          <Sparkles className="w-5 h-5 text-blue-600 transition-transform group-hover:rotate-12" />
          <span className="text-sm font-medium">New Chat</span>
        </button>
        
        <div className="flex-1 space-y-2 overflow-y-auto">
          <p className="px-4 text-[11px] font-semibold text-gray-500 uppercase tracking-wider mb-2">Recent</p>
          {['Quantum Computing Basics', 'Recipe for Pasta', 'Code Debugging Help'].map((item, i) => (
            <div key={i} className="px-4 py-2 rounded-full hover:bg-[#e1e6ef] cursor-pointer text-sm font-medium truncate">
              {item}
            </div>
          ))}
        </div>

        <div className="mt-auto space-y-1">
          {['Settings', 'Activity', 'Help'].map((item, i) => (
            <div key={i} className="px-4 py-3 rounded-full hover:bg-[#e1e6ef] cursor-pointer text-sm font-medium">
              {item}
            </div>
          ))}
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 flex flex-col relative overflow-hidden">
        {/* Header */}
        <header className="flex items-center justify-between px-6 py-4 sticky top-0 bg-white/80 backdrop-blur-md z-10 w-full">
          <div className="flex items-center gap-2">
            <h1 className="text-xl font-medium tracking-tight">MultiModalHub</h1>
          </div>
          <div className="flex items-center gap-4">
             <button className="p-2 hover:bg-gray-100 rounded-full">
                <div className="w-8 h-8 rounded-full bg-blue-600 flex items-center justify-center text-white text-xs font-bold">U</div>
             </button>
          </div>
        </header>

        {/* Chat Area */}
        <main 
          ref={scrollRef}
          className="flex-1 overflow-y-auto px-4 md:px-0 py-8 scroll-smooth"
        >
          <div className="max-w-[800px] mx-auto space-y-10">
            {messages.length === 0 && (
              <div className="flex flex-col items-start justify-center h-[60vh] space-y-6 pt-20">
                <h2 className="text-[56px] leading-tight font-medium bg-gradient-to-r from-blue-600 via-purple-500 to-red-400 bg-clip-text text-transparent">
                  Hello, I'm MultiModal Hub Clone
                </h2>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 w-full max-w-2xl">
                   {[
                     { text: 'Help me write an email', icon: Type, modality: 'text' },
                     { text: 'Explain a quantum physics concept', icon: Sparkles, modality: 'text' },
                     { text: 'Generate a futuristic cyberpunk city', icon: ImageIcon, modality: 'image' },
                     { text: 'Write a React component for a toggle', icon: Sparkles, modality: 'code' }
                   ].map((suggestion, i) => (
                     <div 
                        key={i} 
                        onClick={() => {
                          setInput(suggestion.text);
                          setModality(suggestion.modality as Modality);
                        }}
                        className="p-5 rounded-2xl bg-[#f0f4f9] hover:bg-[#e1e6ef] cursor-pointer transition-all group"
                     >
                        <div className="p-2 bg-white rounded-xl w-fit mb-3 group-hover:scale-110 transition-transform">
                          <suggestion.icon className="w-5 h-5 text-gray-600" />
                        </div>
                        <p className="text-[15px] font-medium text-gray-700">{suggestion.text}</p>
                     </div>
                   ))}
                </div>
              </div>
            )}

            {messages.map((msg, i) => (
              <div 
                key={i} 
                className={cn(
                  "flex flex-col gap-4 animate-in fade-in slide-in-from-bottom-2 duration-500",
                  msg.role === 'user' ? "items-end" : "items-start"
                )}
              >
                <div className={cn(
                  "max-w-[85%] px-0 py-0 rounded-2xl",
                  msg.role === 'user' 
                    ? "bg-[#e9eef6] px-5 py-3 rounded-[24px] rounded-tr-none text-[#1f1f1f]" 
                    : "bg-transparent border-none text-gray-800"
                )}>
                  {msg.role === 'user' && msg.attachment && (
                    <div className="mb-3">
                      {msg.attachment.type === 'image' && (
                        <img src={msg.attachment.preview} alt="User attachment" className="max-w-full rounded-xl shadow-sm border border-white/50" />
                      )}
                      {msg.attachment.type === 'audio' && (
                        <audio controls src={msg.attachment.preview} className="w-full max-w-xs h-8" />
                      )}
                      {msg.attachment.type === 'video' && (
                        <video controls src={msg.attachment.preview} className="max-w-full rounded-xl shadow-sm" />
                      )}
                      {msg.attachment.type === 'file' && (
                        <div className="flex items-center gap-2 p-3 bg-white/50 rounded-xl border border-white/50">
                          <Paperclip className="w-4 h-4 text-gray-500" />
                          <span className="text-sm font-medium truncate">{msg.attachment.file.name}</span>
                        </div>
                      )}
                    </div>
                  )}

                  {msg.role === 'assistant' && (
                    <div className="mb-4 flex items-center gap-3">
                      <div className="p-1 rounded-full shadow-sm bg-white border border-gray-100">
                         <div className="p-1 rounded-full bg-gradient-to-br from-blue-400 via-purple-400 to-red-400">
                           <Sparkles className="w-3.5 h-3.5 text-white" />
                         </div>
                      </div>
                      <span className="text-[17px] font-medium text-[#1f1f1f]">MultiModal Hub</span>
                    </div>
                  )}

                  <div className={cn(
                    "w-full",
                    msg.role === 'assistant' ? "pl-12" : ""
                  )}>
                    {msg.type === 'text' && (
                      <div className="prose prose-slate max-w-none prose-p:leading-relaxed text-[16px]">
                        <ReactMarkdown>{msg.content}</ReactMarkdown>
                      </div>
                    )}
                    
                    {msg.type === 'image' && (
                      <div className="relative group">
                        <img src={msg.content} alt="AI Generated" className="rounded-2xl mt-2 shadow-sm max-w-full border border-gray-100" />
                        <div className="absolute inset-0 bg-black/0 group-hover:bg-black/5 transition-colors rounded-2xl flex items-center justify-center opacity-0 group-hover:opacity-100">
                           <button className="bg-white p-2 rounded-full shadow-lg">
                             <Send className="w-5 h-5 text-gray-700 -rotate-45" />
                           </button>
                        </div>
                      </div>
                    )}
                    
                    {msg.type === 'audio' && (
                      <div className="p-4 bg-white rounded-2xl border border-gray-100 shadow-sm mt-2 w-full max-w-md">
                        <audio controls src={msg.content} className="w-full" />
                      </div>
                    )}
                  </div>
                </div>
              </div>
            ))}

            {/* Loading Animation */}
            {isLoading && (
              <div className="flex items-start gap-4">
                <div className="p-1 rounded-full shadow-sm bg-white border border-gray-100 animate-bounce">
                    <div className="p-1 rounded-full bg-gradient-to-br from-blue-400 to-purple-500">
                       <Sparkles className="w-3.5 h-3.5 text-white" />
                    </div>
                </div>
                <div className="space-y-4 w-full max-w-[80%] pl-8">
                  <div className="h-4 bg-[#f0f4f9] rounded-full w-[90%] animate-pulse" />
                  <div className="h-4 bg-[#f0f4f9] rounded-full w-[70%] animate-pulse" />
                  <div className="h-4 bg-[#f0f4f9] rounded-full w-[80%] animate-pulse" />
                </div>
              </div>
            )}
            <div className="h-24" /> {/* Spacer */}
          </div>
        </main>

        {/* Input Section */}
        <footer className="w-full max-w-[840px] mx-auto px-4 pb-12 pt-0 sticky bottom-0 bg-transparent">
          <div className="relative">
            <div className="absolute inset-x-0 bottom-full h-24 bg-gradient-to-t from-white via-white/80 to-transparent pointer-events-none" />
            
            {/* Attachment Preview Area */}
            {attachment && (
              <div className="flex items-center gap-3 p-3 mb-3 bg-[#f0f4f9] rounded-2xl animate-in slide-in-from-bottom-2 duration-300 w-fit border border-gray-200 shadow-sm ml-4">
                <div className="relative">
                  {attachment.type === 'image' ? (
                    <img src={attachment.preview} className="w-12 h-12 rounded-lg object-cover" />
                  ) : attachment.type === 'audio' ? (
                    <div className="w-12 h-12 rounded-lg bg-blue-100 flex items-center justify-center">
                      <Mic className="w-6 h-6 text-blue-600" />
                    </div>
                  ) : attachment.type === 'video' ? (
                    <div className="w-12 h-12 rounded-lg bg-purple-100 flex items-center justify-center">
                      <Video className="w-6 h-6 text-purple-600" />
                    </div>
                  ) : (
                    <div className="w-12 h-12 rounded-lg bg-gray-100 flex items-center justify-center">
                      <Paperclip className="w-6 h-6 text-gray-600" />
                    </div>
                  )}
                  <button 
                    onClick={() => setAttachment(null)}
                    className="absolute -top-2 -right-2 bg-white rounded-full shadow-md p-0.5 border border-gray-100 hover:bg-red-50 hover:text-red-500 transition-colors"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </div>
                <div className="flex flex-col">
                  <span className="text-sm font-medium text-gray-700 truncate max-w-[150px]">{attachment.file.name}</span>
                  <span className="text-[10px] text-gray-500 uppercase tracking-tight">{attachment.type}</span>
                </div>
              </div>
            )}

            <div className="bg-[#f0f4f9] rounded-[32px] transition-all duration-300 MultiModal Hub-input-glow focus-within:bg-white border border-transparent focus-within:border-gray-200 p-2">
              <form 
                onSubmit={handleSubmit}
                className="flex items-end gap-2 px-2"
              >
                <div className="flex items-center gap-1 mb-1.5">
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="flex items-center gap-1 p-2.5 rounded-full hover:bg-gray-200/60 transition-colors text-gray-600"
                    title="Attach File"
                  >
                    <Plus className="w-5 h-5 text-gray-500" />
                  </button>
                  <input 
                    type="file" 
                    hidden 
                    ref={fileInputRef} 
                    onChange={handleFileChange}
                    accept="image/*,audio/*,video/*"
                  />

                  {/* Modality Selector */}
                  <div className="relative">
                    <button
                      type="button"
                      onClick={() => {
                        setShowModalityMenu(!showModalityMenu);
                        setShowModelMenu(false);
                      }}
                      className="flex items-center gap-1 p-2.5 rounded-full hover:bg-gray-200/60 transition-colors text-gray-600"
                      title="Choose Modality"
                    >
                      {React.createElement(MODALITY_CONFIG[modality].icon, { className: modality === 'auto' ? "w-5 h-5 text-purple-600" : "w-5 h-5 text-blue-600" })}
                      <ChevronDown className={cn("w-3.5 h-3.5 transition-transform", showModalityMenu && "rotate-180")} />
                    </button>

                    {showModalityMenu && (
                      <div className="absolute bottom-full mb-4 left-0 bg-white rounded-2xl shadow-2xl border border-gray-100 p-2 w-52 animate-in fade-in slide-in-from-bottom-2 duration-300 z-50">
                        {(Object.keys(MODALITY_CONFIG) as Modality[]).map((key) => {
                          const config = MODALITY_CONFIG[key];
                          return (
                            <button
                              key={key}
                              type="button"
                              onClick={() => {
                                setModality(key);
                                setShowModalityMenu(false);
                              }}
                              className={cn(
                                "flex items-center w-full gap-3 px-4 py-3 rounded-xl text-left transition-all",
                                modality === key ? "bg-blue-50 text-blue-700" : "hover:bg-gray-50 text-gray-600"
                              )}
                            >
                              <config.icon className={cn("w-4.5 h-4.5", modality === key ? (key === 'auto' ? "text-purple-600" : "text-blue-600") : "text-gray-500")} />
                              <span className="text-[15px] font-medium">{config.label}</span>
                            </button>
                          )
                        })}
                      </div>
                    )}
                  </div>

                  {/* Model Selector */}
                  <div className="relative">
                    <button
                      type="button"
                      disabled={modality === 'auto'}
                      onClick={() => {
                        setShowModelMenu(!showModelMenu);
                        setShowModalityMenu(false);
                      }}
                      className={cn(
                        "flex items-center gap-1.5 px-3 py-2 rounded-full transition-colors border bg-white",
                        modality === 'auto' 
                          ? "opacity-50 cursor-not-allowed border-gray-100 text-gray-400" 
                          : "hover:bg-gray-200/60 text-gray-700 border-gray-200"
                      )}
                      title="Choose Model"
                    >
                      <span className="text-xs font-semibold whitespace-nowrap">
                        {MODALITY_CONFIG[modality].models.find(m => m.id === selectedModel)?.name || 'Select Model'}
                      </span>
                      {modality !== 'auto' && <ChevronDown className={cn("w-3 h-3 transition-transform", showModelMenu && "rotate-180")} />}
                    </button>

                    {showModelMenu && modality !== 'auto' && (
                      <div className="absolute bottom-full mb-4 left-0 bg-white rounded-2xl shadow-2xl border border-gray-100 p-2 w-64 animate-in fade-in slide-in-from-bottom-2 duration-300 z-50">
                        <p className="px-3 py-2 text-[10px] font-bold text-gray-400 uppercase tracking-widest">
                          {MODALITY_CONFIG[modality].label} Models
                        </p>
                        {MODALITY_CONFIG[modality].models.map((model) => (
                          <button
                            key={model.id}
                            type="button"
                            onClick={() => {
                              setSelectedModel(model.id);
                              setShowModelMenu(false);
                            }}
                            className={cn(
                              "flex flex-col w-full gap-0.5 px-4 py-3 rounded-xl text-left transition-all",
                              selectedModel === model.id ? "bg-purple-50 text-purple-700" : "hover:bg-gray-50 text-gray-600"
                            )}
                          >
                            <span className="text-[14px] font-semibold">{model.name}</span>
                            <span className="text-[10px] opacity-60 truncate">{model.id}</span>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                </div>

                <textarea
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !e.shiftKey) {
                      e.preventDefault();
                      handleSubmit(e);
                    }
                  }}
                  placeholder={
                    modality === 'auto' 
                      ? "Describe what you want (e.g. 'draw a cat' or 'write a poem')" 
                      : `Enter a prompt here (${MODALITY_CONFIG[modality].label} Mode)...`
                  }
                  rows={1}
                  className="flex-1 bg-transparent py-4 px-2 outline-none text-[16px] placeholder:text-gray-500 resize-none max-h-48"
                />

                <div className="flex items-center gap-1 mb-1.5">
                  <button
                    type="submit"
                    disabled={(!input.trim() && !attachment) || isLoading}
                    className={cn(
                      "p-3 rounded-full transition-all duration-300",
                      (input.trim() || attachment) && !isLoading 
                        ? "text-blue-600 hover:bg-blue-50 active:scale-95" 
                        : "text-gray-400"
                    )}
                  >
                    {isLoading ? (
                      <Loader2 className="w-5 h-5 animate-spin" />
                    ) : (
                      <Send className="w-5 h-5" />
                    )}
                  </button>
                </div>
              </form>
            </div>
            
            <div className="mt-4 text-center">
              <p className="text-[12px] text-gray-500 leading-relaxed px-4">
                MultiModal Hub Clone may display inaccurate info, including about people, so double-check its responses. 
                <a href="#" className="underline ml-1">Your privacy & MultiModal Hub Apps</a>
              </p>
            </div>
          </div>
        </footer>
      </div>
    </div>
  );
}
