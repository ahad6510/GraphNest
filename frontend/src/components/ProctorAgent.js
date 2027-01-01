'use client';
import React, { useEffect, useRef, useState } from 'react';
import * as tf from '@tensorflow/tfjs';
import * as cocoSsd from '@tensorflow-models/coco-ssd';
import * as blazeface from '@tensorflow-models/blazeface';

const MAX_WARNINGS = 7;
const CAMERA_COOLDOWN_MS = 6000; // Wait 6s between camera strikes
const TAB_COOLDOWN_MS = 2000;    // Prevents blur + visibilitychange from double-counting

export default function ProctorAgent({
  initialWarnings = 0,
  onMaxWarnings,
  onWarningLog
}) {
  const videoRef = useRef(null);
  const objectModelRef = useRef(null);
  const faceModelRef = useRef(null);
  const lastCameraStrikeRef = useRef(0);
  const lastTabStrikeRef = useRef(0);
  const warningsRef = useRef(initialWarnings);
  const maxTriggeredRef = useRef(false);

  const [warnings, setWarnings] = useState(initialWarnings);
  const [statusText, setStatusText] = useState('Initializing AI Proctor...');
  const [alertBanner, setAlertBanner] = useState(null);

  // Sync warning count from MongoDB/parent on reload without clobbering higher in-session counts
  useEffect(() => {
    const safeInitial = Math.max(0, Number(initialWarnings) || 0);
    if (safeInitial > warningsRef.current) {
      warningsRef.current = safeInitial;
      setWarnings(safeInitial);
    }
    if (warningsRef.current >= MAX_WARNINGS && !maxTriggeredRef.current && onMaxWarnings) {
      maxTriggeredRef.current = true;
      onMaxWarnings('Maximum warnings already reached prior to refresh.');
    }
  }, [initialWarnings, onMaxWarnings]);

  const playAlarm = (isFinal = false) => {
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      const ctx = new AudioCtx();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = isFinal ? 'sawtooth' : 'square';
      osc.frequency.setValueAtTime(isFinal ? 880 : 660, ctx.currentTime);
      gain.gain.setValueAtTime(0.15, ctx.currentTime);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + (isFinal ? 0.8 : 0.3));
    } catch (e) {
      // Ignore if browser blocks audio before user interaction
    }
  };

async function draftSelectionMessage({ attempt, assessment }) {
  const solvedCount = (attempt.solvedSlugs || []).length;
  const totalQuestions = (assessment.questionSlugs || []).length;

  const subject = `Cleared OA: ${assessment.title} (${assessment.code})`;
  const text = [
    `Hi ${attempt.candidateName},`,
    ``,
    `Congratulations! You have cleared the Online Assessment (OA) for ${assessment.title} (${assessment.code}).`,
    `Score: ${solvedCount} / ${totalQuestions} problems solved (Passing threshold: ${assessment.passingCount}).`,
    ``,
    `Our HR / hiring team will contact you shortly via Gmail with the next steps.`,
    ``,
    `Best regards,`,
    `GraphNest Hiring Team`
  ].join('\n');

  return { subject, text };
}






  const triggerWarning = (reason) => {
    if (warningsRef.current >= MAX_WARNINGS) return;

    const nextCount = warningsRef.current + 1;
    warningsRef.current = nextCount;
    setWarnings(nextCount);

    const isFinal = nextCount >= MAX_WARNINGS;
    playAlarm(isFinal);

    setAlertBanner(`⚠️ Warning ${nextCount}/${MAX_WARNINGS}: ${reason}`);
    if (onWarningLog) {
      onWarningLog({ count: nextCount, reason, timestamp: new Date().toISOString() });
    }

    if (isFinal && !maxTriggeredRef.current) {
      maxTriggeredRef.current = true;
      setTimeout(() => {
        onMaxWarnings?.(reason);
      }, 1500);
    } else if (!isFinal) {
      setTimeout(() => setAlertBanner(null), 4500);
    }
  };

  // 1. TAB SWITCH & WINDOW BLUR DETECTION (DEBOUNCED -> 1 STRIKE PER SWITCH)
  useEffect(() => {
    const triggerTabWarning = (reason) => {
      const now = Date.now();
      if (now - lastTabStrikeRef.current < TAB_COOLDOWN_MS) return;
      lastTabStrikeRef.current = now;
      triggerWarning(reason);
    };

    const handleVisibilityChange = () => {
      if (document.hidden) {
        triggerTabWarning('Tab switch detected! Stay on the interview tab.');
      }
    };

    const handleWindowBlur = () => {
      triggerTabWarning('Window focus lost! Do not switch applications.');
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('blur', handleWindowBlur);

    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('blur', handleWindowBlur);
    };
  }, []);

  // 2. WEBCAM + PHONE (COCO-SSD) + MULTIPLE FACES (BLAZEFACE)
  useEffect(() => {
    let stream = null;
    let intervalId = null;

    const startProctoring = async () => {
      try {
        await tf.ready();
        const [loadedObjectModel, loadedFaceModel] = await Promise.all([
          cocoSsd.load(),
          blazeface.load()
        ]);
        objectModelRef.current = loadedObjectModel;
        faceModelRef.current = loadedFaceModel;

        stream = await navigator.mediaDevices.getUserMedia({
          video: { width: 640, height: 480 },
          audio: false
        });

        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play();
        }

        setStatusText('AI Proctor Active');

        // Scan frame every 2 seconds
        intervalId = setInterval(async () => {
          if (
            !videoRef.current ||
            !objectModelRef.current ||
            !faceModelRef.current ||
            videoRef.current.readyState !== 4
          ) return;
          if (warningsRef.current >= MAX_WARNINGS) return;

          const now = Date.now();
          if (now - lastCameraStrikeRef.current < CAMERA_COOLDOWN_MS) return;

          const [objectPredictions, facePredictions] = await Promise.all([
            objectModelRef.current.detect(videoRef.current),
            faceModelRef.current.estimateFaces(videoRef.current, false)
          ]);

          const phoneDetected = objectPredictions.some(
            (p) => (p.class === 'cell phone' || p.class === 'remote') && p.score > 0.55
          );
          const faceCount = facePredictions.length;

          if (phoneDetected) {
            lastCameraStrikeRef.current = now;
            triggerWarning('Mobile phone detected in camera frame!');
          } else if (faceCount > 1) {
            lastCameraStrikeRef.current = now;
            triggerWarning(`Multiple faces (${faceCount}) detected in camera frame!`);
          }
        }, 2000);
      } catch (err) {
        setStatusText('Camera access denied');
        console.error('Proctor camera error:', err);
      }
    };

    startProctoring();

    return () => {
      if (intervalId) clearInterval(intervalId);
      if (stream) stream.getTracks().forEach((track) => track.stop());
    };
  }, []);

  return (
    <>
      {alertBanner && (
        <div style={{
          position: 'fixed',
          top: '64px',
          left: '50%',
          transform: 'translateX(-50%)',
          backgroundColor: '#7f1d1d',
          color: '#fecaca',
          border: '2px solid #ef4444',
          padding: '12px 24px',
          borderRadius: '8px',
          fontWeight: 'bold',
          fontSize: '14px',
          zIndex: 2000,
          boxShadow: '0 10px 25px rgba(0,0,0,0.6)'
        }}>
          {alertBanner}
        </div>
      )}

      <div style={{
        position: 'fixed',
        bottom: '16px',
        left: '16px',
        width: '200px',
        backgroundColor: '#0f0f0f',
        border: `2px solid ${warnings > 0 ? '#ef4444' : '#22c55e'}`,
        borderRadius: '10px',
        overflow: 'hidden',
        zIndex: 1500,
        boxShadow: '0 8px 20px rgba(0,0,0,0.6)'
      }}>
        <video
          ref={videoRef}
          muted
          playsInline
          style={{ width: '100%', height: '130px', objectFit: 'cover', display: 'block', backgroundColor: '#000' }}
        />
        <div style={{
          padding: '6px 10px',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          fontSize: '11px',
          fontFamily: 'monospace',
          backgroundColor: '#161616'
        }}>
          <span style={{ color: '#aaa' }}>{statusText}</span>
          <span style={{
            fontWeight: 'bold',
            color: warnings === 0 ? '#22c55e' : warnings >= MAX_WARNINGS - 1 ? '#ef4444' : '#f59e0b'
          }}>
            {warnings}/{MAX_WARNINGS}
          </span>
        </div>
      </div>
    </>
  );
}