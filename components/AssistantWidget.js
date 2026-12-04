'use client';

import { useState, useRef, useEffect } from 'react';
import Image from 'next/image';

const quickActions = [
  { label: 'Check my balance', icon: 'fa-solid fa-wallet' },
  { label: 'Buy shares', icon: 'fa-solid fa-chart-line' },
  { label: 'Get support', icon: 'fa-solid fa-headset' },
];

const INITIAL_MESSAGES = [
  {
    id: 1,
    from: 'bot',
    text: 'Hello! How can I help you today?',
  },
];

export default function AssistantWidget() {
  const [isOpen, setIsOpen] = useState(false);
  const [isMinimised, setIsMinimised] = useState(false);
  const [messages, setMessages] = useState(INITIAL_MESSAGES);
  const [input, setInput] = useState('');
  const messagesEndRef = useRef(null);

  // Scroll to bottom on new message
  useEffect(() => {
    if (isOpen && !isMinimised) {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, isOpen, isMinimised]);

  const sendMessage = (text) => {
    const trimmed = (text || input).trim();
    if (!trimmed) return;

    const userMsg = { id: Date.now(), from: 'user', text: trimmed };
    const botMsg = {
      id: Date.now() + 1,
      from: 'bot',
      text: 'Thanks for your message. A VELTRIX team member will be with you shortly.',
    };

    setMessages((prev) => [...prev, userMsg, botMsg]);
    setInput('');
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
  };

  const handleQuickAction = (label) => {
    sendMessage(label);
  };

  return (
    <>
      {/* Floating toggle button — shown when widget is closed */}
      {!isOpen && (
        <button
          onClick={() => { setIsOpen(true); setIsMinimised(false); }}
          className="fixed bottom-6 right-6 z-50 w-14 h-14 bg-[#071D36] rounded-full shadow-2xl flex items-center justify-center hover:bg-[#102B48] transition-colors"
          aria-label="Open VELTRIX Assistant"
        >
          <i className="fa-solid fa-comments text-white text-xl" />
          <span className="absolute -top-1 -right-1 w-4 h-4 bg-green-400 rounded-full border-2 border-white" />
        </button>
      )}

      {/* Widget */}
      {isOpen && (
        <div
          className={`fixed z-50 shadow-2xl rounded-2xl overflow-hidden flex flex-col assistant-enter
            bottom-6 right-4 sm:right-6
            w-[calc(100vw-2rem)] max-w-[340px]
            ${isMinimised ? 'h-auto' : 'h-[480px] max-h-[80vh]'}
          `}
          style={{ border: '1px solid rgba(255,255,255,0.08)' }}
        >
          {/* Header */}
          <div className="bg-[#071D36] px-4 py-3 flex items-center gap-3 flex-shrink-0">
          {/* Logo mark */}
          <div className="w-8 h-8 flex-shrink-0 relative">
            <Image
              src="/veltrix-logo.png"
              alt="VELTRIX"
              width={32}
              height={32}
              className="object-contain brightness-0 invert"
            />
          </div>

            <div className="flex-1 min-w-0">
              <p className="text-white font-semibold text-sm leading-tight truncate">VELTRIX Assistant</p>
              <div className="flex items-center gap-1.5 mt-0.5">
                <span className="w-2 h-2 rounded-full bg-green-400" />
                <span className="text-green-400 text-xs">Online</span>
              </div>
            </div>

            {/* Controls */}
            <div className="flex items-center gap-1">
              <button
                onClick={() => setIsMinimised(!isMinimised)}
                className="w-7 h-7 rounded-md flex items-center justify-center text-white/60 hover:text-white hover:bg-white/10 transition-colors"
                aria-label={isMinimised ? 'Expand' : 'Minimise'}
              >
                <i className={`fa-solid ${isMinimised ? 'fa-chevron-up' : 'fa-minus'} text-xs`} />
              </button>
              <button
                onClick={() => setIsOpen(false)}
                className="w-7 h-7 rounded-md flex items-center justify-center text-white/60 hover:text-white hover:bg-white/10 transition-colors"
                aria-label="Close assistant"
              >
                <i className="fa-solid fa-xmark text-xs" />
              </button>
            </div>
          </div>

          {/* Body — hidden when minimised */}
          {!isMinimised && (
            <>
              {/* Messages */}
              <div className="flex-1 overflow-y-auto bg-[#F0F3F8] px-4 py-4 space-y-3">
                {messages.map((msg) => (
                  <div
                    key={msg.id}
                    className={`flex ${msg.from === 'user' ? 'justify-end' : 'justify-start'}`}
                  >
                    {msg.from === 'bot' && (
                      <div className="w-6 h-6 bg-[#071D36] rounded-full flex items-center justify-center mr-2 mt-auto flex-shrink-0 overflow-hidden flex-shrink-0">
                        <Image
                          src="/veltrix-logo.png"
                          alt="VELTRIX"
                          width={20}
                          height={20}
                          className="object-contain brightness-0 invert scale-125"
                        />
                      </div>
                    )}
                    <div
                      className={`max-w-[75%] px-3.5 py-2.5 rounded-2xl text-sm leading-relaxed ${
                        msg.from === 'user'
                          ? 'bg-[#071D36] text-white rounded-tr-sm'
                          : 'bg-white text-[#10233D] shadow-sm rounded-tl-sm'
                      }`}
                    >
                      {msg.text}
                    </div>
                  </div>
                ))}
                <div ref={messagesEndRef} />
              </div>

              {/* Quick actions */}
              <div className="bg-white border-t border-[#e8edf4] px-3 py-2 flex gap-2 overflow-x-auto scrollbar-hide flex-shrink-0">
                {quickActions.map((action) => (
                  <button
                    key={action.label}
                    onClick={() => handleQuickAction(action.label)}
                    className="flex-shrink-0 flex items-center gap-1.5 bg-[#F0F3F8] hover:bg-[#DCECF7] text-[#10233D] text-xs font-medium px-3 py-1.5 rounded-full transition-colors border border-[#e8edf4]"
                  >
                    <i className={`${action.icon} text-[#2687B4] text-xs`} />
                    {action.label}
                  </button>
                ))}
              </div>

              {/* Input */}
              <div className="bg-white border-t border-[#e8edf4] px-3 py-3 flex items-center gap-2 flex-shrink-0">
                <input
                  type="text"
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  onKeyDown={handleKeyDown}
                  placeholder="Type your message..."
                  className="flex-1 bg-[#F0F3F8] text-[#10233D] placeholder-[#52657A] text-sm px-3 py-2 rounded-full outline-none border border-transparent focus:border-[#2687B4] transition-colors"
                />
                <button
                  onClick={() => sendMessage()}
                  disabled={!input.trim()}
                  className="w-9 h-9 bg-[#071D36] hover:bg-[#102B48] disabled:opacity-40 disabled:cursor-not-allowed rounded-full flex items-center justify-center transition-colors flex-shrink-0"
                  aria-label="Send message"
                >
                  <i className="fa-solid fa-paper-plane text-white text-sm" />
                </button>
              </div>
            </>
          )}
        </div>
      )}
    </>
  );
}
