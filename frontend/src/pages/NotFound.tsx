import { Link } from "react-router-dom";
import { Header } from "../components/layout/Header";
import { EmptyState } from "../components/ui/EmptyState";

export default function NotFound({ what = "page" }: { what?: string }) {
  return (
    <>
      <Header title="Not found" />
      <div className="panel">
        <EmptyState line={`This ${what} doesn't exist, or it was deleted.`}>
          <Link to="/">Go to the dashboard</Link>
        </EmptyState>
      </div>
    </>
  );
}
