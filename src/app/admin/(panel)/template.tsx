/** Moving between admin pages slides only the content; the bar on top stays put. */
export default function Template({ children }: { children: React.ReactNode }) {
  return <div className="pane-in">{children}</div>;
}
