import { NextRequest, NextResponse } from "next/server";

const USER_AGENT =
  "JerutoMovieIntelligence/1.0 (https://jeruto.com)";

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

type WikipediaSearchItem = {
  title: string;
  pageid: number;
  snippet: string;
};

type WikipediaPage = {
  pageid: number;
  title: string;
  extract?: string;
  fullurl?: string;
  thumbnail?: {
    source: string;
  };
  pageprops?: {
    wikibase_item?: string;
  };
};

type WikidataEntity = {
  id: string;
  labels?: Record<string, { value: string }>;
  claims?: Record<string, any[]>;
};

function getClaimValue(
  claims: Record<string, any[]>,
  property: string
) {
  return claims[property]?.[0]?.mainsnak?.datavalue?.value ?? null;
}

function getClaimValues(
  claims: Record<string, any[]>,
  property: string
) {
  return (claims[property] ?? [])
    .map((claim) => claim?.mainsnak?.datavalue?.value)
    .filter(Boolean);
}

function getEntityId(value: any): string | null {
  return value?.id ?? null;
}

function getWikidataDate(value: any) {
  if (!value?.time) return null;

  const match = String(value.time).match(
    /^[+-](\d{4,})-(\d{2})-(\d{2})T/
  );

  if (!match) return null;

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);

  if (value.precision >= 11) {
    return {
      date: `${String(year).padStart(4, "0")}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`,
      year,
    };
  }

  if (value.precision === 10) {
    return {
      date: null,
      year,
    };
  }

  if (value.precision === 9) {
    return {
      date: null,
      year,
    };
  }

  return null;
}

async function wikipediaSearch(
  languageCode: string,
  query: string
): Promise<WikipediaSearchItem[]> {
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
      `Wikipedia search failed: ${response.status}`
    );
  }

  const data = await response.json();

  return data.query?.search ?? [];
}

async function getWikipediaPages(
  languageCode: string,
  pageIds: number[]
): Promise<WikipediaPage[]> {
  if (pageIds.length === 0) return [];

  const params = new URLSearchParams({
    action: "query",
    pageids: pageIds.join("|"),
    prop: "extracts|pageimages|info|pageprops",
    exintro: "1",
    explaintext: "1",
    piprop: "thumbnail",
    pithumbsize: "800",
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
    throw new Error(
      `Wikipedia article retrieval failed: ${response.status}`
    );
  }

  const data = await response.json();

  return data.query?.pages ?? [];
}

async function getWikidataEntity(
  entityId: string
): Promise<WikidataEntity | null> {
  const params = new URLSearchParams({
    action: "wbgetentities",
    ids: entityId,
    props: "claims|labels",
    languages: "en",
    format: "json",
  });

  const response = await fetch(
    `https://www.wikidata.org/w/api.php?${params}`,
    {
      headers: {
        "User-Agent": USER_AGENT,
      },
      cache: "no-store",
    }
  );

  if (!response.ok) {
    console.error("Wikidata request failed:", response.status);
    return null;
  }

  const data = await response.json();

  return data.entities?.[entityId] ?? null;
}

async function getWikidataLabels(
  entityIds: string[]
): Promise<Record<string, string>> {
  const uniqueIds = [...new Set(entityIds)].filter(Boolean);

  if (uniqueIds.length === 0) return {};

  const params = new URLSearchParams({
    action: "wbgetentities",
    ids: uniqueIds.join("|"),
    props: "labels",
    languages: "en",
    format: "json",
  });

  const response = await fetch(
    `https://www.wikidata.org/w/api.php?${params}`,
    {
      headers: {
        "User-Agent": USER_AGENT,
      },
      cache: "no-store",
    }
  );

  if (!response.ok) return {};

  const data = await response.json();
  const labels: Record<string, string> = {};

  Object.entries(data.entities ?? {}).forEach(
    ([id, entity]: [string, any]) => {
      const label = entity.labels?.en?.value;

      if (label) {
        labels[id] = label;
      }
    }
  );

  return labels;
}

function getMovieDataFromWikidata(
  entity: WikidataEntity,
  labels: Record<string, string>
) {
  const claims = entity.claims ?? {};

  // Release date - P577
  const releaseValue = getClaimValue(claims, "P577");
  const release = getWikidataDate(releaseValue);

  // Runtime - P2047
  const runtimeValue = getClaimValue(claims, "P2047");
  const runtimeAmount = runtimeValue?.amount
    ? Number(String(runtimeValue.amount).replace("+", ""))
    : null;

  // IMDb ID - P345
  const imdbValue = getClaimValue(claims, "P345");

  // Genres - P136
  const genreIds = getClaimValues(claims, "P136")
    .map(getEntityId)
    .filter((id): id is string => Boolean(id));

  // Original language - P364
  const languageIds = getClaimValues(claims, "P364")
    .map(getEntityId)
    .filter((id): id is string => Boolean(id));

  // Country of origin - P495
  const countryIds = getClaimValues(claims, "P495")
    .map(getEntityId)
    .filter((id): id is string => Boolean(id));

  // Director - P57
  const directorIds = getClaimValues(claims, "P57")
    .map(getEntityId)
    .filter((id): id is string => Boolean(id));

  return {
    releaseDate: release?.date ?? null,
    releaseYear: release?.year ?? null,
    runtimeMinutes:
      runtimeAmount && Number.isFinite(runtimeAmount)
        ? Math.round(runtimeAmount)
        : null,
    imdbId:
      typeof imdbValue === "string"
        ? imdbValue
        : null,
    genres: genreIds.map((id) => ({
      id,
      name: labels[id] ?? id,
    })),
    originalLanguages: languageIds.map((id) => ({
      id,
      name: labels[id] ?? id,
    })),
    countries: countryIds.map((id) => ({
      id,
      name: labels[id] ?? id,
    })),
    directors: directorIds.map((id) => ({
      id,
      name: labels[id] ?? id,
    })),
  };
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();

    const movieName = String(body.movieName ?? "").trim();
    const releaseYear = Number(body.releaseYear);
    const languageName = String(
      body.languageName ?? ""
    )
      .toLowerCase()
      .split("(")[0]
      .trim();

    if (!movieName) {
      return NextResponse.json(
        { error: "Movie title is required." },
        { status: 400 }
      );
    }

    const languageCode =
      WIKIPEDIA_LANGUAGES[languageName] ?? "en";

    const searchQuery = releaseYear
      ? `${movieName} ${releaseYear} film`
      : `${movieName} film`;

    // Search selected language first.
    let sourceLanguage = languageCode;
    let searchResults: WikipediaSearchItem[] = [];

    try {
      searchResults = await wikipediaSearch(
        languageCode,
        searchQuery
      );
    } catch (error) {
      console.error("Selected-language search failed:", error);
    }

    // English fallback.
    if (searchResults.length === 0 && languageCode !== "en") {
      sourceLanguage = "en";

      searchResults = await wikipediaSearch(
        "en",
        searchQuery
      );
    }

    if (searchResults.length === 0) {
      return NextResponse.json({
        found: false,
        message: "No matching Wikipedia articles were found.",
        results: [],
      });
    }

    const pages = await getWikipediaPages(
      sourceLanguage,
      searchResults.map((item) => item.pageid)
    );

    const searchMap = new Map(
      searchResults.map((item) => [item.pageid, item])
    );

    const results = await Promise.all(
      pages.map(async (page) => {
        const searchItem = searchMap.get(page.pageid);

        if (!searchItem) return null;

        const wikidataId =
          page.pageprops?.wikibase_item ?? null;

        let wikidata: ReturnType<
          typeof getMovieDataFromWikidata
        > | null = null;

        if (wikidataId) {
          const entity = await getWikidataEntity(wikidataId);

          if (entity) {
            const claims = entity.claims ?? {};

            const relatedIds = [
              ...getClaimValues(claims, "P136"),
              ...getClaimValues(claims, "P364"),
              ...getClaimValues(claims, "P495"),
              ...getClaimValues(claims, "P57"),
            ]
              .map(getEntityId)
              .filter((id): id is string => Boolean(id));

            const labels = await getWikidataLabels(relatedIds);

            wikidata = getMovieDataFromWikidata(
              entity,
              labels
            );
          }
        }

        return {
          title: page.title,
          extract: page.extract ?? "",
          articleUrl: page.fullurl ?? null,
          thumbnail: page.thumbnail?.source ?? null,
          searchSnippet: searchItem.snippet,
          sourceLanguage,
          wikidataId,
          wikidata,
          sources: {
            wikipedia: page.fullurl ?? null,
            wikidata: wikidataId
              ? `https://www.wikidata.org/wiki/${wikidataId}`
              : null,
          },
        };
      })
    );

    const validResults = results.filter(
      (item): item is NonNullable<typeof item> =>
        item !== null
    );

    return NextResponse.json({
      found: validResults.length > 0,
      source: "Wikipedia + Wikidata",
      sourceLanguage,
      message:
        validResults.length > 0
          ? "Movie information retrieved. Please verify the results."
          : "Wikipedia articles were found, but their details could not be retrieved.",
      results: validResults,
    });

  } catch (error) {
    console.error("Automated movie retrieval error:", error);

    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Unable to retrieve movie information.",
      },
      { status: 500 }
    );
  }
}

