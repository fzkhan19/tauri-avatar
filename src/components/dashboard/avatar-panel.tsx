

import {Button} from "@/components/ui/button";
import {Card, CardContent} from "@/components/ui/card";
import {ErrorBoundary} from "@/components/ui/error-boundary";
import {ScrollArea} from "@/components/ui/scroll-area";
import {Textarea} from "@/components/ui/textarea";
import {useAvatarStore} from "@/store/useAvatarStore";
import {getCurrentWindow} from "@tauri-apps/api/window";
import {Bot, Brain, Ear, MessageSquare, Mic, Minus, Send, Settings, User, Volume2, X} from "lucide-react";
import React, {useEffect, useRef, useState} from "react";
import {toast} from "sonner";
import VrmViewer from '../avatar/VrmViewer';

export function AvatarPanel() {
  const {
    messages,
    input,
    loading,
    providerUrl,
    apiKey,
    modelName,
    avatarState,
    setInput,
    sendMessage,
    setProviderSettings,
    setAvatarState
  } = useAvatarStore();

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const [mounted, setMounted] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [showChat, setShowChat] = useState(false);

  // ── SpeechRecognition Hands-Free Listening ──
  const [isRecording, setIsRecording] = useState(false);
  const recognitionRef = useRef<any>(null);
  const [interimText, setInterimText] = useState("");
  const [lastHeardText, setLastHeardText] = useState("");
  const lastHeardTimeoutRef = useRef<any>(null);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      recognitionRef.current?.abort();
    };
  }, []);

  const toggleRecording = async () => {
      if (isRecording) {
          // ── STOP hands-free listening ──
          recognitionRef.current?.abort();
          recognitionRef.current = null;
          setIsRecording(false);
          setAvatarState('idle');
          setInterimText("");
          toast.info("Hands-free listening disabled.");
      } else {
          // ── START hands-free listening ──
          const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
          if (!SpeechRecognition) {
              toast.error("SpeechRecognition not supported in this browser.");
              return;
          }

          const recognition = new SpeechRecognition();
          recognition.continuous = true;
          recognition.interimResults = true;
          recognition.lang = 'en-US';
          recognition.maxAlternatives = 1;

          recognition.onresult = (event: any) => {
              let interimTranscript = "";
              let finalTranscript = "";

              for (let i = event.resultIndex; i < event.results.length; i++) {
                  const transcript = event.results[i][0].transcript;
                  if (event.results[i].isFinal) {
                      finalTranscript += transcript;
                  } else {
                      interimTranscript += transcript;
                  }
              }

              // Show interim text (live preview)
              if (interimTranscript) {
                  setInterimText(interimTranscript);
                  // Interrupt avatar if user starts speaking while it's talking
                  const store = useAvatarStore.getState();
                  if (store.isSpeaking) {
                      store.stopSpeaking();
                  }
              }

              // Final result → auto-send!
              if (finalTranscript && finalTranscript.trim().length > 1) {
                  setInterimText("");
                  const cleaned = finalTranscript.trim();
                  setLastHeardText(cleaned);

                  // Keep final text visible for 3 seconds
                  if (lastHeardTimeoutRef.current) clearTimeout(lastHeardTimeoutRef.current);
                  lastHeardTimeoutRef.current = setTimeout(() => setLastHeardText(""), 3000);

                  toast.success("Heard: " + cleaned, { id: "stt" });
                  const store = useAvatarStore.getState();
                  store.setInput(cleaned);
                  setTimeout(() => useAvatarStore.getState().sendMessage(), 50);
              }
          };

          recognition.onerror = (event: any) => {
              if (event.error === 'no-speech') return; // Normal, just silence
              if (event.error === 'aborted') return; // User stopped
              console.error("SpeechRecognition error:", event.error);
              toast.error("Speech recognition error: " + event.error);
          };

          recognition.onend = () => {
              // Auto-restart if still in listening mode (continuous mode can stop unexpectedly)
              if (recognitionRef.current) {
                  try { recognition.start(); } catch (_) {}
              }
          };

          recognitionRef.current = recognition;
          recognition.start();
          setIsRecording(true);
          setAvatarState('listening');
          toast.success("Hands-free mode ON — powered by native speech recognition!");
      }
  };

  useEffect(() => {
    setMounted(true);
    // Auto-start listening mode with a small delay
    const timer = setTimeout(() => {
        if (!isRecording) toggleRecording();
    }, 2000);
    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, loading]);

  const refreshMonitors = useAvatarStore(state => state.refreshMonitors);
  const monitors = useAvatarStore(state => state.monitors);
  const selectedMonitorName = useAvatarStore(state => state.selectedMonitorName);
  const selectMonitor = useAvatarStore(state => state.selectMonitor);

  useEffect(() => {
    if (showSettings) {
      refreshMonitors();
    }
  }, [showSettings, refreshMonitors]);

  if (!mounted) return null;

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
  };

  const stateConfig = {
      idle: { color: 'bg-white/30', label: 'Idle', icon: <Bot className="w-3 h-3" /> },
      listening: { color: 'bg-cyan-500 animate-pulse', label: 'Listening', icon: <Ear className="w-3 h-3" /> },
      thinking: { color: 'bg-amber-500 animate-pulse', label: 'Thinking', icon: <Brain className="w-3 h-3" /> },
      speaking: { color: 'bg-emerald-500 animate-pulse', label: 'Speaking', icon: <Volume2 className="w-3 h-3" /> },
  };
  const currentState = stateConfig[avatarState];

  const handleClose = async () => {
    try {
        const appWindow = getCurrentWindow();
        await appWindow.close();
    } catch (_) {
        // Fallback for browser testing
        console.log("Window close requested");
    }
  };

  const handleMinimize = async () => {
    try {
        const appWindow = getCurrentWindow();
        await appWindow.minimize();
    } catch (_) {
        console.log("Window minimize requested");
    }
  };

  return (
    <div className="relative w-screen h-screen overflow-hidden">
      {/* ── Avatar Viewport (always full) ── */}
      <div className="absolute inset-0 bg-black">

         {/* State Badge */}
         <div className="absolute top-4 left-4 z-10 flex items-center gap-2 px-3 py-1.5 bg-black/80 border border-white/10">
            <div className={`w-2 h-2 rounded-full ${currentState.color}`} />
            {currentState.icon}
            <span className="text-[10px] uppercase font-mono tracking-widest text-white/60">{currentState.label}</span>
         </div>

         {/* Mic & Chat Toggle */}
         <div className="absolute top-4 right-4 z-10 flex gap-2">
            <Button
              size="icon"
              onClick={toggleRecording}
              className={`h-9 w-9 rounded-none transition-colors ${
                  isRecording
                    ? 'bg-red-500/20 text-red-400 hover:bg-red-500/30 border border-red-500/50 animate-pulse'
                    : 'bg-black/80 border border-white/10 text-white/60 hover:text-white hover:bg-white/10'
              }`}
            >
              <Mic className="w-4 h-4" />
            </Button>
            <Button
              size="icon"
              onClick={() => setShowChat(!showChat)}
              className="h-9 w-9 rounded-none bg-black/80 border border-white/10 text-white/60 hover:text-white hover:bg-white/10"
            >
              <MessageSquare className="w-4 h-4" />
            </Button>
            <div className="w-[1px] h-9 bg-white/10 mx-1" />
            <Button
              size="icon"
              onClick={handleMinimize}
              className="h-9 w-9 rounded-none bg-black/80 border border-white/10 text-white/60 hover:text-white hover:bg-white/10"
            >
              <Minus className="w-4 h-4" />
            </Button>
            <Button
              size="icon"
              onClick={handleClose}
              className="h-9 w-9 rounded-none bg-black/80 border border-white/10 hover:bg-red-500/20 text-white/60 hover:text-red-400 transition-colors"
            >
              <X className="w-4 h-4" />
            </Button>
         </div>

         <ErrorBoundary>
            <VrmViewer />
         </ErrorBoundary>

         {/* Real-time STT Overlay (Bottom) */}
         {(interimText || lastHeardText) && (
           <div className="absolute bottom-8 left-1/2 -translate-x-1/2 z-50 w-full max-w-[90%] pointer-events-none text-center">
             <div className="bg-black/60 backdrop-blur-md px-4 py-2 border border-white/5 inline-block rounded-sm shadow-2xl">
               <span className="text-[10px] font-mono tracking-wider transition-all duration-300">
                  {interimText ? (
                    <span className="text-cyan-400 animate-pulse">🎤 {interimText}</span>
                  ) : (
                    <span className="text-white/80 italic">{lastHeardText}</span>
                  )}
               </span>
             </div>
           </div>
         )}
      </div>

      {/* ── Slide-out Chat Panel ── */}
      {showChat && (
        <div className="absolute top-0 right-0 bottom-0 w-[380px] z-20">
          <Card className="border-white/10 bg-[#0a0a0b]/95 backdrop-blur-sm shadow-none h-full flex flex-col overflow-hidden rounded-none">
            <CardContent className="p-4 flex flex-col flex-1 min-h-0 gap-4">
              <div className="flex items-center justify-between pb-4 border-b border-white/10 shrink-0">
                <div className="flex items-center gap-3">
                    <Bot className="w-4 h-4 text-emerald-500" />
                    <h3 className="text-sm tracking-widest uppercase font-mono text-white/80">Terminal API</h3>
                </div>
                <div className="flex gap-1">
                  <Button variant="ghost" size="icon" onClick={() => setShowSettings(!showSettings)} className="w-8 h-8 rounded-full">
                      <Settings className="w-4 h-4 text-muted-foreground" />
                  </Button>
                  <Button variant="ghost" size="icon" onClick={() => setShowChat(false)} className="w-8 h-8 rounded-full">
                      <X className="w-4 h-4 text-muted-foreground" />
                  </Button>
                </div>
              </div>

              {showSettings ? (
                <div className="flex-1 flex flex-col gap-4 overflow-y-auto pr-2">
                    <div className="flex items-center justify-between">
                        <h4 className="text-sm font-semibold">Provider Settings</h4>
                        <Button variant="ghost" size="icon" onClick={() => setShowSettings(false)} className="w-6 h-6"><X className="w-4 h-4" /></Button>
                    </div>
                    <div className="space-y-3 mt-2">
                        <div className="space-y-1">
                            <label className="text-xs text-muted-foreground">API Base URL</label>
                            <input type="text" value={providerUrl} onChange={e => setProviderSettings(e.target.value, apiKey, modelName)} className="w-full bg-white/5 border border-white/10 rounded-md p-2 text-sm text-white" placeholder="http://localhost:11434/v1" />
                        </div>
                        <div className="space-y-1">
                            <label className="text-xs text-muted-foreground">Model Name</label>
                            <input type="text" value={modelName} onChange={e => setProviderSettings(providerUrl, apiKey, e.target.value)} className="w-full bg-white/5 border border-white/10 rounded-md p-2 text-sm text-white" placeholder="llama3" />
                        </div>
                        <div className="space-y-1">
                            <label className="text-xs text-muted-foreground">API Key (Optional for Local)</label>
                            <input type="password" value={apiKey} onChange={e => setProviderSettings(providerUrl, e.target.value, modelName)} className="w-full bg-white/5 border border-white/10 rounded-md p-2 text-sm text-white" placeholder="sk-..." />
                        </div>
                        <div className="pt-4 border-t border-white/10">
                            <p className="text-xs text-muted-foreground">Presets:</p>
                            <div className="flex gap-2 mt-2">
                                <button onClick={() => setProviderSettings("http://localhost:11434/v1", "none", "llama3")} className="text-xs bg-white/10 hover:bg-white/20 px-2 py-1 rounded">Ollama</button>
                                 <button onClick={() => setProviderSettings("https://api.openai.com/v1", "", "gpt-4o")} className="text-xs bg-white/10 hover:bg-white/20 px-2 py-1 rounded">OpenAI</button>
                            </div>
                        </div>

                        <div className="pt-4 border-t border-white/10">
                            <label className="text-xs text-muted-foreground flex items-center gap-1.5 mb-2">
                                <span className="w-1.5 h-1.5 rounded-full bg-blue-500 animate-pulse"></span>
                                Display Selection (Monitor)
                            </label>
                            <div className="space-y-2">
                                {monitors.length > 0 ? (
                                    monitors.map((m, i) => (
                                        <button
                                            key={m.name || i}
                                            onClick={() => selectMonitor(m.name!)}
                                            className={`w-full text-left px-3 py-2 text-xs rounded border transition-all ${
                                                selectedMonitorName === m.name
                                                    ? 'bg-blue-500/20 border-blue-500/50 text-blue-200'
                                                    : 'bg-white/5 border-white/10 text-white/60 hover:bg-white/10'
                                            }`}
                                        >
                                            {m.name || `Monitor ${i + 1}`} {m.position?.x === 0 && m.position?.y === 0 ? "(Primary)" : ""}
                                        </button>
                                    ))
                                ) : (
                                    <p className="text-[10px] text-white/40 italic">Searching for displays...</p>
                                )}
                            </div>
                        </div>
                    </div>
                </div>
              ) : (
                <>
                  <ScrollArea className="flex-1 w-full min-h-0" type="always">
                    <div className="space-y-4 pr-4">
                      {messages.map((msg: any) => (
                        <div
                          key={msg.id}
                          className={`flex gap-3 mb-6 ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
                        >
                           {msg.role === 'model' && (
                             <div className="w-6 h-6 flex items-center justify-center shrink-0 mt-1">
                               <Bot className="w-4 h-4 text-emerald-500" />
                             </div>
                           )}
                           <div
                             className={`px-4 py-3 max-w-[85%] text-[13px] leading-relaxed font-mono ${
                               msg.role === 'user'
                                 ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20'
                                 : 'bg-white/5 text-white/80 border border-white/10'
                             }`}
                           >
                             {msg.content}
                           </div>
                           {msg.role === 'user' && (
                             <div className="w-6 h-6 flex items-center justify-center shrink-0 mt-1">
                               <User className="w-4 h-4 text-emerald-500/70" />
                             </div>
                           )}
                        </div>
                      ))}
                      {loading && (
                         <div className="flex gap-3 justify-start items-center mb-6">
                             <div className="w-6 h-6 flex items-center justify-center shrink-0 animate-pulse">
                               <Bot className="w-4 h-4 text-emerald-500" />
                             </div>
                             <div className="bg-transparent border border-white/10 px-4 py-2 flex items-center gap-2 h-9">
                                <span className="text-[10px] uppercase font-mono tracking-widest text-emerald-500/70">Awaiting_Stream</span>
                                <div className="flex gap-1">
                                  <span className="w-1 h-1 rounded-full bg-white/40 animate-bounce" style={{ animationDelay: '0ms' }}></span>
                                  <span className="w-1 h-1 rounded-full bg-white/40 animate-bounce" style={{ animationDelay: '150ms' }}></span>
                                  <span className="w-1 h-1 rounded-full bg-white/40 animate-bounce" style={{ animationDelay: '300ms' }}></span>
                                </div>
                             </div>
                         </div>
                      )}
                      <div ref={messagesEndRef} />
                    </div>
                  </ScrollArea>

                  <div className="relative pt-4 border-t border-white/10 shrink-0">
                    <Textarea
                      value={input}
                      onChange={(e) => setInput(e.target.value)}
                      onKeyDown={handleKeyDown}
                      placeholder="/// enter query..."
                      className="pr-12 resize-none bg-black border-white/10 focus-visible:ring-emerald-500/50 text-white min-h-[60px] max-h-[120px] rounded-none font-mono text-[13px]"
                    />
                    <Button
                      size="icon"
                      onClick={sendMessage}
                      disabled={loading || !input.trim()}
                      className="absolute right-2 bottom-2 h-8 w-8 rounded-none bg-white/10 hover:bg-emerald-500/20 text-emerald-400 transition-colors"
                    >
                      <Send className="w-3 h-3" />
                    </Button>
                  </div>
                </>
              )}
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
