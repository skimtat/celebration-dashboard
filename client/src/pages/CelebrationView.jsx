import { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { useFacts, usePhotos, useConfig } from '../hooks/useCelebration.js';

function shuffle(arr) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

const QUESTION_MS = 20000; // 20s before revealing answer
const ANSWER_MS   = 12000; // 12s showing answer before next question

function PhotoStrip({ photos, slideMs }) {
  const [idx, setIdx] = useState(0);
  const nextIdxRef     = useRef(0);
  const preloadRefsRef = useRef([]);

  const pickNext = useCallback((current) => {
    if (photos.length <= 1) return 0;
    let next;
    do { next = Math.floor(Math.random() * photos.length); } while (next === current);
    return next;
  }, [photos]);

  useEffect(() => {
    if (!photos.length) return;
    nextIdxRef.current = pickNext(idx);
    const ahead = [nextIdxRef.current, pickNext(nextIdxRef.current)];
    preloadRefsRef.current = ahead
      .map(i => photos[i])
      .filter(p => p && !p.isVideo)
      .map(p => { const img = new Image(); img.src = p.url; return img; });
  }, [idx, photos, pickNext]);

  useEffect(() => {
    if (!photos.length) return;
    const t = setInterval(() => {
      setIdx(nextIdxRef.current);
    }, slideMs);
    return () => clearInterval(t);
  }, [photos.length, slideMs]);

  if (!photos.length) {
    return (
      <div className="cel-photo-strip cel-photo-strip--empty">
        <div className="cel-photo-placeholder">Set PHOTOS_DIR<br />in .env to show photos</div>
      </div>
    );
  }

  const photo = photos[idx];
  return (
    <div className="cel-photo-strip">
      {photo.isVideo ? (
        <video
          key={photo.url}
          src={photo.url}
          className="cel-photo-fg"
          autoPlay
          muted
          playsInline
          loop
        />
      ) : (
        <>
          <img key={`bg-${photo.url}`} src={photo.url} alt="" className="cel-photo-bg" />
          <img key={`fg-${photo.url}`} src={photo.url} alt="" className="cel-photo-fg" />
        </>
      )}
    </div>
  );
}

function TriviaCard({ fact, onDone }) {
  const [phase, setPhase] = useState('question'); // 'question' | 'reveal'
  const [elapsed, setElapsed] = useState(0);

  useEffect(() => {
    setPhase('question');
    setElapsed(0);
  }, [fact]);

  useEffect(() => {
    const t = setInterval(() => {
      setElapsed(ms => {
        const next = ms + 100;
        if (phase === 'question' && next >= QUESTION_MS) {
          setPhase('reveal');
          return 0;
        }
        if (phase === 'reveal' && next >= ANSWER_MS) {
          onDone();
          return 0;
        }
        return next;
      });
    }, 100);
    return () => clearInterval(t);
  }, [phase, onDone]);

  const progress = phase === 'question'
    ? elapsed / QUESTION_MS
    : elapsed / ANSWER_MS;

  return (
    <div className="cel-trivia-card">
      <div className="cel-trivia-question">{fact.question}</div>

      {phase === 'question' && (
        <div className="cel-trivia-countdown">
          <div className="cel-countdown-bar">
            <div
              className="cel-countdown-fill"
              style={{ width: `${(1 - progress) * 100}%` }}
            />
          </div>
          <div className="cel-trivia-dots">
            <span className="cel-trivia-dot" />
            <span className="cel-trivia-dot" />
            <span className="cel-trivia-dot" />
          </div>
        </div>
      )}

      {phase === 'reveal' && (
        <div className="cel-trivia-answer cel-trivia-answer--in">
          {fact.answer}
        </div>
      )}

      {phase === 'reveal' && (
        <div className="cel-trivia-next-bar">
          <div
            className="cel-countdown-fill cel-countdown-fill--dim"
            style={{ width: `${(1 - progress) * 100}%` }}
          />
        </div>
      )}
    </div>
  );
}

export default function CelebrationView() {
  const facts  = useFacts();
  const photos = usePhotos();
  const { personName, personSubtitle, personEmoji, photoIntervalSeconds } = useConfig();
  const slideMs = photoIntervalSeconds * 1000;
  const [factIdx, setFactIdx] = useState(0);

  const shuffledFacts = useMemo(() => shuffle(facts), [facts.length]); // eslint-disable-line react-hooks/exhaustive-deps

  const advance = () => setFactIdx(i => (i + 1) % (shuffledFacts.length || 1));

  const currentFact = shuffledFacts.length ? shuffledFacts[factIdx] : null;

  return (
    <div className="celebration-view">
      {/* LEFT — narrow trivia sidebar */}
      <div className="cel-sidebar">
        <div className="cel-header">
          <span className="cel-emoji">{personEmoji}</span>
          <h1 className="cel-name">{personName.toUpperCase()}</h1>
          {personSubtitle && <span className="cel-sub">{personSubtitle}</span>}
        </div>

        <div className="cel-trivia-area">
          <div className="cel-trivia-label">FUN FACT</div>
          {currentFact ? (
            <TriviaCard
              key={factIdx}
              fact={currentFact}
              onDone={advance}
            />
          ) : (
            <div className="cel-loading">Loading facts…</div>
          )}
          {shuffledFacts.length > 1 && (
            <div className="cel-fact-dots">
              {shuffledFacts.map((_, i) => (
                <div
                  key={i}
                  className={`cel-fact-dot${i === factIdx ? ' active' : ''}`}
                />
              ))}
            </div>
          )}
        </div>
      </div>

      {/* RIGHT — big photo wall */}
      <div className="cel-photowall">
        <PhotoStrip photos={photos} slideMs={slideMs} />
      </div>
    </div>
  );
}
