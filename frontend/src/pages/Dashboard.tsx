import { useDashboard } from "../api/hooks";
import { ClosedChart } from "../components/charts/ClosedChart";
import { Funnel } from "../components/charts/Funnel";
import { StageBars } from "../components/charts/StageBars";
import { FollowUps } from "../components/dashboard/FollowUps";
import { Headline } from "../components/dashboard/Headline";
import s from "../components/dashboard/dashboard.module.css";
import { Header } from "../components/layout/Header";
import { Timeline } from "../components/timeline/Timeline";

export default function Dashboard() {
  const { data, isError } = useDashboard();
  return (
    <>
      <Header title="Dashboard" />
      {isError && <p role="alert">The dashboard couldn't load. Is the server running?</p>}
      {data && (
        <>
          <Headline data={data} />
          <div className="grid12">
            <div className="c12">
              <Funnel data={data} />
            </div>
            <div className="c7">
              <ClosedChart data={data} />
            </div>
            <div className="c5">
              <StageBars data={data} />
            </div>
            <div className="c7">
              <FollowUps data={data} />
            </div>
            <section
              className={`c5 ${s.panel}`}
              aria-labelledby="recent-title"
              data-testid="recent-activity"
            >
              <div className={s.chartHead}>
                <h2 id="recent-title">Recent activity</h2>
              </div>
              <Timeline
                items={data.recent_activity}
                context="dashboard"
                label="Recent activity"
                today={data.today}
                emptyText="Nothing has happened yet."
              />
            </section>
          </div>
        </>
      )}
    </>
  );
}
