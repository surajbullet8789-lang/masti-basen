# Tasks
- [x] Show failed quality generation as incomplete and retry against the saved video without uploading a duplicate original.
- [ ] Verify Masti Video uploads persist in Masti Base and return through the feed. Blocked: the connected Masti Video app and its upload flow are not available for end-to-end verification.
- [x] Finish in-app browser encoding and persistence of real 260p, 360p, 460p, 720p and 1080p MP4 files. Authenticated UI upload produced five files; selected stream URLs returned exact dimensions and every file decoded successfully.
- [ ] Verify moving playback in a browser with H.264 support. Blocked: sandbox Chromium reports no MP4/H.264 support; selection and saved-file decoding are verified, browser playback is not.
- [x] Keep video quality processing within Masti Base; do not add an external service. No external service added; no fake quality implementation introduced.