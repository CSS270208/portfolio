import test from "node:test";
import assert from "node:assert/strict";
import {
  createSync,
  parseCodeChef,
  parseCSES,
  parseLeetCode,
  parseCodeforces,
  parseGeeksforGeeks,
  parseHackerRank,
  parseCode360,
} from "../api/stats.mjs";

test("CSES submissions are separate from solved problems", () => {
  const title = "<title>CSES - User CSS27</title>";
  const html = title + "<tr><td >Submission count:</td><td >28</td></tr>";
  assert.deepEqual(parseCSES(html), { submissions: 28 });
  assert.throws(() => parseCSES(title));
  assert.throws(() => parseCSES(html.replace("CSS27", "other")));
});

const chef = `<title>css_27 | CodeChef User Profile for The Wind Rises | CodeChef</title>
  No. of Contests Participated: <b>20</b>
  No. of DSA Contests Participated: <b>7</b>
  <h3>Total Problems Solved: 198</h3>
  <div id="rating-block-all">
    <div class="rating-number">1626</div>
    <div>(Div 2)</div>
    <div class="rating-star"><span>&#9733;</span><span>&#9733;</span><span>&#9733;</span></div>
    <li><a><strong>12319</strong></a> Global Rank</li>
    <li><a><strong>11469</strong></a> Country Rank</li>
  </div>
  <div id="rating-block-dsa-monday"><div class="rating-number">1920</div>999 Global Rank</div>`;

test("CodeChef keeps main and DSA ratings and contests separate", () => {
  assert.deepEqual(parseCodeChef(chef), {
    solved: 198,
    rating: 1626,
    stars: 3,
    division: 2,
    globalRank: 12319,
    countryRank: 11469,
    contests: 20,
    dsaRating: 1920,
    dsaContests: 7,
  });
  assert.throws(() => parseCodeChef(chef.replace("Global Rank", "Other rank")));
  assert.throws(() => parseCodeChef(chef.replace("css_27", "another_user")));
  assert.throws(() =>
    parseCodeChef(chef.replace("Total Problems Solved:", "")),
  );
});

test("LeetCode distinguishes both ranks and counts accepted problems once", () => {
  const data = {
    matchedUser: {
      username: "CSS27",
      profile: { ranking: 296767 },
      submitStatsGlobal: {
        acSubmissionNum: [
          { difficulty: "Easy", count: 179 },
          { difficulty: "All", count: 430 },
        ],
      },
    },
    userContestRanking: {
      attendedContestsCount: 6,
      rating: 1898.808,
      globalRanking: 41790,
      topPercentage: 4.79,
      badge: { name: "Knight" },
    },
  };
  assert.deepEqual(parseLeetCode({ data }), {
    solved: 430,
    rating: 1899,
    globalRank: 41790,
    profileRank: 296767,
    contests: 6,
    top: 4.79,
    badge: "Knight",
  });
  assert.throws(() =>
    parseLeetCode({ data, errors: [{ message: "partial" }] }),
  );
  data.matchedUser.submitStatsGlobal.acSubmissionNum.pop();
  assert.throws(() => parseLeetCode({ data }));
});

test("simultaneous requests share work and a failed source retains its own timestamp", async (t) => {
  t.mock.timers.enable({
    apis: ["Date"],
    now: Date.parse("2026-12-19T00:00Z"),
  });
  t.mock.method(console, "warn", () => {});
  let calls = 0;
  const sync = createSync({
    leetcode: async () => ({ solved: ++calls }),
    codechef: async () => {
      if (calls > 1) throw new Error("offline");
      return { solved: 198 };
    },
  });
  const [first, second] = await Promise.all([sync(), sync()]);
  assert.deepEqual(first, second);
  assert.equal(calls, 1);
  t.mock.timers.tick(12000);
  assert.deepEqual(await sync(), first);
  const fresh = await sync(true);
  assert.equal(fresh.leetcode.solved, 2);
  assert.deepEqual(fresh.codechef, { ...first.codechef, stale: true });
  assert.deepEqual(await sync(true), fresh);
  t.mock.timers.tick(900001);
  assert.equal((await sync()).leetcode.solved, 3);
});

test("direct source parsers count distinct accepted Codeforces problems and validated profile totals", () => {
  const author = { members: [{ handle: "CSS27" }] };
  const problem = { contestId: 123, index: "A" };
  const accepted = { author, problem, verdict: "OK" };
  assert.deepEqual(
    parseCodeforces({
      status: "OK",
      result: [
        accepted,
        accepted,
        { ...accepted, problem: { ...problem, index: "B" } },
        { ...accepted, verdict: "WRONG_ANSWER" },
      ],
    }),
    { solved: 2 },
  );
  assert.throws(() => parseCodeforces({ status: "FAILED" }));
  assert.throws(() =>
    parseCodeforces({
      status: "OK",
      result: [{ ...accepted, author: { members: [{ handle: "another" }] } }],
    }),
  );
  assert.deepEqual(
    parseGeeksforGeeks(
      'https://www.geeksforgeeks.org/profile/cssinghakwtm "total_problems_solved":37',
    ),
    { solved: 37 },
  );
  assert.throws(() => parseGeeksforGeeks('"total_problems_solved":37'));
  assert.deepEqual(
    parseHackerRank({
      status: true,
      models: [
        { badge_type: "problem-solving", solved: 3 },
        { badge_type: "cpp", solved: 1 },
      ],
    }),
    { solved: 4 },
  );
  assert.throws(() =>
    parseHackerRank({ status: true, models: [{ badge_type: "cpp" }] }),
  );
  assert.deepEqual(
    parseCode360({
      data: {
        uuid: "a259fc3c-8320-4d46-9dcc-c757c82a9879",
        dsa_domain_data: { problem_count_data: { total_count: 4 } },
      },
    }),
    { solved: 4 },
  );
  assert.throws(() => parseCode360({ data: { uuid: "wrong" } }));
});

test("rating histories exclude unrated LeetCode entries and preserve CodeChef main contests", () => {
  const data = {
    matchedUser: {
      username: "CSS27",
      profile: { ranking: 296767 },
      submitStatsGlobal: {
        acSubmissionNum: [
          { difficulty: "All", count: 430 },
          { difficulty: "Easy", count: 179 },
          { difficulty: "Medium", count: 237 },
          { difficulty: "Hard", count: 14 },
        ],
      },
    },
    userContestRanking: {
      attendedContestsCount: 1,
      rating: 1898.808,
      globalRanking: 41790,
      topPercentage: 4.79,
    },
    userContestRankingHistory: [
      {
        attended: false,
        rating: 1500,
        ranking: 0,
        contest: { title: "Unrated", startTime: 1778337000 },
      },
      {
        attended: true,
        rating: 1898.808,
        ranking: 793,
        contest: { title: "Weekly Contest 527", startTime: 1794133800 },
      },
    ],
  };
  const leet = parseLeetCode({ data });
  assert.deepEqual(leet.breakdown, { easy: 179, medium: 237, hard: 14 });
  assert.equal(leet.history.length, 1);
  assert.equal(leet.history[0].rating, 1899);
  const code = parseCodeChef(
    chef +
      "<script>var all_rating = " +
      JSON.stringify([
        {
          getyear: "2026",
          getmonth: "11",
          getday: "4",
          name: "Starters 263",
          rating: "1626",
          rank: "347",
        },
        {
          getyear: "2026",
          getmonth: "2",
          getday: "18",
          name: "Starters 226",
          rating: "1297",
          rank: "3102",
        },
      ]) +
      "; var dsa_rating = [];</script>",
  );
  assert.deepEqual(
    code.history.map((p) => p.rating),
    [1297, 1626],
  );
  assert.deepEqual(
    code.history.map((p) => p.date),
    ["2026-02-18", "2026-11-04"],
  );
  assert.equal(code.breakdown, undefined);
});
