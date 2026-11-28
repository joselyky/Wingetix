# Accessibility Statement

**Wingetix** is committed to providing a clean, legible, and accessible desktop experience for Windows 10 and Windows 11 users, including power users, gamers, and IT administrators with diverse visual and motor needs.

---

## Accessibility Features & Standards

Wingetix incorporates the following interface and accessibility practices across its desktop UI (`index.html`, `styles.css`, and `renderer.js`):

- **High-Contrast Dark Surface Typography:** Primary text, package versions, and status badges are designed with high luminance contrast against dark surfaces for comfortable reading in both low-light and bright environments.
- **Semantic ARIA Attributes:** Interactive icon buttons, collapsible drawers, modal dialogs (`role="dialog"`, `aria-modal="true"`), and status controls expose descriptive `aria-label` and `aria-expanded` attributes in both English and Spanish.
- **Keyboard & Focus Usability:** Search inputs, confirmation modals, checkbox selections, and primary actions support standard keyboard workflows without requiring complex multi-finger gestures.
- **Non-Color-Only Status Indicators:** Package states (*Queued*, *Downloading*, *Installed*, *Pinned*, *Protected*, *Error*) pair color coding with explicit text badges and distinct vector icons so status is never conveyed by color alone.
- **Responsive Window Scaling:** Fluid layouts and crisp SVG iconography remain legible across standard `1080p`, `1440p`, and `4K` DPI scaling settings on Windows 10 and Windows 11.

---

## Supported Environments

- **Operating Systems:** Windows 10 (1809+) and Windows 11 (x64)
- **Languages:** English (`en`) and Spanish (`es`)

---

## Known Limitations & Ongoing Improvements

We continuously work to improve keyboard focus trapping inside custom modals and screen-reader announcements (NVDA / Windows Narrator) for live download queue progress updates.

---

## Reporting Accessibility Barriers

If you encounter any accessibility barrier, contrast issue, screen-reader problem, or keyboard navigation bug in Wingetix, please open an issue using our [**Bug Report / Feature Request templates**](https://github.com/joselyky/Wingetix/issues/new/choose) with the `accessibility` or `UI` module selected. We prioritize accessibility fixes alongside core stability updates.
