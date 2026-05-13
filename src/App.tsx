/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef } from "react";
import { motion, AnimatePresence } from "motion/react";
import { 
  Send, 
  Image as ImageIcon, 
  RefreshCw, 
  HelpCircle, 
  X, 
  MessageSquare,
  Sparkles,
  Zap,
  Info
} from "lucide-react";
import { 
  pickSecretObject, 
  askQuestion, 
  analyzeImage, 
  SassyResponse 
} from "./services/geminiService";

interface Message {
  id: string;
  role: "user" | "bot";
  text: string;
  type: "text" | "image" | "hint" | "hot-cold" | "correct";
  imageUrl?: string;
}

export default function App() {
  const [secretObject, setSecretObject] = useState<string | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [inputText, setInputText] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [questionCount, setQuestionCount] = useState(0);
  const [gameStatus, setGameStatus] = useState<"starting" | "playing" | "won">("starting");
  
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    startNewGame();
  }, []);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const startNewGame = async () => {
    setIsLoading(true);
    try {
      const secret = await pickSecretObject();
      setSecretObject(secret);
      setMessages([
        {
          id: "welcome",
          role: "bot",
          text: "I've picked something far more sophisticated than anything you've ever owned. Try to guess it, if you must. Ask me a question, or upload an image if you're feeling particularly desperate.",
          type: "text",
        }
      ]);
      setQuestionCount(0);
      setGameStatus("playing");
    } catch (error) {
      console.error("Failed to start game", error);
    } finally {
      setIsLoading(false);
    }
  };

  const handleSendMessage = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!inputText.trim() || isLoading || !secretObject) return;

    const userMessage: Message = {
      id: Date.now().toString(),
      role: "user",
      text: inputText,
      type: "text",
    };

    setMessages(prev => [...prev, userMessage]);
    setInputText("");
    setIsLoading(true);
    setQuestionCount(prev => prev + 1);

    try {
      const response = await askQuestion(secretObject, inputText, questionCount + 1);
      
      if (response.answer === "Correct") {
        setGameStatus("won");
      }

      setMessages(prev => [...prev, {
        id: (Date.now() + 1).toString(),
        role: "bot",
        text: response.message,
        type: response.answer === "Correct" ? "correct" : 
              response.answer === "Hint" ? "hint" : "text",
      }]);
    } catch (error) {
      setMessages(prev => [...prev, {
        id: (Date.now() + 1).toString(),
        role: "bot",
        text: "My brilliance was momentarily interrupted by a clinical network error. How tedious.",
        type: "text",
      }]);
    } finally {
      setIsLoading(false);
    }
  };

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !secretObject) return;

    const reader = new FileReader();
    reader.onloadend = async () => {
      const base64Content = (reader.result as string).split(",")[1];
      const imageUrl = reader.result as string;

      const userMessage: Message = {
        id: Date.now().toString(),
        role: "user",
        text: "What do you think of this?",
        type: "image",
        imageUrl,
      };

      setMessages(prev => [...prev, userMessage]);
      setIsLoading(true);

      try {
        const response = await analyzeImage(secretObject, base64Content, file.type);
        setMessages(prev => [...prev, {
          id: (Date.now() + 1).toString(),
          role: "bot",
          text: response.message,
          type: "hot-cold",
        }]);
      } catch (error) {
        setMessages(prev => [...prev, {
          id: (Date.now() + 1).toString(),
          role: "bot",
          text: "I can't even process that visual disaster right now.",
          type: "text",
        }]);
      } finally {
        setIsLoading(false);
      }
    };
    reader.readAsDataURL(file);
  };

  return (
    <div className="min-h-screen bg-black text-white font-sans selection:bg-orange-500 selection:text-white flex flex-col">
      {/* Background Decor */}
      <div className="fixed inset-0 overflow-hidden pointer-events-none">
        <div className="absolute top-[-10%] left-[-10%] w-[40%] h-[40%] bg-orange-900/10 blur-[120px] rounded-full" />
        <div className="absolute bottom-[-10%] right-[-10%] w-[40%] h-[40%] bg-indigo-900/10 blur-[120px] rounded-full" />
      </div>

      {/* Header */}
      <header className="relative z-10 border-b border-white/10 backdrop-blur-md sticky top-0 flex items-center justify-between px-6 py-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-full bg-gradient-to-br from-orange-400 to-indigo-600 flex items-center justify-center shadow-lg shadow-orange-500/20">
            <Sparkles className="text-white w-5 h-5" />
          </div>
          <div>
            <h1 className="text-xl font-medium tracking-tight">Sassy Keeper</h1>
            <p className="text-[10px] uppercase tracking-widest text-white/50 font-mono">Status: {gameStatus === "playing" ? "Observing" : gameStatus === "won" ? "Defeated" : "Initializing"}</p>
          </div>
        </div>
        
        <div className="flex items-center gap-4">
          <div className="hidden md:flex flex-col items-end mr-4">
            <span className="text-[10px] uppercase tracking-widest text-white/40 font-mono">Attempt No.</span>
            <span className="text-xl font-light font-mono">{String(questionCount).padStart(2, '0')}</span>
          </div>
          <button 
            onClick={startNewGame}
            className="p-2 hover:bg-white/10 rounded-full transition-colors group"
            title="Start New Game"
          >
            <RefreshCw className="w-5 h-5 group-hover:rotate-180 transition-transform duration-500" />
          </button>
        </div>
      </header>

      {/* Main Game Area */}
      <main className="flex-1 relative z-10 max-w-4xl w-full mx-auto flex flex-col p-6 space-y-6 overflow-hidden">
        <div className="flex-1 overflow-y-auto pr-2 space-y-6 scrollbar-hide">
          <AnimatePresence initial={false}>
            {messages.map((msg) => (
              <motion.div
                key={msg.id}
                initial={{ opacity: 0, y: 10, scale: 0.98 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                layout
                className={`flex ${msg.role === "user" ? "justify-end" : "justify-start"}`}
              >
                <div 
                  className={`max-w-[85%] md:max-w-[70%] rounded-2xl p-4 ${
                    msg.role === "user" 
                      ? "bg-white/5 border border-white/10 rounded-tr-none text-white/90" 
                      : "bg-indigo-600/10 border border-indigo-400/20 rounded-tl-none"
                  } shadow-2xl backdrop-blur-sm`}
                >
                  {msg.role === "bot" && (
                    <div className="flex items-center gap-2 mb-2">
                       <div className="w-1.5 h-1.5 rounded-full bg-orange-400 animate-pulse" />
                       <span className="text-[10px] uppercase tracking-widest text-white/30 font-mono">Keeper Response</span>
                    </div>
                  )}
                  
                  {msg.imageUrl && (
                    <div className="mb-3 rounded-lg overflow-hidden border border-white/10">
                      <img src={msg.imageUrl} alt="Uploaded clue" className="w-full h-auto max-h-60 object-cover" />
                    </div>
                  )}
                  
                  <p className={`text-base leading-relaxed ${msg.type === "hint" ? "italic text-orange-200" : ""}`}>
                    {msg.text}
                  </p>

                  {msg.type === "correct" && (
                    <motion.div 
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      className="mt-4 pt-4 border-t border-indigo-400/30 flex flex-col items-center"
                    >
                      <Sparkles className="text-orange-400 w-12 h-12 mb-2 animate-bounce" />
                      <p className="text-2xl font-bold text-transparent bg-clip-text bg-gradient-to-r from-orange-400 to-indigo-400">
                        YOU GUESSED IT!
                      </p>
                      <p className="text-white/60 text-sm mt-1">
                        Unbelievable. You've actually found common ground with my intellect.
                      </p>
                    </motion.div>
                  )}

                  {msg.type === "hot-cold" && (
                    <div className="mt-2 flex items-center gap-2 text-indigo-400">
                      <Zap className="w-4 h-4 fill-current" />
                      <span className="text-[10px] uppercase tracking-wider font-bold">Visual Thermal Scan Complete</span>
                    </div>
                  )}
                </div>
              </motion.div>
            ))}
          </AnimatePresence>
          <div ref={messagesEndRef} />
        </div>

        {/* Input Controls */}
        <div className="pt-4 border-t border-white/5 space-y-4">
          {gameStatus === "playing" && (
            <>
              <div className="flex flex-wrap gap-2 mb-2">
                <div className="flex items-center gap-2 px-3 py-1 rounded-full bg-white/5 border border-white/10 text-[10px] text-white/60">
                  <Info size={10} />
                  <span>Hints appear after 5 questions</span>
                </div>
                <div className="flex items-center gap-2 px-3 py-1 rounded-full bg-indigo-500/10 border border-indigo-500/20 text-[10px] text-indigo-300">
                  <ImageIcon size={10} />
                  <span>Upload images for hot/cold info</span>
                </div>
              </div>

              <form onSubmit={handleSendMessage} className="relative flex items-center gap-3">
                <div className="relative flex-1 group">
                  <input
                    type="text"
                    value={inputText}
                    onChange={(e) => setInputText(e.target.value)}
                    placeholder="Ask a question or name the object..."
                    disabled={isLoading}
                    className="w-full bg-white/5 border border-white/10 rounded-2xl px-5 py-4 pr-12 focus:outline-none focus:ring-2 focus:ring-orange-500/50 focus:border-orange-500/50 transition-all placeholder:text-white/20 disabled:opacity-50"
                  />
                  <div className="absolute right-4 top-1/2 -translate-y-1/2 flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      disabled={isLoading}
                      className="p-2 hover:bg-white/10 rounded-full text-white/40 hover:text-white transition-colors"
                      title="Upload Image"
                    >
                      <ImageIcon size={18} />
                    </button>
                  </div>
                </div>
                
                <button
                  type="submit"
                  disabled={isLoading || !inputText.trim()}
                  className="bg-white text-black p-4 rounded-2xl hover:bg-orange-400 hover:text-white transition-all transform active:scale-95 disabled:opacity-50 disabled:grayscale"
                >
                  {isLoading ? (
                    <RefreshCw className="w-5 h-5 animate-spin" />
                  ) : (
                    <Send className="w-5 h-5" />
                  )}
                </button>
                
                <input
                  type="file"
                  ref={fileInputRef}
                  className="hidden"
                  accept="image/*"
                  onChange={handleImageUpload}
                />
              </form>
            </>
          )}

          {gameStatus === "won" && (
            <motion.div 
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              className="flex justify-center flex-col items-center gap-4 py-8"
            >
              <div className="px-6 py-3 rounded-full bg-gradient-to-r from-orange-500 to-indigo-600 text-white font-medium flex items-center gap-2 shadow-2xl shadow-orange-500/20 cursor-pointer hover:scale-105 transition-transform" onClick={startNewGame}>
                <RefreshCw size={18} />
                <span>Start Another Boredom Loop?</span>
              </div>
              <p className="text-white/30 text-[10px] uppercase font-mono tracking-widest">Secret was: {secretObject}</p>
            </motion.div>
          )}
        </div>
      </main>

      {/* Footer Meta */}
      <footer className="relative z-10 px-6 py-4 flex justify-between items-center bg-black/50 backdrop-blur-sm border-t border-white/5">
        <span className="text-[10px] font-mono text-white/20 tracking-tighter uppercase">© 2026 SASSY KEEPER AI / ENIGMA CO.</span>
        <div className="flex gap-4">
          <HelpCircle className="w-3.5 h-3.5 text-white/20 cursor-help hover:text-white/40 transition-colors" />
          <MessageSquare className="w-3.5 h-3.5 text-white/20 cursor-help hover:text-white/40 transition-colors" />
        </div>
      </footer>
    </div>
  );
}

