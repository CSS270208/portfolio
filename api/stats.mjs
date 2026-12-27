// Only these fixed public profiles are queried. The client cannot supply a URL.
const query = `query portfolioStats($username: String!) {
  matchedUser(username: $username) {
    username
    profile { ranking }
    submitStatsGlobal { acSubmissionNum { difficulty count } }
  }
  userContestRankingHistory(username: $username) { attended rating ranking contest { title startTime } }
  userContestRanking(username: $username) {
    attendedContestsCount rating globalRanking topPercentage badge { name }
  }
}`;

function integer(value, minimum = 0) {
  if (!Number.isSafeInteger(value) || value < minimum)
    throw new Error("Missing or invalid profile number");
  return value;
}

export function parseLeetCode({ data, errors }) {
  const user = data?.matchedUser;
  const rank = data?.userContestRanking;
  if (
    errors?.length ||
    user?.username !== "CSS27" ||
    !Number.isFinite(rank?.rating) ||
    !Number.isFinite(rank.topPercentage) ||
    rank.topPercentage < 0 ||
    rank.topPercentage > 100
  ) {
    throw new Error("Incomplete LeetCode profile");
  }
  const solved = user.submitStatsGlobal.acSubmissionNum.find(
    (row) => row.difficulty === "All",
  );
  const breakdown = Object.fromEntries(
    user.submitStatsGlobal.acSubmissionNum
      .filter((row) => ["Easy", "Medium", "Hard"].includes(row.difficulty))
      .map((row) => [row.difficulty.toLowerCase(), integer(row.count)]),
  );
  const history = data.userContestRankingHistory
    ?.filter((row) => row.attended && row.ranking > 0)
    .map((row) => ({
      title: row.contest.title,
      date: new Date(integer(row.contest.startTime, 1) * 1000)
        .toISOString()
        .slice(0, 10),
      rating: integer(Math.round(row.rating), 1),
      rank: integer(row.ranking, 1),
    }))
    .sort((a, b) => a.date.localeCompare(b.date));
  return {
    ...(Object.keys(breakdown).length === 3 ? { breakdown } : {}),
    ...(history ? { history } : {}),
    solved: integer(solved?.count),
    rating: integer(Math.round(rank.rating), 1),
    globalRank: integer(rank.globalRanking, 1),
    profileRank: integer(user.profile.ranking, 1),
    contests: integer(rank.attendedContestsCount),
    top: rank.topPercentage,
    badge: rank.badge?.name ?? "",
  };
}

export function parseCodeChef(html) {
  if (!/<title>\s*css_27\s*\|/i.test(html))
    throw new Error("Unexpected CodeChef profile");
  // Keep Monday DSA results separate from the main rating history.
  const dsa = html.split(/id=["']rating-block-dsa-monday["']/)[1];
  const block = html
    .split(/id=["']rating-block-all["']/)[1]
    ?.split(/id=["']rating-block-dsa-monday["']/)[0];
  if (!block) throw new Error("Missing CodeChef rating");
  const text = block.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ");
  const read = (source, pattern, minimum = 1) =>
    integer(Number(source.match(pattern)?.[1].replaceAll(",", "")), minimum);
  const stars = block.match(
    /class=["']rating-star["'][^>]*>([\s\S]*?)<\/div>/,
  )?.[1];
  const rawHistory = html.match(/var all_rating\s*=\s*(\[[\s\S]*?\]);/)?.[1];
  const history = rawHistory
    ? JSON.parse(rawHistory)
        .map((row) => ({
          title: row.name,
          date: new Date(
            Date.UTC(
              Number(row.getyear),
              Number(row.getmonth) - 1,
              Number(row.getday),
            ),
          )
            .toISOString()
            .slice(0, 10),
          rating: integer(Number(row.rating), 1),
          rank: integer(Number(row.rank), 1),
        }))
        .sort((a, b) => a.date.localeCompare(b.date))
    : undefined;
  return {
    ...(history ? { history } : {}),
    solved: read(html, /Total Problems Solved:\s*([\d,]+)/i, 0),
    rating: read(block, /class=["']rating-number["'][^>]*>\s*([\d,]+)/),
    globalRank: read(text, /([\d,]+) Global Rank/i),
    countryRank: read(text, /([\d,]+) Country Rank/i),
    contests: read(html, /No\. of Contests Participated:\s*<b>([\d,]+)/i, 0),
    dsaRating: read(dsa || "", /class=["']rating-number["'][^>]*>\s*([\d,]+)/),
    dsaContests: read(html, /No\. of DSA Contests Participated:\s*<b>([\d,]+)/i, 0),
    division: read(text, /Div\s*(\d+)/i),
    stars: integer(stars?.match(/&#9733;|★/g)?.length, 1),
  };
}

export function parseCodeforces({ status, result }) {
  if (status !== "OK" || !Array.isArray(result))
    throw new Error("Incomplete Codeforces profile");
  const solved = new Set();
  for (const { verdict, problem, author } of result) {
    if (verdict !== "OK") continue;
    if (
      !author?.members?.some(
        (member) => member.handle?.toLowerCase() === "css27",
      ) ||
      !problem?.index ||
      !(Number.isSafeInteger(problem.contestId) || problem.problemsetName)
    ) {
      throw new Error("Unexpected Codeforces submission");
    }
    solved.add(
      (problem.contestId ?? problem.problemsetName) + ":" + problem.index,
    );
  }
  return { solved: solved.size };
}

export function parseGeeksforGeeks(html) {
  if (!html.includes("https://www.geeksforgeeks.org/profile/cssinghakwtm"))
    throw new Error("Unexpected GeeksforGeeks profile");
  const match = html
    .replaceAll('\\"', '"')
    .match(/"total_problems_solved"\s*:\s*(\d+)/);
  return { solved: integer(Number(match?.[1])) };
}

export function parseHackerRank({ status, models }) {
  if (status !== true || !Array.isArray(models))
    throw new Error("Incomplete HackerRank badges");
  const seen = new Set();
  let solved = 0;
  for (const badge of models) {
    if (!badge.badge_type || seen.has(badge.badge_type))
      throw new Error("Invalid HackerRank badge");
    seen.add(badge.badge_type);
    solved += integer(badge.solved);
  }
  return { solved: integer(solved) };
}

export function parseCode360({ data }) {
  if (data?.uuid !== "a259fc3c-8320-4d46-9dcc-c757c82a9879")
    throw new Error("Unexpected Code360 profile");
  return {
    solved: integer(data.dsa_domain_data?.problem_count_data?.total_count),
  };
}

async function readPublic(url, type = "json") {
  const response = await fetch(url, {
    signal: AbortSignal.timeout(8000),
    headers: {
      "User-Agent": "Mozilla/5.0",
      Accept: type === "json" ? "application/json" : "text/html",
    },
  });
  if (!response.ok) throw new Error("HTTP " + response.status);
  return response[type]();
}

export function parseCSES(html) {
  if (!/<title>\s*CSES - User CSS27\s*<\/title>/i.test(html))
    throw new Error("Unexpected CSES profile");
  const count = html.replace(/<[^>]*>/g, " ").match(/Submission count:\s*([\d,]+)/i);
  return { submissions: integer(Number(count?.[1].replaceAll(",", ""))) };
}

const sources = {
  async cses() {
    return parseCSES(await readPublic("https://cses.fi/user/533399", "text"));
  },
  async codeforces() {
    return parseCodeforces(
      await readPublic("https://codeforces.com/api/user.status?handle=CSS27"),
    );
  },
  async geeksforgeeks() {
    return parseGeeksforGeeks(
      await readPublic(
        "https://www.geeksforgeeks.org/profile/cssinghakwtm",
        "text",
      ),
    );
  },
  async hackerrank() {
    return parseHackerRank(
      await readPublic(
        "https://www.hackerrank.com/rest/hackers/cssinghal27208/badges",
      ),
    );
  },
  async code360() {
    return parseCode360(
      await readPublic(
        "https://www.naukri.com/code360/api/v3/public_section/profile/user_details?uuid=a259fc3c-8320-4d46-9dcc-c757c82a9879",
      ),
    );
  },
  async leetcode() {
    const response = await fetch("https://leetcode.com/graphql/", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Referer: "https://leetcode.com/u/CSS27/",
      },
      body: JSON.stringify({ query, variables: { username: "CSS27" } }),
      signal: AbortSignal.timeout(8000),
    });
    if (!response.ok) throw new Error("LeetCode HTTP " + response.status);
    return parseLeetCode(await response.json());
  },
  async codechef() {
    const response = await fetch("https://www.codechef.com/users/css_27", {
      signal: AbortSignal.timeout(8000),
    });
    if (!response.ok) throw new Error("CodeChef HTTP " + response.status);
    return parseCodeChef(await response.text());
  },
};

export function createSync(loaders = sources) {
  const cache = {};
  const pending = {};
  const lastAttempt = {};
  async function refresh(key, force) {
    if (pending[key]) return pending[key];
    const age = Date.now() - (lastAttempt[key] ?? 0);
    if (age < 10000 || (!force && age < 900000 && !cache[key]?.stale))
      return cache[key];
    lastAttempt[key] = Date.now();
    pending[key] = loaders[key]()
      .then((stats) => {
        cache[key] = {
          ...stats,
          fetchedAt: new Date().toISOString(),
          stale: false,
        };
      })
      .catch((error) => {
        console.warn(key, error.message);
        cache[key] = { ...cache[key], stale: true };
      })
      .finally(() => {
        delete pending[key];
      });
    return pending[key];
  }
  return async (force = false) => {
    await Promise.all(Object.keys(loaders).map((key) => refresh(key, force)));
    return { ...cache };
  };
}

const sync = createSync();

export default async function stats(req, res) {
  if (req.method !== "GET") return res.writeHead(405).end();
  const { searchParams } = new URL(req.url, "http://localhost");
  const result = await sync(searchParams.get("refresh") === "1");
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.end(JSON.stringify(result));
}
