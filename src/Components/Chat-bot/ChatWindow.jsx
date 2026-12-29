  import React, { useState, useRef, useEffect } from "react";
  import { FiArrowUp, FiX } from "react-icons/fi";
  import VoiceButton from "./VoiceButton";
  import "./ChatWindow.css";
  import { sendMessage } from '../../api/chatAPI'
  import MarkdownRenderer from '../MarkdownRenderer/MarkdownRenderer'

  // Static starter prompts; a chip sends its prompt through handleSend.
  const SUGGESTIONS = [
    { label: "Office look", prompt: "What should I wear for a smart office look?" },
    { label: "Wedding guest", prompt: "What should I wear as a wedding guest?" },
    { label: "Glasses for my face shape", prompt: "Which glasses suit my face shape?" },
  ];

  // Display only: the same stored analysis handleSend already reads.
  const readAnalysisContext = () => {
    try {
      const analysis = JSON.parse(localStorage.getItem("analysisResult"));
      const parts = [analysis?.skinTone, analysis?.toneSeason, analysis?.faceShape]
        .filter((part) => typeof part === "string" && part.trim() && part !== "Undetected");
      return parts.length ? parts.join(" · ") : null;
    } catch {
      return null;
    }
  };

  const ChatWindow = () => {
    const [messages, setMessages] = useState([]);
    const [input, setInput] = useState("");
    const [visible, setVisible] = useState(false);
    const [loading, setLoading] = useState(false);
    const chatRef = useRef(null);
    const offset = useRef({ x: 0, y: 0 });
    const dragging = useRef(false);
    const bottomRef = useRef();

    // Lets the app shell (mobile "Stylist" item) open this chat window.
    useEffect(() => {
      const openChat = () => setVisible(true);
      window.addEventListener("angelic:open-chat", openChat);
      return () => window.removeEventListener("angelic:open-chat", openChat);
    }, []);

    useEffect(() => {
      const timeout = setTimeout(() => {
        bottomRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
      }, 50); 

      return () => clearTimeout(timeout);
    }, [messages, loading]);

    const handleSend = async (text) => {
      if (!text.trim()) return;

      const userMessage = { text, type: "user" };
      setMessages((prev) => [...prev, userMessage]);
      setInput("");
      setLoading(true);

      try {

        const analysis =
          JSON.parse(

            localStorage.getItem(
              "analysisResult"
            )
          );
          
        const response =
          await sendMessage({

            message: text,

            skinTone:
              analysis?.skinTone,

            faceShape:
              analysis?.faceShape,

            season:
              analysis?.toneSeason
        });

        if (response.type === "text") {
          setMessages((prev) => [
            ...prev,
            { text: response.data, type: "bot" },
          ]);
        }else if (response.type === "error") {
          setMessages((prev) => [
            ...prev,
            { text: `${response.data}`, type: "bot" },
          ]);
        }
      } catch (error) {
        console.error("Error contacting backend:", error.response?.data || error.message);
        setMessages((prev) => [
          ...prev,
          { text: "Failed to get response. Try again later.", type: "bot" },
        ]);
      }
      finally {
        setLoading(false);
      }
    };

    const handleTranscript = (transcript) => {
      handleSend(transcript);
    };

    const onMouseDown = (e) => {
      dragging.current = true;
      const chat = chatRef.current;
      offset.current = {
        x: e.clientX - chat.getBoundingClientRect().left,
        y: e.clientY - chat.getBoundingClientRect().top,
      };
      document.addEventListener("mousemove", onMouseMove);
      document.addEventListener("mouseup", onMouseUp);
    };

    const onMouseMove = (e) => {
      if (!dragging.current) return;
      const chat = chatRef.current;
      chat.style.left = `${e.clientX - offset.current.x}px`;
      chat.style.top = `${e.clientY - offset.current.y}px`;
    };

    const onMouseUp = () => {
      dragging.current = false;
      document.removeEventListener("mousemove", onMouseMove);
      document.removeEventListener("mouseup", onMouseUp);
    };

    const analysisContext = visible ? readAnalysisContext() : null;

    return (
      <>
        {!visible && (
          <button
            type="button"
            className="chat-launch-btn at-chat-launch"
            onClick={() => setVisible(true)}
          >
            <span className="at-chat-av at-chat-av--sm" aria-hidden="true"><i /></span>
            <span className="at-chat-launch-label">Ask the stylist</span>
          </button>
        )}

        {visible && (
          <div
            className="at-chat-panel"
            ref={chatRef}
            role="dialog"
            aria-labelledby="at-chat-title"
            onKeyDown={(e) => e.key === "Escape" && setVisible(false)}
          >
            <div className="at-chat-header" onMouseDown={onMouseDown}>
              <span className="at-chat-av" aria-hidden="true"><i /></span>
              <div className="at-chat-header__text">
                <b id="at-chat-title">Angelic Stylist</b>
                <small>Online · fashion questions only</small>
              </div>
              <button
                type="button"
                className="at-chat-close"
                aria-label="Close chat"
                onMouseDown={(e) => e.stopPropagation()}
                onClick={() => setVisible(false)}
              >
                <FiX aria-hidden="true" />
              </button>
            </div>

            {analysisContext && (
              <p className="at-chat-ctx">Using your analysis: {analysisContext}</p>
            )}

            <div
              className="at-chat-msgs"
              data-lenis-prevent
              role="log"
              aria-live="polite"
              aria-label="Conversation"
            >
              <div className="at-chat-msg at-chat-msg--bot">
                Hi! Ask me about outfits, colours or glasses for your face shape.
              </div>

              {messages.map((msg, i) => (
                <div
                  key={i}
                  className={`at-chat-msg ${msg.type === "user" ? "at-chat-msg--user" : "at-chat-msg--bot"}`}
                >
                  {msg.type === "bot" ? (
                    <MarkdownRenderer content={msg.text} />
                  ) : (
                    msg.text
                  )}
                </div>
              ))}

              {loading && (
                <div className="at-chat-msg at-chat-msg--bot at-chat-typing" aria-label="The stylist is typing">
                  <span className="at-chat-dot" aria-hidden="true"></span>
                  <span className="at-chat-dot" aria-hidden="true"></span>
                  <span className="at-chat-dot" aria-hidden="true"></span>
                </div>
              )}
              <div ref={bottomRef}></div>
            </div>

            <div className="at-chat-sugg" aria-label="Suggested questions" role="group">
              {SUGGESTIONS.map((item) => (
                <button
                  key={item.label}
                  type="button"
                  className="at-chat-chip"
                  onClick={() => handleSend(item.prompt)}
                  disabled={loading}
                >
                  {item.label}
                </button>
              ))}
            </div>

            <div className="at-chat-in">
              <div className="at-chat-field">
                <input
                  type="text"
                  className="at-chat-input"
                  aria-label="Message the stylist"
                  placeholder="Ask about outfits, colours…"
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && handleSend(input)}
                  autoFocus
                />
                <VoiceButton onTranscript={handleTranscript} />
              </div>
              <button
                type="button"
                className="at-chat-send"
                aria-label="Send message"
                onClick={() => handleSend(input)}
                disabled={loading}
              >
                <FiArrowUp aria-hidden="true" />
              </button>
            </div>
          </div>
        )}
      </>
    );
  };

  export default ChatWindow;
