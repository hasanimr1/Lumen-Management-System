export function Card({ children, className = '', padding = 'p-6', ...props }) {
  return (
    <div
      className={`bg-white/95 dark:bg-slate-900/90 backdrop-blur-md border border-white dark:border-slate-800 rounded-3xl shadow-[0_10px_30px_-16px_rgba(15,23,42,0.12)] dark:shadow-[0_12px_32px_-14px_rgba(0,0,0,0.55)] ${padding} ${className}`}
      {...props}
    >
      {children}
    </div>
  );
}
