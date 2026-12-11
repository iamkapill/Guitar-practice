import { analyzeChords } from "../shared/chordAnalysis.js";

export default function handler(req, res) {
  if (req.method !== "POST")
    return res.status(405).json({ error: "Method not allowed." });
  res.json(analyzeChords(req.body));
}
