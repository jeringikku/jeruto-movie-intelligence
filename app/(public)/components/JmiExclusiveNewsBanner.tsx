import Link from "next/link";

type NewsArticle = {
  id: number;
  slug: string;
  article_type: string;
  title: string;
  excerpt: string | null;
  thumbnail_url: string | null;
  published_at: string | null;
};

export default function JmiExclusiveNewsBanner({
  articles,
}: {
  articles: NewsArticle[];
}) {
  if (!articles || articles.length === 0) {
    return null;
  }

  const renderArticleCard = (
    article: NewsArticle,
    index: number,
    duplicate = false
  ) => (
    <Link
      key={`${duplicate ? "duplicate-" : ""}${article.id}`}
      href={`/preview/news/${article.slug}`}
      tabIndex={duplicate ? -1 : undefined}
      aria-hidden={duplicate ? true : undefined}
      className="
        group
        relative
        w-[245px]
        shrink-0
        overflow-hidden
        rounded-xl
        border
        border-green-500
        bg-white
        shadow-sm
        transition-all
        duration-300
        hover:-translate-y-0.5
        hover:border-violet-300
        hover:shadow-md
        active:scale-[0.98]
        sm:w-[280px]
      "
    >
      {/* THUMBNAIL */}

      <div className="relative aspect-[16/9] overflow-hidden bg-zinc-100">

        {article.thumbnail_url ? (
          <img
            src={article.thumbnail_url}
            alt={article.title}
            loading="lazy"
            className="
              h-full
              w-full
              object-cover
              transition-transform
              duration-500
              group-hover:scale-[1.04]
            "
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center text-[11px] uppercase tracking-[0.2em] text-red-400">
            JMI Exclusive
          </div>
        )}

        <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/10 to-transparent" />

        {/* NEWS TAG */}

        <div className="absolute left-2.5 top-2.5">
          <span
            className={`
              rounded-md
              border
              px-2
              py-1
              text-[7px]
              font-semibold
              uppercase
              tracking-[0.12em]
              backdrop-blur-sm
              ${
                index === 0
                  ? "border-red-400/40 bg-red-500/20 text-red-700"
                  : "border-violet-300/50 bg-white/90 text-violet-700"
              }
            `}
          >
            {index === 0 ? "HOT" : "EXCLUSIVE"}
          </span>
        </div>

        {/* ARTICLE TYPE */}

        <div className="absolute bottom-2.5 left-2.5">
          <span className="rounded-md border border-white/30 bg-black/60 px-2 py-1 text-[7px] font-medium uppercase tracking-[0.12em] text-white backdrop-blur-sm">
            {article.article_type}
          </span>
        </div>
      </div>

      {/* ARTICLE CONTENT */}

      <div className="p-3.5">

        <h3 className="line-clamp-2 text-[11px] font-semibold leading-5 text-zinc-900 transition-colors group-hover:text-violet-700 sm:text-xs">
          {article.title}
        </h3>

        {article.excerpt && (
          <p className="mt-1.5 line-clamp-2 text-[9px] leading-4 text-zinc-600">
            {article.excerpt}
          </p>
        )}

        <div className="mt-3 flex items-center justify-between">

          <span className="text-[9px] uppercase font-bold tracking-[0.15em] text-red-500">
            JMI Exclusive
          </span>

          <span className="text-[9px] text-violet-600 transition-transform group-hover:translate-x-1">
            →
          </span>

        </div>
      </div>
    </Link>
  );

  return (
    <section className="relative overflow-hidden border-b border-zinc-200 bg-black">

      

  
      <div className="relative z-10 mx-auto max-w-6xl px-5 py-10 sm:px-6 sm:py-14 lg:px-8">

        {/* HEADER */}

        <div className="mb-1 flex items-start justify-between gap-4">

          <div className="max-w-3xl">

            <p className="text-[11px] font-semibold uppercase tracking-[0.28em] text-pink-600">
              JMI Exclusive
            </p>

            <h2 className="mt-2 text-xl font-semibold tracking-[-0.025em] text-green-600 sm:text-2xl">
              Latest News & Updates
            </h2>

            <p className="mt-3 text-[12px] leading-6 text-zinc-400 sm:text-xs sm:leading-6">
              Stay informed about the latest news and important updates that shaping Indian
              cinema across Malayalam, Tamil, Telugu, Kannada, Hindi and
              other regional film languages and their industries.
            </p>

          </div>

          <Link
            href="/preview/news"
            className="hidden shrink-0 pt-1 text-[9px] font-semibold text-green-500 transition hover:text-violet-900 sm:block"
          >
            Check Now →
          </Link>

        </div>

        {/* AUTOMATIC HORIZONTAL NEWS SCROLLER */}

        <div
          className="
            mt-5
            
            overflow-x-auto
            px-2
            pb-3
            
            sm:px-3
            
            lg:px-4
            [scrollbar-width:none]
            [&::-webkit-scrollbar]:hidden
          "
          aria-label="Latest JMI news articles"
        >

          <div
            className={`
              news-scroll-track
              flex
              w-max
              ${articles.length > 1 ? "news-scroll-active" : ""}
            `}
          >

            {/* ORIGINAL ARTICLE CARDS */}

            <div className="flex shrink-0 gap-3 pr-3">
              {articles.map((article, index) =>
                renderArticleCard(article, index)
              )}
            </div>

            {/* DUPLICATE CARDS FOR CONTINUOUS SCROLLING */}

            {articles.length > 1 && (
              <div
                className="flex shrink-0 gap-3 pr-3"
                aria-hidden="true"
              >
                {articles.map((article, index) =>
                  renderArticleCard(article, index, true)
                )}
              </div>
            )}

          </div>

        </div>

        <p className="mt-3 text-[12px] leading-6 text-zinc-400 sm:text-xs sm:leading-6">
              JMI News & Updates brings
              together movie announcements, release developments, box-office
              milestones, industry developments and noteworthy stories from
              the world of films. Explore updates about movies, filmmakers,
              production houses and the changing business of Indian cinema.
              Our aim is to provide readers with an informative destination
              to follow important events and developments across the film
              industry.
            </p>

        {/* MOBILE CHECK NOW */}

        <div className="mt-5 sm:hidden">

          <Link
            href="/preview/news"
            className="
              block
              rounded-lg
              border
              border-green-400
              bg-green-400
              px-4
              py-3
              text-center
              text-[9px]
              font-semibold
              uppercase
              tracking-[0.18em]
              text-zinc-700
              transition
              hover:border-violet-300
              hover:bg-violet-100
            "
          >
            Check Now — View All JMI News →
          </Link>

        </div>

      </div>

      {/* SCROLL ANIMATION */}

      

    </section>
  );
}