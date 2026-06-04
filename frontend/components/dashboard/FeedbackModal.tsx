"use client";

import { useState, useEffect } from "react";

interface FeedbackModalProps {
  onClose: () => void;
}

export default function FeedbackModal({ onClose }: FeedbackModalProps) {
  const [visible, setVisible] = useState(false);
  const [rating, setRating] = useState(0);
  const [hovered, setHovered] = useState(0);
  const [text, setText] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  useEffect(() => {
    const t = setTimeout(() => setVisible(true), 10);
    return () => clearTimeout(t);
  }, []);

  function handleClose() {
    setVisible(false);
    setTimeout(onClose, 300);
  }

  async function handleSubmit() {
    if (!rating) return;
    setSubmitting(true);
    await fetch("/api/feedback", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ rating, text }),
    });
    setSubmitting(false);
    setSubmitted(true);
    setTimeout(handleClose, 1500);
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center"
      onClick={(e) => {
        if (e.target === e.currentTarget) handleClose();
      }}
    >
      <div
        className={`absolute inset-0 bg-black/40 transition-opacity duration-300 ${
          visible ? "opacity-100" : "opacity-0"
        }`}
      />
      <div
        className={`relative w-full max-w-md bg-background border-t border-x border-border p-6 pb-8 transition-transform duration-300 ease-out ${
          visible ? "translate-y-0" : "translate-y-full"
        }`}
      >
        <button
          onClick={handleClose}
          className="absolute right-4 top-4 font-mono text-xs text-muted-foreground hover:text-foreground transition-colors"
          aria-label="Close"
        >
          ✕
        </button>

        {submitted ? (
          <div className="py-6 text-center">
            <p className="font-mono text-sm text-foreground">Thanks for the feedback!</p>
            <p className="font-mono text-xs text-muted-foreground mt-1">We appreciate it.</p>
          </div>
        ) : (
          <>
            <h2 className="font-mono text-sm font-semibold text-foreground mb-1">
              How&apos;s your experience?
            </h2>
            <p className="font-mono text-xs text-muted-foreground mb-5">
              Your feedback helps us improve backlogged.
            </p>

            <div className="flex gap-1 mb-5">
              {[1, 2, 3, 4, 5].map((star) => (
                <button
                  key={star}
                  onClick={() => setRating(star)}
                  onMouseEnter={() => setHovered(star)}
                  onMouseLeave={() => setHovered(0)}
                  aria-label={`${star} star`}
                  className="text-3xl leading-none transition-colors"
                >
                  <span
                    className={
                      (hovered || rating) >= star
                        ? "text-orange"
                        : "text-muted-foreground/25"
                    }
                  >
                    ★
                  </span>
                </button>
              ))}
            </div>

            <textarea
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder="What could we add or improve?"
              rows={3}
              className="w-full bg-muted border border-border px-3 py-2 font-mono text-xs text-foreground placeholder:text-muted-foreground resize-none focus:outline-none focus:ring-1 focus:ring-border mb-4"
            />

            <button
              onClick={handleSubmit}
              disabled={!rating || submitting}
              className="w-full bg-orange text-orange-foreground font-mono text-xs py-2 hover:opacity-90 transition-opacity disabled:opacity-40 disabled:cursor-not-allowed"
            >
              {submitting ? "Sending..." : "Send feedback"}
            </button>
          </>
        )}
      </div>
    </div>
  );
}
