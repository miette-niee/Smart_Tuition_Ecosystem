import { cn } from "@/lib/cn";

function initialsFor(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return "?";
  if (words.length === 1) return words[0]!.slice(0, 1).toUpperCase();
  return (words[0]!.slice(0, 1) + words[1]!.slice(0, 1)).toUpperCase();
}

function colorForLetter(letter: string): { background: string; color: string } {
  const index = Math.max(0, letter.toUpperCase().charCodeAt(0) - 65) % 26;
  const hue = Math.round((360 / 26) * index);
  return {
    background: `hsl(${hue}, 65%, 88%)`,
    color: `hsl(${hue}, 55%, 32%)`,
  };
}

export function Avatar({ name, className }: { name: string; className?: string }) {
  const initials = initialsFor(name);
  const { background, color } = colorForLetter(initials.slice(0, 1));
  return (
    <span
      className={cn("flex shrink-0 items-center justify-center rounded-full font-semibold", className)}
      style={{ backgroundColor: background, color }}
      aria-hidden
    >
      {initials}
    </span>
  );
}
