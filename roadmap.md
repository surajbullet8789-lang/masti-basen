# Tasks
- [ ] Verify Masti Video uploads persist in Masti Base and return through the feed. Blocked: the connected Masti Video app and its upload flow are not available for end-to-end verification.
- [ ] Provide real 260p, 360p, 460p, 720p and 1080p video versions, not original-file aliases. Blocked: the current hosted runtime cannot execute FFmpeg; server-side conversion requires a video-processing-capable host.
- [x] Keep video quality processing within Masti Base; do not add an external service. No external service added; no fake quality implementation introduced.