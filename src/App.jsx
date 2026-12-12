import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Heart,
  Volume2,
  VolumeX,
  Play,
  Pause,
  Music,
  Upload,
  ChevronLeft,
  ChevronRight,
  Sparkles,
  Settings,
  X,
  Camera,
  Check,
  RotateCcw,
  Star,
  Calendar,
  Gift
} from 'lucide-react';

// Rutas compatibles con Vite y GitHub Pages
const imagePath = (filename) => `${import.meta.env.BASE_URL}images/${filename}`;

// Imagen exclusiva del rompecabezas: las piezas y la foto final usan esta misma ruta.
const puzzleImage = imagePath('recuerdo5.jpeg');

/**
 * ============================================================================
 * SINTETIZADOR DE MELODÍA ROMÁNTICA (WEB AUDIO API) + SOPORTE MP3 PERSONALIZADO
 * Genera una suave pieza de piano / caja de música romántica en Fa Mayor / Re menor
 * sin depender de enlaces externos que puedan expirar, y permite cargar un MP3.
 * ============================================================================
 */
class RomanticAudioEngine {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.isPlaying = false;
    this.volume = 0.45;
    this.timerId = null;
    this.noteIndex = 0;
    this.customAudio = null;
    this.useCustom = false;

    // Secuencia melódica romántica (frecuencias en Hz, duración en segundos)
    this.melody = [
      // Frase 1 - Dulce y nostálgica (Fa Mayor)
      { f: 349.23, d: 0.65, bass: 174.61 }, // F4 + F3
      { f: 440.00, d: 0.65 },               // A4
      { f: 523.25, d: 0.95 },               // C5
      { f: 587.33, d: 0.55 },               // D5
      { f: 523.25, d: 1.15 },               // C5
      // Frase 2 - Re menor cálido
      { f: 440.00, d: 0.65, bass: 146.83 }, // A4 + D3
      { f: 523.25, d: 0.65 },               // C5
      { f: 659.25, d: 0.95 },               // E5
      { f: 587.33, d: 0.65 },               // D5
      { f: 440.00, d: 1.15 },               // A4
      // Frase 3 - Sib Mayor emotivo
      { f: 466.16, d: 0.65, bass: 116.54 }, // Bb4 + Bb2
      { f: 587.33, d: 0.65 },               // D5
      { f: 698.46, d: 1.05 },               // F5
      { f: 659.25, d: 0.55 },               // E5
      { f: 587.33, d: 0.55 },               // D5
      { f: 523.25, d: 1.15 },               // C5
      // Frase 4 - Do Mayor suspensivo a Fa
      { f: 440.00, d: 0.65, bass: 130.81 }, // A4 + C3
      { f: 466.16, d: 0.65 },               // Bb4
      { f: 440.00, d: 0.65 },               // A4
      { f: 392.00, d: 0.75 },               // G4
      { f: 349.23, d: 1.60, bass: 174.61 }, // F4 + F3
    ];
  }

  initContext() {
    if (!this.ctx) {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      this.ctx = new AudioContext();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.setValueAtTime(this.volume, this.ctx.currentTime);
      this.masterGain.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume();
    }
  }

  playTone(freq, duration, isBass = false) {
    if (!this.ctx || !this.isPlaying || this.useCustom) return;
    const now = this.ctx.currentTime;

    const osc = this.ctx.createOscillator();
    const subOsc = this.ctx.createOscillator();
    const noteGain = this.ctx.createGain();
    const filter = this.ctx.createBiquadFilter();

    osc.type = isBass ? 'sine' : 'triangle';
    subOsc.type = 'sine';

    osc.frequency.setValueAtTime(freq, now);
    subOsc.frequency.setValueAtTime(freq * (isBass ? 1 : 2), now);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(isBass ? 420 : 1400, now);

    const peakGain = isBass ? 0.16 : 0.14;
    const subGain = this.ctx.createGain();
    subGain.gain.setValueAtTime(isBass ? 0.05 : 0.03, now);

    // Envolvente suave tipo piano / caja de música
    noteGain.gain.setValueAtTime(0.0001, now);
    noteGain.gain.exponentialRampToValueAtTime(peakGain, now + 0.06);
    noteGain.gain.exponentialRampToValueAtTime(0.0001, now + duration * 1.45);

    osc.connect(filter);
    subOsc.connect(subGain);
    subGain.connect(filter);
    filter.connect(noteGain);
    noteGain.connect(this.masterGain);

    osc.start(now);
    subOsc.start(now);
    osc.stop(now + duration * 1.5);
    subOsc.stop(now + duration * 1.5);
  }

  scheduleNext() {
    if (!this.isPlaying || this.useCustom) return;
    const step = this.melody[this.noteIndex % this.melody.length];
    this.playTone(step.f, step.d, false);
    if (step.bass) {
      this.playTone(step.bass, step.d * 2.2, true);
    }
    this.noteIndex++;
    this.timerId = setTimeout(() => this.scheduleNext(), step.d * 1000);
  }

  start() {
    if (this.useCustom && this.customAudio) {
      this.customAudio.volume = this.volume;
      this.customAudio.play().catch(() => {});
      this.isPlaying = true;
      return;
    }
    this.initContext();
    if (this.isPlaying) return;
    this.isPlaying = true;
    this.scheduleNext();
  }

  pause() {
    this.isPlaying = false;
    if (this.timerId) {
      clearTimeout(this.timerId);
      this.timerId = null;
    }
    if (this.customAudio) {
      this.customAudio.pause();
    }
  }

  setVolume(val) {
    this.volume = Math.max(0, Math.min(1, val));
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(this.volume, this.ctx.currentTime, 0.05);
    }
    if (this.customAudio) {
      this.customAudio.volume = this.volume;
    }
  }

  loadCustomFile(fileUrl) {
    const wasPlaying = this.isPlaying;
    this.pause();
    if (this.customAudio) {
      this.customAudio.src = '';
    }
    this.customAudio = new Audio(fileUrl);
    this.customAudio.loop = true;
    this.customAudio.volume = this.volume;
    this.useCustom = true;
    if (wasPlaying) {
      this.start();
    }
  }
}

/**
 * ============================================================================
 * ILUSTRACIONES ROMÁNTICAS SVG POR DEFECTO PARA LOS MARCOS DE RECUERDOS
 * ============================================================================
 */
const DefaultMemoryArt = ({ variant }) => {
  if (variant === 0) {
    return (
      <svg viewBox="0 0 300 220" className="w-full h-full object-cover">
        <defs>
          <linearGradient id="sunsetGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#6B1D2F" />
            <stop offset="50%" stopColor="#D97B8F" />
            <stop offset="100%" stopColor="#F9DFC6" />
          </linearGradient>
        </defs>
        <rect width="300" height="220" fill="url(#sunsetGrad)" />
        <circle cx="150" cy="125" r="42" fill="#FFF2D6" opacity="0.85" />
        <path d="M0 165 Q 80 140 160 160 T 300 155 L 300 220 L 0 220 Z" fill="#4A0E1C" opacity="0.8" />
        <path d="M135 148 C135 140, 123 140, 123 148 C123 156, 135 163, 135 163 C135 163, 147 156, 147 148 C147 140, 135 140, 135 148 Z" fill="#F2C6D0" />
        <circle cx="65" cy="45" r="1.8" fill="#FFF" opacity="0.8" />
        <circle cx="230" cy="35" r="2.2" fill="#FFF" opacity="0.7" />
        <circle cx="210" cy="70" r="1.5" fill="#FFF" opacity="0.9" />
      </svg>
    );
  }
  if (variant === 1) {
    return (
      <svg viewBox="0 0 300 220" className="w-full h-full object-cover">
        <defs>
          <linearGradient id="nightGrad" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#2B0914" />
            <stop offset="60%" stopColor="#6B1D2F" />
            <stop offset="100%" stopColor="#9E3B52" />
          </linearGradient>
        </defs>
        <rect width="300" height="220" fill="url(#nightGrad)" />
        <circle cx="225" cy="52" r="24" fill="#FDF8F2" opacity="0.9" />
        <circle cx="216" cy="46" r="22" fill="#471120" />
        {[
          [40, 35], [85, 65], [130, 30], [170, 75], [55, 110], [120, 100], [260, 110]
        ].map(([x, y], idx) => (
          <circle key={idx} cx={x} cy={y} r={idx % 2 === 0 ? 2 : 1.3} fill="#E5C17B" opacity="0.85" />
        ))}
        <path d="M150 112 C150 96, 128 96, 128 112 C128 128, 150 142, 150 142 C150 142, 172 128, 172 112 C172 96, 150 96, 150 112 Z" fill="#E5C17B" opacity="0.9" />
      </svg>
    );
  }
  if (variant === 2) {
    return (
      <svg viewBox="0 0 300 220" className="w-full h-full object-cover">
        <defs>
          <linearGradient id="roseGarden" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#F9E4E8" />
            <stop offset="100%" stopColor="#E6B2BE" />
          </linearGradient>
        </defs>
        <rect width="300" height="220" fill="url(#roseGarden)" />
        <circle cx="150" cy="110" r="65" fill="none" stroke="#C89D54" strokeWidth="1.5" strokeDasharray="4 4" />
        <path d="M150 85 C150 68, 124 68, 124 85 C124 103, 150 120, 150 120 C150 120, 176 103, 176 85 C176 68, 150 68, 150 85 Z" fill="#8C233B" />
        <path d="M168 102 C168 91, 152 91, 152 102 C152 113, 168 124, 168 124 C168 124, 184 113, 184 102 C184 91, 168 91, 168 102 Z" fill="#C89D54" opacity="0.85" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 300 220" className="w-full h-full object-cover">
      <defs>
        <linearGradient id="foreverGrad" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#4A0E1C" />
          <stop offset="50%" stopColor="#7C2238" />
          <stop offset="100%" stopColor="#C89D54" />
        </linearGradient>
      </defs>
      <rect width="300" height="220" fill="url(#foreverGrad)" />
      <circle cx="150" cy="110" r="78" fill="#FDF8F2" opacity="0.1" />
      <path d="M150 78 C150 56, 118 56, 118 78 C118 102, 150 124, 150 124 C150 124, 182 102, 182 78 C182 56, 150 56, 150 78 Z" fill="#F9E4E8" />
    </svg>
  );
};

/**
 * ============================================================================
 * ORNAMENTOS FLORALES Y ESQUINEROS DORADOS DEL LIBRO
 * ============================================================================
 */
const CornerFiligree = ({ className = '' }) => (
  <svg viewBox="0 0 80 80" className={`w-12 h-12 sm:w-14 sm:h-14 text-[#C89D54] pointer-events-none ${className}`} fill="none">
    <path
      d="M6 74 V 26 C 6 14, 14 6, 26 6 H 74"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
    />
    <path
      d="M12 64 V 28 C 12 18, 18 12, 28 12 H 64"
      stroke="currentColor"
      strokeWidth="0.9"
      strokeDasharray="2 3"
    />
    <path
      d="M18 18 C 26 18, 30 24, 24 30 C 18 24, 18 18, 18 18 Z"
      fill="currentColor"
      opacity="0.65"
    />
    <circle cx="12" cy="12" r="2.2" fill="currentColor" />
  </svg>
);

const DividerFlourish = () => (
  <div className="flex items-center justify-center gap-3 my-3 sm:my-4 opacity-85">
    <div className="h-[1px] w-14 sm:w-20 bg-gradient-to-r from-transparent via-[#C89D54] to-[#C89D54]" />
    <Heart className="w-3.5 h-3.5 text-[#8C233B] fill-[#8C233B]" />
    <Sparkles className="w-3.5 h-3.5 text-[#C89D54]" />
    <Heart className="w-3.5 h-3.5 text-[#8C233B] fill-[#8C233B]" />
    <div className="h-[1px] w-14 sm:w-20 bg-gradient-to-l from-transparent via-[#C89D54] to-[#C89D54]" />
  </div>
);

/**
 * ============================================================================
 * CAPA DE ANIMACIONES ROMÁNTICAS AMBIENTALES (CORAZONES, PALABRAS Y DESTELLOS)
 * ============================================================================
 */
const RomanticAmbience = ({ burstTrigger = 0, unlocked = false }) => {
  const floatingPhrases = [
    'Te amo',
    'Mi princesa',
    'Eres mi felicidad',
    'Mi persona favorita',
    'Te mereces todo lo bonito',
    'Feliz cumpleaños'
  ];

  // Elementos memorizados para evitar recálculos y mantener 60fps estables
  const particles = useMemo(() => {
    const fallingHearts = Array.from({ length: 12 }, (_, i) => ({
      id: `fall-${i}`,
      left: `${(i * 8.3 + 4) % 96}%`,
      size: 12 + (i % 4) * 4,
      duration: 13 + (i % 5) * 3,
      delay: (i * 1.4) % 10,
      opacity: 0.22 + (i % 3) * 0.08
    }));

    const risingHearts = Array.from({ length: 12 }, (_, i) => ({
      id: `rise-${i}`,
      left: `${(i * 8.7 + 7) % 95}%`,
      size: 11 + (i % 3) * 5,
      duration: 14 + (i % 4) * 3.2,
      delay: (i * 1.7) % 11,
      opacity: 0.2 + (i % 3) * 0.08
    }));

    const words = floatingPhrases.map((text, i) => ({
      id: `word-${i}`,
      text,
      left: `${10 + ((i * 15) % 72)}%`,
      top: `${12 + ((i * 14) % 74)}%`,
      duration: 9 + (i % 4) * 2,
      delay: i * 1.2
    }));

    const sparkles = Array.from({ length: 20 }, (_, i) => ({
      id: `spark-${i}`,
      left: `${(i * 5.1 + 2) % 98}%`,
      top: `${(i * 7.3 + 5) % 95}%`,
      size: 2 + (i % 3) * 1.5,
      duration: 2.8 + (i % 4) * 0.9,
      delay: (i * 0.4) % 4
    }));

    return { fallingHearts, risingHearts, words, sparkles };
  }, []);

  // Explosión extra de corazones en momentos especiales (desbloqueo o página final)
  const burstHearts = useMemo(() => {
    if (!burstTrigger) return [];
    return Array.from({ length: 26 }, (_, i) => {
      const angle = (i / 26) * Math.PI * 2;
      const distance = 110 + (i % 5) * 48;
      return {
        id: `${burstTrigger}-${i}`,
        x: Math.cos(angle) * distance,
        y: Math.sin(angle) * distance - 40,
        size: 14 + (i % 4) * 6,
        rotate: (i % 2 === 0 ? 1 : -1) * (20 + i * 5)
      };
    });
  }, [burstTrigger]);

  return (
    <div className="fixed inset-0 pointer-events-none overflow-hidden z-10 select-none">
      {/* Destellos dorados y estrellitas parpadeantes */}
      {particles.sparkles.map((s) => (
        <motion.div
          key={s.id}
          style={{ left: s.left, top: s.top, width: s.size, height: s.size }}
          className="absolute rounded-full bg-[#E5C17B] shadow-[0_0_8px_#E5C17B]"
          animate={{
            opacity: [0.1, 0.85, 0.1],
            scale: [0.8, 1.4, 0.8]
          }}
          transition={{
            duration: s.duration,
            repeat: Infinity,
            delay: s.delay,
            ease: 'easeInOut'
          }}
        />
      ))}

      {/* Corazones cayendo desde la parte superior */}
      {particles.fallingHearts.map((h) => (
        <motion.div
          key={h.id}
          style={{ left: h.left, opacity: h.opacity }}
          className="absolute -top-8 text-[#F2C6D0]"
          animate={{
            y: ['0vh', '108vh'],
            x: [0, 18, -14, 0],
            rotate: [0, 20, -15, 10]
          }}
          transition={{
            duration: h.duration,
            repeat: Infinity,
            delay: h.delay,
            ease: 'linear'
          }}
        >
          <Heart style={{ width: h.size, height: h.size }} className="fill-current" />
        </motion.div>
      ))}

      {/* Corazones subiendo desde la parte inferior */}
      {particles.risingHearts.map((h) => (
        <motion.div
          key={h.id}
          style={{ left: h.left, opacity: h.opacity }}
          className="absolute -bottom-8 text-[#E5C17B]"
          animate={{
            y: ['0vh', '-108vh'],
            x: [0, -16, 14, 0],
            rotate: [0, -18, 18, 0]
          }}
          transition={{
            duration: h.duration,
            repeat: Infinity,
            delay: h.delay,
            ease: 'linear'
          }}
        >
          <Heart style={{ width: h.size, height: h.size }} className="fill-current" />
        </motion.div>
      ))}

      {/* Palabras románticas flotando suavemente */}
      {particles.words.map((w) => (
        <motion.span
          key={w.id}
          style={{ left: w.left, top: w.top }}
          className={`absolute font-script text-lg sm:text-2xl tracking-wide whitespace-nowrap ${
            unlocked ? 'text-[#F9E4E8]/30' : 'text-[#E5C17B]/30'
          }`}
          animate={{
            y: [0, -18, 6, 0],
            x: [0, 10, -8, 0],
            opacity: [0.12, 0.36, 0.12]
          }}
          transition={{
            duration: w.duration,
            repeat: Infinity,
            delay: w.delay,
            ease: 'easeInOut'
          }}
        >
          {w.text}
        </motion.span>
      ))}

      {/* Explosión celebratoria de corazones */}
      <AnimatePresence>
        {burstHearts.map((b) => (
          <motion.div
            key={b.id}
            initial={{ opacity: 1, x: 0, y: 0, scale: 0.3 }}
            animate={{
              opacity: [1, 1, 0],
              x: b.x,
              y: b.y,
              scale: [0.3, 1.25, 0.9],
              rotate: b.rotate
            }}
            exit={{ opacity: 0 }}
            transition={{ duration: 1.8, ease: 'easeOut' }}
            className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 text-[#F2C6D0]"
          >
            <Heart style={{ width: b.size, height: b.size }} className="fill-[#E66C88] text-[#E5C17B]" />
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
};

/**
 * ============================================================================
 * PANTALLA INICIAL: CANDADO DE AMOR (CONTRASEÑA: 2507)
 * ============================================================================
 */
const LoveLockScreen = ({ partnerName, onUnlock }) => {
  const [digits, setDigits] = useState(['', '', '', '']);
  const [errorMsg, setErrorMsg] = useState('');
  const [isShaking, setIsShaking] = useState(false);
  const [isUnlocking, setIsUnlocking] = useState(false);
  const inputRefs = [useRef(null), useRef(null), useRef(null), useRef(null)];

  const affectionateErrors = [
    'Casi, mi vida... intenta con nuestra fecha especial ❤️',
    'Mmm, ese no es, mi amor. Pista: 25 de julio ✨',
    'Intenta de nuevo, mi princesa... nuestro día especial te espera 💕'
  ];

  useEffect(() => {
    inputRefs[0].current?.focus();
  }, []);

  const verifyCode = useCallback(
    (code) => {
      if (code === '2507') {
        setErrorMsg('');
        setIsUnlocking(true);
        setTimeout(() => {
          onUnlock();
        }, 1450);
      } else {
        setIsShaking(true);
        const randomMsg =
          affectionateErrors[Math.floor(Math.random() * affectionateErrors.length)];
        setErrorMsg(randomMsg);
        setTimeout(() => {
          setIsShaking(false);
          setDigits(['', '', '', '']);
          inputRefs[0].current?.focus();
        }, 650);
      }
    },
    [onUnlock]
  );

  const handleDigitChange = (index, value) => {
    if (isUnlocking) return;
    const clean = value.replace(/\D/g, '').slice(-1);
    const updated = [...digits];
    updated[index] = clean;
    setDigits(updated);
    if (errorMsg) setErrorMsg('');

    if (clean && index < 3) {
      inputRefs[index + 1].current?.focus();
    }

    const joined = updated.join('');
    if (joined.length === 4) {
      verifyCode(joined);
    }
  };

  const handleKeyDown = (index, e) => {
    if (e.key === 'Backspace' && !digits[index] && index > 0) {
      inputRefs[index - 1].current?.focus();
    }
    if (e.key === 'Enter') {
      verifyCode(digits.join(''));
    }
  };

  const handlePaste = (e) => {
    e.preventDefault();
    const pasted = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, 4);
    if (!pasted) return;
    const updated = ['', '', '', ''];
    pasted.split('').forEach((ch, idx) => {
      updated[idx] = ch;
    });
    setDigits(updated);
    if (pasted.length === 4) {
      verifyCode(pasted);
    } else {
      inputRefs[pasted.length]?.current?.focus();
    }
  };

  return (
    <motion.div
      key="lock-screen"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0, scale: 1.08, filter: 'blur(8px)' }}
      transition={{ duration: 0.9, ease: 'easeInOut' }}
      className="relative z-20 min-h-screen flex flex-col items-center justify-center px-4 py-8"
    >
      {/* Tarjeta central estilo invitación de lujo */}
      <motion.div
        animate={
          isShaking
            ? { x: [-10, 10, -8, 8, -4, 4, 0] }
            : isUnlocking
            ? { scale: [1, 1.04, 0.96], opacity: [1, 1, 0] }
            : { y: [0, -4, 0] }
        }
        transition={
          isShaking
            ? { duration: 0.5 }
            : isUnlocking
            ? { duration: 1.4, ease: 'easeInOut' }
            : { duration: 5, repeat: Infinity, ease: 'easeInOut' }
        }
        className="relative w-full max-w-md rounded-3xl bg-[#380B17]/80 backdrop-blur-xl border border-[#C89D54]/45 shadow-[0_25px_70px_rgba(20,3,8,0.75)] p-7 sm:p-10 text-center overflow-hidden"
      >
        {/* Resplandor dorado interior */}
        <div className="absolute -top-24 left-1/2 -translate-x-1/2 w-72 h-72 rounded-full bg-[#C89D54]/15 blur-3xl pointer-events-none" />

        {/* Candado en forma de corazón SVG detallado con latido y apertura animada */}
        <div className="relative mx-auto w-36 h-40 sm:w-40 sm:h-44 flex items-center justify-center mb-3">
          {/* Halo luminoso pulsante */}
          <motion.div
            animate={
              isUnlocking
                ? { scale: [1, 2.2], opacity: [0.7, 0] }
                : { scale: [0.92, 1.15, 0.92], opacity: [0.35, 0.7, 0.35] }
            }
            transition={{
              duration: isUnlocking ? 1.1 : 2.4,
              repeat: isUnlocking ? 0 : Infinity,
              ease: 'easeInOut'
            }}
            className="absolute inset-4 rounded-full bg-gradient-to-tr from-[#C89D54]/40 via-[#F2C6D0]/30 to-[#E5C17B]/50 blur-xl"
          />

          <motion.svg
            viewBox="0 0 180 200"
            className="w-full h-full drop-shadow-[0_12px_22px_rgba(0,0,0,0.55)] overflow-visible"
            animate={
              isUnlocking
                ? { scale: [1, 1.14, 1.05] }
                : { scale: [1, 1.055, 1, 1.035, 1] }
            }
            transition={{
              duration: isUnlocking ? 0.8 : 2.2,
              repeat: isUnlocking ? 0 : Infinity,
              ease: 'easeInOut'
            }}
          >
            <defs>
              <linearGradient id="goldShackle" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#F7E2AD" />
                <stop offset="45%" stopColor="#C89D54" />
                <stop offset="100%" stopColor="#8E6727" />
              </linearGradient>
              <linearGradient id="wineHeart" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#B83250" />
                <stop offset="55%" stopColor="#7A1830" />
                <stop offset="100%" stopColor="#420917" />
              </linearGradient>
              <linearGradient id="goldRim" x1="0%" y1="0%" x2="0%" y2="100%">
                <stop offset="0%" stopColor="#FCE9B8" />
                <stop offset="50%" stopColor="#C89D54" />
                <stop offset="100%" stopColor="#9C732E" />
              </linearGradient>
            </defs>

            {/* Arco metálico superior (Shackle) que se levanta y gira al desbloquear */}
            <motion.g
              style={{ transformOrigin: '58px 86px' }}
              animate={
                isUnlocking
                  ? { y: -22, rotate: -26 }
                  : { y: 0, rotate: 0 }
              }
              transition={{ duration: 0.75, ease: [0.22, 1, 0.36, 1] }}
            >
              <path
                d="M 58 92 V 54 C 58 32, 122 32, 122 54 V 92"
                fill="none"
                stroke="url(#goldShackle)"
                strokeWidth="13"
                strokeLinecap="round"
              />
              <path
                d="M 58 92 V 54 C 58 32, 122 32, 122 54 V 92"
                fill="none"
                stroke="#FFF5D6"
                strokeWidth="2.5"
                strokeLinecap="round"
                opacity="0.65"
              />
            </motion.g>

            {/* Cuerpo del candado en forma de corazón */}
            <path
              d="M 90 182 C 90 182, 22 138, 22 92 C 22 65, 44 50, 66 56 C 78 59, 86 68, 90 76 C 94 68, 102 59, 114 56 C 136 50, 158 65, 158 92 C 158 138, 90 182, 90 182 Z"
              fill="url(#wineHeart)"
              stroke="url(#goldRim)"
              strokeWidth="4.5"
            />

            {/* Brillo satinado interior */}
            <path
              d="M 42 82 C 42 70, 54 64, 64 68"
              fill="none"
              stroke="#F9E4E8"
              strokeWidth="3"
              strokeLinecap="round"
              opacity="0.45"
            />

            {/* Cerradura central dorada */}
            <circle
              cx="90"
              cy="112"
              r="14"
              fill="#2B0610"
              stroke="url(#goldRim)"
              strokeWidth="2.5"
            />
            <circle cx="90" cy="109" r="4.2" fill="#E5C17B" />
            <path d="M 87.5 111 L 92.5 111 L 94 121 L 86 121 Z" fill="#E5C17B" />
          </motion.svg>
        </div>

        {/* Etiqueta superior */}
        <p className="text-xs uppercase tracking-[0.28em] text-[#E5C17B]/90 font-medium mb-1">
          Para {partnerName}
        </p>

        {/* Mensaje principal solicitado */}
        <h1 className="font-serif-display text-2xl sm:text-3xl text-[#FDF8F2] leading-snug mb-2">
          Tengo algo muy especial para ti ❤️
        </h1>

        <p className="text-sm text-[#F9E4E8]/80 font-light mb-6">
          {isUnlocking
            ? 'Abriendo tu libro de amor...'
            : 'Ingresa nuestra fecha secreta para abrir tu regalo'}
        </p>

        {/* 4 casillas elegantes para el código 2507 */}
        <div className="flex items-center justify-center gap-3 sm:gap-4 mb-4" onPaste={handlePaste}>
          {digits.map((digit, idx) => (
            <input
              key={idx}
              ref={inputRefs[idx]}
              type="text"
              inputMode="numeric"
              maxLength={1}
              value={digit}
              disabled={isUnlocking}
              onChange={(e) => handleDigitChange(idx, e.target.value)}
              onKeyDown={(e) => handleKeyDown(idx, e)}
              aria-label={`Dígito ${idx + 1}`}
              className="w-12 h-14 sm:w-14 sm:h-16 rounded-2xl bg-[#FDF8F2]/10 border-2 border-[#C89D54]/50 focus:border-[#E5C17B] focus:bg-[#FDF8F2]/20 focus:outline-none text-center text-2xl sm:text-3xl font-serif-display text-[#FDF8F2] shadow-inner transition-all"
            />
          ))}
        </div>

        {/* Pista sutil */}
        <div className="flex items-center justify-center gap-1.5 text-xs text-[#E5C17B]/80 mb-3">
          <Calendar className="w-3.5 h-3.5" />
          <span>Pista: Nuestra fecha especial (DDMM)</span>
        </div>

        {/* Mensaje cariñoso si la contraseña es incorrecta */}
        <div className="min-h-[28px] flex items-center justify-center">
          <AnimatePresence mode="wait">
            {errorMsg && (
              <motion.p
                key={errorMsg}
                initial={{ opacity: 0, y: -6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                className="text-xs sm:text-sm text-[#F9C6D0] bg-[#8C233B]/50 border border-[#F2C6D0]/30 rounded-full px-4 py-1.5"
              >
                {errorMsg}
              </motion.p>
            )}
            {isUnlocking && (
              <motion.p
                key="unlock-ok"
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                className="text-sm text-[#E5C17B] font-medium flex items-center gap-1.5"
              >
                <Sparkles className="w-4 h-4" /> ¡Contraseña correcta, mi amor!
              </motion.p>
            )}
          </AnimatePresence>
        </div>
      </motion.div>
    </motion.div>
  );
};

/**
 * ============================================================================
 * REPRODUCTOR FLOTANTE DE MÚSICA ROMÁNTICA
 * ============================================================================
 */
const MusicFloatingBar = ({
  isPlaying,
  onTogglePlay,
  volume,
  onVolumeChange,
  customSongName,
  onUploadMp3
}) => {
  const fileInputRef = useRef(null);

  const handleFile = (e) => {
    const file = e.target.files?.[0];
    if (file) {
      const url = URL.createObjectURL(file);
      onUploadMp3(url, file.name);
    }
  };

  return (
    <div className="fixed bottom-3 right-3 sm:bottom-5 sm:right-5 z-40 flex items-center gap-2 sm:gap-3 rounded-full bg-[#3A0B17]/85 backdrop-blur-md border border-[#C89D54]/45 px-3.5 py-2 shadow-[0_10px_30px_rgba(0,0,0,0.45)] text-[#FDF8F2]">
      <button
        onClick={onTogglePlay}
        title={isPlaying ? 'Pausar música' : 'Reproducir música'}
        className="w-9 h-9 rounded-full bg-gradient-to-br from-[#C89D54] to-[#9B722E] text-[#2B0610] flex items-center justify-center shadow hover:scale-105 active:scale-95 transition"
      >
        {isPlaying ? <Pause className="w-4 h-4 fill-current" /> : <Play className="w-4 h-4 fill-current ml-0.5" />}
      </button>

      <div className="hidden md:flex flex-col max-w-[135px]">
        <span className="text-[10px] uppercase tracking-wider text-[#E5C17B]">
          Melodía de amor
        </span>
        <span className="text-xs truncate text-[#F9E4E8]/90">
          {customSongName || 'Piano Romántico'}
        </span>
      </div>

      {/* Control de volumen */}
      <div className="flex items-center gap-1.5">
        <button
          onClick={() => onVolumeChange(volume > 0 ? 0 : 0.45)}
          className="text-[#E5C17B] hover:text-[#FDF8F2] transition p-1"
          aria-label="Silenciar o activar sonido"
        >
          {volume === 0 ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
        </button>
        <input
          type="range"
          min="0"
          max="1"
          step="0.02"
          value={volume}
          onChange={(e) => onVolumeChange(parseFloat(e.target.value))}
          aria-label="Volumen de música"
          className="w-14 sm:w-20 accent-[#C89D54] cursor-pointer h-1.5 bg-[#FDF8F2]/20 rounded-lg"
        />
      </div>

      {/* Botón para subir MP3 personalizado */}
      <input
        ref={fileInputRef}
        type="file"
        accept="audio/mp3,audio/*"
        onChange={handleFile}
        className="hidden"
      />
      <button
        onClick={() => fileInputRef.current?.click()}
        title="Subir canción MP3 personalizada"
        className="flex items-center gap-1 text-xs px-2.5 py-1.5 rounded-full bg-[#FDF8F2]/10 hover:bg-[#C89D54]/25 border border-[#C89D54]/35 text-[#F9E4E8] transition"
      >

        <Music className="w-3.5 h-3.5 text-[#E5C17B]" />
        <span className="hidden sm:inline">MP3</span>
      </button>
      
    </div>
    
  );
};

/**
 * ============================================================================
 * MODAL DE PERSONALIZACIÓN DEL REGALO (NOMBRE, FOTOS, TEXTOS Y CANCIÓN)
 * ============================================================================
 */



/**
 * ============================================================================
 * JUEGO FINAL: ROMPECABEZAS ROMÁNTICO DE 6 PIEZAS
 * ============================================================================
 */
const RomanticPuzzle = ({
  image = puzzleImage,
  onImageClick,
  onBack
}) => {
  const createShuffledPieces = () => {
    const pieces = [0, 1, 2, 3, 4, 5];
    // Mezcla las piezas y evita que el juego comience resuelto.
    for (let i = pieces.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [pieces[i], pieces[j]] = [pieces[j], pieces[i]];
    }
    if (pieces.every((piece, index) => piece === index)) {
      [pieces[0], pieces[1]] = [pieces[1], pieces[0]];
    }
    return pieces;
  };

  const [pieces, setPieces] = useState(createShuffledPieces);
  const [selected, setSelected] = useState(null);
  const [moves, setMoves] = useState(0);
  const [completed, setCompleted] = useState(false);

  const correctPieces = pieces.filter((piece, index) => piece === index).length;

  useEffect(() => {
    if (correctPieces === 6) setCompleted(true);
  }, [correctPieces]);

  const handlePieceClick = (index) => {
    if (completed) return;
    if (selected === null) {
      setSelected(index);
      return;
    }
    if (selected === index) {
      setSelected(null);
      return;
    }

    setPieces((previous) => {
      const next = [...previous];
      [next[selected], next[index]] = [next[index], next[selected]];
      return next;
    });
    setMoves((previous) => previous + 1);
    setSelected(null);
  };

  const resetPuzzle = () => {
    setPieces(createShuffledPieces());
    setSelected(null);
    setMoves(0);
    setCompleted(false);
  };

  return (
    <div className="w-full max-w-xl mx-auto flex flex-col items-center text-center py-1">
      <span className="text-xs uppercase tracking-[0.25em] text-[#C89D54]">
        Una última sorpresa
      </span>
      <h2 className="font-serif-display text-2xl sm:text-4xl text-[#6B1D2F] mt-1">
        Un rompecabezas para ti ❤️
      </h2>
      <p className="text-xs sm:text-sm text-[#7A545E] mt-2 mb-3">
        Ordena las 6 piezas para descubrir nuestra foto especial.
      </p>

      <div className="flex items-center justify-between w-full max-w-sm text-xs text-[#6B1D2F] mb-2 px-1">
        <span>Movimientos: <strong>{moves}</strong></span>
        <span>Piezas correctas: <strong>{correctPieces}/6</strong></span>
      </div>

      {/* El mismo tablero se transforma en la foto completa al resolverlo */}
      <div className="w-full max-w-sm aspect-[3/2] rounded-xl overflow-hidden border-2 border-[#C89D54] bg-[#2B0610] shadow-lg">
        {completed ? (
          <button
            type="button"
            onClick={() => onImageClick?.(image)}
            className="w-full h-full flex items-center justify-center cursor-zoom-in focus:outline-none focus:ring-4 focus:ring-[#C89D54]/60"
            aria-label="Ampliar la fotografía completa"
          >
            <img
              src={image}
              alt="Fotografía del rompecabezas ya armado"
              className="w-full h-full object-contain"
            />
          </button>
        ) : (
          <div className="grid grid-cols-3 grid-rows-2 gap-1.5 w-full h-full p-0.5">
            {pieces.map((piece, index) => {
              const row = Math.floor(piece / 3);
              const col = piece % 3;
              return (
                <button
                  type="button"
                  key={index}
                  onClick={() => handlePieceClick(index)}
                  aria-label={`Pieza ${index + 1}`}
                  className={`relative overflow-hidden rounded-md transition-all duration-200 ${
                    selected === index
                      ? 'ring-4 ring-[#8C233B] scale-[0.96] z-10'
                      : 'hover:brightness-110'
                  } cursor-pointer`}
                  style={{
                    backgroundImage: `url("${image}")`,
                    backgroundSize: '300% 200%',
                    backgroundPosition: `${col * 50}% ${row * 100}%`
                  }}
                >
                  <span className="absolute bottom-1 right-1 rounded-full bg-[#2B0610]/65 text-white text-[10px] w-5 h-5 flex items-center justify-center">
                    {index + 1}
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {completed ? (
        <motion.div
          initial={{ opacity: 0, y: 12, scale: 0.95 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          className="mt-4 flex flex-col items-center rounded-2xl bg-[#F9E4E8] border border-[#C89D54]/60 p-4 w-full max-w-lg"
        >
          <p className="font-script text-2xl sm:text-3xl text-[#8C233B]">
            ¡Lo lograste, mi bby hermosa! 💗
          </p>
          <p className="text-sm text-[#6B1D2F] mt-1">
            ¡La armaste, amor! Toca la misma foto para verla en pantalla completa. 🥹❤️
          </p>
          <div className="flex flex-wrap justify-center gap-2 mt-4">
            <button
              type="button"
              onClick={onBack}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-[#6B1D2F] text-white text-xs hover:bg-[#4A0E1C] transition"
            >
              ❤️ Volver a la página 7
            </button>
            <button
              type="button"
              onClick={resetPuzzle}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-full border border-[#6B1D2F] text-[#6B1D2F] text-xs hover:bg-[#F2C6D0] transition"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Volver a jugar
            </button>
          </div>
        </motion.div>
      ) : (
        <p className="text-[11px] sm:text-xs text-[#8C5A66] italic mt-3">
          Toca una pieza y luego otra para intercambiarlas. ✨
        </p>
      )}
    </div>
  );
};

/**
 * ============================================================================
 * CONTENIDO DE LAS 7 PÁGINAS DEL LIBRO DE AMOR DIGITAL
 * ============================================================================
 */
const BookPageContent = ({
  pageIndex,
  data,
  onImageClick,
  onReplayBurst,
  onRestartBook,
  onOpenPuzzle
}) => {
  const [revealedReasons, setRevealedReasons] = useState(
  data.reasons.map((_, idx) => idx < 2)
);

  const toggleReason = (idx) => {
    setRevealedReasons((prev) => {
      const next = [...prev];
      next[idx] = !next[idx];
      return next;
    });
  };

  const revealAllReasons = () => {
  setRevealedReasons(data.reasons.map(() => true));
};

  switch (pageIndex) {
    // ------------------------------------------------------------------------
    // PÁGINA 1: FELIZ CUMPLEAÑOS, MI AMOR
    // ------------------------------------------------------------------------
    case 0:
      return (
        <div className="h-full flex flex-col items-center justify-between text-center py-2 sm:py-4">
          <div className="mt-1">
            <span className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-[#F9E4E8] border border-[#C89D54]/40 text-[#6B1D2F] text-xs tracking-widest uppercase">
              <Gift className="w-3.5 h-3.5 text-[#C89D54]" /> Edición Especial de Cumpleaños
            </span>
          </div>

          <div className="my-auto max-w-xl px-2">
            <p className="font-script text-3xl sm:text-4xl text-[#C89D54] mb-1">
              Para {data.partnerName}
            </p>
            <h2 className="font-serif-display text-3xl sm:text-5xl text-[#6B1D2F] font-semibold leading-tight">
              Feliz cumpleaños, mi amor.
            </h2>

            <DividerFlourish />

            <p className="font-serif-body text-base sm:text-lg text-[#4A2530] leading-relaxed italic mb-5">
              “{data.page1Intro}”
            </p>

            <p className="text-sm sm:text-base text-[#5E3540] leading-relaxed">
              Hoy celebra el mundo entero porque nació la persona que ilumina mis días,
              quien convierte los instantes simples en recuerdos eternos y quien hace que
              mi corazón lata con más fuerza. Este pequeño libro guarda un pedacito de todo
              lo que siento por ti.
            </p>
          </div>

          <div className="pt-2">
            <p className="font-script text-2xl sm:text-3xl text-[#8C233B]">
              Con todo mi amor, {data.senderName}
            </p>
          </div>
        </div>
      );

    // ------------------------------------------------------------------------
    // PÁGINA 2: LO ESPECIAL QUE ERES
    // ------------------------------------------------------------------------
    case 1:
      return (
        <div className="h-full flex flex-col justify-between py-2">
          <div className="text-center">
            <span className="text-xs uppercase tracking-[0.25em] text-[#C89D54]">
              Capítulo I
            </span>
            <h2 className="font-serif-display text-2xl sm:text-4xl text-[#6B1D2F] mt-1">
              Lo especial que eres
            </h2>
            <DividerFlourish />
          </div>

          <div className="my-auto space-y-4 max-w-2xl mx-auto text-[#43202A] font-serif-body text-sm sm:text-base md:text-[17px] leading-relaxed px-1 sm:px-4">
            <p className="first-letter:font-serif-display first-letter:text-4xl sm:first-letter:text-5xl first-letter:text-[#6B1D2F] first-letter:mr-2 first-letter:float-left">
              {data.page2Text}
            </p>
            <p>
              Admiro tu forma de mirar la vida, la dulzura con la que abrazas mis días
              difíciles y esa luz tan tuya que vuelve hermoso cualquier lugar donde estés.
              No existe casualidad más bonita que haber coincidido contigo en este tiempo.
            </p>
            <div className="rounded-2xl bg-[#F9E4E8]/65 border border-[#C89D54]/35 p-4 text-center italic text-[#6B1D2F]">
              “Eres esa canción favorita que nunca me canso de escuchar y el hogar al que
              siempre quiero volver.”
            </div>
          </div>

          <div className="text-center text-xs text-[#8C5A66] italic pt-2">
            Pasa la página para descubrir nuestros momentos...
          </div>
        </div>
      );

    // ------------------------------------------------------------------------
    // PÁGINA 3: MIS RECUERDOS FAVORITOS
    // ------------------------------------------------------------------------
    case 2:
      return (
        <div className="h-full flex flex-col justify-between py-1">
          <div className="text-center">
            <span className="text-xs uppercase tracking-[0.25em] text-[#C89D54]">
              Capítulo II
            </span>
            <h2 className="font-serif-display text-2xl sm:text-3xl text-[#6B1D2F]">
              Mis recuerdos favoritos
            </h2>
            <p className="text-xs text-[#7A545E] mt-0.5">
              Toca cualquier fotografía para verla completa
            </p>
          </div>

          {/* Galería de 3 marcos estilo Polaroid con detalle dorado */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5 sm:gap-4 my-auto py-2 px-1">
            {data.memories.slice(0, 3).map((mem, idx) => (
              <motion.div
                key={idx}
                whileHover={{ y: -5, rotate: idx === 1 ? 0 : idx === 0 ? -1.5 : 1.5 }}
                className="group relative bg-white p-2.5 pb-3 rounded-xl shadow-[0_8px_22px_rgba(74,14,28,0.14)] border border-[#C89D54]/45 flex flex-col"
              >
                <div className="relative aspect-[4/3] w-full rounded-lg overflow-hidden bg-[#FAF3EA]">
                  {mem.image ? (
                   <img
                      src={mem.image}
                      alt={mem.caption}
                      onClick={() => onImageClick(mem.image)}
                      className="w-full h-full object-cover cursor-zoom-in"
                    />
                  ) : (
                    <DefaultMemoryArt variant={idx} />
                  )}

                </div>

                <p className="font-script text-lg sm:text-xl text-[#6B1D2F] text-center mt-2 leading-tight">
                  {idx === 0 && "Una de todas las fotos favoritas que tengo de ti amor 🥰❤️"}
                  {idx === 1 && "Eres lo mas bello que llego a mi vida 🥺💗"}
                  {idx === 2 && "Esta foto es muy hermosa porque me hace imaginar , los 2 juntitos 🥰💍"}
                </p>
              </motion.div>
            ))}
          </div>

          <p className="text-center text-xs sm:text-sm font-serif-body italic text-[#6B1D2F]">
            Cada instante a tu lado se queda grabado para siempre en mi memoria ❤️
          </p>
        </div>
      );

    // ------------------------------------------------------------------------
    // PÁGINA 4: RAZONES POR LAS QUE TE AMO
    // ------------------------------------------------------------------------
    case 3:
      return (
        <div className="h-full flex flex-col justify-between py-1">
          <div className="text-center">
            <span className="text-xs uppercase tracking-[0.25em] text-[#C89D54]">
              Capítulo III
            </span>
            <h2 className="font-serif-display text-2xl sm:text-3xl text-[#6B1D2F]">
              Razones por las que te amo
            </h2>
            <div className="flex items-center justify-center gap-3 mt-1">
              <p className="text-xs text-[#7A545E]">
                Toca cada tarjeta para descubrirla
              </p>
              <button
                onClick={revealAllReasons}
                className="text-[11px] px-2.5 py-0.5 rounded-full bg-[#F9E4E8] text-[#6B1D2F] border border-[#C89D54]/40 hover:bg-[#F2C6D0] transition"
              >
                Mostrar todas
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 sm:gap-3 my-auto py-2">
            {data.reasons.map((reason, idx) => {
              const isOpen = revealedReasons[idx];
              return (
                <motion.button
                  key={idx}
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: idx * 0.09 }}
                  onClick={() => toggleReason(idx)}
                  className={`text-left rounded-2xl p-3 sm:p-3.5 border transition-all shadow-sm ${
                    isOpen
                      ? 'bg-white/90 border-[#C89D54]/60'
                      : 'bg-gradient-to-br from-[#6B1D2F] to-[#4A0E1C] border-[#C89D54]/50 text-[#FDF8F2]'
                  }`}
                >
                  <div className="flex items-center justify-between mb-1">
                    <span
                      className={`text-[11px] font-semibold uppercase tracking-wider ${
                        isOpen ? 'text-[#C89D54]' : 'text-[#E5C17B]'
                      }`}
                    >
                      Razón #{idx + 1}
                    </span>
                    <Heart
                      className={`w-3.5 h-3.5 ${
                        isOpen
                          ? 'text-[#8C233B] fill-[#8C233B]'
                          : 'text-[#F2C6D0] fill-[#F2C6D0]/30'
                      }`}
                    />
                  </div>
                  {isOpen ? (
                    <p className="text-xs sm:text-sm text-[#43202A] font-serif-body leading-snug">
                      {reason}
                    </p>
                  ) : (
                    <p className="text-xs text-[#F9E4E8]/85 italic">
                      Toca para abrir este motivo...
                    </p>
                  )}
                </motion.button>
              );
            })}
          </div>
        </div>
      );

    // ------------------------------------------------------------------------
    // PÁGINA 5: MIS DESEOS PARA TI
    // ------------------------------------------------------------------------
    case 4:
      return (
        <div className="h-full flex flex-col justify-between py-2">
          <div className="text-center">
            <span className="text-xs uppercase tracking-[0.25em] text-[#C89D54]">
              Capítulo IV
            </span>
            <h2 className="font-serif-display text-2xl sm:text-4xl text-[#6B1D2F] mt-1">
              Mis deseos para ti
            </h2>
            <DividerFlourish />
          </div>

          <div className="my-auto max-w-xl mx-auto space-y-3.5 text-center px-2">
            <p className="font-serif-body text-sm sm:text-base text-[#43202A] leading-relaxed">
              En este nuevo año de vida que hoy comienzas, le pido a la vida que te
              abrace con todo lo bonito que tu noble corazón merece:
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-left">
              {[
                {
                  title: 'Felicidad infinita',
                  desc: 'Que nunca falten motivos para ver esa sonrisa tuya que tanto amo.'
                },
                {
                  title: 'Sueños cumplidos',
                  desc: 'Que cada meta que te propongas florezca y se haga realidad.'
                },
                {
                  title: 'Salud y paz',
                  desc: 'Que cada despertar esté lleno de calma, bienestar y luz.'
                },
                {
                  title: 'Aventuras juntos',
                  desc: 'Que sigamos sumando viajes, risas y cumpleaños tomados de la mano.'
                }
              ].map((wish, i) => (
                <div
                  key={i}
                  className="rounded-2xl bg-[#FAF3EA] border border-[#C89D54]/40 p-3 shadow-sm"
                >
                  <div className="flex items-center gap-1.5 text-[#6B1D2F] font-serif-display font-semibold text-sm">
                    <Star className="w-3.5 h-3.5 text-[#C89D54] fill-[#C89D54]" />
                    <span>{wish.title}</span>
                  </div>
                  <p className="text-xs text-[#5E3540] mt-1 leading-relaxed">{wish.desc}</p>
                </div>
              ))}
            </div>
          </div>

          <p className="text-center font-script text-2xl text-[#8C233B]">
            Te mereces todo lo bonito del universo ✨
          </p>
        </div>
      );

    // ------------------------------------------------------------------------
    // PÁGINA 6: UNA PROMESA PARA TI
    // ------------------------------------------------------------------------
    case 5:
      return (
        <div className="h-full flex flex-col justify-between py-2">
          <div className="text-center">
            <span className="text-xs uppercase tracking-[0.25em] text-[#C89D54]">
              Capítulo V
            </span>
            <h2 className="font-serif-display text-2xl sm:text-4xl text-[#6B1D2F] mt-1">
              Una promesa para ti
            </h2>
            <DividerFlourish />
          </div>

          <div className="my-auto max-w-xl mx-auto space-y-3.5 font-serif-body text-sm sm:text-base text-[#43202A] leading-relaxed px-2">
            <p>
              Mi amor, hoy quiero dejarte por escrito una promesa sincera: prometo ser tu
              compañero leal en los días soleados y tu refugio seguro cuando llegue alguna
              tormenta, aunque no estemos juntos o serca ambos , prometo que aunque no hablemos ,
              te cuidare de lejos y te seguire protegiendo y rogando por ti 🥺❤️.
            </p>
            <p>
              Prometo  cuidarte, celebrar cada uno de tus triunfos como si
              fueran míos y recordarte todos los días lo valiosa, hermosa e irrepetible
              que eres. Pase lo que pase, mi mano siempre estará lista para sostener la tuya.
            </p>
          </div>

          {/* Sello de lacre rojo vino y dorado */}
          <div className="flex flex-col items-center pt-2">
            <div className="w-14 h-14 rounded-full bg-gradient-to-br from-[#8C233B] to-[#4A0E1C] border-2 border-[#C89D54] shadow-lg flex items-center justify-center">
              <Heart className="w-6 h-6 text-[#E5C17B] fill-[#E5C17B]" />
            </div>
            <span className="text-[11px] uppercase tracking-widest text-[#8C5A66] mt-1.5">
              Sellado con amor eterno
            </span>
          </div>
        </div>
      );

    // ------------------------------------------------------------------------
    // PÁGINA FINAL (7): SIEMPRE TÚ Y YO
    // ------------------------------------------------------------------------
    case 6:
      return (
        <div className="h-full flex flex-col items-center justify-between text-center py-1">
          <div>
            <span className="text-xs uppercase tracking-[0.25em] text-[#C89D54]">
              Capítulo Final
            </span>
            <h2 className="font-serif-display text-2xl sm:text-4xl text-[#6B1D2F]">
              Siempre y para siempre ,
              seremos tú y yo ❤️🥺
            </h2>
          </div>

          {/* Fotografía especial destacada */}
          <div className="my-auto flex flex-col items-center max-w-lg px-2">
            <div className="group relative w-44 h-36 sm:w-56 sm:h-44 rounded-2xl p-2 bg-white border-2 border-[#C89D54] shadow-[0_12px_28px_rgba(107,29,47,0.22)] mb-3">
              <div className="w-full h-full rounded-xl overflow-hidden relative">
                {data.memories[3]?.image ? (
                 <img
                    src={data.memories[3].image}
                    alt="Siempre tú y yo"
                    onClick={() => onImageClick(data.memories[3].image)}
                    className="w-full h-full object-cover cursor-zoom-in"
                  />
                ) : (
                  <DefaultMemoryArt variant={3} />
                )}
              </div>
            </div>

            <blockquote className="font-serif-display text-lg sm:text-2xl text-[#6B1D2F] font-semibold leading-snug">
              “Feliz cumpleaños, hoy cumples 19 añitos bby mia ❤️🥺 ,mi amor. Gracias por existir. Te amo muchísimo ❤️”
            </blockquote>

            <p className="font-script text-2xl sm:text-3xl text-[#C89D54] mt-1">
              Por toda la vida juntos, {data.senderName}
            </p>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-2.5 pt-2">
            <button
              onClick={onOpenPuzzle}
              className="inline-flex items-center gap-2 px-5 py-2 rounded-full bg-gradient-to-r from-[#C89D54] to-[#A67B33] border border-[#FCE9B8]/70 text-[#2B0610] text-sm font-semibold shadow-lg hover:brightness-110 active:scale-95 transition"
            >
              💗 Juega amor aquí
            </button>
            <button
              onClick={onReplayBurst}
              className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full bg-[#F9E4E8] border border-[#C89D54]/50 text-[#6B1D2F] text-xs font-medium hover:bg-[#F2C6D0] transition"
            >
              <Heart className="w-3.5 h-3.5 fill-[#8C233B] text-[#8C233B]" />
              Lluvia de corazones
            </button>
            <button
              onClick={onRestartBook}
              className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full bg-[#6B1D2F] text-[#FDF8F2] text-xs font-medium hover:bg-[#4A0E1C] transition"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Volver a leer desde el inicio
            </button>
          </div>
        </div>
      );

    default:
      return null;
  }
};

/**
 * ============================================================================
 * COMPONENTE PRINCIPAL: LIBRO DE AMOR DIGITAL INTERACTIVO
 * ============================================================================
 */
export default function App() {
  const [isUnlocked, setIsUnlocked] = useState(false);
  const [currentPage, setCurrentPage] = useState(0);
  const [isPuzzleOpen, setIsPuzzleOpen] = useState(false);
  const [direction, setDirection] = useState(1);
  const [burstTrigger, setBurstTrigger] = useState(0);
  const [isCustomizeOpen, setIsCustomizeOpen] = useState(false);
  
  // Estado para ampliar las fotografías
  const [previewImage, setPreviewImage] = useState(null);

  // Estados de música
  const audioEngineRef = useRef(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [volume, setVolume] = useState(0.45);
  const [customSongName, setCustomSongName] = useState('');

  // Datos personalizables del libro
  const [bookData, setBookData] = useState({
    partnerName: 'Mi Amor',
    senderName: 'Tu persona favorita',
    page1Intro:
      'Hoy no es un día cualquiera; es el aniversario del día en que el mundo se volvió más bonito gracias a tu llegada.',
    page2Text:
      'Desde que llegaste a mi vida, todo tiene un color distinto. Eres ternura en estado puro, fuerza cuando más lo necesito y la alegría más sincera que he conocido jamás.',
    
memories: [
  {
    image: imagePath('recuerdo1.jpeg'),
    caption: 'Nuestra primera mirada',
    date: 'El comienzo de todo'
  },
  {
    image: imagePath('recuerdo2.jpeg'),
    caption: 'Risas interminables',
    date: 'Momentos mágicos'
  },
  {
    image: imagePath('recuerdo3.jpeg'),
    caption: 'Siempre de tu mano',
    date: 'Nuestro lugar favorito'
  },
  {
    image: imagePath('foto-final.jpeg'),
    caption: 'Tú y yo por siempre',
    date: '25 de Julio ❤️'
  }
],

    
reasons: [
  'Porque aunque la distancia nos separe, siempre encuentras la manera de hacerme sentir cerquita de ti. ❤️',
  'Porque tu sonrisa, incluso a través de una pantalla, tiene el poder de alegrarme el día.',
  'Porque eres mi bby hermosa, mi reina y esa personita que hace latir mi corazón de una manera especial. 👑',
  'Porque cada mensaje tuyo se convierte en uno de mis momentos favoritos del día.',
  'Porque me haces soñar con ese día en el que por fin pueda mirarte a los ojos y abrazarte muy fuerte. 🥹',
  'Porque aunque todavía no pueda tomar tu mano, tengo muchísimas ganas de caminar contigo y crear recuerdos inolvidables.',
  'Porque tu forma de ser, tus ocurrencias y tu cariño hacen que cada día me enamore un poquito más de ti.',
  'Porque eres mi mujer hermosa, mi ilusión más bonita y una de las razones por las que sonrío tanto. 💗',
  'Porque no importa cuántos kilómetros nos separen, mi cariño por ti no entiende de distancias.',
  'Porque quiero que este sea el primero de muchos cumpleaños en los que pueda recordarte lo maravillosa que eres y lo feliz que me hace tenerte en mi vida. Te amo, mi reina. ❤️',
  'Quizás todavía nos falte ese primer abrazo, nuestro primer encuentro y muchos momentos por vivir, pero hay algo que tengo muy claro: si pudiera volver a elegir, volvería a elegirte a ti, mi amor. Porque incluso a través de una pantalla has conseguido ocupar un lugar enorme en mi corazón. ❤️🥹',
  '"Porque hoy es un día muy especial: ¡feliz cumpleaños y felices 19 años, mi bby hermosa! 🥹🎂💗 Te deseo muchísimas felicidades, amor, que la vida te regale momentos tan bonitos como lo bella que eres. Que nunca te falten motivos para sonreír y cumplir cada uno de tus sueños. Vamos por muchos años más, llenos de amor, momentos lindos y nuevas experiencias juntos. ¡Te mereces todo lo bonito del mundo, mi reina! ❤️✨"'
]

  });

  const totalPages = 7;

  // Inicializar motor de audio una sola vez
  useEffect(() => {
    audioEngineRef.current = new RomanticAudioEngine();
    return () => {
      audioEngineRef.current?.pause();
    };
  }, []);

  // Desbloqueo del candado: activa música y celebra con corazones
  const handleUnlock = useCallback(() => {
    setIsUnlocked(true);
    setBurstTrigger((prev) => prev + 1);
    if (audioEngineRef.current) {
      audioEngineRef.current.start();
      setIsPlaying(true);
    }
  }, []);

  const handleTogglePlay = () => {
    if (!audioEngineRef.current) return;
    if (isPlaying) {
      audioEngineRef.current.pause();
      setIsPlaying(false);
    } else {
      audioEngineRef.current.start();
      setIsPlaying(true);
    }
  };

  const handleVolumeChange = (newVol) => {
    setVolume(newVol);
    audioEngineRef.current?.setVolume(newVol);
  };

  const handleUploadMp3 = (url, fileName) => {
    setCustomSongName(fileName);
    if (audioEngineRef.current) {
      audioEngineRef.current.loadCustomFile(url);
      if (!isPlaying) {
        audioEngineRef.current.start();
        setIsPlaying(true);
      }
    }
  };

  const handlePhotoUpload = (index, imageUrl) => {
    setBookData((prev) => {
      const nextMemories = [...prev.memories];
      nextMemories[index] = { ...nextMemories[index], image: imageUrl };
      return { ...prev, memories: nextMemories };
    });
  };

  const goToPage = (nextIdx) => {
    if (nextIdx < 0 || nextIdx >= totalPages || nextIdx === currentPage) return;
    setDirection(nextIdx > currentPage ? 1 : -1);
    setCurrentPage(nextIdx);
    // Si llega a la página final, lanzar lluvia especial de corazones
    if (nextIdx === totalPages - 1) {
      setBurstTrigger((prev) => prev + 1);
    }
  };

  // Soporte de teclado (flechas izquierda/derecha)
  useEffect(() => {
    if (!isUnlocked || isCustomizeOpen) return;
    const onKey = (e) => {
      if (e.key === 'ArrowRight') goToPage(currentPage + 1);
      if (e.key === 'ArrowLeft') goToPage(currentPage - 1);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isUnlocked, isCustomizeOpen, currentPage]);

  // Variantes 3D realistas para simular el giro de hoja de un libro físico
  const pageTurnVariants = {
    enter: (dir) => ({
      rotateY: dir > 0 ? 75 : -75,
      opacity: 0,
      scale: 0.96,
      transformOrigin: dir > 0 ? 'left center' : 'right center',
      boxShadow: '0 25px 50px rgba(40, 8, 16, 0.35)'
    }),
    center: {
      rotateY: 0,
      opacity: 1,
      scale: 1,
      transformOrigin: 'left center',
      boxShadow: '0 10px 30px rgba(40, 8, 16, 0.12)'
    },
    exit: (dir) => ({
      rotateY: dir > 0 ? -75 : 75,
      opacity: 0,
      scale: 0.96,
      transformOrigin: dir > 0 ? 'left center' : 'right center',
      boxShadow: '0 25px 50px rgba(40, 8, 16, 0.35)'
    })
  };

  return (
    <div className="min-h-screen w-full relative overflow-x-hidden bg-gradient-to-br from-[#2B0610] via-[#591526] to-[#3B0B17] text-[#3A1620] selection:bg-[#F2C6D0] selection:text-[#4A0E1C]">
      {/* Tipografías románticas elegantes importadas de Google Fonts */}
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,500;0,600;0,700;1,500;1,600&family=Great+Vibes&family=Lora:ital,wght@0,400;0,500;1,400&display=swap');
        .font-serif-display { font-family: 'Cormorant Garamond', Georgia, serif; }
        .font-serif-body { font-family: 'Lora', Georgia, serif; }
        .font-script { font-family: 'Great Vibes', cursive; }
        .book-paper-texture {
          background-color: #FDF8F2;
          background-image:
            radial-gradient(circle at 50% 0%, rgba(200, 157, 84, 0.08), transparent 70%),
            linear-gradient(90deg, rgba(107, 29, 47, 0.08) 0%, rgba(253, 248, 242, 0) 6%, rgba(253, 248, 242, 0) 94%, rgba(107, 29, 47, 0.06) 100%);
        }
      `}</style>

      {/* Halo radial romántico de fondo */}
      <div
        className="fixed inset-0 pointer-events-none"
        style={{
          background:
            'radial-gradient(circle at 50% 42%, rgba(242, 198, 208, 0.16) 0%, rgba(107, 29, 47, 0.12) 48%, rgba(20, 3, 8, 0.65) 100%)'
        }}
      />

      {/* Animaciones ambientales (corazones subiendo/bajando, palabras flotantes y destellos) */}
      <RomanticAmbience burstTrigger={burstTrigger} unlocked={isUnlocked} />

     

      {/* Transición entre Pantalla de Candado y Libro Digital */}
      <AnimatePresence mode="wait">
        {!isUnlocked ? (
          <LoveLockScreen
            key="lock"
            partnerName={bookData.partnerName}
            onUnlock={handleUnlock}
          />
        ) : (
          <motion.main
            key="book-experience"
            initial={{ opacity: 0, y: 24, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ duration: 0.9, ease: [0.22, 1, 0.36, 1] }}
            className="relative z-20 min-h-screen flex flex-col items-center justify-center px-3 sm:px-6 py-14 sm:py-10"
          >
            {/* Encabezado sutil sobre el libro */}
            <div className="text-center mb-3 sm:mb-4">
              <p className="font-script text-2xl sm:text-3xl text-[#E5C17B] drop-shadow">
                Nuestro Libro de Amor • {bookData.partnerName}
              </p>
            </div>

            {/* ESTRUCTURA DEL LIBRO FÍSICO DE LUJO */}
            <div className="relative w-full max-w-4xl">
              {/* Cubierta exterior en cuero rojo vino y filete dorado */}
              <div className="rounded-[26px] sm:rounded-[32px] p-2 sm:p-3.5 bg-gradient-to-br from-[#6B1D2F] via-[#4A0E1C] to-[#2E0711] border-2 border-[#C89D54]/70 shadow-[0_28px_75px_rgba(12,2,5,0.85)]">
                {/* Efecto de hojas apiladas en los bordes */}
                <div className="rounded-[20px] sm:rounded-[24px] p-1 sm:p-1.5 bg-gradient-to-r from-[#DFD0BE] via-[#FAF3EA] to-[#DFD0BE] shadow-inner">
                  {/* Contenedor con perspectiva 3D para paso de página */}
                  <div
                    style={{ perspective: '1800px' }}
                    className="relative w-full min-h-[500px] sm:min-h-[540px] md:min-h-[560px] flex items-stretch"
                  >
                    {/* Línea sutil de pliegue/lomo central en pantallas grandes */}
                    <div className="hidden md:block absolute inset-y-2 left-1/2 -translate-x-1/2 w-8 bg-gradient-to-r from-transparent via-[#6B1D2F]/10 to-transparent pointer-events-none z-20" />

                    <AnimatePresence mode="wait" custom={direction}>
                      <motion.div
                        key={currentPage}
                        custom={direction}
                        variants={pageTurnVariants}
                        initial="enter"
                        animate="center"
                        exit="exit"
                        transition={{
                          duration: 0.65,
                          ease: [0.25, 0.8, 0.25, 1]
                        }}
                        className="relative w-full rounded-[16px] sm:rounded-[20px] book-paper-texture border border-[#C89D54]/45 px-5 py-6 sm:px-10 sm:py-8 flex flex-col justify-between overflow-hidden"
                      >
                        {/* Ornamentos dorados en las 4 esquinas de cada hoja */}
                        <CornerFiligree className="top-2 left-2 absolute" />
                        <CornerFiligree className="top-2 right-2 absolute rotate-90" />
                        <CornerFiligree className="bottom-2 left-2 absolute -rotate-90" />
                        <CornerFiligree className="bottom-2 right-2 absolute rotate-180" />

                        {/* Número de hoja superior */}
                        <div className="relative z-10 flex items-center justify-between text-[11px] text-[#9A717B] px-4 sm:px-6 mb-1">
                          <span>14 de Diciembre</span>
                          <span>
                            Hoja {currentPage + 1} de {totalPages}
                          </span>
                        </div>

                        {/* Contenido dinámico de la página actual */}
                        <div className="relative z-10 flex-1 flex flex-col justify-center px-1 sm:px-4">
                          {isPuzzleOpen && currentPage === 6 ? (
                            <RomanticPuzzle
                              image={puzzleImage}
                              onImageClick={setPreviewImage}
                              onBack={() => setIsPuzzleOpen(false)}
                            />
                          ) : (
                            <BookPageContent
                              pageIndex={currentPage}
                              data={bookData}
                              onImageClick={setPreviewImage}
                              onReplayBurst={() => setBurstTrigger((p) => p + 1)}
                              onRestartBook={() => goToPage(0)}
                              onOpenPuzzle={() => setIsPuzzleOpen(true)}
                            />
                          )}
                        </div>
                      </motion.div>
                    </AnimatePresence>
                  </div>
                </div>
              </div>
            </div>

            {/* CONTROLES DE NAVEGACIÓN E INDICADOR DE PROGRESO */}
            {!isPuzzleOpen && (
            <div className="w-full max-w-2xl mt-5 flex flex-col items-center gap-3">
              {/* Indicador de progreso con corazones */}
              <div className="flex items-center gap-2">
                {Array.from({ length: totalPages }).map((_, idx) => {
                  const active = idx === currentPage;
                  const passed = idx < currentPage;
                  return (
                    <button
                      key={idx}
                      onClick={() => goToPage(idx)}
                      aria-label={`Ir a página ${idx + 1}`}
                      className="p-1 transition-transform hover:scale-125"
                    >
                      <Heart
                        className={`transition-all ${
                          active
                            ? 'w-5 h-5 text-[#E5C17B] fill-[#E5C17B] drop-shadow-[0_0_8px_rgba(229,193,123,0.8)]'
                            : passed
                            ? 'w-3.5 h-3.5 text-[#F2C6D0] fill-[#F2C6D0]'
                            : 'w-3.5 h-3.5 text-[#F9E4E8]/35'
                        }`}
                      />
                    </button>
                  );
                })}
              </div>

              {/* Botones Página anterior y Siguiente página */}
              <div className="flex items-center justify-center gap-3 sm:gap-5 w-full">
                <button
                  onClick={() => goToPage(currentPage - 1)}
                  disabled={currentPage === 0}
                  className={`inline-flex items-center gap-2 px-4 sm:px-6 py-2.5 rounded-full border text-xs sm:text-sm font-medium transition-all ${
                    currentPage === 0
                      ? 'opacity-40 cursor-not-allowed bg-[#380B17]/50 border-[#C89D54]/25 text-[#F9E4E8]/60'
                      : 'bg-[#380B17]/85 hover:bg-[#5A1426] border-[#C89D54]/60 text-[#FDF8F2] shadow-lg active:scale-95'
                  }`}
                >
                  <ChevronLeft className="w-4 h-4 text-[#E5C17B]" />
                  <span>Página anterior</span>
                </button>

                <span className="text-xs sm:text-sm text-[#F9E4E8]/85 font-serif-body min-w-[92px] text-center">
                  Página {currentPage + 1} / {totalPages}
                </span>

                <button
                  onClick={() => goToPage(currentPage + 1)}
                  disabled={currentPage === totalPages - 1}
                  className={`inline-flex items-center gap-2 px-4 sm:px-6 py-2.5 rounded-full border text-xs sm:text-sm font-medium transition-all ${
                    currentPage === totalPages - 1
                      ? 'opacity-40 cursor-not-allowed bg-[#380B17]/50 border-[#C89D54]/25 text-[#F9E4E8]/60'
                      : 'bg-gradient-to-r from-[#C89D54] to-[#A67B33] hover:brightness-110 border-[#FCE9B8]/70 text-[#2B0610] font-semibold shadow-lg active:scale-95'
                  }`}
                >
                  <span>Siguiente página</span>
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>
            )}
          </motion.main>
        )}
      </AnimatePresence>

      {/* Reproductor de música romántica flotante */}
      <MusicFloatingBar
        isPlaying={isPlaying}
        onTogglePlay={handleTogglePlay}
        volume={volume}
        onVolumeChange={handleVolumeChange}
        customSongName={customSongName}
        onUploadMp3={handleUploadMp3}
      />

      {/* Vista ampliada de las cuatro fotografías */}
      <AnimatePresence>
        {previewImage && (
          <motion.div
            className="fixed inset-0 z-[100] flex items-center justify-center bg-black p-0"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setPreviewImage(null)}
          >
            <motion.div
              className="relative flex items-center justify-center w-screen h-screen max-w-screen max-h-screen"
              initial={{ scale: 0.85 }}
              animate={{ scale: 1 }}
              exit={{ scale: 0.85 }}
              onClick={(e) => e.stopPropagation()}
            >
              <button
                type="button"
                aria-label="Cerrar fotografía"
                onClick={() => setPreviewImage(null)}
                className="absolute top-4 right-4 z-10 rounded-full bg-white text-[#6B1D2F] p-2 shadow-xl"
              >
                <X className="w-6 h-6" />
              </button>
              <img
                src={previewImage}
                alt="Fotografía ampliada"
                className="block max-w-screen max-h-screen w-auto h-auto object-contain shadow-2xl"
              />
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Modal de personalización */}
      <AnimatePresence>
        {isCustomizeOpen && (
          <CustomizeModal
            isOpen={isCustomizeOpen}
            onClose={() => setIsCustomizeOpen(false)}
            data={bookData}
            onUpdateData={setBookData}
            onPhotoUpload={handlePhotoUpload}
            onUploadMp3={handleUploadMp3}
            customSongName={customSongName}
          />
        )}
      </AnimatePresence>
    </div>
  );
}
