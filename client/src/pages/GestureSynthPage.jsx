import React, { useEffect, useRef, useState } from "react";
import {
  AudioLines,
  Camera,
  CameraOff,
  Hand,
  Info,
  Music2,
  Play,
  Square,
  Volume2,
} from "lucide-react";
import Breadcrumbs from "../components/navigation/Breadcrumbs.jsx";
import Card from "../components/ui/Card.jsx";
import PageIntro from "../components/ui/PageIntro.jsx";

const NOTES = ["C", "D", "E", "F", "G", "A", "B"];
const MIDI = [60, 62, 64, 65, 67, 69, 71];
const MODEL = `${import.meta.env.BASE_URL}mediapipe/hand_landmarker.task`;

function playPluck(ctx, midi, velocity, wave) {
  const now = ctx.currentTime,
    frequency = 440 * Math.pow(2, (midi - 69) / 12),
    gain = ctx.createGain(),
    filter = ctx.createBiquadFilter();
  filter.type = "lowpass";
  filter.frequency.setValueAtTime(wave === "Piano" ? 4800 : 2600, now);
  filter.Q.value = 0.45;
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(
    Math.max(0.025, velocity * 0.22),
    now + 0.012,
  );
  gain.gain.exponentialRampToValueAtTime(
    0.0001,
    now + (wave === "Piano" ? 1.2 : 0.78),
  );
  filter.connect(gain).connect(ctx.destination);
  const harmonics =
    wave === "Piano"
      ? [
          [1, 0.7],
          [2, 0.24],
          [3, 0.1],
        ]
      : [
          [1, 0.78],
          [2, 0.3],
          [3, 0.12],
          [4, 0.05],
        ];
  harmonics.forEach(([multiple, level]) => {
    const osc = ctx.createOscillator(),
      amp = ctx.createGain();
    osc.type = wave === "Piano" ? "sine" : "triangle";
    osc.frequency.value = frequency * multiple;
    amp.gain.value = level;
    osc.connect(amp).connect(filter);
    osc.start(now);
    osc.stop(now + (wave === "Piano" ? 1.25 : 0.82));
  });
}

export default function GestureSynth() {
  const videoRef = useRef(null),
    canvasRef = useRef(null),
    landmarkerRef = useRef(null),
    streamRef = useRef(null),
    frameRef = useRef(0),
    audioRef = useRef(null),
    pinchedRef = useRef(false),
    lastPluckRef = useRef(0),
    lastFrameRef = useRef(-1),
    sessionRef = useRef(0);
  const [status, setStatus] = useState("ready"),
    [message, setMessage] = useState(
      "Camera starts only when you press the button.",
    ),
    [wave, setWave] = useState("Guitar"),
    [handFound, setHandFound] = useState(false),
    [note, setNote] = useState(null),
    [pinched, setPinched] = useState(false),
    [volume, setVolume] = useState(0),
    [modelLoaded, setModelLoaded] = useState(false);
  const stop = () => {
    sessionRef.current++;
    cancelAnimationFrame(frameRef.current);
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    videoRef.current?.pause();
    if (videoRef.current) videoRef.current.srcObject = null;
    landmarkerRef.current?.close();
    landmarkerRef.current = null;
    audioRef.current?.close();
    audioRef.current = null;
    pinchedRef.current = false;
    lastFrameRef.current = -1;
    setHandFound(false);
    setPinched(false);
    setStatus("ready");
    setMessage("Camera is off. Your video is processed on this device.");
  };
  useEffect(
    () => () => {
      cancelAnimationFrame(frameRef.current);
      streamRef.current?.getTracks().forEach((track) => track.stop());
      landmarkerRef.current?.close();
      audioRef.current?.close();
    },
    [],
  );
  const pluck = (midi, velocity) => {
    const ctx = audioRef.current;
    if (!ctx) return;
    if (ctx.state === "suspended") ctx.resume();
    playPluck(ctx, midi, velocity, wave);
    setNote(NOTES[MIDI.indexOf(midi % 12)] || "C");
    setVolume(Math.round(velocity * 100));
  };
  async function start() {
    if (status === "loading" || status === "playing") return;
    if (!navigator.mediaDevices?.getUserMedia) {
      setStatus("error");
      setMessage(
        "Camera access needs a secure page. Open Tonewood at localhost or on HTTPS.",
      );
      return;
    }
    const session = ++sessionRef.current;
    setStatus("loading");
    setMessage("Starting camera and loading the hand tracking model…");
    try {
      const ctx = new (window.AudioContext || window.webkitAudioContext)();
      audioRef.current = ctx;
      await ctx.resume();
      const media = await navigator.mediaDevices.getUserMedia({
        audio: false,
        video: {
          facingMode: "user",
          width: { ideal: 640 },
          height: { ideal: 480 },
        },
      });
      streamRef.current = media;
      if (session !== sessionRef.current) {
        media.getTracks().forEach((track) => track.stop());
        return;
      }
      const video = videoRef.current;
      video.srcObject = media;
      await video.play();
      const { FilesetResolver, HandLandmarker } =
        await import("@mediapipe/tasks-vision");
      if (session !== sessionRef.current) return;
      const vision = await FilesetResolver.forVisionTasks(
        `${import.meta.env.BASE_URL}mediapipe/wasm`,
      );
      if (session !== sessionRef.current) return;
      const options = {
        baseOptions: { modelAssetPath: MODEL, delegate: "GPU" },
        runningMode: "VIDEO",
        numHands: 1,
        minHandDetectionConfidence: 0.62,
        minHandPresenceConfidence: 0.62,
        minTrackingConfidence: 0.58,
      };
      let task;
      try {
        task = await HandLandmarker.createFromOptions(vision, options);
      } catch {
        task = await HandLandmarker.createFromOptions(vision, {
          ...options,
          baseOptions: { ...options.baseOptions, delegate: "CPU" },
        });
      }
      if (session !== sessionRef.current) {
        task.close();
        return;
      }
      landmarkerRef.current = task;
      setModelLoaded(true);
      setStatus("playing");
      setMessage(
        "Move your hand to choose a note. Pinch thumb and index finger to pluck.",
      );
      const canvas = canvasRef.current,
        ctx2 = canvas.getContext("2d");
      const render = () => {
        const v = videoRef.current;
        if (session !== sessionRef.current || !v || !landmarkerRef.current)
          return;
        if (v.readyState >= 2 && v.currentTime !== lastFrameRef.current) {
          lastFrameRef.current = v.currentTime;
          try {
            const result = landmarkerRef.current.detectForVideo(
                v,
                performance.now(),
              ),
              hand = result.landmarks?.[0];
            canvas.width = v.videoWidth || 640;
            canvas.height = v.videoHeight || 480;
            ctx2.clearRect(0, 0, canvas.width, canvas.height);
            if (hand) {
              setHandFound(true);
              const px = (p) => ({
                x: p.x * canvas.width,
                y: p.y * canvas.height,
              });
              const connections = HandLandmarker.HAND_CONNECTIONS;
              ctx2.lineWidth = 3;
              ctx2.strokeStyle = "#f0c9a8";
              ctx2.fillStyle = "#fff";
              for (const edge of connections) {
                const a = px(hand[edge.start ?? edge[0]]),
                  b = px(hand[edge.end ?? edge[1]]);
                if (!Number.isFinite(a.x) || !Number.isFinite(b.x)) continue;
                ctx2.beginPath();
                ctx2.moveTo(a.x, a.y);
                ctx2.lineTo(b.x, b.y);
                ctx2.stroke();
              }
              for (const i of [4, 8, 0, 5, 9, 13, 17]) {
                const p = px(hand[i]);
                ctx2.beginPath();
                ctx2.arc(p.x, p.y, i === 4 || i === 8 ? 7 : 4, 0, Math.PI * 2);
                ctx2.fill();
                ctx2.strokeStyle = "#815b40";
                ctx2.stroke();
              }
              const thumb = hand[4],
                index = hand[8],
                palm =
                  Math.hypot(hand[5].x - hand[17].x, hand[5].y - hand[17].y) ||
                  0.1;
              const isPinched =
                Math.hypot(thumb.x - index.x, thumb.y - index.y) / palm < 0.3;
              const mirroredX = Math.max(0, Math.min(0.999, 1 - index.x)),
                degree = Math.floor(mirroredX * 7),
                octave = index.y < 0.43 ? 1 : 0,
                midi = MIDI[degree] + octave * 12;
              setNote(NOTES[degree] + (octave ? "5" : "4"));
              setPinched(isPinched);
              const velocity = Math.min(
                1,
                Math.max(0.2, (0.9 - index.y) * 1.5),
              );
              setVolume(Math.round(velocity * 100));
              if (
                isPinched &&
                !pinchedRef.current &&
                performance.now() - lastPluckRef.current > 170
              ) {
                pluck(midi, velocity);
                lastPluckRef.current = performance.now();
              }
              pinchedRef.current = isPinched;
            } else {
              setHandFound(false);
              setPinched(false);
              pinchedRef.current = false;
              setNote(null);
            }
          } catch (e) {
            cancelAnimationFrame(frameRef.current);
            landmarkerRef.current?.close();
            landmarkerRef.current = null;
            streamRef.current?.getTracks().forEach((track) => track.stop());
            streamRef.current = null;
            v.pause();
            v.srcObject = null;
            audioRef.current?.close();
            audioRef.current = null;
            pinchedRef.current = false;
            setHandFound(false);
            setPinched(false);
            setStatus("error");
            setMessage(
              `Hand tracking stopped: ${e.message || "the model could not process this camera frame."}`,
            );
            return;
          }
        }
        frameRef.current = requestAnimationFrame(render);
      };
      render();
    } catch (error) {
      const reason =
        error?.name === "NotAllowedError"
          ? "Allow camera access in your browser, then press Start again."
          : error?.name === "NotFoundError"
            ? "No camera was found. Connect a camera and try again."
            : error?.name === "NotReadableError"
              ? "The camera is already being used by another app. Close that app and retry."
              : `Could not start the gesture synth: ${error?.message || "check your connection and camera permission."}`;
      streamRef.current?.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
      audioRef.current?.close();
      audioRef.current = null;
      if (session === sessionRef.current) {
        setStatus("error");
        setMessage(reason);
      }
    }
  }
  return (
    <main className="gesture-page">
      <Breadcrumbs current="GESTURE SYNTH" />
      <PageIntro
        className="gesture-intro"
        eyebrow="PLAY WITH YOUR HANDS"
        title={
          <>
            Make music <em>in the air.</em>
          </>
        }
        description="A small hand gesture becomes a note. No instrument needed."
      >
        <span className="privacy-note">
          <Info size={15} /> Camera stays on this device
        </span>
      </PageIntro>
      <div className="gesture-grid">
        <Card className="gesture-stage-card">
          <div className="gesture-card-head">
            <div>
              <b>Live gesture stage</b>
              <span className="gesture-status">
                <i className={status === "playing" ? "status-on" : ""} />
                {status === "playing"
                  ? "CAMERA LIVE"
                  : status === "loading"
                    ? "LOADING MODEL"
                    : "READY WHEN YOU ARE"}
              </span>
            </div>
            <div className="hand-state">
              <Hand size={16} />
              {handFound ? "Hand detected" : "No hand yet"}
            </div>
          </div>
          <div className="camera-stage">
            <video
              ref={videoRef}
              playsInline
              muted
              className={
                status === "playing" ? "camera-video visible" : "camera-video"
              }
            />
            <canvas ref={canvasRef} className="hand-canvas" />
            {status !== "playing" && (
              <div className="camera-placeholder">
                <div className="camera-orbit">
                  <AudioLines size={35} />
                </div>
                <b>
                  {status === "loading"
                    ? "Getting your instrument ready"
                    : status === "error"
                      ? "Gesture synth needs attention"
                      : "Your hands are the instrument"}
                </b>
                <span>
                  {status === "error"
                    ? message
                    : "Allow camera access to see the hand tracking."}
                </span>
              </div>
            )}
            {status === "playing" && (
              <div className="camera-overlay">
                <span>
                  <i className={handFound ? "status-on" : ""} />
                  {handFound ? "Tracking hand" : "Show one hand to the camera"}
                </span>
                <span>
                  {note || "—"}
                  {pinched ? " · plucking" : ""}
                </span>
              </div>
            )}
          </div>
          <div className="gesture-controls">
            <div className="sound-choice">
              <span>VOICE</span>
              <button
                className={wave === "Guitar" ? "selected" : ""}
                onClick={() => setWave("Guitar")}
              >
                <Music2 size={15} /> Guitar
              </button>
              <button
                className={wave === "Piano" ? "selected" : ""}
                onClick={() => setWave("Piano")}
              >
                <Play size={14} /> Piano
              </button>
            </div>
            {status === "playing" || status === "loading" ? (
              <button className="gesture-start stop" onClick={stop}>
                <Square size={15} fill="currentColor" />{" "}
                {status === "loading" ? "Cancel setup" : "Stop camera"}
              </button>
            ) : (
              <button className="gesture-start" onClick={start}>
                <Camera size={17} />{" "}
                {status === "error" ? "Try again" : "Start playing"}
              </button>
            )}
          </div>
          <div className="gesture-message" role="status">
            <Info size={15} />
            <span>{message}</span>
          </div>
        </Card>
        <Card as="aside" className="gesture-guide-card">
          <div className="guide-kicker">HOW TO PLAY</div>
          <h2>Air guitar, meet hand tracking.</h2>
          <p>
            Move one hand in front of your camera. Keep the pinch brief for a
            clean pluck.
          </p>
          <div className="gesture-steps">
            <div>
              <span className="step-icon move-icon">↔</span>
              <div>
                <b>Move left or right</b>
                <span>Choose a note in the C major scale.</span>
              </div>
            </div>
            <div>
              <span className="step-icon">⌁</span>
              <div>
                <b>Move up or down</b>
                <span>
                  Reach up for the higher octave and adjust note strength.
                </span>
              </div>
            </div>
            <div>
              <span className="step-icon pinch-icon">●</span>
              <div>
                <b>Pinch thumb to index</b>
                <span>Each new pinch plucks the note you’re holding.</span>
              </div>
            </div>
          </div>
          <div className="note-readout">
            <div>
              <span>NOTE</span>
              <b>{note || "—"}</b>
            </div>
            <div>
              <span>LEVEL</span>
              <div className="level-meter">
                <i style={{ width: `${volume}%` }} />
              </div>
            </div>
            <div>
              <span>GESTURE</span>
              <b className={pinched ? "pinch-live" : ""}>
                {pinched ? "Pluck" : "Ready"}
              </b>
            </div>
          </div>
          <div className="privacy-foot">
            <Volume2 size={15} />
            <span>
              Hand landmarks run in your browser. Video is not recorded or
              uploaded.
            </span>
          </div>
        </Card>
      </div>
      <Card className="gesture-learn-strip">
        <div className="learn-icon">
          <AudioLines size={20} />
        </div>
        <div className="learn-copy">
          <b>A new way to play Tonewood.</b>
          <span>
            Try Guitar or Piano, then pinch at different spots to make a melody.
          </span>
        </div>
        {modelLoaded && (
          <span className="model-ready">Hand tracking model ready</span>
        )}
      </Card>
    </main>
  );
}
