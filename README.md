# Changjian Xiong — 3D Portfolio

Changjian (Edward) Xiong’s personal portfolio brings together software projects, teaching at Macquarie University, and robotics research.

On the homepage, move your pointer to guide the xArm 7, drag the arm to reposition it, or press and hold to close the XHAND 1. Drag the background or use the left and right arrow keys to rotate the view and reveal navigation links. Press Escape to reset.

Open **Arm controls** to adjust the seven joints and the grip, or choose **Fingers** to move individual digits. Select **xArm 7 + XHAND 1** for a closer view with a grip slider and a carousel of projects. **Explore projects** opens the full project list.

**[Visit the live portfolio](https://changjianxiong.com/)**

[![Changjian Xiong’s portfolio homepage with an interactive robotic arm in a laboratory](docs/portfolio-preview.jpg)](https://changjianxiong.com/)

## Explore the site

| Page | What you’ll find |
| --- | --- |
| [About](https://changjianxiong.com/about) | Explore skills through project examples, read about my background and spin the interactive globe. |
| [Résumé](https://changjianxiong.com/resume) | Browse experience, projects, skills and education or download a one-page PDF. |
| [Projects & Research](https://changjianxiong.com/projects) | Jump to a project, copy a direct link, read a case study or open a website from its preview. |
| [Contact](https://changjianxiong.com/contact) | An EmailJS contact form with a direct email link |

## Projects & Research

| Project | What to try | Source |
| --- | --- | --- |
| [Robotic Arm and Dexterous Hand Manipulation](https://changjianxiong.com/projects) | Position the xArm 7, switch between left and right XHAND 1 models, and compare open, pinch and grip poses. | [Browser viewer](src/robotics) |
| [JobWin](https://www.jobwinglobal.com/) | Match a résumé to jobs, track applications and practise interviews. The interface starts in English and remembers your language choice. | [GitHub](https://github.com/edwardxcj/JobWinGlobal) |
| [Star Pavilion](https://guanxingge-ai.netlify.app/) | Rotate a 3D orrery, cast an I Ching hexagram and compare BaZi and Western birth charts in English or Chinese. | [GitHub](https://github.com/edwardxcj/guanxingge-ai) |
| [ZeroNet](https://zeronet.vercel.app/) | Save drafts and share up to six photos or a one-minute video per post. | [GitHub](https://github.com/edwardxcj/zeronet) |
| [3D Developer Portfolio](https://changjianxiong.com/) | Control each arm joint and finger on the homepage and spin the globe on About. | [GitHub](https://github.com/edwardxcj/3d-portfolio) |
| [CRWN Clothing](https://crownclothings.com/) | Share a filtered collection, sync a shopping bag across devices and try a simulated checkout. | [GitHub](https://github.com/edwardxcj/CRWN-CLOTHING) |

The portfolio preview and **View homepage** open the robotic arm. The earlier [island scene](https://changjianxiong.com/island) remains available separately.

### Website previews

The Projects page and homepage carousel load previews on demand. Select a preview to open the full site. Use the pause button to stop the animation or page rotation. Previews respect reduced motion and normally unload when they leave the screen.

- JobWin cycles through its homepage, current job listings and interactive globe.
- Star Pavilion shows Vermilion Night on Projects and Onyx in the carousel.
- ZeroNet loads its live home feed with `?preview=portfolio`. Selecting it opens the regular homepage. On Projects, the feed starts within 480 px of the viewport unless the browser requests reduced data. It stays loaded for up to 45 seconds offscreen so visitors can scroll back without reloading.
- CRWN Clothing starts with the storefront. The shop loads only on the first automatic or manual advance. Use the double arrow to change pages.
- The portfolio runs its own interactive 3D homepage in preview mode.

ZeroNet and CRWN Clothing confirm that the first post or product image is ready before the preview goes live. The parent checks the sending window, origin, project and path. If the frame fails or takes more than 15 seconds, visitors can retry or open the full site. Deploy the companion sites with their `portfolio-preview-ready` handlers before releasing a portfolio build that requires them.

JobWin and Star Pavilion serve read-only views from their own `/portfolio/` paths. Their frame policies allow only `https://changjianxiong.com` and `https://www.changjianxiong.com`. The parent verifies the sending window, origin and project before displaying a live frame. Local and staging builds show a labelled, clickable still for these two sites. Updates to either site ship with its own deployment.

The site uses React and React Router, with Three.js and React Three Fiber for the 3D scenes, Tailwind CSS for styling, and Vite for the development server and production build.

## Interactive xArm 7 and XHAND 1

The homepage and Projects page share a browser-based model of the xArm 7 and XHAND 1. Dragging the arm moves its joints while the base stays fixed. Closing the fingers leaves the wrist in place. The model runs locally in the browser and does not connect to hardware.

On a phone, swipe horizontally to rotate the globe or the arm. A vertical swipe scrolls the page. Choose **Free drag** on the globe or **Move arm** on the viewer to drag in any direction. Choose **Done** to resume scrolling.

Each homepage carousel entry links directly to a case study such as `/projects/zeronet`. Back returns to the same slide or reading position. The old `/projects#zeronet` links still jump to the summary. On phones, the demo follows the summary, ahead of technical details and case study controls. The arm and hand load when the viewer approaches the viewport.

On **Projects**, switch between the left and right hands and try **Open**, **Pinch** or **Grip**. Select **Hand view** for a close-up. Drag the background or use the arrow keys to rotate the view.

The arm uses [UFACTORY’s xArm 7 meshes and joint definitions](https://github.com/xArm-Developer/xarm_ros/tree/64ee0e91d4f2cc38b69c6650f0328d7fc7e494af) under the [included license](src/assets/xarm/LICENSE). To rebuild the arm bundle from that checkout, run `python3 scripts/convert_xarm.py /path/to/xarm_ros`.

The left and right hands use [RobotEra’s XHAND1 MH2.25 URDF and meshes](https://github.com/roboterax/xhand1/blob/main/DOWNLOADS.md) under the [MIT license](src/assets/xhand/LICENSE). The 12 movable joints on each hand follow the axes and limits in the URDF. Poses are illustrative.

To rebuild the hand bundles from the original MIT zip, run `python3 scripts/convert_xhand.py /path/to/XHAND1_URDF_MH2.25_20261118_MIT.zip`. Each bundle includes the license, link transforms and indexed meshes. The viewer loads only the active side.

## Run locally

Use Node.js and npm. The production build was verified with Node.js 24.

```sh
git clone https://github.com/edwardxcj/3d-portfolio.git
cd 3d-portfolio
npm ci
npm run dev
```

Open the local URL printed by Vite. The contact form needs the EmailJS settings below to send messages.

## Set up contact email

1. Copy [`.env.example`](.env.example) to `.env.local`. Set `VITE_APP_EMAILJS_SERVICE_ID`, `VITE_APP_EMAILJS_TEMPLATE_ID`, and `VITE_APP_EMAILJS_PUBLIC_KEY` from the [EmailJS dashboard](https://dashboard.emailjs.com/).
2. Connect and test the email service. Set the template’s **To Email** to the recipient’s address, use the service’s default sender, and set **Reply To** to `{{from_email}}`. Use `{{from_name}}` and `{{message}}` to show the visitor’s name and message.
3. Submit a test message at `/contact` and confirm delivery and the reply address. Check **Email History** in EmailJS if delivery fails.

Vite includes `VITE_*` values in the browser bundle. Use the EmailJS public key there and set the same variables in the production build environment.

## Build and deploy

```sh
node --test tests/*.test.mjs
npm run build
npm run preview
```

The build writes to `dist/`. The live site is served as static files on Hostinger. Each route gets a separate HTML file for crawlers and social previews. Serve /about, /projects, /resume, /contact and /island from their matching .html files before the single-page fallback. Keep the favicon and model notices in each document. Include the résumé PDF, share images in `share/`, the `projects/` documents, robots.txt and sitemap.xml from the build root along with the assets.

For an Apache-compatible host, map the overview before the physical `projects` directory and use a matching HTML document for each case. The six addresses share the same interactive project index.

```apache
RewriteEngine On
RewriteRule ^(about|projects|contact|island|resume)/?$ $1.html [L]
RewriteRule ^projects/(robotics|jobwin|star-pavilion|zeronet|portfolio|crwn)/?$ projects/$1.html [L]
```

## Credits

- The interactive globe uses [Natural Earth land polygons](https://www.naturalearthdata.com/downloads/110m-physical-vectors/110m-land/). Drag or use the arrow keys to rotate it. Double-click or press Home to return to Sydney.
- The original 3D portfolio template is from [JavaScript Mastery](https://github.com/adrianhajdin/3D_portfolio).
- The island scene uses [Fox’s Islands](https://sketchfab.com/3d-models/foxs-islands-163b68e09fcc47618450150be7785907) by [nimzu](https://sketchfab.com/nimzuk), under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).
- The [phoenix](https://sketchfab.com/3d-models/phoenix-bird-844ba0cf144a413ea92c779f18912042) and [fox](https://sketchfab.com/3d-models/fox-f372c04de44640fbb6a4f9e4e5845c78) models are from Sketchfab.
