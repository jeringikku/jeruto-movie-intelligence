"use client";

import { useState } from "react";
import { pdf } from "@react-pdf/renderer";

import JmiPerformanceReportPDF, {
  type ReportData,
} from "@/app/components/performance-report/JmiPerformanceReportPDF";

type PerformanceReportClientProps = {
  movieId: number;
  movieTitle: string;
  releaseYear: number | null;
  posterUrl: string | null;
};

type ReportResponse = {
  success?: boolean;
  report?: ReportData;
  error?: string;
};

export default function PerformanceReportClient({
  movieId,
  movieTitle,
  releaseYear,
  posterUrl,
}: PerformanceReportClientProps) {
  const [loading, setLoading] = useState(false);
  const [pdfGenerating, setPdfGenerating] = useState(false);
  const [report, setReport] = useState<ReportResponse | null>(null);
  const [error, setError] = useState("");

  async function fetchReport(): Promise<ReportData | null> {
    try {
      setLoading(true);
      setError("");

      const response = await fetch(
        `/api/movies/${movieId}/performance-report`,
        {
          method: "GET",
          cache: "no-store",
        }
      );

      const data: ReportResponse = await response.json();

      if (!response.ok) {
        setError(
          data?.error ||
            "Unable to generate the JMI Performance Report."
        );
        return null;
      }

      if (!data.report) {
        setError("JMI report data was not returned.");
        return null;
      }

      setReport(data);

      return data.report;

    } catch (err) {
      console.error(
        "JMI Performance Report client error:",
        err
      );

      setError(
        "Something went wrong while generating the report. Please try again."
      );

      return null;

    } finally {
      setLoading(false);
    }
  }

  async function generatePDF(reportData: ReportData) {
    if (pdfGenerating) return;

    try {
      setPdfGenerating(true);
      setError("");

      const blob = await pdf(
        <JmiPerformanceReportPDF report={reportData} />
      ).toBlob();

      const url = URL.createObjectURL(blob);

      const link = document.createElement("a");

      link.href = url;

      link.download = `${movieTitle
        .replace(/[^a-z0-9]+/gi, "-")
        .replace(/^-+|-+$/g, "")
        .toLowerCase()}-jmi-performance-report.pdf`;

      document.body.appendChild(link);
      link.click();
      link.remove();

      window.setTimeout(() => {
        URL.revokeObjectURL(url);
      }, 1000);

    } catch (err) {
      console.error(
        "JMI Performance Report PDF generation failed:",
        err
      );

      setError(
        "Unable to generate the JMI Performance Report PDF. Please try again."
      );

    } finally {
      setPdfGenerating(false);
    }
  }

  async function handleGenerate() {
    if (loading || pdfGenerating) return;

    const reportData = await fetchReport();

    if (!reportData) return;

    await generatePDF(reportData);
  }

  async function handleDownloadPDF() {
    if (!report?.report || pdfGenerating) return;

    await generatePDF(report.report);
  }

  return (
    <>
      <div className="w-full max-w-sm">

        <div className="overflow-hidden rounded-2xl border border-violet-400/15 bg-zinc-950">

          <div className="h-px w-full bg-violet-400/30" />

          <div className="px-6 py-8 text-center">

            {/* POSTER */}

            <div className="mx-auto h-[240px] w-[160px] overflow-hidden rounded-xl border border-zinc-800 bg-black">

              {posterUrl ? (
                <img
                  src={posterUrl}
                  alt={`${movieTitle} poster`}
                  className="h-full w-full object-cover"
                />
              ) : (
                <div className="flex h-full w-full items-center justify-center">
                  <span className="text-3xl text-zinc-800">
                    ◈
                  </span>
                </div>
              )}

            </div>

            {/* MOVIE INFORMATION */}

            <p className="mt-6 text-[8px] font-semibold uppercase tracking-[0.25em] text-violet-400">
              JMI Movie Intelligence
            </p>

            <h2 className="mt-2 text-lg font-medium tracking-[-0.025em] text-zinc-100">
              {movieTitle}
            </h2>

            {releaseYear && (
              <p className="mt-1 text-[9px] text-zinc-600">
                {releaseYear}
              </p>
            )}

            <p className="mx-auto mt-4 max-w-xs text-[9px] leading-5 text-zinc-500">
              Generate a structured JMI performance analysis
              based on this movie's theatrical, box-office,
              business and market intelligence.
            </p>

            {/* GENERATE REPORT */}

            <button
              type="button"
              onClick={handleGenerate}
              disabled={loading || pdfGenerating}
              className="mt-7 inline-flex w-full items-center justify-center rounded-lg border border-violet-400/30 bg-violet-500/[0.08] px-5 py-3 text-[9px] font-semibold uppercase tracking-[0.16em] text-violet-300 transition hover:border-violet-400/50 hover:bg-violet-500/[0.14] disabled:cursor-not-allowed disabled:opacity-50"
            >
              {loading || pdfGenerating ? (
                <>
                  <span className="mr-2 inline-block h-3 w-3 animate-spin rounded-full border border-violet-300/30 border-t-violet-300" />

                  {loading
                    ? "Preparing Report..."
                    : "Creating PDF..."}
                </>
              ) : (
                <>📄 Generate JMI Performance Report</>
              )}
            </button>

            <p className="mt-4 text-[7px] uppercase tracking-[0.18em] text-emerald-500">
              Free Public Access · No Registration Required
            </p>

            {error && (
              <div className="mt-5 rounded-xl border border-red-400/10 bg-red-500/[0.04] px-4 py-3">
                <p
                  role="alert"
                  className="text-[8px] leading-4 text-red-300"
                >
                  {error}
                </p>
              </div>
            )}

          </div>

        </div>

      </div>

      {/* REPORT PREVIEW */}

      {report && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-black/90 px-4 py-8 backdrop-blur-sm">

          <div className="mx-auto w-full max-w-2xl">

            <div className="overflow-hidden rounded-2xl border border-violet-400/20 bg-zinc-950">

              <div className="h-px w-full bg-violet-400/40" />

              <div className="px-5 py-6 sm:px-7">

                <div className="flex items-start justify-between gap-4">

                  <div>

                    <p className="text-[8px] font-semibold uppercase tracking-[0.24em] text-violet-400">
                      JMI Movie Intelligence
                    </p>

                    <h3 className="mt-2 text-lg font-medium text-zinc-100">
                      {movieTitle}
                    </h3>

                    <p className="mt-1 text-[8px] uppercase tracking-[0.16em] text-zinc-600">
                      Performance Report Data
                    </p>

                  </div>

                  <button
                    type="button"
                    onClick={() => setReport(null)}
                    aria-label="Close report preview"
                    className="text-[9px] text-zinc-600 transition hover:text-zinc-300"
                  >
                    ✕
                  </button>

                </div>

                <div className="mt-6 rounded-xl border border-zinc-800 bg-black/60 p-4">

                  <pre className="max-h-[55vh] overflow-auto whitespace-pre-wrap break-words text-left text-[8px] leading-5 text-zinc-400">
                    {JSON.stringify(report.report, null, 2)}
                  </pre>

                </div>

                <div className="mt-5 flex flex-col gap-2 sm:flex-row">

                  <button
                    type="button"
                    onClick={handleDownloadPDF}
                    disabled={pdfGenerating || !report.report}
                    className="flex-1 rounded-lg border border-violet-400/30 bg-violet-500/[0.08] px-4 py-3 text-[8px] font-semibold uppercase tracking-[0.14em] text-violet-300 transition hover:border-violet-400/50 hover:bg-violet-500/[0.14] disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {pdfGenerating
                      ? "Creating PDF..."
                      : "↓ Download JMI PDF"}
                  </button>

                  <button
                    type="button"
                    onClick={() => setReport(null)}
                    className="rounded-lg border border-zinc-800 px-4 py-3 text-[8px] font-semibold uppercase tracking-[0.14em] text-zinc-500 transition hover:border-zinc-700 hover:text-zinc-300"
                  >
                    Close
                  </button>

                </div>

              </div>

            </div>

          </div>

        </div>
      )}
    </>
  );
}