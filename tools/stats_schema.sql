-- Run once in the D1 database console (Cloudflare dashboard → D1 → lt_stats → Console).
CREATE TABLE IF NOT EXISTS counts (
  day TEXT NOT NULL, ev TEXT NOT NULL, reason TEXT NOT NULL, browser TEXT NOT NULL, os TEXT NOT NULL, n INTEGER NOT NULL,
  PRIMARY KEY (day, ev, reason, browser, os)
);

-- Share of page loads that hit the "needs WebGPU" screen:
-- SELECT SUM(CASE WHEN ev = 'nogpu' THEN n END) * 100.0 / SUM(CASE WHEN ev = 'boot' THEN n END) AS pct_nogpu FROM counts;

-- Who hits it:
-- SELECT browser, os, reason, SUM(n) AS hits FROM counts WHERE ev = 'nogpu' GROUP BY browser, os, reason ORDER BY hits DESC;

-- Per day:
-- SELECT day, ev, SUM(n) FROM counts GROUP BY day, ev ORDER BY day;
