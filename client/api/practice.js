export default function handler(_req, res) {
  res.setHeader("Cache-Control", "no-store");
  return res.status(503).json({
    error:
      "Practice sessions are stored in this browser on the current Vercel deployment.",
  });
}
