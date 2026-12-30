# Chandra Shekhar Singhal — portfolio

A responsive, editorial personal website for a CSE undergraduate and competitive programmer. Built with HTML, CSS and JavaScript, with no installation or build step.

## Preview

Run `node server.mjs` with Node.js 22+ and visit [the live portfolio](http://127.0.0.1:4173/#stats). The server binds to loopback. Opening `index.html` directly also uses this local service when it is running. Without the service, the page displays the latest saved stats.

## Coding stats

- `api/stats.mjs` fetches six fixed public profiles directly. LeetCode’s GraphQL response supplies the rounded contest rating, global contest rank, profile rank, top percentage, badge, rated contest count, Easy/Medium/Hard accepted problem counts, and rated contest history. CodeChef’s public HTML supplies the main rating, division, stars, global and country ranks, contests, main contest rating history and total solved. The DSA leaderboard is excluded. The coding cards show the total and key platform achievements on their front faces. Clicking flips them to reveal a short breakdown and direct profile links.
- `stats.js` requests `GET /api/stats` on page load and every 15 minutes while visible. Sync sends `?refresh=1` to bypass the 15-minute cache. Requests within 10 seconds share the previous result. A failed source keeps its last saved numbers and timestamp while the other can advance.
- Successful results are stored locally in the browser. Run `node server.mjs --snapshot` to update the bundled offline copy in `profile-stats.js` after all sources succeed. Run `node --test tests/stats.test.mjs` for offline parser and cache checks.
- For live hosting, serve the Node handler at `/api/stats` on the same origin as the frontend. Static-only hosts will display saved data. The upstream HTML and GraphQL fields may change.

## Design research

- [Olha Uzhykova](https://olhauzhykova.com/) uses expressive serif typography, understated colors, generous spacing, and movement to give her personal narrative an editorial feel.
- [Davide Perozzi portfolio case study](https://norman.perozzi.studio/projects/davideperozzi/) illustrates how strong typography and interactive details can establish an identifiable creative voice.
- [Lorenzo Dossi's motion-design approach](https://tympanus.net/codrops/2025/01/10/developer-spotlight-lorenzo-dossi/) demonstrates how carefully paced movement can support a clean, content-focused experience.
- [Eduard Bodak’s portfolio on Codrops](https://tympanus.net/codrops/2025/07/29/built-to-move-a-closer-look-at-the-animations-behind-eduard-bodaks-portfolio/) informed the shared pivot for the About wheel.

The vintage computer and graph grid move at different speeds on scroll. The ink circle stays anchored to the hero. Paper grain is confined to the circle and individual cutouts behind the content. Rounded square and triangle outlines appear from Work onward. Each outline rotates around its center and adds a 620 ms turn on hover, tap, click or keyboard activation.

The About gallery fans four prints around an axle beyond the right edge. After 5.5 seconds at rest in view, the front print rotates down and returns behind the stack over 2.35 seconds. The rotation and drag calculations live in `photo-wheel.js`. The print stays opaque throughout the turn. Drag the stack up or down, tap a photo, use the arrow keys or use the controls below the stack.

Hover rotates the wheel slightly around the same pivot. The content cards lift and tilt in response to the pointer. Reduced motion disables automatic photo changes, lift, spins, parallax and scroll reveals. Manual gallery navigation remains available.

## Search and navigation

Open search from the header, with `/`, or with Command/Ctrl + K. Use the arrow keys and Enter to choose a suggestion, or Escape to dismiss. Search runs locally and links to sections, projects, profile links, expandable roles, contact, résumé actions, palettes, rating sync and wheel controls. Update `collectSearchItems` in `script.js` when adding new actions.

Run `node --test tests/*.test.mjs` to check the stats service, wheel geometry and drag behavior.

## Color directions

The header’s moon and sun button switches between light and dark paper. The palette swatches sit beside it on desktop and inside the menu on smaller screens. Violet on white is the default. The page restores mode and palette independently from local storage before the first paint.

| Palette | Light paper | Light accent | Dark paper | Dark accent |
| --- | --- | --- | --- | --- |
| Moss | `#f7f5ed` | `#4b603b` | `#171d19` | `#c0d397` |
| Clay | `#faf3eb` | `#90462f` | `#211916` | `#f3ac89` |
| Blue | `#f4f5ef` | `#395f7b` | `#121c24` | `#9fcfed` |

## Profile and project sources

- [GitHub profile and README](https://github.com/CSS270208) — name, education, interests, community involvement, competitive programming milestones and technical skills.
- [LinkedIn](https://www.linkedin.com/in/css270208/) — education and open-source activity.
- [LeetCode](https://leetcode.com/u/CSS27/) — public profile supplied by the author.
- [CodeChef](https://www.codechef.com/users/css_27) — public profile supplied by the author.
- [Parking-System-Management](https://github.com/CSS270208/Parking-System-Management) — C++ academic project.
- [AP-PROJECT (Reservio)](https://github.com/CSS270208/AP-PROJECT) — web-based restaurant reservation academic project.
- [Apple Clang header setup](https://github.com/CSS270208/all-header-setup-for-clang-compiler) — macOS developer tool. The cards use illustrative previews. The first-person project motivations are editorial summaries inferred from the workflows.
- [Monkeytype](https://monkeytype.com/profile/CSS270208) — the 15-second English best is a snapshot from the [public profile API](https://api.monkeytype.com/users/CSS270208/profile), using the same handle as GitHub. It is independent of coding stats sync.
- The résumé supplies the DotSlash mentoring and ICPC campus ambassador roles in Experience & activities.

The combined solved number sums direct counts from LeetCode, CodeChef, Codeforces (unique accepted problems), GeeksforGeeks, Code360 and HackerRank (public badge solved counts). AtCoder has no verified direct total endpoint and is excluded with an availability note. The current semester, semester 3 SGPA, and specialization in Human–Computer Interaction and Gaming Technology are based on the author’s latest update. The author supplied the email address and CBSE results. The attached résumé provides the degree details, experience, technical skills and project data. The original résumé is served as `assets/Chandra-Shekhar-Singhal-Resume.pdf` and includes a phone number. Review contact details before publishing.

## Assets

- `assets/terminal.webp` and `assets/paper.webp` were made with the built-in image generation tool and compressed locally. The illustration prompt called for a transparent wood engraving of an ivory 1980s computer with a terminal prompt, keyboard, mouse, olive ferns and grass. The texture prompt specified a seamless grayscale scan of speckled recycled printmaking paper with fine fibers and even lighting.
- `assets/study-photos.webp` contains four generated illustrative photographs of study and programming objects, shown as individual framed prints in the About section.
- `assets/InstrumentSerif-*.ttf` — Google Fonts Instrument Serif, distributed under the included SIL Open Font License.
- The project illustrations and monogram use CSS and type. The three milestone cards use original line drawings in `notes.svg`, `knight.svg` and `toque.svg`.

Institution logos are sourced from the public IIIT Nagpur website (linked Wikimedia image), Kendriya Vidyalaya OEF Kanpur website (KVS emblem), and International Centre English School website (cropped emblem from its official wordmark). They are used to identify the institutions in the education history.

The résumé section uses a local WebP rendering of the original single-page PDF for its paper-stack artwork and zoomable preview. Regenerate `assets/resume-preview.webp` and update the document metadata when replacing the PDF. The original PDF remains available for selectable text and download.

## Village and clock tower

The clock tower shows the visitor's local time and updates each minute while visible. The village uses Northern Hemisphere calendar seasons and illustrated weather that changes in ten-minute intervals. It does not use GPS or a forecast service.

Open search and choose “Explore village weather”, or press the backtick key for the village console. Try `weather rain`, `weather storm`, `weather snow`, `weather clouds`, `weather clear` or `season autumn`. Use `weather auto` and `season auto` to restore automatic behavior. Overrides last until reload. Feeding the bunny and switching the turbine unlock extra scarf colours, saved locally when storage is available.

GitHub activity loads on opening its disclosure and summarizes up to five distinct daily activities from the latest 30 public events. The case studies use the parking repository's first floor map, a static rendering of the Reservio homepage and an excerpt from the Clang setup script. Source links are in the case studies.

Run `node --test tests/*.mjs`. Check header rollover at midnight, menu/search at 355px, reduced motion, low-end rendering and the village power switch in both modes. Keep performance measurements local.
