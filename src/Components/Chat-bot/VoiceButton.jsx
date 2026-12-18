import React, { useState, useEffect, useRef } from 'react';
import './VoiceButton.css';
import { FaMicrophone } from 'react-icons/fa';

const isSpeechSupported = () =>
  typeof window !== 'undefined' && 'webkitSpeechRecognition' in window;

const VoiceButton = ({ onTranscript }) => {
  const [isListening, setIsListening] = useState(false);
  // Inline message instead of alert() when speech input is unavailable.
  const [notice, setNotice] = useState('');
  const recognitionRef = useRef(null);

  useEffect(() => {
    if (!isSpeechSupported()) return;

    const recognition = new window.webkitSpeechRecognition();
    recognition.continuous = false;
    recognition.interimResults = true;
    recognition.lang = 'en-US';

    recognition.onstart = () => setIsListening(true);
    recognition.onend = () => setIsListening(false);

    recognition.onresult = (event) => {
      let transcript = '';
      for (let i = event.resultIndex; i < event.results.length; i++) {
        transcript += event.results[i][0].transcript;
      }
      if (event.results[event.results.length - 1].isFinal) {
        onTranscript(transcript.trim());
      }
    };

    recognitionRef.current = recognition;
  }, [onTranscript]);

  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(''), 5000);
    return () => clearTimeout(timer);
  }, [notice]);

  const toggleListening = () => {
    if (!recognitionRef.current) {
      setNotice('Voice input isn’t supported in this browser. Please type your question.');
      return;
    }

    if (isListening) {
      recognitionRef.current.stop();
    } else {
      recognitionRef.current.start();
    }
  };

  return (
    <>
      <button
        type="button"
        className={`at-chat-voice ${isListening ? 'at-chat-voice--on' : ''}`}
        onClick={toggleListening}
        title="Click to speak"
        aria-label={isListening ? 'Stop voice input' : 'Speak your question'}
        aria-pressed={isListening}
      >
        <FaMicrophone aria-hidden="true" />
        {isListening && <span className="at-chat-voice__pulse" aria-hidden="true" />}
      </button>
      {notice && (
        <p className="at-chat-voice-note" role="status">{notice}</p>
      )}
    </>
  );
};

export default VoiceButton;
