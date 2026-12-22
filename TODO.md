# TODO and verification notes

Last updated: 2026-12-22

This file records links and items that could **not** be verified when a guide was written, or that were deliberately left out. Nothing listed here is silently presented as checked on the website.

## Still to build

- Remaining 22 domains have `hasGuide: false` and use the "Guide coming soon" preview page.
- `README.md` has not been written yet; it is planned for the final step (after the remaining domains are added).
- When the next guide (Quantum computing) is added, update the expected-guide check in `tools/validate.py` and add its unverified items below.

## Machine learning guide (`data/ai.json`, Step 2)

- **Stanford CS229 lecture videos omitted:** YouTube IDs `jGwO_UgTS7I` and `XhyOAX6oSX4` returned HTTP 401 from YouTube's oEmbed check on 2026-12-22, so they were not included.
- **Papers with Code omitted:** the site was merged into Hugging Face during 2025, so the old standalone link was not included as a tool.
- **Google Scholar "find more" links:** these links are checked only for correct URL format and search terms. Google Scholar blocks automated page checks with a bot-verification page, so the result pages themselves could not be opened by the link checker.

## Cybersecurity guide (`data/sec.json`, Step 3a)

- **Paper summaries come from abstracts, not full-text reading:** all 12 summaries were written from the title and the published abstract (checked via Crossref, arXiv or the publisher page). The full PDFs were not read, so the summaries describe what each paper says it does, not a detailed critique of its results. The arXiv abstracts for Yao et al. (2024), Fang et al. (2024) and Zou et al. (2024) were pulled directly from the arXiv API to check the numbers quoted in the summaries (87% / 7% / 0% and 90% with five injected texts).
- **ACM Digital Library pages block automated checks:** links such as `https://doi.org/10.1145/...` (The Matter of Heartbleed, the two Bangladesh privacy papers and Ken Thompson's "Reflections on Trusting Trust") return HTTP 403 when fetched directly. Each DOI's title, authors, year and venue were confirmed through the Crossref metadata API instead.
- **Local Bangladesh paper (Alam et al., 2024) is paywalled:** only the abstract and reference list on Springer were readable. The summary is based on that abstract. The publisher page lists online publication on 30 October 2024 and issue volume 24 (2025); the guide uses 2024 (the online and Crossref date).
- **picoCTF omitted from tools:** `picoctf.org` failed DNS resolution during verification on 2026-12-22, so it was left out of the tools list rather than listed unchecked. Worth retrying in a later pass.
- **Venues not listed because their pages blocked the checker or failed:** TCHES (`tches.iacr.org`, bot challenge), IACR Communications in Cryptology (`cic.iacr.org`, HTTP 403), DEF CON (`defcon.org`, connection closed), Black Hat (HTTP 403), RSA Conference (HTTP 403), Computers & Security on ScienceDirect (HTTP 403), Journal of Cybersecurity on Oxford Academic (HTTP 403), ACM TOPS / DTRAP (HTTP 403). The guide lists 10 venues that did open with matching titles instead (IEEE S&P, ACM CCS, USENIX Security, NDSS, ACSAC, IEEE TIFS, IEEE TDSC, IEEE Transactions on Privacy, IEEE Security & Privacy, PoPETs).
- **People pages not used:** Adi Shamir's Weizmann homepage (SSL handshake error), Mikko Hypponen's personal site (DNS failure), Kevin Mitnick's site (connection timeout), Dawn Song's Berkeley page (redirects to a page with no usable title). The guide instead links only to verified official pages or DOI records.
- **WannaCry and local incident sources:** CISA alert pages returned HTTP 403 and were not used. The WannaCry example cites the UK National Audit Office report and Microsoft Security Bulletin MS17-010, both opened and matched. The 2016 Bangladesh Bank cyber-heist case and local incident statistics were not added because a stable primary source had not been verified at the time of writing.
- **No live malware links:** the malware-analysis subfield deliberately uses harmless toy programs and public feature datasets only. No malware sample repositories are linked.
- **Google Scholar "find more" links:** same as the ML guide — format-verified only because Scholar blocks automated checks. The six arXiv find-more search URLs were opened and returned arXiv search pages.
- **picoCTF / TryHackMe / paid tiers:** TryHackMe includes some free rooms, but the guide does not claim every room is free; the tools list mentions that some rooms need a paid subscription.
- **cybersecurity statistics in prose:** only numbers confirmed in the linked papers or reports were used (for example Heartbleed's 24–55% estimate, Mirai's 600k peak infections, and NAO's WannaCry figures). No unsourced local statistics were added.
