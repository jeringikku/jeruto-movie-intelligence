import { NextRequest, NextResponse } from "next/server";

const WIKIPEDIA_LANGUAGES: Record<string, string> = {
  malayalam: "ml",
  tamil: "ta",
  telugu: "te",
  hindi: "hi",
  kannada: "kn",
  bengali: "bn",
  marathi: "mr",
  gujarati: "gu",
  punjabi: "pa",
  odia: "or",
  assamese: "as",
  konkani: "gom",
  tulu: "tcy",
  english: "en",
};

const USER_AGENT =
  "JerutoMovieIntelligence/1.0 (JMI movie research)";

type WikiSearchResult = {
  title: string;
  pageid: number;
  snippet: string;
};

type WikiArticle = {
  title: string;
  extract: string;
  description: string | null;
  thumbnail: string | null;
  articleUrl: string | null;
  pageId: number | null;
};

async function searchWikipedia(
  languageCode: string,
  query: string
): Promise<WikiSearchResult[]> {
  const params = new URLSearchParams({
    action: "query",
    list: "search",
    srsearch: query,
    srlimit: "5",
    format: "json",
    formatversion: "2",
  });

  const response = await fetch(
    `https://${languageCode}.wikipedia.org/w/api.php?${params}`,
    {
      headers: {
        "User-Agent": USER_AGENT,
      },
      cache: "no-store",
    }
  );

  if (!response.ok) {
    throw new Error(
      `Wikipedia search failed (${languageCode}): ${response.status}`
    );
  }

  const data = await response.json();

  return data.query?.search ?? [];
}

// First attempt: Wikipedia REST API summary.
async function getRestSummary(
  languageCode: string,
  title: string
): Promise<WikiArticle | null> {
  const encodedTitle = encodeURIComponent(
    title.replace(/ /g, "_")
  );

  const response = await fetch(
    `https://${languageCode}.wikipedia.org/api/rest_v1/page/summary/${encodedTitle}`,
    {
      headers: {
        "User-Agent": USER_AGENT,
        Accept: "application/json",
      },
      cache: "no-store",
    }
  );

  if (!response.ok) {
    return null;
  }

  const data = await response.json();

  if (!data.title || data.type === "disambiguation") {
    return null;
  }

  return {
    title: data.title,
    extract: data.extract ?? "",
    description: data.description ?? null,
    thumbnail:
      data.thumbnail?.source ??
      data.originalimage?.source ??
      null,
    articleUrl:
      data.content_urls?.desktop?.page ??
      data.content_urls?.mobile?.page ??
      null,
    pageId: data.pageid ?? null,
  };
}

// Second attempt: MediaWiki API extracts.
async function getApiSummary(
  languageCode: string,
  title: string
): Promise<WikiArticle | null> {
  const params = new URLSearchParams({
    action: "query",
    prop: "extracts|pageimages|info",
    titles: title,
    exintro: "1",
    explaintext: "1",
    piprop: "thumbnail",
    pithumbsize: "600",
    inprop: "url",
    redirects: "1",
    format: "json",
    formatversion: "2",
  });

  const response = await fetch(
    `https://${languageCode}.wikipedia.org/w/api.php?${params}`,
    {
      headers: {
        "User-Agent": USER_AGENT,
      },
      cache: "no-store",
    }
  );

  if (!response.ok) {
    return null;
  }

  const data = await response.json();
  const page = data.query?.pages?.[0];

  if (!page || page.missing !== undefined) {
    return null;
  }

  return {
    title: page.title,
    extract: page.extract ?? "",
    description: null,
    thumbnail: page.thumbnail?.source ?? null,
    articleUrl: page.fullurl ?? null,
    pageId: page.pageid ?? null,
  };
}

async function getWikipediaSummary(
  languageCode: string,
  title: string
): Promise<WikiArticle | null> {
  // Try the REST summary endpoint first.
  const restSummary = await getRestSummary(
    languageCode,
    title
  ).catch((error) => {
    console.error("Wikipedia REST summary error:", error);
    return null;
  });

  if (restSummary?.extract?.trim()) {
    return restSummary;
  }

  // If REST has no extract, try the MediaWiki API.
  const apiSummary = await getApiSummary(
    languageCode,
    title
  ).catch((error) => {
    console.error("Wikipedia API summary error:", error);
    return null;
  });

  if (apiSummary) {
    return {
      ...apiSummary,
      description:
        restSummary?.description ?? null,
      thumbnail:
        apiSummary.thumbnail ??
        restSummary?.thumbnail ??
        null,
      articleUrl:
        apiSummary.articleUrl ??
        restSummary?.articleUrl ??
        null,
    };
  }

  // Preserve REST metadata if it returned an article
  // but neither endpoint provided an introductory extract.
  return restSummary;
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();

    const movieName = String(
      body.movieName ?? ""
    ).trim();

    const releaseYear = String(
      body.releaseYear ?? ""
    ).trim();

    const languageName = String(
      body.languageName ?? ""
    ).trim();

    if (!movieName || !releaseYear || !languageName) {
      return NextResponse.json(
        {
          error:
            "Movie name, language and release year are required.",
        },
        { status: 400 }
      );
    }

    const normalizedLanguage = languageName
      .toLowerCase()
      .split("(")[0]
      .trim();

    const languageCode =
      WIKIPEDIA_LANGUAGES[normalizedLanguage] ?? "en";

    const searchQuery =
      `${movieName} ${releaseYear} film`;

    // Search the selected language first.
    let results: WikiSearchResult[] = [];
    let sourceLanguage = languageCode;

    try {
      results = await searchWikipedia(
        languageCode,
        searchQuery
      );
    } catch (error) {
      console.error(
        "Selected-language Wikipedia search failed:",
        error
      );
    }

    // Fall back to English Wikipedia if necessary.
    if (results.length === 0 && languageCode !== "en") {
      sourceLanguage = "en";

      results = await searchWikipedia(
        "en",
        searchQuery
      );
    }

    if (results.length === 0) {
      return NextResponse.json({
        found: false,
        source: "Wikipedia",
        sourceLanguage,
        message:
          "No matching Wikipedia articles were found.",
        results: [],
      });
    }

    // Retrieve each candidate independently.
    const candidates = await Promise.all(
      results.map(async (result) => {
        try {
          const summary = await getWikipediaSummary(
            sourceLanguage,
            result.title
          );

          if (!summary) {
            return null;
          }

          return {
            ...summary,
            searchSnippet: result.snippet,
            sourceLanguage,
            source: "Wikipedia",
          };
        } catch (error) {
          console.error(
            `Failed to retrieve Wikipedia article: ${result.title}`,
            error
          );

          return null;
        }
      })
    );

    const validCandidates = candidates.filter(
      (candidate): candidate is NonNullable<typeof candidate> =>
        candidate !== null
    );

    return NextResponse.json({
      found: validCandidates.length > 0,
      source: "Wikipedia",
      sourceLanguage,
      message:
        validCandidates.length > 0
          ? "Wikipedia search completed."
          : "Articles were found, but their details could not be retrieved.",
      results: validCandidates,
    });

  } catch (error) {
    console.error("Wikipedia retrieval error:", error);

    return NextResponse.json(
      {
        error:
          "Unable to retrieve information from Wikipedia.",
      },
      { status: 500 }
    );
  }
}
