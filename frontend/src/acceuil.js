import React, { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import Lottie from 'lottie-react';
import "./robot.css";
import robotAnimation from './Animation - 1750326914776.json';

function Accueil() {
  const navigate = useNavigate();

  useEffect(() => {
    // 🧠 Attente que les voix soient chargées avant de parler
    const onVoicesReady = () => {
      speakMessage(
        "Welcome to ThesisMind, your dissertation analysis assistant. Click the button to get started.",
        1 // 🔁 nombre de répétitions
      );
    };

    window.speechSynthesis.onvoiceschanged = onVoicesReady;

    // 🔕 Arrêt automatique si l’utilisateur quitte la page
    return () => {
      window.speechSynthesis.cancel();
    };
  }, []);

  const speakMessage = (text, repeat = 1) => {
    const voices = window.speechSynthesis.getVoices();
    const frenchVoice = voices.find(v => v.lang.startsWith('en-US'));
    const selectedVoice = frenchVoice || voices[0];

    for (let i = 0; i < repeat; i++) {
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.voice = selectedVoice;
      utterance.rate = 1;
      utterance.pitch = 1;
      utterance.volume = 1;
      window.speechSynthesis.speak(utterance);
    }
  };

  const handleStart = () => {
    window.speechSynthesis.cancel(); // 🔇 Stop la voix si elle parle encore
    navigate('/guest');
  };

  return (
    <div className="container-fluid d-flex flex-column justify-content-center align-items-center vh-100 bg-light text-center">
      <Lottie animationData={robotAnimation} loop={true} style={{ height: 300 }} />
      <h2 className="mb-3">Welcome to<strong>ThesisMind</strong></h2>
      <button className="btn btn-primary btn-lg px-5" onClick={handleStart}>
        Start
      </button>
    </div>
  );
}

export default Accueil;