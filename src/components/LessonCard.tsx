import Link from "next/link";
import { builtinIllustration, colorHex, deriveTags, isSafeSvg, svgDataUrl } from "@/lib/presentation";

type LessonCardProps = {
  id: string;
  title: string;
  description: string | null;
  estimatedMinutes: number | null;
  categoryName: string;
  categoryColor: string | null;
  visualSvg: string | null;
};

export default function LessonCard({
  id,
  title,
  description,
  estimatedMinutes,
  categoryName,
  categoryColor,
  visualSvg,
}: LessonCardProps) {
  const hex = colorHex(categoryColor);
  const art = visualSvg && isSafeSvg(visualSvg) ? visualSvg : builtinIllustration(title, categoryColor);
  const tags = deriveTags(categoryName, title);

  return (
    <Link
      href={`/lessons/${id}`}
      className="group flex flex-col overflow-hidden rounded-3xl bg-white shadow-md ring-1 ring-black/5 transition duration-200 hover:-translate-y-1 hover:shadow-xl dark:bg-slate-800 dark:ring-white/10"
    >
      <div
        className="relative aspect-[16/9] overflow-hidden"
        style={{ background: `linear-gradient(135deg, ${hex}26, ${hex}66)` }}
      >
        {/* SVG is shown through an img tag, so its markup never runs as page code. */}
        <img
          src={svgDataUrl(art)}
          alt=""
          className="h-full w-full object-contain p-4 transition duration-300 group-hover:scale-105"
        />
      </div>
      <div className="flex flex-1 flex-col gap-2 p-5">
        <h3 className="line-clamp-2 text-lg font-bold text-slate-900 dark:text-white">{title}</h3>
        {description && (
          <p className="line-clamp-2 text-sm text-slate-600 dark:text-slate-300">{description}</p>
        )}
        <div className="mt-auto flex flex-wrap items-center gap-2 pt-3">
          {tags.map((tag) => (
            <span
              key={tag}
              className="rounded-full px-2.5 py-0.5 text-xs font-semibold"
              style={{ backgroundColor: `${hex}1a`, color: hex }}
            >
              #{tag}
            </span>
          ))}
          <span className="ml-auto text-xs font-medium text-slate-500 dark:text-slate-400">
            {estimatedMinutes ?? 3} min
          </span>
        </div>
      </div>
    </Link>
  );
}
