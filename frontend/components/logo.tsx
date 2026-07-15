export default function Logo() {
  return (
    <div className="flex items-center gap-2 text-foreground hover:opacity-80 transition-opacity">
      <div className="w-8 h-8 shrink-0 rounded-lg bg-foreground flex items-center justify-center">
        <span className="text-background font-bold text-sm">CF</span>
      </div>
      <span className="font-semibold text-lg">ChronoFlow</span>
    </div>
  );
}
