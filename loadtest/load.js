import http from "k6/http";
import { check, sleep } from "k6";
import { Rate } from "k6/metrics";

const BASE_URL = __ENV.BASE_URL;
const VUS = Number(__ENV.VUS || 40);
const cacheHitRate = new Rate("cache_hit_rate");

export const options = {
  summaryTrendStats: ["avg", "min", "med", "p(90)", "p(95)", "p(99)", "max"],
  stages: [
    { duration: "3m", target: VUS },
    { duration: "5m", target: VUS },
    { duration: "2m", target: 0 },
  ],
};

export default function () {
  const createRes = http.post(
    `${BASE_URL}/notes`,
    JSON.stringify({ text: `note-${__VU}-${__ITER}` }),
    { headers: { "Content-Type": "application/json" } },
  );
  check(createRes, { "create 201": (r) => r.status === 201 });

  let createdId = null;
  try {
    createdId = createRes.json("id");
  } catch (_) {}

  for (let i = 0; i < 5; i++) {
    const listRes = http.get(`${BASE_URL}/notes`);
    check(listRes, { "list 200": (r) => r.status === 200 });
    const cacheHeader =
      listRes.headers["X-Cache"] || listRes.headers["x-cache"];
    if (cacheHeader) cacheHitRate.add(cacheHeader === "HIT");
  }

  for (let i = 0; i < 4; i++) {
    const path = createdId ? `/notes/${createdId}` : "/notes";
    const itemRes = http.get(`${BASE_URL}${path}`);
    check(itemRes, { "get 200": (r) => r.status === 200 });
  }

  sleep(0.2);
}
