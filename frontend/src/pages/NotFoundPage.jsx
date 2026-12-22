import { ArrowLeft } from "lucide-react";
import { Link } from "react-router-dom";

export function NotFoundPage() {
  return (
    <div className="mx-auto max-w-md py-16 text-center space-y-4">
      <p className="text-xs font-semibold uppercase tracking-wider text-[#365D89]">404</p>
      <h1 className="text-2xl font-semibold text-[#23384D]">Page not found</h1>
      <p className="text-sm text-[#64748B]">
        The page you requested does not exist or may have moved.
      </p>
      <div className="pt-2">
        <Link to="/" className="pp-btn-secondary">
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Back to home
        </Link>
      </div>
    </div>
  );
}
