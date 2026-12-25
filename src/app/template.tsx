export default function Template({ children }: { children: React.ReactNode }) {
  return <div className="tc-page-enter w-full flex-1 flex flex-col justify-center">{children}</div>;
}
