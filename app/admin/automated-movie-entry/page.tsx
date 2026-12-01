"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";

type Language = {
  id: number;
  name: string;
  native_name: string | null;
};

type DuplicateMovie = {
  id: number;
  title: string;
  original_title: string | null;
  release_year: number | null;
  slug: string;
};

type WikipediaResult = {
  found: boolean;
  source?: string;
  language?: string;
  title?: string;
  extract?: string;
  pageUrl?: string;
  thumbnail?: string | null;
  message?: string;
  error?: string;
  searchCandidates?: {
    title: string;
    snippet: string;
  }[];
};

export default function AutomatedMovieEntryPage() {
  const [movieName, setMovieName] = useState("");
  const [languageId, setLanguageId] = useState("");
  const [releaseYear, setReleaseYear] = useState("");

  const [languages, setLanguages] = useState<Language[]>([]);
  const [loadingLanguages, setLoadingLanguages] = useState(true);

  const [checkingDuplicates, setCheckingDuplicates] = useState(false);
  const [searchingWikipedia, setSearchingWikipedia] = useState(false);

  const [duplicateMatches, setDuplicateMatches] = useState<
    DuplicateMovie[]
  >([]);

  const [duplicateCheckComplete, setDuplicateCheckComplete] =
    useState(false);

  const [wikipediaResult, setWikipediaResult] =
    useState<WikipediaResult | null>(null);

  // Load JMI languages.
  useEffect(() => {
    async function loadLanguages() {
      const { data, error } = await supabase
        .from("languages")
        .select("id, name, native_name")
        .order("name");

      if (error) {
        console.error("Language loading error:", error);
        alert(error.message);
      } else {
        setLanguages(data ?? []);
      }

      setLoadingLanguages(false);
    }

    loadLanguages();
  }, []);

  // Clear previous results when identification details change.
  function clearResults() {
    setDuplicateMatches([]);
    setDuplicateCheckComplete(false);
    setWikipediaResult(null);
  }

  // Search Wikipedia and map its API response to the frontend format.
  async function searchWikipedia(languageName: string) {
    setSearchingWikipedia(true);
    setWikipediaResult(null);

    try {
      const response = await fetch(
        "/api/admin/automated-movie-entry/wikipedia",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            movieName: movieName.trim(),
            releaseYear: Number(releaseYear),
            languageName,
          }),
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.error || "Wikipedia search failed."
        );
      }

      console.log("Wikipedia API response:", data);

      const firstResult = data.results?.[0];

      if (!data.found || !firstResult) {
        setWikipediaResult({
          found: false,
          source: data.source,
          message:
            data.message || "No matching Wikipedia article was found.",
        });

        return;
      }

      setWikipediaResult({
        found: true,
        source: data.source,
        language:
          firstResult.sourceLanguage || data.sourceLanguage,
        title: firstResult.title || "",
        extract: firstResult.extract || "",
        pageUrl: firstResult.articleUrl || "",
        thumbnail: firstResult.thumbnail || null,
        message: data.message,

        searchCandidates: (data.results ?? []).map(
          (item: {
            title: string;
            searchSnippet?: string;
          }) => ({
            title: item.title,
            snippet: item.searchSnippet || "",
          })
        ),
      });

    } catch (error) {
      console.error("Wikipedia search error:", error);

      setWikipediaResult({
        found: false,
        message:
          error instanceof Error
            ? error.message
            : "Unable to search Wikipedia.",
      });

    } finally {
      setSearchingWikipedia(false);
    }
  }

  // Main movie identification process.
  async function handleFindMovie() {
    if (!movieName.trim()) {
      alert("Please enter the movie name.");
      return;
    }

    if (!languageId) {
      alert("Please select the movie language.");
      return;
    }

    if (!releaseYear.trim()) {
      alert("Please enter the release year.");
      return;
    }

    const year = Number(releaseYear);

    if (
      !Number.isInteger(year) ||
      year < 1888 ||
      year > 2100
    ) {
      alert("Please enter a valid release year.");
      return;
    }

    setCheckingDuplicates(true);
    clearResults();

    try {
      const searchName = movieName.trim();

      // Search existing JMI movies by title and original title.
      const [titleResult, originalTitleResult] =
        await Promise.all([
          supabase
            .from("movies")
            .select(
              "id, title, original_title, release_year, slug"
            )
            .eq("release_year", year)
            .ilike("title", searchName),

          supabase
            .from("movies")
            .select(
              "id, title, original_title, release_year, slug"
            )
            .eq("release_year", year)
            .ilike("original_title", searchName),
        ]);

      if (titleResult.error) {
        throw titleResult.error;
      }

      if (originalTitleResult.error) {
        throw originalTitleResult.error;
      }

      // Combine results and remove duplicate movie IDs.
      const movieMap = new Map<number, DuplicateMovie>();

      [
        ...(titleResult.data ?? []),
        ...(originalTitleResult.data ?? []),
      ].forEach((movie) => {
        movieMap.set(movie.id, movie as DuplicateMovie);
      });

      const possibleMovies = Array.from(movieMap.values());

      // Check primary language for possible duplicates.
      if (possibleMovies.length > 0) {
        const movieIds = possibleMovies.map(
          (movie) => movie.id
        );

        const {
          data: languageRelations,
          error: languageError,
        } = await supabase
          .from("movie_languages")
          .select("movie_id, language_id")
          .in("movie_id", movieIds)
          .eq("language_id", Number(languageId))
          .eq("is_primary", true);

        if (languageError) {
          throw languageError;
        }

        const matchingIds = new Set(
          (languageRelations ?? []).map(
            (relation) => relation.movie_id
          )
        );

        const matches = possibleMovies.filter((movie) =>
          matchingIds.has(movie.id)
        );

        setDuplicateMatches(matches);
        setDuplicateCheckComplete(true);

        // Stop if a possible duplicate exists.
        if (matches.length > 0) {
          return;
        }
      }

      setDuplicateCheckComplete(true);

      const selectedLanguage = languages.find(
        (language) => language.id === Number(languageId)
      );

      if (!selectedLanguage) {
        throw new Error("Selected language was not found.");
      }

      // Search Wikipedia only after duplicate detection.
      await searchWikipedia(selectedLanguage.name);

    } catch (error) {
      console.error("Movie identification error:", error);

      alert(
        "Unable to complete the movie search. Please try again."
      );

    } finally {
      setCheckingDuplicates(false);
    }
  }

  const selectedLanguage = languages.find(
    (language) => language.id === Number(languageId)
  );

  return (
    <div className="space-y-6 p-4 md:p-6">

      {/* Page Header */}
      <div>
        <h1 className="text-2xl font-bold text-white">
          Automated Movie Entry
        </h1>

        <p className="mt-2 text-sm text-zinc-400">
          Retrieve movie information automatically and review it
          before importing into JMI.
        </p>
      </div>

      {/* Movie Identification */}
      <div className="rounded-xl border border-zinc-700 bg-zinc-900 p-6">

        <h2 className="text-lg font-semibold text-white">
          Movie Identification
        </h2>

        <p className="mt-1 text-sm text-zinc-500">
          Enter these three details to identify the movie.
        </p>

        <div className="mt-6 grid grid-cols-1 gap-6 md:grid-cols-2">

          {/* Movie Name */}
          <div className="md:col-span-2">
            <label className="mb-2 block text-sm font-medium text-zinc-300">
              Movie Name *
            </label>

            <input
              type="text"
              value={movieName}
              onChange={(e) => {
                setMovieName(e.target.value);
                clearResults();
              }}
              placeholder="Enter movie name"
              className="w-full rounded-lg border border-zinc-700 bg-black px-4 py-3 text-white outline-none focus:border-yellow-500"
            />
          </div>

          {/* Language */}
          <div>
            <label className="mb-2 block text-sm font-medium text-zinc-300">
              Language *
            </label>

            <select
              value={languageId}
              onChange={(e) => {
                setLanguageId(e.target.value);
                clearResults();
              }}
              disabled={loadingLanguages}
              className="w-full rounded-lg border border-zinc-700 bg-black px-4 py-3 text-white outline-none focus:border-yellow-500"
            >
              <option value="">
                {loadingLanguages
                  ? "Loading languages..."
                  : "Select language"}
              </option>

              {languages.map((language) => (
                <option key={language.id} value={language.id}>
                  {language.name}
                  {language.native_name &&
                  language.native_name !== language.name
                    ? ` (${language.native_name})`
                    : ""}
                </option>
              ))}
            </select>
          </div>

          {/* Release Year */}
          <div>
            <label className="mb-2 block text-sm font-medium text-zinc-300">
              Release Year *
            </label>

            <input
              type="number"
              min="1888"
              max="2100"
              value={releaseYear}
              onChange={(e) => {
                setReleaseYear(e.target.value);
                clearResults();
              }}
              placeholder="e.g. 2026"
              className="w-full rounded-lg border border-zinc-700 bg-black px-4 py-3 text-white outline-none focus:border-yellow-500"
            />
          </div>

        </div>

        {/* Find Button */}
        <div className="mt-8 flex justify-end">

          <button
            onClick={handleFindMovie}
            disabled={
              checkingDuplicates ||
              searchingWikipedia ||
              loadingLanguages
            }
            className="rounded-lg bg-yellow-500 px-6 py-3 font-semibold text-black transition hover:bg-yellow-400 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {checkingDuplicates
              ? "Checking JMI Database..."
              : searchingWikipedia
              ? "Searching Wikipedia..."
              : "Find Movie Information"}
          </button>

        </div>

      </div>

      {/* Duplicate Detection Results */}
      {duplicateCheckComplete && (
        <div className="rounded-xl border border-zinc-700 bg-zinc-900 p-6">

          {duplicateMatches.length > 0 ? (
            <>
              <h2 className="text-lg font-semibold text-yellow-400">
                Possible Existing Movie Found
              </h2>

              <p className="mt-2 text-sm text-zinc-400">
                We found movies with matching titles, release years
                and primary languages. Please review them before proceeding.
              </p>

              <div className="mt-5 space-y-3">

                {duplicateMatches.map((movie) => (
                  <div
                    key={movie.id}
                    className="rounded-lg border border-yellow-500/40 bg-black p-4"
                  >
                    <p className="font-semibold text-white">
                      {movie.title}
                    </p>

                    {movie.original_title && (
                      <p className="mt-1 text-sm text-zinc-400">
                        Original title: {movie.original_title}
                      </p>
                    )}

                    <p className="mt-1 text-sm text-zinc-500">
                      Release year: {movie.release_year}
                    </p>

                    <p className="mt-1 text-xs text-zinc-600">
                      JMI Movie ID: {movie.id}
                    </p>
                  </div>
                ))}

              </div>
            </>
          ) : (
            <>
              <h2 className="text-lg font-semibold text-green-400">
                No Matching Movie Found
              </h2>

              <p className="mt-2 text-sm text-zinc-400">
                No exact title, release year and primary-language
                match was found in the existing JMI database.
              </p>
            </>
          )}

        </div>
      )}

      {/* Wikipedia Results */}
      {wikipediaResult && (
        <div className="rounded-xl border border-zinc-700 bg-zinc-900 p-6">

          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-lg font-semibold text-white">
              Wikipedia Search Results
            </h2>

            <span className="rounded-full border border-blue-500/40 bg-blue-500/10 px-3 py-1 text-xs font-semibold text-blue-300">
              Source: {wikipediaResult.source || "Wikipedia"}
            </span>
          </div>

          {wikipediaResult.found ? (
            <div className="mt-5">

              <div className="flex flex-col gap-5 md:flex-row">

                {wikipediaResult.thumbnail && (
                  <div className="shrink-0">
                    <img
                      src={wikipediaResult.thumbnail}
                      alt={wikipediaResult.title || "Movie image"}
                      className="max-h-64 w-full rounded-lg border border-zinc-700 object-contain md:w-48"
                    />
                  </div>
                )}

                <div className="min-w-0 flex-1">

                  <h3 className="text-xl font-bold text-yellow-400">
                    {wikipediaResult.title}
                  </h3>

                  <p className="mt-2 text-xs text-zinc-500">
                    Wikipedia language edition:{" "}
                    {wikipediaResult.language || "Unknown"}
                  </p>

                  <p className="mt-4 whitespace-pre-line text-sm leading-7 text-zinc-300">
                    {wikipediaResult.extract ||
                      "No introductory description was available."}
                  </p>

                  {wikipediaResult.pageUrl && (
                    <a
                      href={wikipediaResult.pageUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="mt-5 inline-block text-sm font-semibold text-blue-400 hover:text-blue-300"
                    >
                      Open Wikipedia Article ↗️
                    </a>
                  )}

                </div>

              </div>

              {wikipediaResult.searchCandidates &&
                wikipediaResult.searchCandidates.length > 1 && (
                  <div className="mt-6 border-t border-zinc-800 pt-5">

                    <h3 className="text-sm font-semibold text-zinc-300">
                      Other Wikipedia Search Matches
                    </h3>

                    <div className="mt-3 space-y-2">
                      {wikipediaResult.searchCandidates
                        .slice(1)
                        .map((candidate, index) => (
                          <div
                            key={`${candidate.title}-${index}`}
                            className="rounded-lg border border-zinc-800 bg-black p-3"
                          >
                            <p className="text-sm font-medium text-white">
                              {candidate.title}
                            </p>

                            <p className="mt-1 text-xs text-zinc-500">
  {candidate.snippet.replace(/<[^>]*>/g, "")}
</p>
                          </div>
                        ))}
                    </div>

                  </div>
                )}

              <p className="mt-6 rounded-lg border border-yellow-500/20 bg-yellow-500/5 p-3 text-xs text-yellow-300">
                This is retrieved source information, not yet verified
                or imported into JMI. Please review it before using it.
              </p>

            </div>
          ) : (
            <div className="mt-5 rounded-lg border border-zinc-800 bg-black p-5">

              <p className="font-semibold text-yellow-400">
                No Wikipedia Article Found
              </p>

              <p className="mt-2 text-sm text-zinc-400">
                {wikipediaResult.message ||
                  "No matching article was found for this movie."}
              </p>

              <p className="mt-2 text-xs text-zinc-500">
                IMDb and general web-search fallbacks can be added
                after testing this Wikipedia step.
              </p>

            </div>
          )}

        </div>
      )}

    </div>
  );
}