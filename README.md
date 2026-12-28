# BriefReady — Static Frontend Website

BriefReady turns vague client project requests into structured, honest project briefs—separating **Confirmed** requirements (with verbatim evidence quotes), **Unclear** wording, and **Missing** decisions alongside a deliverables checklist and prioritised client questions.

## Core Principles
- **Zero invented assumptions:** Every confirmed and unclear item cites an exact verbatim substring from the pasted client request. Unresolved details remain explicitly labelled **"To be confirmed"**.
- **100% Static & Browser-Based:** Built strictly with **HTML5**, **CSS3**, and **Vanilla JavaScript** (plus Google Fonts and Lucide Icons). No backend, database, or framework dependencies.
- **Transparent Rule Engine:** Analysis is performed locally in the browser via deterministic JavaScript pattern matching and scoping checks (`scripts/request-analyzer.js`)—never falsely claiming live AI generation.

## File Structure
```text
BriefReady/
├── index.html                    # Editorial SaaS landing page with 3D hero preview & SVG trace
├── workspace.html                # Request composer, live split-pane analyser, Vague Word Lens, checklist & client questions
├── brief.html                    # 9-section editable project brief with LocalStorage sync & Print/PDF export
├── team.html                     # Team page showcasing BriefReady's story, contributors, workflow, and principles
├── styles/
│   ├── colors-and-fonts.css      # Design system tokens (#FAF8F3, #4338CA, #161A2B, Fraunces + Inter)
│   ├── main.css                  # Base styles, grid layouts, navigation, and @media print PDF layout
│   ├── components.css            # Buttons, status badges, paper cards, tabs, popovers, and checklists
│   ├── animations.css            # Subtle 3D hero perspective, scroll reveals, staggered entrances, reduced-motion support
│   ├── responsive.css            # Responsive rules from 320px to 1440px+
│   └── team.css                  # Team page layout and card styles
├── scripts/
│   ├── project-storage.js        # LocalStorage CRUD (save, load, delete, active project sync)
│   ├── request-analyzer.js       # Deterministic verbatim rule-based analyser & 3 sample requests
│   ├── client-questions.js       # Priority-ranked question builder & live client message composer
│   ├── navigation.js             # Mobile menu drawer, scroll reveal, clipboard & toast helpers
│   ├── brief-editor.js           # Editable brief page controller & Print/PDF mirror sync
│   ├── team.js                   # Team discipline filter & subtle 3D charter tilt
│   └── main.js                   # Landing page 3D/SVG interactions & workspace controller
└── README.md
```

## How to Run Locally
Open `index.html` directly in any modern browser, or serve the `BriefReady/` folder using any static HTTP server (e.g., VS Code Live Server or `python -m http.server`).
