"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { supabase } from "@/lib/supabase";

type TickerItem = {
  id: string;
  type: "movie" | "booking" | "verdict";
  title: string;
  value: string;
  href?: string;
};

type TickerCache = {
  movies?: TickerItem[];
  verdicts?: TickerItem[];
  bookings?: TickerItem[];
};

const CACHE_CHECK_INTERVAL = 30 * 60 * 1000;

/* ============================================================
   ADVANCE BOOKING UPDATES
   Reads the existing prepared JMI ticker cache.
============================================================ */

function AdvanceBookingUpdates() {
  const [updates, setUpdates] = useState<TickerItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let isMounted = true;
    let isFetching = false;

    async function loadBookingUpdates() {
      if (isFetching) return;

      isFetching = true;

      try {
        const { data, error } = await supabase
          .from("jmi_live_ticker_cache")
          .select("ticker_data")
          .eq("id", 1)
          .maybeSingle();

        if (error) {
          console.error("JMI booking ticker cache error:", error);
          return;
        }

        if (!isMounted) return;

        if (!data?.ticker_data) {
          setUpdates([]);
          return;
        }

        const tickerData = data.ticker_data as TickerCache;

        const bookingUpdates = Array.isArray(tickerData.bookings)
          ? tickerData.bookings.filter(
              (item) => item.type === "booking"
            )
          : [];

        setUpdates(bookingUpdates);

      } catch (error) {
        console.error("JMI booking ticker loading error:", error);
      } finally {
        isFetching = false;

        if (isMounted) {
          setLoading(false);
        }
      }
    }

    loadBookingUpdates();

    const interval = window.setInterval(
      loadBookingUpdates,
      CACHE_CHECK_INTERVAL
    );

    return () => {
      isMounted = false;
      window.clearInterval(interval);
    };
  }, []);

  return (
    <div className="mt-5 overflow-hidden rounded-md border border-[#D5DFD0] bg-[#EDF3E8]">

      {/* TICKER HEADER */}

      <div className="flex items-center gap-2 border-b border-[#D5DFD0] px-3 py-2">

        <span className="relative flex h-1.5 w-1.5 shrink-0">
          <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-red-500 opacity-60" />
          <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-red-600" />
        </span>

        <span className="text-[7px] font-bold uppercase tracking-[0.18em] text-[#356344]">
          Advance Booking Updates
        </span>

        <span className="ml-auto text-[6px] font-semibold uppercase tracking-wider text-[#82917F]">
          JMI Live
        </span>

      </div>

      {/* TICKER CONTENT */}

      <div className="relative flex h-9 items-center overflow-hidden">

        {loading ? (

          <div className="flex items-center gap-2 px-3">
            <span className="h-1.5 w-24 animate-pulse rounded-full bg-[#C7D7C1]" />
            <span className="text-[7px] text-[#82917F]">
              Loading updates...
            </span>
          </div>

        ) : updates.length === 0 ? (

          <p className="px-3 text-[7px] text-[#82917F]">
            No advance booking updates available at the moment.
          </p>

        ) : (

          <div className="jmi-booking-preview-track flex min-w-max items-center">

            {[...updates, ...updates].map((update, index) => {

              const content = (
                <span className="flex items-center gap-2 whitespace-nowrap px-3 text-[8px]">

                  <span className="text-[#A2B19B]">/</span>

                  <span className="font-semibold text-[#344C38]">
                    {update.title}
                  </span>

                  <span className="text-[#60745F]">
                    {update.value}
                  </span>

                </span>
              );

              return (
                <div
                  key={`${update.id}-${index}`}
                  className="flex items-center"
                >
                  {update.href ? (
                    <Link
                      href={update.href}
                      className="transition-opacity hover:opacity-70"
                    >
                      {content}
                    </Link>
                  ) : (
                    content
                  )}
                </div>
              );
            })}

          </div>

        )}

      </div>

      <style jsx>{`
        .jmi-booking-preview-track {
          animation: jmiBookingPreviewScroll 45s linear infinite;
        }

        .jmi-booking-preview-track:hover {
          animation-play-state: paused;
        }

        @keyframes jmiBookingPreviewScroll {
          from {
            transform: translateX(0);
          }

          to {
            transform: translateX(-50%);
          }
        }

        @media (prefers-reduced-motion: reduce) {
          .jmi-booking-preview-track {
            animation: none;
          }
        }
      `}</style>

    </div>
  );
}

/* ============================================================
   JMI LIVE TRACKING BANNER
============================================================ */

export default function AdvanceBookingBanner() {
  return (
    <section className="mx-auto mt-14 max-w-6xl px-4 sm:mt-16 sm:px-6">

      {/* SECTION LABEL */}

      <div className="mb-5 flex items-center gap-3">

        <span className="h-px w-8 bg-emerald-500/60" />

        <p className="text-[9px] font-medium uppercase tracking-[0.28em] text-emerald-400">
          📡 JMI Live Tracking Intelligence
        </p>

        <span className="h-px flex-1 bg-zinc-900" />

      </div>

      {/* DESCRIPTION */}

      <div className="mx-auto max-w-6xl px-2 pb-4 sm:px-3">

        <p className="max-w-2xl text-[11px] leading-5 text-zinc-500">
          Follow the theatrical journey of Indian movies through JMI's
          dedicated live tracking platform. Explore advance booking
          performance, ongoing theatrical trends and available
          territory-wise tracking information. Discover how movies
          perform across different markets through regularly updated
          box-office intelligence.
        </p>

      </div>

      {/* MAIN TRACKING BANNER */}

      <div className="group relative overflow-hidden rounded-xl border border-[#A9BDA9] bg-[#EAF0E5] shadow-2xl">

        {/* SUBTLE BACKGROUND TEXTURE */}

        <div
          className="pointer-events-none absolute inset-0 opacity-[0.10]"
          style={{
            backgroundImage:
              "repeating-linear-gradient(0deg, transparent, transparent 5px, #536B50 6px)",
          }}
        />

        <div className="pointer-events-none absolute -right-16 -top-20 h-72 w-72 rounded-full bg-emerald-300/20 blur-3xl" />

        <div className="relative px-5 py-8 sm:px-10 sm:py-11 lg:px-14">

          {/* MASTHEAD */}

          <div className="flex items-center justify-between border-b-2 border-[#263D2C] pb-3">

            <p className="text-[8px] font-bold uppercase tracking-[0.25em] text-[#405C46] sm:text-[10px]">
              Jeruto Movie Intelligence
            </p>

            <div className="flex items-center gap-2">

              <span className="relative flex h-2 w-2">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-red-500 opacity-60" />
                <span className="relative inline-flex h-2 w-2 rounded-full bg-red-600" />
              </span>

              <p className="text-[7px] font-bold uppercase tracking-[0.16em] text-[#405C46] sm:text-[9px]">
                Live Tracking Portal
              </p>

            </div>

          </div>

          {/* MAIN EDITORIAL CONTENT */}

          <div className="grid items-center gap-8 py-7 sm:py-9 md:grid-cols-[1.25fr_0.75fr]">

            {/* LEFT CONTENT */}

            <div>

              <p className="text-[8px] font-bold uppercase tracking-[0.28em] text-[#47734C] sm:text-[10px]">
                Real-time Theatrical Intelligence
              </p>

              <h2 className="mt-3 font-serif text-[30px] font-black leading-[0.95] tracking-[-0.045em] text-[#1D3023] sm:text-6xl lg:text-7xl">
                Live
                <br />
                Tracking
              </h2>

              <div className="mt-5 flex h-1 w-40 overflow-hidden">
                <span className="w-1/2 bg-[#24613C]" />
                <span className="w-1/2 bg-[#A8B879]" />
              </div>

              <p className="mt-5 max-w-lg text-[10px] font-medium leading-5 text-[#526454] sm:text-sm">
                Advance Booking
                <span className="px-2">·</span>
                Theatrical Tracking
                <span className="px-2">·</span>
                Territory Performance
              </p>

            </div>

            {/* RIGHT: TRACKING OVERVIEW */}

            <div className="mx-auto w-full max-w-[310px]">

              <div className="rounded-lg border border-[#9BB39B] bg-[#F8FAF4]/90 p-4 shadow-lg">

                {/* GRAPHIC HEADER */}

                <div className="flex items-center justify-between border-b border-[#D5DFD0] pb-3">

                  <p className="text-[8px] font-bold uppercase tracking-[0.18em] text-[#405C46]">
                    Tracking Overview
                  </p>

                  <span className="rounded-full border border-[#A5C5A5] bg-[#E0F0DF] px-2 py-1 text-[7px] font-bold uppercase tracking-wider text-[#28613B]">
                    LIVE
                  </span>

                </div>

                {/* TRACKING CATEGORIES */}

                <div className="mt-4 space-y-3">

                  {[
                    {
                      name: "Advance Booking",
                      detail: "Pre-release tracking",
                      width: "76%",
                    },
                    {
                      name: "Daily Performance",
                      detail: "Theatrical updates",
                      width: "58%",
                    },
                    {
                      name: "Territory Tracking",
                      detail: "Market-wise intelligence",
                      width: "88%",
                    },
                  ].map((item) => (

                    <div key={item.name}>

                      <div className="flex items-center justify-between gap-2">

                        <p className="text-[8px] font-semibold text-[#344C38]">
                          {item.name}
                        </p>

                        <span className="text-[7px] text-[#82917F]">
                          {item.detail}
                        </span>

                      </div>

                      <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-[#DCE5D7]">

                        <div
                          className="h-full rounded-full bg-gradient-to-r from-[#477B4D] to-[#91AE71]"
                          style={{ width: item.width }}
                        />

                      </div>

                    </div>

                  ))}

                </div>

                {/* ADVANCE BOOKING LIVE TICKER */}

                <AdvanceBookingUpdates />

                <p className="mt-2 text-center text-[6px] uppercase tracking-[0.16em] text-[#879582]">
                  Advance Booking Intelligence · JMI
                </p>

              </div>

            </div>

          </div>

          {/* BOTTOM EDGE */}

          <div className="border-t-2 border-[#263D2C] pt-2">

            <div className="flex items-center justify-between">

              <p className="text-[7px] font-bold uppercase tracking-[0.18em] text-[#64745D] sm:text-[8px]">
                Jeruto Movie Intelligence
              </p>

              <p className="text-[7px] font-bold uppercase tracking-[0.18em] text-[#64745D] sm:text-[8px]">
                Live Cinema Intelligence
              </p>

            </div>

          </div>

        </div>

      </div>

      {/* CTA */}

      <div className="relative z-10 -mt-3 flex justify-center">

        <Link
          href="/preview/advance-booking"
          className="
            group
            relative
            inline-flex
            h-11
            items-center
            justify-center
            gap-3
            overflow-hidden
            rounded-lg
            border
            border-[#A9D1A8]
            bg-gradient-to-r
            from-[#27613D]
            to-[#19442D]
            px-7
            text-[9px]
            font-bold
            uppercase
            tracking-[0.15em]
            text-white
            shadow-xl
            shadow-black/30
            transition-all
            duration-300
            hover:from-[#347A4D]
            hover:to-[#245B39]
            hover:shadow-2xl
            sm:h-14
            sm:min-w-[280px]
            sm:px-9
            sm:text-[11px]
          "
        >

          <span className="relative flex h-2 w-2">

            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-red-500 opacity-80" />

            <span className="relative inline-flex h-2 w-2 rounded-full bg-red-500" />

          </span>

          Explore All Live Tracking Movies

          <span className="text-base transition-transform duration-300 group-hover:translate-x-1">
            →
          </span>

        </Link>

      </div>

      {/* SUPPORTING LINE */}

      <div className="mt-5 flex items-center justify-center gap-3">

        <span className="h-px w-8 bg-zinc-800" />

        <p className="text-center text-[7px] uppercase tracking-[0.15em] text-zinc-500 sm:text-[9px] sm:tracking-[0.2em]">
          Advance Sales · Daily Performance · Territory-wise Tracking
        </p>

        <span className="h-px w-8 bg-zinc-800" />

      </div>

    </section>
  );
}