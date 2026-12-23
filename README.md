# Changjian Xiong — 3D Portfolio

Changjian (Edward) Xiong’s personal portfolio brings together software projects, teaching at Macquarie University, and robotics research. Move your pointer across the homepage to guide the robotic arm. Press and hold to close its fingers. Drag the arm or use the left and right arrow keys to rotate it through 360°. Follow the links that appear as it turns, or press Escape to reset the view. Open **Arm controls** to adjust the shoulder, elbow, wrist and grip. Switch to **Fingers** to pose each digit. **Done** restores pointer tracking. Choose **Explore projects** to rotate the research model and try its grip control.

**[Visit the live portfolio](https://changjianxiong.com/)**

[![Changjian Xiong’s portfolio homepage with an interactive robotic arm in a laboratory](docs/portfolio-preview.jpg)](https://changjianxiong.com/)

## Explore the site

| Page | What you’ll find |
| --- | --- |
| [About](https://changjianxiong.com/about) | Work and teaching experience, technical skills, and education |
| [Projects](https://changjianxiong.com/projects) | Robotic arm and dexterous hand research, ZeroNet, this portfolio, and CROWN CLOTHING |
| [Contact](https://changjianxiong.com/contact) | An EmailJS contact form with a direct email link |
| [Original island](https://changjianxiong.com/island) | Drag or use the arrow keys to turn the island and reveal navigation prompts |

The site uses React and React Router, with Three.js and React Three Fiber for the 3D scenes, Tailwind CSS for styling, and Vite for the development server and production build.

## Interactive XHAND 1

On the Projects page, drag the hand or focus it and use the arrow keys to rotate. Switch sides and select **Open**, **Pinch** or **Grip** to examine the movement. The demo uses a separate model from the homepage artwork and runs entirely in the browser.

The left and right hands use [RobotEra’s XHAND1 MH2.25 URDF and meshes](https://github.com/roboterax/xhand1/blob/main/DOWNLOADS.md) under the [MIT license](src/assets/xhand/LICENSE). The 12 movable joints on each hand follow the axes and limits in the URDF. Poses are illustrative.

To rebuild the compact assets from the original MIT zip, run `python3 scripts/convert_xhand.py /path/to/XHAND1_URDF_MH2.25_20261118_MIT.zip`. Each bundle includes the license, link transforms and indexed meshes. The viewer loads only the active side.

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
npm run build
npm run preview
```

The build writes to `dist/`. The live site is served as static files on Hostinger. Publish the contents of `dist/` to `public_html` and configure the host to serve `index.html` for direct visits to `/about`, `/projects`, `/contact`, and `/island`.

## Credits

- The original 3D portfolio template is from [JavaScript Mastery](https://github.com/adrianhajdin/3D_portfolio).
- The island scene uses [Fox’s Islands](https://sketchfab.com/3d-models/foxs-islands-163b68e09fcc47618450150be7785907) by [nimzu](https://sketchfab.com/nimzuk), under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).
- The [phoenix](https://sketchfab.com/3d-models/phoenix-bird-844ba0cf144a413ea92c779f18912042) and [fox](https://sketchfab.com/3d-models/fox-f372c04de44640fbb6a4f9e4e5845c78) models are from Sketchfab.
