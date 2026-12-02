> ## Archived
>
> Shiri is no longer under active development or maintenance as of December 2026. By archive time it had around **42 registered users**, most of whom did not return after the first visit, and its model integration consumed roughly **2000 resource points** without becoming a reason to stay. The current form did not establish a value proposition strong enough for recurring use.
>
> Source, demo, docs, and assets remain available under the [MIT License](LICENSE) for learning and reuse. Existing users can still export local data; cloud availability is no longer guaranteed.
>
> This was a complete product journey, not a successful one. Thanks to the beta users and contributors.

---

<p align="center"><img src="favicon.svg" width="64" alt="Shiri"></p>
<h1 align="center">Shiri · 拾日</h1>
<p align="center">Give ordinary days an echo.</p>
<p align="center"><a href="README.md">简体中文</a> · <strong>English</strong> · <a href="https://shiri.pages.dev">Website</a> · <a href="#quick-start">Quick start</a> · <a href="docs/SETUP.md">Setup</a></p>

Turn scattered photos into a life you can look back on.

Shiri is a local-first life journal. Keep photos, words and feelings on your device first, then use the calendar and rule-based reviews to see your own rhythm. Close friends can see only what you explicitly authorize. Screenshots below are from the real product website (0.8.3 beta).

![Shiri homepage — Give ordinary days an echo](docs/images/official-hero.jpg)

## Four small things, one quiet routine

The product follows one minimal path: **keep a moment → build a record → connect with limits → look back**.

| Keep a moment | Connect with limits |
|---|---|
| ![Photos keep the scene, you keep the moment](docs/images/official-moments.jpg) | ![Close connections, clear boundaries](docs/images/official-privacy.jpg) |

- **Keep**　On Android, Shiri finds photos within granted permissions for batch review, exclusion and saving, with undo.
- **Build**　Life calendar, daily mood, photo recall and rule-based daily/weekly/monthly/yearly reviews turn scattered days into a timeline.
- **Connect**　A friend's timeline shows only moments you authorized. Both sides set visibility ranges; revoking access rejects future server requests.
- **Look back**　Eligible moments sync automatically once saved. Private journals, unreviewed material and review reports stay on device.

[Browser recording](docs/images/demo.webm) · Live site at [shiri.pages.dev](https://shiri.pages.dev) · Synthetic-data demo in [docs/DEMO.md](docs/DEMO.md)

## Quick start

Install Node.js 24 LTS and Git, then open a terminal in the directory containing package.json.

~~~bash
npm ci --ignore-scripts --no-audit --no-fund
npm run demo
~~~

Open the local address printed in the terminal (default http://127.0.0.1:4188/ ).

The demo reuses the real overview, review, category, calendar and rule-review components. Try batch exclusion, undo, saving a moment and Markdown export. It uses an isolated browser storage key and can be reset at any time.

No account, model download or cloud service is needed for the demo. The full app's system album, email auth, friends, upload and AI features require your own environment. [Demo deployment](docs/DEMO.md)

## Platform status

Source version **0.8.3-release / versionCode 29**, official package cn.shiri.life. The debug package cn.shiri.life.debug installs separately to protect existing user data.

| Platform | Status |
|---|---|
| Android | Buildable project, was in real-user beta; new device and permission scenarios still need verification |
| Web site | [shiri.pages.dev](https://shiri.pages.dev) — static product site with download entry |
| Web demo | Local organizing, saving and rule review; statically deployable |
| iOS | Capacitor project prepared, not yet compiled or verified in Xcode |
| HarmonyOS NEXT | Technical assessment only, no native HAP |

Get the APK from **Releases** actually uploaded by the repository owner; this document does not claim a Release is live. Self-built debug packages are not officially signed and cannot overwrite the release build. [Build guide](docs/SETUP.md)

## Where the data goes

Unreviewed material, private journals, daily mood and personal reviews are stored on-device by default. Saved moments marked visible to friends sync record summaries and processed image copies to private CloudBase storage once authorized.

Friend access is constrained by server authentication, RLS and authorization scope. After revoking access, subsequent server requests are rejected; content already seen, screenshotted or saved by the other party cannot be remotely recalled.

"Ask Shiri" calls the model on demand only when the service is configured and the user consents once in the local session: by default it attaches summaries of up to 20 saved moments from the last 14 days, viewable or temporarily disableable next to the input. Private journals, unreviewed material, excluded content, original images and location are never sent. Changing the scope asks for consent again. Model keys stay on the server. Public source has empty cloud config by default and the demo forbids external connections. Back up local data before using the full app and read the operator's privacy notice. [Security boundary](SECURITY.md)

## Repository layout

~~~text
life-app.mjs / life.css     UI and interaction coordination
src/                       records, IndexedDB, backup, auth, sync, rules
android-shell/             Capacitor 8.5.3, Android Java, iOS source
cloudbase/                 auth config samples, functions, PostgreSQL RLS/RPC
demo/                      isolated interactive demo with synthetic data
website/                   static site source (shiri.pages.dev baseline)
tests/ / scripts/          unit tests, browser verification, build tools
docs/images/official-*.jpg real product website screenshots
~~~

Built with HTML, CSS and JavaScript ES Modules; Android reuses the same pages through Capacitor + WebView. The backend can be deployed to your own CloudBase account. social-server/ is a legacy local test service still used by existing tests.

## Development and verification

~~~bash
npm run check:source
npm run check:public
npm test
npx playwright install chromium
npm run test:browser:demo
npm run build:demo
~~~

The full app needs Android dependencies, a local model and a separate cloud environment. See [SETUP](docs/SETUP.md); do not re-run migrations against a real user environment. Results and limits are in [public candidate verification](docs/PUBLIC_VERIFICATION.md).

## Retrospective

This version did not find traction: most of the 42 registered users never returned, and the AI capability was not used repeatedly. The core lesson: **"automatically organizing life" was our assumed need, not a need users demonstrated**. With zero retention, adding features would not have changed the outcome.

Given another chance, the smallest first validation would be: show a written plan to five real users and confirm they would open it daily before writing any code; after launch, watch only day-1 retention and stop to rethink below 20%.

See `拾日归档与复盘.md` in the workspace and [current status](docs/CURRENT_STATUS.md).

## Contributing

Please file bugs with sanitized reproduction steps, or start with small-screen adaptation, accessibility, documentation and rule-review tests. Align larger features in an Issue first. Every PR should describe tests and privacy impact. [Contributing](CONTRIBUTING.md) · [Team guide](TEAM_GUIDE.md)

## License and thanks

Original code is [MIT](LICENSE); third-party software and models follow their own licenses. [Third-party notices](THIRD_PARTY_NOTICES.md)

Thanks to Shiri's beta users and contributors. This public snapshot is compiled from team 0.8.3 source; older private development history remains in the team repository. We hope this local-first, privacy-conscious approach is useful reference for your next project.
