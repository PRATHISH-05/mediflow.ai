import React, { useState, useRef, useEffect } from 'react';
import { Send, Sparkles, Loader } from 'lucide-react';
import api from '../api';

interface Message {
  sender: 'user' | 'assistant';
  content: string;
}

interface ChatbotProps {
  patientId?: number | null;
  role: string;
}

export default function Chatbot({ patientId = null, role }: ChatbotProps) {
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const chatLogEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    chatLogEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const handleSend = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const query = input.trim();
    if (!query) return;

    setInput('');
    setMessages(prev => [...prev, { sender: 'user', content: query }]);
    setLoading(true);

    try {
      const response = await api.post('/ai/chat', {
        query,
        patient_id: patientId
      });
      
      setMessages(prev => [...prev, { 
        sender: 'assistant', 
        content: response.data.response 
      }]);
    } catch (err) {
      console.error(err);
      setMessages(prev => [...prev, { 
        sender: 'assistant', 
        content: "Unable to get a response from the clinical agent right now. Please try again."
      }]);
    } finally {
      setLoading(false);
    }
  };

  const suggestions = role === 'doctor' 
    ? ["Analyze this patient", "Summarize Emily Thorne case file", "Explain renal borders limits", "ADA treatment pathways for HbA1c 8.5%"]
    : ["What does my report mean?", "Explain my glucose logs", "When should I take Metformin?", "Tips to manage blood pressure"];

  return (
    <div className="glass-card flex flex-col h-full rounded-xl overflow-hidden border-border-light bg-zinc-950/30">
      {/* Header */}
      <div className="px-5 py-4 border-b border-border-light flex items-center justify-between bg-zinc-900/40">
        <div className="flex items-center gap-2">
          <div className="w-2.5 h-2.5 rounded-full bg-accent-blue animate-pulse shadow-glowBlue"></div>
          <span className="text-sm font-extrabold tracking-tight">Clinical Decision Bot</span>
        </div>
        <Sparkles className="w-4 h-4 text-accent-blue" />
      </div>

      {/* Log */}
      <div className="flex-1 overflow-y-auto p-5 space-y-4 font-display">
        {messages.map((msg, i) => {
          const isUser = msg.sender === 'user';
          return (
            <div 
              key={i} 
              className={`flex ${isUser ? 'justify-end' : 'justify-start'}`}
            >
              <div 
                className={`max-w-[85%] rounded-xl px-4 py-3 text-xs leading-relaxed border transition-all ${
                  isUser 
                    ? 'bg-accent-blue border-accent-blue/30 text-white rounded-br-none shadow-glowBlue' 
                    : 'bg-zinc-900/60 border-border-light text-zinc-100 rounded-bl-none'
                }`}
              >
                <div className="font-semibold text-[10px] uppercase font-mono tracking-widest text-zinc-400 mb-1">
                  {isUser ? 'Practitioner' : 'AI System'}
                </div>
                <div className="whitespace-pre-line">{msg.content}</div>
              </div>
            </div>
          );
        })}

        {loading && (
          <div className="flex justify-start">
            <div className="bg-zinc-900/40 border border-border-light rounded-xl rounded-bl-none px-4 py-3 text-xs text-secondary-muted flex items-center gap-2">
              <Loader className="w-3.5 h-3.5 animate-spin" />
              <span>Vectorizing query against FAISS database...</span>
            </div>
          </div>
        )}
        <div ref={chatLogEndRef} />
      </div>

      {/* Quick suggestions */}
      <div className="px-5 py-2 border-t border-border-light flex gap-2 overflow-x-auto no-print">
        {suggestions.map((sug, idx) => (
          <button
            key={idx}
            onClick={() => { setInput(sug); }}
            className="text-[10px] font-mono tracking-tight font-bold bg-zinc-900 hover:bg-zinc-800 text-secondary-muted hover:text-white px-2.5 py-1.5 rounded-lg border border-border-light whitespace-nowrap transition-all"
          >
            {sug}
          </button>
        ))}
      </div>

      {/* Input Form */}
      <form onSubmit={handleSend} className="p-4 border-t border-border-light flex gap-2 bg-zinc-900/30 no-print">
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder={role === 'doctor' ? "Query guidelines e.g. Metformin limits..." : "Ask companion..."}
          className="flex-1 bg-black border border-border-light rounded-lg px-4 py-2.5 text-xs text-white focus:outline-none focus:border-accent-blue/60 transition-all font-display"
        />
        <button 
          type="submit"
          disabled={loading || !input.trim()}
          className="px-4 py-2.5 rounded-lg bg-accent-blue hover:bg-blue-600 disabled:bg-zinc-900 disabled:text-zinc-600 text-white flex items-center justify-center transition-all shadow-glowBlue"
        >
          <Send className="w-3.5 h-3.5" />
        </button>
      </form>
    </div>
  );
}
