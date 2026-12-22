# 🧭 CSE Research Map

A friendly guide for computer science students in Bangladesh who are choosing a thesis topic.

## Features

- **Learn** what research is
- **Take a quiz** to find domains that match your interests
- **Explore** 24 CSE domains
- **Read and watch** hand-picked papers and matched videos
- **Shortlist** thesis topics, compare them and add your own
- **Light and dark themes**

## Current status

| Domains | Status |
|---|---|
| Machine learning, Cybersecurity | Full guide |
| Remaining 22 | "Guide coming soon" preview |

## Run it locally

The site loads its data from the `data/` folder, so opening `index.html` by double-clicking will not work.

1. Clone or download this repository.
2. Open the folder in VS Code.
3. Install the **Live Server** extension.
4. Right-click `index.html` and choose **Open with Live Server**.

No build step is needed. It is plain HTML, CSS and JavaScript (ES modules).

## Project structure

```
index.html    Page shell
style.css     Styles and themes
script.js     Startup and page routing
js/           Page views and local storage
data/         Domain guides (JSON)
tools/        validate.py, which checks the guide data
TODO.md       Verification notes and remaining work
```

## Privacy

Your quiz, progress, bookmarks and shortlist are stored only in your browser (`localStorage`). The site loads its font from Google Fonts.

## About the sources

The papers and videos are a starting list, not a complete survey. Some items could not be fully verified. For example, the cybersecurity paper summaries are based on abstracts, not the full texts. See [TODO.md](TODO.md) for the details.

## Contributing

Found a broken link or a mistake? Please open an issue.
