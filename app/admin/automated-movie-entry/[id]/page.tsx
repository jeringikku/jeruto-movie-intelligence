import { supabase } from "@/lib/supabase";
import AutomatedMovieDetailsForm from "@/components/movies/AutomatedMovieDetailsForm";

type Props = {
  params: Promise<{
    id: string;
  }>;
};

export default async function AutomatedMovieEntryPage({
  params,
}: Props) {
  const { id } = await params;
  const movieId = Number(id);

  if (!Number.isInteger(movieId) || movieId <= 0) {
    return <div className="p-6 text-red-400">Invalid movie ID.</div>;
  }

  const { data: movie, error } = await supabase
    .from("movies")
    .select("*")
    .eq("id", movieId)
    .single();

  if (error) {
    console.error("Automated movie loading error:", error);

    return (
      <div className="p-6 text-red-400">
        Unable to load movie: {error.message}
      </div>
    );
  }

  if (!movie) {
    return <div className="p-6 text-red-400">Movie not found.</div>;
  }

  return (
    <div className="p-4 md:p-6">
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-white">
          Automated Movie Entry
        </h1>

        <p className="mt-2 text-sm text-zinc-400">
          Movie ID: {movie.id} · {movie.title}
        </p>
      </div>

      <AutomatedMovieDetailsForm movie={movie} />
    </div>
  );
}