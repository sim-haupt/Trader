import { NavLink, Outlet } from "react-router-dom";

export default function ReviewsLayout() {
  const tabClass = ({ isActive }) => `inline-flex min-h-11 items-center whitespace-nowrap border-b px-1 text-sm font-medium
    ${isActive ? "border-mint text-white" : "border-transparent text-mist hover:text-white"}`;

  return (
    <div className="space-y-4">
      <nav aria-label="Reviews" className="flex gap-5 overflow-x-auto border-b border-[var(--line)]">
        <NavLink className={tabClass} to="grade">Blind entry review</NavLink>
        <NavLink className={tabClass} to="execution-psychology">Execution Psychology</NavLink>
      </nav>
      <Outlet />
    </div>
  );
}
