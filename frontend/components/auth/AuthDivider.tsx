export default function AuthDivider() {
  return (
    <div className="flex items-center gap-3 text-xs text-muted-foreground">
      <div className="flex-1 border-t border-border" />
      or
      <div className="flex-1 border-t border-border" />
    </div>
  );
}
