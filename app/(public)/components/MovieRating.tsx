"use client";

import { useCallback, useEffect, useState } from "react";
import { supabaseBrowser } from "@/lib/supabase-browser";

type MovieRatingProps = {
  movieId: number;
};

type RatingSummary = {
  average_rating: number | null;
  total_ratings: number;
};

const STARS = [1, 2, 3, 4, 5];

function getBrowserVisitorId(): string {
  const storageKey = "jmi_rating_visitor_id";

  let visitorId = localStorage.getItem(storageKey);

  if (!visitorId) {
    visitorId = crypto.randomUUID();
    localStorage.setItem(storageKey, visitorId);
  }

  return visitorId;
}

export default function MovieRating({ movieId }: MovieRatingProps) {
  const [averageRating, setAverageRating] = useState<number | null>(null);
  const [totalRatings, setTotalRatings] = useState(0);
  const [visitorId, setVisitorId] = useState<string | null>(null);
  const [selectedRating, setSelectedRating] = useState<number | null>(null);
  const [hoveredRating, setHoveredRating] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const loadSummary = useCallback(async () => {
    const { data, error: summaryError } = await supabaseBrowser.rpc(
      "get_movie_rating_summary",
      { p_movie_id: movieId }
    );

    if (summaryError) {
      console.error("JMI rating summary error:", summaryError);
      setError("Ratings are temporarily unavailable.");
      return;
    }

    const result = (data as RatingSummary[] | null)?.[0];

    setAverageRating(
      result?.average_rating == null
        ? null
        : Number(result.average_rating)
    );

    setTotalRatings(Number(result?.total_ratings ?? 0));
  }, [movieId]);

  useEffect(() => {
    let active = true;

    async function initialize() {
      setLoading(true);
      setError("");

      try {
        const currentVisitorId = getBrowserVisitorId();

        if (!active) return;

        setVisitorId(currentVisitorId);

        const savedRating = localStorage.getItem(
          `jmi_movie_rating_${movieId}`
        );

        const parsedRating = savedRating
          ? Number(savedRating)
          : null;

        if (
          parsedRating !== null &&
          Number.isInteger(parsedRating) &&
          parsedRating >= 1 &&
          parsedRating <= 5
        ) {
          setSelectedRating(parsedRating);
        } else {
          setSelectedRating(null);
        }

        await loadSummary();

      } catch (initializationError) {
        console.error(
          "JMI browser rating initialization error:",
          initializationError
        );

        if (active) {
          setError("Unable to initialize the rating system.");
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    void initialize();

    return () => {
      active = false;
    };
  }, [movieId, loadSummary]);

  async function submitRating() {
    if (!visitorId || !selectedRating || submitting) return;

    setSubmitting(true);
    setMessage("");
    setError("");

    try {
      const { error: saveError } = await supabaseBrowser.rpc(
        "submit_movie_visitor_rating",
        {
          p_movie_id: movieId,
          p_visitor_id: visitorId,
          p_rating: selectedRating,
        }
      );

      if (saveError) {
        console.error("JMI rating save error:", saveError);
        setError("Couldn't save your rating. Please try again.");
        return;
      }

      localStorage.setItem(
        `jmi_movie_rating_${movieId}`,
        String(selectedRating)
      );

      setMessage("Your rating has been saved.");

      await loadSummary();

    } catch (saveError) {
      console.error("JMI rating submission error:", saveError);
      setError("Couldn't save your rating. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  const displayedRating = hoveredRating ?? selectedRating;

  return (
    <div className="border-b border-zinc-800/80 py-5 sm:py-6">

      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">

        {/* AVERAGE RATING AND TOTAL VOTES */}

        <div>

          <p className="text-[8px] font-semibold uppercase tracking-[0.22em] text-violet-400">
            JMI Audience Rating
          </p>

          <div className="mt-1.5 flex items-center gap-2.5">

            <span className="text-2xl font-semibold tracking-tight text-white">
              {loading
                ? "—"
                : averageRating !== null
                  ? averageRating.toFixed(1)
                  : "—"}
            </span>

            <div>

              <div
                className="flex items-center gap-0.5 text-sm text-amber-400"
                aria-label={
                  averageRating !== null
                    ? `Average rating ${averageRating} out of 5`
                    : "No ratings yet"
                }
              >
                {STARS.map((star) => (
                  <span key={star}>
                    {averageRating !== null && averageRating >= star
                      ? "★"
                      : averageRating !== null &&
                          averageRating >= star - 0.5
                        ? "◐"
                        : "☆"}
                  </span>
                ))}
              </div>

              <p className="text-[10px] text-zinc-500">
                {loading
                  ? "Loading votes..."
                  : `${totalRatings.toLocaleString("en-IN")} ${
                      totalRatings === 1 ? "vote" : "votes"
                    }`}
              </p>

            </div>

          </div>

        </div>

        {/* VISITOR RATING */}

        <div>

          <p className="mb-1.5 text-[8px] font-medium uppercase tracking-[0.16em] text-pink-400">
            Mark Your Rating
          </p>

          <div
            className="flex items-center gap-1"
            role="radiogroup"
            aria-label="Mark your movie rating"
            onMouseLeave={() => setHoveredRating(null)}
          >

            {STARS.map((star) => {

              const active =
                displayedRating !== null &&
                star <= displayedRating;

              return (
                <button
                  key={star}
                  type="button"
                  role="radio"
                  aria-checked={selectedRating === star}
                  aria-label={`${star} ${
                    star === 1 ? "star" : "stars"
                  }`}
                  disabled={loading || submitting}
                  onMouseEnter={() => setHoveredRating(star)}
                  onFocus={() => setHoveredRating(star)}
                  onBlur={() => setHoveredRating(null)}
                  onClick={() => {
                    setSelectedRating(star);
                    setMessage("");
                    setError("");
                  }}
                  className={`text-2xl leading-none transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-400 disabled:cursor-wait ${
                    active
                      ? "text-amber-400"
                      : "text-zinc-600 hover:text-amber-300"
                  }`}
                >
                  {active ? "★" : "☆"}
                </button>
              );
            })}

          </div>

          {selectedRating !== null && (
            <p className="mt-1 text-[10px] text-zinc-500">
              Your rating: {selectedRating}/5
            </p>
          )}

        </div>

      </div>

      {/* SUBMIT AND STATUS */}

      <div className="mt-3 flex flex-wrap items-center gap-3">

        <button
          type="button"
          onClick={submitRating}
          disabled={
            !selectedRating ||
            !visitorId ||
            submitting ||
            loading
          }
          className="text-xs font-semibold text-violet-300 transition hover:text-violet-200 disabled:cursor-not-allowed disabled:opacity-40"
        >
          {submitting
            ? "Saving..."
            : "Submit Rating →"}
        </button>

        {message && (
          <span
            role="status"
            className="text-xs text-emerald-400"
          >
            {message}
          </span>
        )}

        {error && (
          <span
            role="alert"
            className="text-xs text-red-400"
          >
            {error}
          </span>
        )}

      </div>

      <p className="mt-2 text-[9px] text-zinc-600">
        Your rating is saved in this browser. No account or sign-in required.
      </p>

    </div>
  );
}