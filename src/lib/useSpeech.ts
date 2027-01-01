import { useCallback, useEffect, useRef, useState } from 'react';

/* Browser speech-to-text (Web Speech API) tuned for English (India).
   Works in Chrome, Edge and Android Chrome; Safari/iOS support varies. */

interface SpeechHandlers {
  onFinal?: (transcript: string) => void;
  onError?: (message: string) => void;
}

interface SpeechRecognitionLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  start: () => void;
  stop: () => void;
  abort: () => void;
  onresult: ((event: any) => void) | null;
  onerror: ((event: any) => void) | null;
  onend: (() => void) | null;
  onstart: (() => void) | null;
}

type RecognitionCtor = new () => SpeechRecognitionLike;

function getCtor(): RecognitionCtor | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as { SpeechRecognition?: RecognitionCtor; webkitSpeechRecognition?: RecognitionCtor };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

function speechErrorMessage(code: string): string {
  switch (code) {
    case 'not-allowed':
    case 'service-not-allowed':
      return 'Microphone access is blocked. Allow the microphone in your browser settings, or type instead.';
    case 'no-speech':
      return "I didn't hear anything. Tap the mic and try again.";
    case 'audio-capture':
      return 'No microphone was found on this device. Type your entry instead.';
    case 'network':
      return 'Speech recognition needs an internet connection. Check your network or type instead.';
    case 'language-not-supported':
      return 'Voice input is not available for English (India) in this browser. Type your entry instead.';
    case 'aborted':
      return '';
    default:
      return 'Voice input stopped unexpectedly. Tap the mic to try again, or type instead.';
  }
}

export function useSpeech(handlers: SpeechHandlers) {
  const handlersRef = useRef(handlers);
  handlersRef.current = handlers;
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const finalRef = useRef('');
  const [supported] = useState<boolean>(() => getCtor() !== null);
  const [listening, setListening] = useState(false);
  const [interim, setInterim] = useState('');

  const stop = useCallback(() => {
    const rec = recognitionRef.current;
    if (rec) {
      try {
        rec.stop();
      } catch {
        /* ignore */
      }
    }
  }, []);

  const start = useCallback(() => {
    const Ctor = getCtor();
    if (!Ctor) {
      handlersRef.current.onError?.("Voice input isn't supported in this browser. Please type your entry instead.");
      return;
    }
    if (recognitionRef.current) {
      try {
        recognitionRef.current.abort();
      } catch {
        /* ignore */
      }
      recognitionRef.current = null;
    }
    finalRef.current = '';
    setInterim('');
    const rec = new Ctor();
    rec.lang = 'en-IN';
    rec.continuous = false;
    rec.interimResults = true;
    rec.maxAlternatives = 1;
    rec.onstart = () => setListening(true);
    rec.onresult = (event: any) => {
      let interimText = '';
      let finalText = '';
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const result = event.results[i];
        const text = String(result[0]?.transcript ?? '');
        if (result.isFinal) finalText += text;
        else interimText += text;
      }
      if (finalText) finalRef.current = `${finalRef.current} ${finalText}`.trim();
      setInterim(interimText || finalRef.current);
      if (finalText && !interimText) {
        // Some browsers keep the session open briefly after the final result; deliver immediately.
        const toSend = finalRef.current;
        finalRef.current = '';
        setInterim('');
        handlersRef.current.onFinal?.(toSend);
      }
    };
    rec.onerror = (event: any) => {
      const code = String(event?.error ?? '');
      const message = speechErrorMessage(code);
      setListening(false);
      if (message) handlersRef.current.onError?.(message);
    };
    rec.onend = () => {
      setListening(false);
      setInterim('');
      if (recognitionRef.current === rec) recognitionRef.current = null;
      const leftover = finalRef.current.trim();
      finalRef.current = '';
      if (leftover) handlersRef.current.onFinal?.(leftover);
    };
    recognitionRef.current = rec;
    try {
      rec.start();
    } catch {
      recognitionRef.current = null;
      setListening(false);
      handlersRef.current.onError?.('Voice input could not start. Please tap the mic again.');
    }
  }, []);

  useEffect(() => {
    return () => {
      const rec = recognitionRef.current;
      recognitionRef.current = null;
      if (rec) {
        try {
          rec.abort();
        } catch {
          /* ignore */
        }
      }
    };
  }, []);

  return { supported, listening, interim, start, stop };
}
