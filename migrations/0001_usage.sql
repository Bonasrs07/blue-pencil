-- One row per day. It only counts live runs, so the demo stays inside the free plan.
CREATE TABLE usage (
  day  TEXT PRIMARY KEY,
  runs INTEGER NOT NULL
);
